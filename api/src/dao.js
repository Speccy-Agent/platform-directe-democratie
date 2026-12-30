// DAO-module: community-owned besluitvorming.
//
// Een idee (dao_ideeen) krijgt stemmen (dao_idee_votes), commentaren
// (dao_comments met comment-stemmen) en kan een taak krijgen (dao_taken).
// Elke mutatie wordt vastgelegd in dao_events.
//
// Alle schrijfacties lopen via de dao_*-rpc-endpoints; de regels (wie mag
// wat, quorum, drempel, limieten) staan in authorization.js. Deze module
// doet de data-access en houdt de denormaliseerde tellers van een idee
// consistent: de tellers worden server-side herberekend in dezelfde
// transactie als de stem, nooit door de client.

import { db } from "./db.js";
import { QueryError } from "./query.js";
import { meldingBijDaoReactie } from "./notifications.js";
import {
  assertDaoBeheerder,
  authorizeDaoCreateIdee,
  authorizeDaoVote,
  authorizeDaoComment,
  authorizeDaoCommentVote,
  authorizeDaoClose,
  authorizeDaoTask,
  DAO_TAAK_STATUS,
} from "./authorization.js";

const DAY_MS = 24 * 3600 * 1000;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Sorteeropties voor de ideeënlijst (nooit client-side SQL).
const SORTS = {
  nieuw: "i.created_at DESC",
  oud: "i.created_at ASC",
  stemmen:
    "(i.aantal_voor + i.aantal_tegen + i.aantal_onthouden) DESC, i.created_at DESC",
  deadline:
    "CASE WHEN i.deadline IS NULL THEN 1 ELSE 0 END, i.deadline ASC",
  titel: "i.titel COLLATE NOCASE ASC",
};

const IDEE_COLUMNS =
  "i.*, COALESCE(p.display_name, p.full_name, p.username) AS maker_naam";

// --------------------------------------------------------------- helpers

function now() {
  return new Date().toISOString();
}

function toInt(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

function clampLimit(value) {
  const n = toInt(value, DEFAULT_LIMIT);
  if (n < 1) return DEFAULT_LIMIT;
  return Math.min(n, MAX_LIMIT);
}

function clampOffset(value) {
  const n = toInt(value, 0);
  return n < 0 ? 0 : n;
}

/** Draai een stukje code in één transactie (bij fout volledig terugdraaien). */
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* de transactie was al weg */
    }
    throw err;
  }
}

function mapIdee(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id,
    maker: row.maker_naam || null,
    titel: row.titel,
    body: row.body,
    status: row.status,
    deadline: row.deadline,
    quorum: toInt(row.quorum, 10),
    drempel_pct: toInt(row.drempel_pct, 50),
    created_at: row.created_at,
    gesloten_op: row.gesloten_op,
    agent_taak_id: row.agent_taak_id,
    implementatie_url: row.implementatie_url,
    aantal_voor: toInt(row.aantal_voor),
    aantal_tegen: toInt(row.aantal_tegen),
    aantal_onthouden: toInt(row.aantal_onthouden),
  };
}

function mapTaak(row) {
  if (!row) return null;
  return {
    id: row.id,
    idee_id: row.idee_id,
    titel: row.titel,
    omschrijving: row.omschrijving,
    status: row.status,
    assignee: row.assignee,
    created_at: row.created_at,
    afgerond_op: row.afgerond_op,
    live_url: row.live_url,
  };
}

function mapComment(row) {
  if (!row) return null;
  return {
    id: row.id,
    idee_id: row.idee_id,
    parent_comment_id: row.parent_comment_id,
    user_id: row.user_id,
    role: row.role,
    maker: row.maker_naam || null,
    body: row.body,
    created_at: row.created_at,
    up: toInt(row.up),
    down: toInt(row.down),
  };
}

function getIdee(ideeId) {
  if (!ideeId) return null;
  const row = db
    .prepare(
      "SELECT " + IDEE_COLUMNS +
        " FROM dao_ideeen i LEFT JOIN profiles p ON p.id = i.user_id WHERE i.id = ?",
    )
    .get(ideeId);
  return row || null;
}

