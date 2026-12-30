// Vertaalt het query-spec (zoals de frontend-adapter het stuurt) naar SQL.
//
// Het frontend gebruikt een klein deel van de PostgREST/Supabase-API:
//   .select(cols, {count})  .eq .neq .in .is .order .limit .range
//   .single .maybeSingle    .insert .update .upsert .delete
//
// De spec is een JSON-object:
//   {
//     op: "select" | "insert" | "update" | "upsert" | "delete",
//     select: ["*"] | ["a","b"],
//     filters: [{op:"eq", col:"x", val:1}, {op:"or", filters:[...]}],
//     order: [{col:"created_at", asc:false}],
//     limit: 10, offset: 0,
//     count: "exact",
//     single: true, maybeSingle: true,
//     data: {...},          // insert / update
//     conflict: "id"        // upsert
//   }

import { db, COLUMN_TYPES, withDefaults, hasView } from "./db.js";
import { municipalityList, municipalityListWithCoords } from "./municipalities.js";

export class QueryError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Alleen tabellen die echt in het schema bestaan mogen benaderd worden. */
export function assertTable(table) {
  if (!Object.prototype.hasOwnProperty.call(COLUMN_TYPES, table)) {
    throw new QueryError("Onbekende tabel: " + table, 400);
  }
  return table;
}

/** Kolomnamen valideren tegen het schema: geen injectie via kolomnaam. */
function assertColumns(table, cols) {
  const types = COLUMN_TYPES[table] || {};
  for (const c of cols) {
    if (!Object.prototype.hasOwnProperty.call(types, c)) {
      throw new QueryError("Onbekende kolom " + table + "." + c, 400);
    }
  }
  return cols;
}

// Sommige tabellen hebben een view met de retentieregels erin: het
// gemeentelijke archief toont alleen wat binnen de regels valt. De
// leesroute gebruikt die view.
//
// Uitzondering: wie om één specifieke motie vraagt (een directe link),
// krijgt de echte tabel. Een gedeelde link naar een oude motie blijft
// zo gewoon werken; alleen het overzicht wordt opgeschoond.
const VIEW_PER_TABEL = {
  gemeente_moties: "gemeente_moties_zichtbaar",
  motions: "motions_zichtbaar",
};
const PIN_KOLOM = {
  gemeente_moties: "notubiz_id",
  motions: "id",
};

function bronVoorSelect(table, spec) {
  const view = VIEW_PER_TABEL[table];
  if (!view || !hasView(view)) return table;
  const pin = PIN_KOLOM[table];
  const filters = spec.filters || [];
  const pinOp = filters.some(
    (f) => f && f.op === "eq" && f.col === pin,
  );
  return pinOp ? table : view;
}

const OPERATORS = {
  eq: "=",
  neq: "!=",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
};

function buildWhere(table, filters, params) {
  if (!filters || !filters.length) return "";
  const parts = [];
  for (const f of filters) {
    if (!f) continue;
    if (f.op === "or" || f.op === "and") {
      const inner = buildWhere(table, f.filters, params);
      if (inner) parts.push("(" + inner + ")");
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(COLUMN_TYPES[table] || {}, f.col)) {
      throw new QueryError("Onbekende kolom " + table + "." + f.col, 400);
    }
    const col = '"' + f.col + '"';
    switch (f.op) {
      case "eq":
        if (f.val === null) { parts.push(col + " IS NULL"); }
        else { parts.push(col + " = ?"); params.push(norm(f.val)); }
        break;
      case "neq":
        if (f.val === null) { parts.push(col + " IS NOT NULL"); }
        else { parts.push(col + " != ?"); params.push(norm(f.val)); }
        break;
      case "gt": case "gte": case "lt": case "lte":
        parts.push(col + " " + OPERATORS[f.op] + " ?");
        params.push(norm(f.val));
        break;
      case "like":
        parts.push(col + " LIKE ?");
        params.push("%" + String(f.val) + "%");
        break;
      case "ilike":
        parts.push(col + " LIKE ?");
        params.push("%" + String(f.val) + "%");
        break;
      case "in":
        if (!Array.isArray(f.val) || !f.val.length) {
          parts.push("0 = 1");
          break;
        }
        parts.push(col + " IN (" + f.val.map(() => "?").join(",") + ")");
        for (const v of f.val) params.push(norm(v));
        break;
      case "is":
        if (f.val === "null") parts.push(col + " IS NULL");
        else if (f.val === "notnull") parts.push(col + " IS NOT NULL");
        else { parts.push(col + " = ?"); params.push(norm(f.val)); }
        break;
      case "not":
        if (f.val === "null") parts.push(col + " IS NOT NULL");
        else if (f.val === "notnull") parts.push(col + " IS NULL");
        else { parts.push(col + " != ?"); params.push(norm(f.val)); }
        break;
      default:
        throw new QueryError("Onbekende filteroperator: " + f.op, 400);
    }
  }
  return parts.join(" AND ");
}