function getTaak(ideeId) {
  const row = db
    .prepare("SELECT * FROM dao_taken WHERE idee_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(ideeId);
  return row || null;
}

function getComment(commentId) {
  if (!commentId) return null;
  const row = db.prepare("SELECT * FROM dao_comments WHERE id = ?").get(commentId);
  return row || null;
}

/** Herbereken de tellers van een idee uit de stemmen zelf. */
function recountIdee(ideeId) {
  const rows = db
    .prepare(
      "SELECT keuze, COUNT(*) AS n FROM dao_idee_votes WHERE idee_id = ? GROUP BY keuze",
    )
    .all(ideeId);
  const counts = { voor: 0, tegen: 0, onthouden: 0 };
  for (const row of rows) {
    if (counts[row.keuze] === undefined) continue;
    counts[row.keuze] = Number(row.n);
  }
  db.prepare(
    "UPDATE dao_ideeen SET aantal_voor = ?, aantal_tegen = ?, aantal_onthouden = ? WHERE id = ?",
  ).run(counts.voor, counts.tegen, counts.onthouden, ideeId);
  return counts;
}

function countVotes(ideeId) {
  const counts = { voor: 0, tegen: 0, onthouden: 0 };
  const rows = db
    .prepare(
      "SELECT keuze, COUNT(*) AS n FROM dao_idee_votes WHERE idee_id = ? GROUP BY keuze",
    )
    .all(ideeId);
  for (const row of rows) {
    if (counts[row.keuze] === undefined) continue;
    counts[row.keuze] = Number(row.n);
  }
  return counts;
}

function logEvent(ideeId, type, actorId, data) {
  db.prepare(
    "INSERT INTO dao_events (id, idee_id, type, actor_id, data, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    crypto.randomUUID(),
    ideeId || null,
    type,
    actorId || null,
    data ? JSON.stringify(data) : null,
    now(),
  );
}

// --------------------------------------------------------------- rpc's

/** Lijst met ideeën. */
function dao_list_ideeen(args) {
  const a = args || {};
  const sortKey = a.sort ? String(a.sort) : "nieuw";
  const orderBy = SORTS[sortKey];
  if (!orderBy) {
    throw new QueryError("Onbekende sortering: " + sortKey, 400);
  }

  const where = [];
  const params = [];
  if (a.status) {
    const status = String(a.status);
    where.push("i.status = ?");
    params.push(status);
  }
  const whereSql = where.length ? " WHERE " + where.join(" AND ") : "";

  const limit = clampLimit(a.limit);
  const offset = clampOffset(a.offset);

  const rows = db
    .prepare(
      "SELECT " + IDEE_COLUMNS +
        " FROM dao_ideeen i LEFT JOIN profiles p ON p.id = i.user_id" +
        whereSql +
        " ORDER BY " + orderBy + " LIMIT ? OFFSET ?",
    )
    .all(...params, limit, offset);

  const total = db
    .prepare("SELECT COUNT(*) AS n FROM dao_ideeen i" + whereSql)
    .get(...params);

  return {
    ideen: rows.map(mapIdee),
    count: Number(total.n),
    limit,
    offset,
    sort: sortKey,
  };
}

/** Eén idee met tellingen, commentaren en taak. */
function dao_get_idee(args, ctx) {
  const a = args || {};
  const row = getIdee(a.id || a.idee_id);
  if (!row) throw new QueryError("Dit idee bestaat niet.", 404);
  const idee = mapIdee(row);

  const comments = db
    .prepare(
      "SELECT c.*, COALESCE(p.display_name, p.full_name, p.username) AS maker_naam," +
        " (SELECT COUNT(*) FROM dao_comment_votes v WHERE v.comment_id = c.id AND v.richting = 'up') AS up," +
        " (SELECT COUNT(*) FROM dao_comment_votes v WHERE v.comment_id = c.id AND v.richting = 'down') AS down" +
        " FROM dao_comments c LEFT JOIN profiles p ON p.id = c.user_id" +
        " WHERE c.idee_id = ? ORDER BY c.created_at ASC, c.id ASC",
    )
    .all(idee.id)
    .map(mapComment);

  let mijnStem = null;
  if (ctx && ctx.user) {
    const vote = db
      .prepare("SELECT keuze FROM dao_idee_votes WHERE idee_id = ? AND user_id = ?")
      .get(idee.id, ctx.user.id);
    mijnStem = vote ? vote.keuze : null;
  }

  const cast = idee.aantal_voor + idee.aantal_tegen;
  return {
    idee,
    telling: {
      voor: idee.aantal_voor,
      tegen: idee.aantal_tegen,
      onthouden: idee.aantal_onthouden,
      totaal: cast + idee.aantal_onthouden,
      uitgebracht: cast,
      quorum: idee.quorum,
      drempel_pct: idee.drempel_pct,
      pct_voor: cast > 0 ? Math.round((idee.aantal_voor / cast) * 100) : 0,
      quorum_gehaald: cast >= idee.quorum,
    },
    mijn_stem: mijnStem,
    comments,
    taak: mapTaak(getTaak(idee.id)),
  };
}

/** Nieuw idee indienen. */
function dao_create_idee(args, ctx) {
  const a = args || {};
  const input = authorizeDaoCreateIdee(ctx, a);

  const id = crypto.randomUUID();
  const createdAt = now();
  const deadline = input.deadline || new Date(Date.now() + 14 * DAY_MS).toISOString();

  transaction(() => {
    db.prepare(
      "INSERT INTO dao_ideeen (id, user_id, titel, body, status, deadline, quorum," +
        " drempel_pct, created_at, gesloten_op, agent_taak_id, implementatie_url," +
        " aantal_voor, aantal_tegen, aantal_onthouden)" +
        " VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, NULL, NULL, NULL, 0, 0, 0)",
    ).run(
      id,
      ctx.user.id,
      input.titel,
      input.body,
      deadline,
      input.quorum,
      input.drempel_pct,
      createdAt,
    );
    logEvent(id, "idee_geopend", ctx.user.id, {
      titel: input.titel,
      quorum: input.quorum,
      drempel_pct: input.drempel_pct,
      deadline,
    });
  });

  return mapIdee(getIdee(id));
}

/** Stemmen op een idee (1 stem per account; herstemmen vervangt de stem). */
function dao_vote_idee(args, ctx) {
  const a = args || {};
  const ideeId = a.idee_id || a.id;
  const keuze = a.keuze ? String(a.keuze) : "";

  const idee = getIdee(ideeId);
  authorizeDaoVote(ctx, idee, keuze);

  const counts = transaction(() => {
    const existing = db
      .prepare("SELECT id, keuze FROM dao_idee_votes WHERE idee_id = ? AND user_id = ?")
      .get(idee.id, ctx.user.id);

    if (existing) {
      // Herstemmen: de vorige stem wordt vervangen (upsert op de unieke
      // sleutel (idee_id, user_id)).
      db.prepare(
        "UPDATE dao_idee_votes SET keuze = ?, created_at = ? WHERE id = ?",
      ).run(keuze, now(), existing.id);
    } else {
      db.prepare(
        "INSERT INTO dao_idee_votes (id, idee_id, user_id, keuze, created_at) VALUES (?, ?, ?, ?, ?)",
      ).run(crypto.randomUUID(), idee.id, ctx.user.id, keuze, now());
    }

    // De tellers herberekenen in dezelfde transactie als de stem.
    const teller = recountIdee(idee.id);
    logEvent(idee.id, "gestemd", ctx.user.id, { keuze, vorige_keuze: existing ? existing.keuze : null });
    return teller;
  });

  return {
    idee_id: idee.id,
    keuze,
    aantal_voor: counts.voor,
    aantal_tegen: counts.tegen,
    aantal_onthouden: counts.onthouden,
    totaal: counts.voor + counts.tegen + counts.onthouden,
  };
}

/** Een idee stemmen afsluiten: quorum + drempel bepalen de uitkomst. */
function dao_close_stemming(args, ctx) {
  const a = args || {};
  const ideeId = a.idee_id || a.id;
  const idee = getIdee(ideeId);
  if (!idee) throw new QueryError("Dit idee bestaat niet.", 404);

  const telling = countVotes(idee.id);
  const check = authorizeDaoClose(ctx, idee, telling);

  let status;
  let resultaat;
  if (!check.quorumGehaald) {
    // Zonder quorum is er geen uitkomst: de stemming wordt gesloten.
    status = "gesloten";
    resultaat = "geen_quorum";
  } else {
    const pctVoor =
      check.cast > 0 ? Math.round((telling.voor / check.cast) * 100) : 0;
    status = pctVoor >= Number(idee.drempel_pct) ? "doorgangen" : "afgewezen";
    resultaat = status;
  }

  transaction(() => {
    db.prepare("UPDATE dao_ideeen SET status = ?, gesloten_op = ? WHERE id = ?").run(
      status,
      now(),
      idee.id,
    );
    logEvent(idee.id, "stemming_gesloten", ctx.user ? ctx.user.id : null, {
      resultaat,
      voor: telling.voor,
      tegen: telling.tegen,
      onthouden: telling.onthouden,
      quorum: check.quorum,
      drempel_pct: Number(idee.drempel_pct),
      pct_voor:
        check.cast > 0 ? Math.round((telling.voor / check.cast) * 100) : 0,
    });
  });

  return {
    idee_id: idee.id,
    status,
    resultaat,
    telling: {
      voor: telling.voor,
      tegen: telling.tegen,
      onthouden: telling.onthouden,
      uitgebracht: check.cast,
      quorum: check.quorum,
      drempel_pct: Number(idee.drempel_pct),
      pct_voor:
        check.cast > 0 ? Math.round((telling.voor / check.cast) * 100) : 0,
      quorum_gehaald: check.quorumGehaald,
    },
  };
}

/** Commentaar plaatsen (threads via parent_comment_id). */
function dao_create_comment(args, ctx) {
  const a = args || {};
  const ideeId = a.idee_id;
  const idee = getIdee(ideeId);
  if (!idee) throw new QueryError("Dit idee bestaat niet.", 404);

  const parentId = a.parent_comment_id || null;
  const parent = parentId ? getComment(parentId) : null;
  if (parentId && !parent) {
    throw new QueryError("Die reactie bestaat niet.", 404);
  }

  const body = authorizeDaoComment(ctx, idee, parent, a.body);

  const id = crypto.randomUUID();
  transaction(() => {
    db.prepare(
      "INSERT INTO dao_comments (id, idee_id, parent_comment_id, user_id, role, body, created_at)" +
        " VALUES (?, ?, ?, ?, 'gebruiker', ?, ?)",
    ).run(id, idee.id, parent ? parent.id : null, ctx.user.id, body, now());
    logEvent(idee.id, "comment", ctx.user.id, { comment_id: id });
  });

  const row = db
    .prepare(
      "SELECT c.*, COALESCE(p.display_name, p.full_name, p.username) AS maker_naam, 0 AS up, 0 AS down" +
        " FROM dao_comments c LEFT JOIN profiles p ON p.id = c.user_id WHERE c.id = ?",
    )
    .get(id);
  meldingBijDaoReactie(id).catch((err) =>
    console.error("[comotie-api] community-melding mislukt:", err?.message || err),
  );
  return mapComment(row);
}

/** Op een commentaar stemmen (up/down, met toggle). */
function dao_vote_comment(args, ctx) {
  const a = args || {};
  const commentId = a.comment_id || a.id;
  const richting = a.richting ? String(a.richting) : "";

  const comment = getComment(commentId);

  // Tweede keer dezelfde richting trekt de stem in. Dat is opruimen en
  // mag daarom ook zonder bevestigd e-mailadres.
  const bestaande = ctx.user
    ? db
        .prepare(
          "SELECT id, richting FROM dao_comment_votes WHERE comment_id = ? AND user_id = ?",
        )
        .get(comment.id, ctx.user.id)
    : null;
  const intrekken = Boolean(bestaande && bestaande.richting === richting);

  authorizeDaoCommentVote(ctx, comment, richting, { intrekken });

  const result = transaction(() => {
    const existing = bestaande;

    if (existing && existing.richting === richting) {
      // Tweede keer dezelfde richting: de stem intrekken.
      db.prepare("DELETE FROM dao_comment_votes WHERE id = ?").run(existing.id);
    } else if (existing) {
      db.prepare(
        "UPDATE dao_comment_votes SET richting = ?, created_at = ? WHERE id = ?",
      ).run(richting, now(), existing.id);
    } else {
      db.prepare(
        "INSERT INTO dao_comment_votes (id, comment_id, user_id, richting, created_at) VALUES (?, ?, ?, ?, ?)",
      ).run(crypto.randomUUID(), comment.id, ctx.user.id, richting, now());
    }

    const counts = db
      .prepare(
        "SELECT" +
          " (SELECT COUNT(*) FROM dao_comment_votes WHERE comment_id = ? AND richting = 'up') AS up," +
          " (SELECT COUNT(*) FROM dao_comment_votes WHERE comment_id = ? AND richting = 'down') AS down",
      )
      .get(comment.id, comment.id);
    return {
      up: Number(counts.up),
      down: Number(counts.down),
      mijn_richting:
        existing && existing.richting === richting ? null : richting,
    };
  });

  return {
    comment_id: comment.id,
    up: result.up,
    down: result.down,
    mijn_richting: result.mijn_richting,
  };
}

/** Takenlijst. Alleen voor beheerder, agent of de interne service. */
function dao_list_taken(args, ctx) {
  const a = args || {};
  assertDaoBeheerder(ctx);

  const where = [];
  const params = [];
  if (a.status) {
    where.push("status = ?");
    params.push(String(a.status));
  }
  if (a.idee_id) {
    where.push("idee_id = ?");
    params.push(String(a.idee_id));
  }
  const whereSql = where.length ? " WHERE " + where.join(" AND ") : "";
  const limit = clampLimit(a.limit);
  const offset = clampOffset(a.offset);

  const rows = db
    .prepare(
      "SELECT * FROM dao_taken" + whereSql +
        " ORDER BY created_at DESC LIMIT ? OFFSET ?",
    )
    .all(...params, limit, offset);
  const total = db
    .prepare("SELECT COUNT(*) AS n FROM dao_taken" + whereSql)
    .get(...params);

  return {
    taken: rows.map(mapTaak),
    count: Number(total.n),
    limit,
    offset,
  };
}

/** Een taak aanmaken (beheerder, agent of service). */
function dao_create_taak(args, ctx) {
  const a = args || {};
  authorizeDaoTask(ctx, a);

  const idee = getIdee(a.idee_id);
  if (!idee) throw new QueryError("Dit idee bestaat niet.", 404);

  const titel = typeof a.titel === "string" ? a.titel.trim() : "";
  if (!titel) throw new QueryError("Een taak heeft een titel nodig.", 400);
  const omschrijving =
    typeof a.omschrijving === "string" ? a.omschrijving.trim() : null;
  const assignee =
    typeof a.assignee === "string" && a.assignee.trim()
      ? a.assignee.trim()
      : "agent";
  const status = a.status && DAO_TAAK_STATUS.includes(a.status) ? a.status : "open";

  const id = crypto.randomUUID();
  transaction(() => {
    db.prepare(
      "INSERT INTO dao_taken (id, idee_id, titel, omschrijving, status, assignee, created_at, afgerond_op, live_url)" +
        " VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL)",
    ).run(id, idee.id, titel, omschrijving, status, assignee, now());
    db.prepare("UPDATE dao_ideeen SET agent_taak_id = ? WHERE id = ?").run(id, idee.id);
    logEvent(idee.id, "taak_gestart", ctx.user ? ctx.user.id : null, {
      taak_id: id,
      titel,
      assignee,
    });
  });

  const row = db.prepare("SELECT * FROM dao_taken WHERE id = ?").get(id);
  return mapTaak(row);
}

/** Een taak bijwerken: status, live_url, titel (beheerder, agent of service). */
function dao_update_taak(args, ctx) {
  const a = args || {};
  authorizeDaoTask(ctx, a);

  const taakId = a.taak_id || a.id;
  const row = taakId
    ? db.prepare("SELECT * FROM dao_taken WHERE id = ?").get(taakId)
    : null;
  if (!row) throw new QueryError("Deze taak bestaat niet.", 404);

  const updates = [];
  const params = [];
  if (a.status !== undefined && a.status !== null) {
    if (!DAO_TAAK_STATUS.includes(a.status)) {
      throw new QueryError(
        "De status van een taak moet zijn: " + DAO_TAAK_STATUS.join(", ") + ".",
        400,
      );
    }
    updates.push("status = ?");
    params.push(a.status);
  }
  if (a.live_url !== undefined) {
    updates.push("live_url = ?");
    params.push(a.live_url ? String(a.live_url) : null);
  }
  if (a.titel !== undefined) {
    const titel = String(a.titel).trim();
    if (!titel) throw new QueryError("Een taak heeft een titel nodig.", 400);
    updates.push("titel = ?");
    params.push(titel);
  }
  if (a.omschrijving !== undefined) {
    updates.push("omschrijving = ?");
    params.push(a.omschrijving ? String(a.omschrijving) : null);
  }
  if (a.assignee !== undefined) {
    updates.push("assignee = ?");
    params.push(String(a.assignee || "agent"));
  }
  if (!updates.length) {
    throw new QueryError("Geen velden om bij te werken.", 400);
  }

  const afgerond = a.status === "klaar";
  if (afgerond) {
    updates.push("afgerond_op = ?");
    params.push(now());
  }

  transaction(() => {
    db.prepare("UPDATE dao_taken SET " + updates.join(", ") + " WHERE id = ?").run(
      ...params,
      row.id,
    );

    // Een afgeronde taak met een live-link maakt het idee geimplementeerd.
    if (row.idee_id) {
      const liveUrl =
        a.live_url !== undefined ? a.live_url : row.live_url;
      if (afgerond && liveUrl) {
        db.prepare(
          "UPDATE dao_ideeen SET implementatie_url = ?, status = 'geimplementeerd' WHERE id = ?",
        ).run(String(liveUrl), row.idee_id);
      }
      if (afgerond) {
        logEvent(row.idee_id, "taak_afgerond", ctx.user ? ctx.user.id : null, {
          taak_id: row.id,
          live_url: liveUrl || null,
        });
      } else {
        logEvent(row.idee_id, "taak_gestart", ctx.user ? ctx.user.id : null, {
          taak_id: row.id,
          status: a.status || row.status,
        });
      }
    }
  });

  const updated = db.prepare("SELECT * FROM dao_taken WHERE id = ?").get(row.id);
  return mapTaak(updated);
}

/** Overzicht voor de DAO-pagina. */
function dao_stats() {
  const perStatus = {};
  for (const status of ["open", "gesloten", "doorgangen", "afgewezen", "geimplementeerd"]) {
    perStatus[status] = 0;
  }
  const statusRows = db
    .prepare("SELECT status, COUNT(*) AS n FROM dao_ideeen GROUP BY status")
    .all();
  for (const row of statusRows) {
    perStatus[row.status] = Number(row.n);
  }
  const totaalIdeen = Object.values(perStatus).reduce((a, b) => a + b, 0);

  const perKeuze = { voor: 0, tegen: 0, onthouden: 0 };
  const stemRows = db
    .prepare("SELECT keuze, COUNT(*) AS n FROM dao_idee_votes GROUP BY keuze")
    .all();
  for (const row of stemRows) {
    if (perKeuze[row.keuze] === undefined) continue;
    perKeuze[row.keuze] = Number(row.n);
  }

  const perTaakStatus = {};
  for (const status of DAO_TAAK_STATUS) perTaakStatus[status] = 0;
  const taakRows = db
    .prepare("SELECT status, COUNT(*) AS n FROM dao_taken GROUP BY status")
    .all();
  for (const row of taakRows) {
    perTaakStatus[row.status] = Number(row.n);
  }

  const comments = db.prepare("SELECT COUNT(*) AS n FROM dao_comments").get();

  return {
    ideen: {
      totaal: totaalIdeen,
      per_status: perStatus,
    },
    stemmen: {
      totaal: perKeuze.voor + perKeuze.tegen + perKeuze.onthouden,
      per_keuze: perKeuze,
    },
    taken: {
      totaal: Object.values(perTaakStatus).reduce((a, b) => a + b, 0),
      per_status: perTaakStatus,
    },
    comments: { totaal: Number(comments.n) },
  };
}

const RPC = {
  dao_list_ideeen,
  dao_get_idee,
  dao_create_idee,
  dao_vote_idee,
  dao_close_stemming,
  dao_create_comment,
  dao_vote_comment,
  dao_list_taken,
  dao_create_taak,
  dao_update_taak,
  dao_stats,
};

/** Voer een dao_*-rpc uit. */
export function handleDaoRpc(name, args, ctx) {
  const fn = RPC[name];
  if (!fn) throw new QueryError("Onbekende rpc: " + name, 404);
  return fn(args || {}, ctx || {});
}

/**
 * Interne service-route: de agent en de beheerder schrijven taken en
 * beheerder-comments zonder gebruikers-token.
 */
export function handleDaoService(action, body, ctx) {
  const a = body || {};
  if (action === "comment") {
    const idee = getIdee(a.idee_id);
    if (!idee) throw new QueryError("Dit idee bestaat niet.", 404);
    const parentId = a.parent_comment_id || null;
    const parent = parentId ? getComment(parentId) : null;
    if (parentId && !parent) {
      throw new QueryError("Die reactie bestaat niet.", 404);
    }
    const role = a.role === "beheerder" ? "beheerder" : "agent";
    const text = typeof a.body === "string" ? a.body.trim() : "";
    if (!text) throw new QueryError("Een commentaar kan niet leeg zijn.", 400);

    const id = crypto.randomUUID();
    transaction(() => {
      db.prepare(
        "INSERT INTO dao_comments (id, idee_id, parent_comment_id, user_id, role, body, created_at)" +
          " VALUES (?, ?, ?, NULL, ?, ?, ?)",
      ).run(id, idee.id, parent ? parent.id : null, role, text, now());
      logEvent(idee.id, "comment", null, { comment_id: id, role });
    });

    const row = db
      .prepare(
        "SELECT c.*, NULL AS maker_naam, 0 AS up, 0 AS down FROM dao_comments c WHERE c.id = ?",
      )
      .get(id);
    meldingBijDaoReactie(id).catch((err) =>
      console.error("[comotie-api] community-melding mislukt:", err?.message || err),
    );
    return mapComment(row);
  }

  if (action === "taak") {
    return dao_create_taak(a, ctx);
  }

  if (action === "taak-update") {
    return dao_update_taak(a, ctx);
  }

  if (action === "idee-status") {
    // De agent meldt de uitkomst van een idee terug (bijv. geimplementeerd).
    const idee = getIdee(a.idee_id);
    if (!idee) throw new QueryError("Dit idee bestaat niet.", 404);
    const status = String(a.status || "");
    const toegestaan = ["doorgangen", "afgewezen", "geimplementeerd", "gesloten"];
    if (!toegestaan.includes(status)) {
      throw new QueryError("Onbekende status: " + status, 400);
    }
    transaction(() => {
      db.prepare("UPDATE dao_ideeen SET status = ?, gesloten_op = ? WHERE id = ?").run(
        status,
        now(),
        idee.id,
      );
      logEvent(idee.id, "stemming_gesloten", null, { status });
    });
    return mapIdee(getIdee(idee.id));
  }

  throw new QueryError("Onbekende service-actie: " + action, 404);
}