/** JS-waarden -> SQLite-waarden. */
function norm(v) {
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === undefined) return null;
  if (v !== null && typeof v === "object") return JSON.stringify(v);
  return v;
}

/** Booleans en JSON terug naar de vorm die de frontend verwacht. */
function decorate(table, row) {
  if (!row) return row;
  const types = COLUMN_TYPES[table] || {};
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const meta = types[k];
    if (meta && meta.bool) {
      out[k] = v === null ? null : !!v;
    } else if (meta && meta.number && typeof v === "number" && Number.isInteger(v)) {
      out[k] = v;
    } else if (meta && meta.json && typeof v === "string" && v !== "") {
      // Een Json-kolom bevat in SQLite een tekst met JSON erin. De
      // frontend verwacht een object terug, dus we zetten het terug om.
      try {
        out[k] = JSON.parse(v);
      } catch {
        out[k] = v;
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Bouwt de SELECT-kolommen.
 *
 * Zonder `beperking` is dit de gevraagde lijst (of `*`). Met een
 * beperking krijgt elke kolom die niet openbaar is een eigen-rijconditie:
 * de waarde is alleen zichtbaar op de profielrij van de lezer zelf.
 *
 * De parameters van de beperking staan vóór de WHERE-parameters, want de
 * SELECT staat vóór de WHERE in de SQL.
 */
function selectClause(table, select, beperking, params) {
  const types = COLUMN_TYPES[table] || {};
  const wilAlles = !select || !select.length || select.includes("*");
  let cols;
  if (wilAlles) {
    if (!beperking) return "*";
    cols = Object.keys(types);
  } else {
    assertColumns(table, select);
    cols = select;
  }
  if (!beperking) return cols.map((c) => '"' + c + '"').join(", ");
  const open = beperking.open || new Set();
  const eigenId = beperking.eigenId || null;
  return cols
    .map((c) => {
      if (open.has(c)) return '"' + c + '"';
      if (!eigenId) return 'NULL AS "' + c + '"';
      params.push(eigenId);
      return 'CASE WHEN "id" = ? THEN "' + c + '" ELSE NULL END AS "' + c + '"';
    })
    .join(", ");
}

/**
 * Haal de rijen op die bij een filterset horen.
 * De autorisatielaag gebruikt dit om zelf te bepalen welke records een
 * schrijfactie raakt, in plaats van dat de client het aangeeft.
 */
export function fetchRows(table, filters) {
  assertTable(table);
  const params = [];
  const where = buildWhere(table, filters, params);
  const rows = db
    .prepare("SELECT * FROM " + table + (where ? " WHERE " + where : ""))
    .all(...params);
  return rows.map((r) => decorate(table, r));
}

/**
 * Voer een query uit.
 *
 * `scope` is een optionele, door de server afgeleide beperking (bijvoorbeeld
 * "alleen moties uit de gemeente van het profiel"). De scope komt los van de
 * filterspecificatie van de client, zodat de client hem niet kan
 * verwijderen. Hij wordt als conjunctie aan de WHERE-clausule toegevoegd.
 */
export function runQuery(table, spec, scope) {
  assertTable(table);
  const op = spec.op || "select";
  const params = [];

  if (op === "insert" || op === "upsert") {
    const rows = Array.isArray(spec.data) ? spec.data : [spec.data || {}];
    if (!rows.length) throw new QueryError("Geen data om in te voegen", 400);
    const inserted = [];
    for (const raw of rows) {
      const row = withDefaults(table, raw);
      if (!row.id) row.id = crypto.randomUUID();
      const cols = Object.keys(row);
      assertColumns(table, cols);
      const placeholders = cols.map(() => "?").join(",");
      const values = cols.map((c) => norm(row[c]));
      if (op === "upsert" && spec.conflict) {
        const updates = cols.filter((c) => c !== spec.conflict);
        const setSql = updates.map((c) => '"' + c + '" = excluded."' + c + '"').join(", ");
        db.prepare(
          "INSERT INTO " + table + " (" + cols.map((c) => '"' + c + '"').join(",") + ")" +
          " VALUES (" + placeholders + ")" +
          " ON CONFLICT (" + spec.conflict + ") DO UPDATE SET " + setSql,
        ).run(...values);
      } else {
        db.prepare(
          "INSERT INTO " + table + " (" + cols.map((c) => '"' + c + '"').join(",") + ")" +
          " VALUES (" + placeholders + ")",
        ).run(...values);
      }
      inserted.push(decorate(table, row));
    }
    return { data: inserted, count: null };
  }

  if (op === "update") {
    const where = buildWhere(table, spec.filters, params);
    const data = spec.data || {};
    const cols = Object.keys(data);
    assertColumns(table, cols);
    if (!cols.length) throw new QueryError("Geen velden om bij te werken", 400);
    const setSql = cols.map((c) => '"' + c + '" = ?').join(", ");
    const values = cols.map((c) => norm(data[c]));
    const stmt = db.prepare(
      "UPDATE " + table + " SET " + setSql + (where ? " WHERE " + where : ""),
    );
    if (spec.select) {
      // Met een select willen we de geraakte rijen terug zien, zoals
      // supabase-js dat doet bij `.update(...).select()`. SQLite kent geen
      // `SELECT ... RETURNING`, dus de rijwissel gebeurt in de UPDATE zelf.
      const rows = db.prepare(
        "UPDATE " + table + " SET " + setSql +
        (where ? " WHERE " + where : "") +
        " RETURNING " + selectClause(table, spec.select),
      ).all(...values, ...params);
      return { data: rows.map((r) => decorate(table, r)), count: rows.length };
    }
    const info = stmt.run(...values, ...params);
    return { data: null, count: info.changes };
  }

  if (op === "delete") {
    const where = buildWhere(table, spec.filters, params);
    const stmt = db.prepare("DELETE FROM " + table + (where ? " WHERE " + where : ""));
    const info = stmt.run(...params);
    return { data: null, count: info.changes };
  }

  // select
  const bron = bronVoorSelect(table, spec);
  const selectParams = [];
  const cols = selectClause(table, spec.select, scope && scope.columns, selectParams);
  const where = buildWhere(table, spec.filters, params);
  let sql = "SELECT " + cols + " FROM " + bron + (where ? " WHERE " + where : "");
  if (scope && scope.sql) {
    sql += (where ? " AND " : " WHERE ") + scope.sql;
    params.push(...(scope.params || []));
  }
  if (spec.order && spec.order.length) {
    const orderParts = spec.order.map((o) => {
      if (!Object.prototype.hasOwnProperty.call(COLUMN_TYPES[table] || {}, o.col)) {
        throw new QueryError("Onbekende sorteerkolom " + o.col, 400);
      }
      return '"' + o.col + '" ' + (o.asc === false ? "DESC" : "ASC");
    });
    sql += " ORDER BY " + orderParts.join(", ");
  }
  if (spec.limit != null) {
    sql += " LIMIT " + Number(spec.limit);
    if (spec.offset) sql += " OFFSET " + Number(spec.offset);
  } else if (spec.offset) {
    sql += " LIMIT -1 OFFSET " + Number(spec.offset);
  }

  const rows = db.prepare(sql).all(...selectParams, ...params).map((r) => decorate(table, r));

  let count = null;
  if (spec.count) {
    const cparams = [];
    const cwhere = buildWhere(table, spec.filters, cparams);
    let csql = "SELECT COUNT(*) AS n FROM " + bron + (cwhere ? " WHERE " + cwhere : "");
    if (scope && scope.sql) {
      csql += (cwhere ? " AND " : " WHERE ") + scope.sql;
      cparams.push(...(scope.params || []));
    }
    const crow = db.prepare(csql).get(...cparams);
    count = Number(crow.n);
  }

  return { data: rows, count };
}

/**
 * RPC-shims: de functies die de frontend aanroept.
 *
 * `ctx` bevat de afgeleide context van de aanroeper (profiel, rechten).
 * De client levert die nooit zelf aan: de server bepaalt wat iemand mag.
 */
export function runRpc(name, args, ctx) {
  switch (name) {
    case "get_dutch_municipalities": {
      // De volledige canonieke lijst, met slug zodat de frontend en de
      // server dezelfde gemeente bedoelen. Vroeger kwamen hier alleen de
      // gemeenten uit bestaande profielen terug.
      return municipalityList();
    }
    case "get_gemeente_archief": {
      // De gemeenten waarvoor het gemeentelijke motie-archief moties bevat,
      // met het aantal moties en (indien bekend) de geografische coördinaten.
      //
      // De frontend gebruikt dit voor twee dingen:
      //   1. de gemeente-picker (met aantallen);
      //   2. de dichtstbijzijnde gemeente bepalen uit de browserlocatie.
      // Die berekening gebeurt bewust op de CLIENT: de ruwe coördinaten
      // van de gebruiker verlaten het apparaat niet.
      const rows = db
        .prepare(
          "SELECT slug, gemeente, aantal FROM gemeenten ORDER BY gemeente COLLATE NOCASE",
        )
        .all();
      const withData = rows.map((r) => ({
        slug: r.slug,
        name: r.gemeente,
        aantal: Number(r.aantal) || 0,
      }));
      return municipalityListWithCoords(withData);
    }
    case "can_change_gemeente": {
      if (!args || !args._user_id) return false;
      const row = db.prepare("SELECT gemeente_changed_at FROM profiles WHERE id = ?").get(args._user_id);
      if (!row || !row.gemeente_changed_at) return true;
      const changed = new Date(row.gemeente_changed_at).getTime();
      return Date.now() - changed > 30 * 24 * 3600 * 1000;
    }
    case "get_user_profiles_with_emails": {
      // Dit is de beheerders- en moderatorsweergave op alle gebruikers, dus
      // alleen voor die rollen. Een anonieme of gewone bezoeker krijgt
      // hiermee alle profielen van de applicatie, inclusief persoonsgegevens.
      if (!ctx || !(ctx.isAdmin || ctx.isModerator)) {
        throw new QueryError("Daarvoor ben je beheerder.", 403);
      }
      // De e-mailadressen staan niet in `profiles` maar in `auth_accounts`.
      // De id van het profiel is hetzelfde als de id van het account.
      const rows = db
        .prepare(
          "SELECT p.*, a.email AS email FROM profiles p " +
          "LEFT JOIN auth_accounts a ON a.id = p.id",
        )
        .all();
      return rows.map((r) => decorate("profiles", r));
    }
    default:
      throw new QueryError("Onbekende rpc: " + name, 404);
  }
}
