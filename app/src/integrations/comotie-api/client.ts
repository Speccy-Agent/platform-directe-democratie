// Drop-in vervanger voor de Supabase-client.
//
// De app-data (moties, stemmen, reacties, profielen, bestanden) draait
// sinds de migratie op onze eigen ComMotie-API in plaats van Supabase.
// Accounts blijven bij Supabase Auth, dus het inloggedrag verandert niet.
//
// Deze adapter houdt dezelfde fluente API-overeenkomst als supabase-js,
// zodat alle bestaande aanroepen ongewijzigd blijven werken.

import { auth as localAuth } from "@/integrations/comotie-auth/client";
import { API_BASE, API_FUNCTIONS_BASE } from "@/integrations/comotie-api/base";

export { API_BASE };

export interface QueryError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
  /** HTTP-status van het mislukte verzoek (403, 409, ...). */
  status?: number;
}

export interface QueryResponse<T = any> {
  data: T | null;
  error: QueryError | null;
  count?: number | null;
}

type FilterOp =
  | "eq" | "neq" | "gt" | "gte" | "lt" | "lte"
  | "like" | "ilike" | "in" | "is" | "not";

interface Filter {
  op: FilterOp | "or" | "and";
  col?: string;
  val?: unknown;
  filters?: Filter[];
}

interface Order {
  col: string;
  asc: boolean;
}

async function authHeaders(): Promise<Record<string, string>> {
  // De sessie zit in een httpOnly-cookie; die reist automatisch mee.
  // Een Bearer-token is niet meer nodig.
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  return headers;
}

/**
 * Haalt de foutmelding uit een API-antwoord.
 *
 * De API kan twee vormen teruggeven:
 *  - {"error": "tekst"}                          -> serverfout
 *  - {"data": null, "error": {"message": "..."}} -> geweigerde write (403)
 *
 * In beide gevallen moet error.message een string zijn, anders breekt de
 * tekstuele weergave in de UI (bijv. toast) met "[object Object]".
 */
export function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;

  const body = payload as Record<string, unknown>;
  const raw = body.error;

  if (typeof raw === "string" && raw.trim()) return raw.trim();

  if (raw && typeof raw === "object") {
    const nested = (raw as Record<string, unknown>).message;
    if (typeof nested === "string" && nested.trim()) return nested.trim();
  }

  if (typeof body.message === "string" && body.message.trim()) {
    return body.message.trim();
  }

  return fallback;
}

function buildError(payload: unknown, res: Response, fallback: string): QueryError {
  return {
    message: extractErrorMessage(payload, fallback),
    code: String(res.status),
    status: res.status,
  };
}

async function postQuery(table: string, spec: unknown): Promise<any> {
  const res = await fetch(API_BASE + "/q/" + table, {
    method: "POST",
    headers: await authHeaders(),
    credentials: "include",
    body: JSON.stringify(spec),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      data: null,
      error: buildError(payload, res, "Verzoek mislukt (" + res.status + ")"),
      count: null,
    };
  }
  return payload;
}

class QueryBuilder implements PromiseLike<QueryResponse> {
  private table: string;
  private filters: Filter[] = [];
  private orderBy: Order[] = [];
  private selectCols: string[] | undefined;
  private countMode: string | undefined;
  private headOnly = false;
  private singleMode: "single" | "maybeSingle" | undefined;
  private limitValue: number | undefined;
  private offsetValue: number | undefined;
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: any = undefined;
  private conflict: string | undefined;

  constructor(table: string) {
    this.table = table;
  }

  // ------------------------------------------------------------ select
  //
  // Let op: in supabase-js betekent `.insert(...).select()` dat je de
  // betrokken rijen terug wilt zien, NIET dat er een aparte select
  // volgt. Daarom blijft een lopende schrijfactie hier staan; alleen op
  // een verse builder (op === "select") wordt de operatie een select.
  // Anders zou een reactie of handtekening stilletjes verdwijnen: de
  // server zou alleen een select uitvoeren en de UI zou wél succes
  // melden.
  select(cols: string = "*", opts?: { count?: string; head?: boolean }) {
    const isWrite = this.op === "insert" || this.op === "upsert" || this.op === "update";
    if (!isWrite) {
      this.op = "select";
      this.selectCols = cols === "*" ? ["*"] : cols.split(",").map((c) => c.trim());
      if (opts?.count) this.countMode = opts.count;
      if (opts?.head) this.headOnly = true;
    } else {
      // De server geeft bij een schrijfactie de betrokken rijen terug.
      this.selectCols = cols === "*" ? ["*"] : cols.split(",").map((c) => c.trim());
    }
    return this;
  }

  // ------------------------------------------------------------ schrijven
  insert(values: any) {
    this.op = "insert";
    this.payload = values;
    return this;
  }

  upsert(values: any, opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = values;
    this.conflict = opts?.onConflict;
    return this;
  }

  update(values: any) {
    this.op = "update";
    this.payload = values;
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  // ------------------------------------------------------------ filters
  private add(op: FilterOp, col: string, val?: unknown) {
    this.filters.push({ op, col, val });
    return this;
  }
  eq(col: string, val: unknown) { return this.add("eq", col, val); }
  neq(col: string, val: unknown) { return this.add("neq", col, val); }
  gt(col: string, val: unknown) { return this.add("gt", col, val); }
  gte(col: string, val: unknown) { return this.add("gte", col, val); }
  lt(col: string, val: unknown) { return this.add("lt", col, val); }
  lte(col: string, val: unknown) { return this.add("lte", col, val); }
  like(col: string, val: unknown) { return this.add("like", col, val); }
  ilike(col: string, val: unknown) { return this.add("ilike", col, val); }
  in(col: string, vals: unknown[]) { return this.add("in", col, vals); }
  is(col: string, val: unknown) { return this.add("is", col, val); }
  not(col: string, val: unknown) { return this.add("not", col, val); }

  or(filters: Filter[]) {
    this.filters.push({ op: "or", filters });
    return this;
  }

  // ------------------------------------------------------------ orden/pagina
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy.push({ col, asc: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.limitValue = n;
    return this;
  }

  range(from: number, to: number) {
    this.offsetValue = from;
    this.limitValue = Math.max(0, to - from + 1);
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  // ------------------------------------------------------------ uitvoeren
  private buildSpec() {
    const spec: Record<string, unknown> = {
      op: this.op,
      filters: this.filters,
    };
    if (this.op === "select") {
      spec.select = this.selectCols ?? ["*"];
      if (this.countMode) spec.count = this.countMode;
      if (this.orderBy.length) spec.order = this.orderBy;
      if (this.limitValue !== undefined) spec.limit = this.limitValue;
      if (this.offsetValue !== undefined) spec.offset = this.offsetValue;
    } else if (this.payload !== undefined) {
      spec.data = this.payload;
      if (this.conflict) spec.conflict = this.conflict;
    }
    return spec;
  }

  private async execute(): Promise<QueryResponse> {
    const res = await postQuery(this.table, this.buildSpec());
    if (res.error) {
      return { data: null, error: res.error, count: res.count ?? null };
    }

    if (this.op === "select") {
      if (this.headOnly) {
        return { data: null, error: null, count: res.count ?? null };
      }
      const rows: any[] = Array.isArray(res.data) ? res.data : [];
      if (this.singleMode === "single") {
        if (rows.length !== 1) {
          return {
            data: null,
            error: {
              message: "JSON object requested, multiple (or no) rows returned",
            },
            count: res.count ?? null,
          };
        }
        return { data: rows[0], error: null, count: res.count ?? null };
      }
      if (this.singleMode === "maybeSingle") {
        if (rows.length > 1) {
          return {
            data: null,
            error: {
              message: "JSON object requested, multiple rows returned",
            },
            count: res.count ?? null,
          };
        }
        return { data: rows[0] ?? null, error: null, count: res.count ?? null };
      }
      return { data: rows, error: null, count: res.count ?? null };
    }

    if (this.op === "insert" || this.op === "upsert") {
      return { data: res.data ?? [], error: null, count: res.count ?? null };
    }
    // update / delete: supabase-js geeft hier een lege lijst terug
    return { data: [], error: null, count: res.count ?? null };
  }

  then<TResult1 = QueryResponse, TResult2 = never>(
    onfulfilled?: ((value: QueryResponse) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

// ------------------------------------------------------------ storage
function storageBucket(bucket: string) {
  return {
    async upload(path: string, file: Blob | File, opts?: { upsert?: boolean }) {
      const form = new FormData();
      const fileName = (file as File).name || path.split("/").pop() || "upload";
      form.append("file", file, fileName);
      form.append("path", path);

      const headers: Record<string, string> = {};
      // De sessie zit in de cookie; die gaat automatisch mee.

      const res = await fetch(API_BASE + "/storage/" + bucket, {
        method: "POST",
        headers,
        credentials: "include",
        body: form,
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          data: null,
          error: buildError(payload, res, "Upload mislukt"),
        };
      }
      return { data: { path: payload.path, key: payload.key }, error: null };
    },

    getPublicUrl(path: string) {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const prefix = API_BASE.startsWith("http")
        ? ""
        : origin;
      return {
        data: {
          publicUrl: prefix + API_BASE + "/storage/" + bucket + "/" + path,
        },
        error: null,
      };
    },

    async remove(paths: string[]) {
      const list = Array.isArray(paths) ? paths : [paths];
      for (const p of list) {
        await fetch(API_BASE + "/storage/" + bucket + "/" + p, {
          method: "DELETE",
          headers: await authHeaders(),
        }).catch(() => undefined);
      }
      return { data: list, error: null };
    },
  };
}

// ------------------------------------------------------------ realtime
//
// Er is geen externe realtime-kanaal meer. De aanroepers blijven
// bestaan, maar het kanaal doet niets; de onderdelen die live updates
// wilden hebben, pollen nu de eigen API.
function createNoopChannel(name: string) {
  const handlers: Array<(payload: any) => void> = [];
  return {
    name,
    on(_event: string, _filter: unknown, callback: (payload: any) => void) {
      handlers.push(callback);
      return this;
    },
    subscribe() {
      return this;
    },
    unsubscribe() {
      handlers.length = 0;
      return this;
    },
    removeChannel() {
      handlers.length = 0;
      return this;
    },
  };
}

// ------------------------------------------------------------ rpc
async function rpc(name: string, args?: Record<string, unknown>) {
  const res = await fetch(API_BASE + "/rpc/" + name, {
    method: "POST",
    headers: await authHeaders(),
    credentials: "include",
    body: JSON.stringify(args ?? {}),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { data: null, error: buildError(payload, res, "RPC mislukt") };
  }
  return { data: payload.data ?? null, error: null };
}

/**
 * De ComMotie-client. Gebruik 'import { supabase } from
 * "@/integrations/comotie-api/client"' in plaats van de Supabase-client.
 */
export const supabase = {
  from(table: string) {
    return new QueryBuilder(table) as any;
  },
  rpc,
  storage: {
    from(bucket: string) {
      return storageBucket(bucket) as any;
    },
  },
  // Realtime-kanalen bestaan niet meer: alle data draait op de eigen
  // API, dus er is geen externe database om naar te luisteren. De
  // onderdelen die live updates wilden hebben, pollen nu de eigen API.
  channel: (name: string, opts?: any) => createNoopChannel(name),
  removeChannel: (ch: any) => ch,
  // Auth draait op de eigen server: de sessie zit in een httpOnly-cookie.
  auth: localAuth,
  // Functies die naar de motions-tabel keken draaien nu in onze eigen API.
  // De overige edge functions blijven bij Supabase.
  functions: {
    invoke: async (name: string, opts?: { body?: unknown }) => {
      const ownRoutes: Record<string, string> = {
        "simplify-motion-text": "/simplify-motion-text",
        "simplify-gemeente-motion-text": "/simplify-gemeente-motion-text",
        "generate-burgerinitiatief-pdf": "/burgerinitiatief-pdf",
      };
      const route = ownRoutes[name];
      if (!route) {
        // Alle eigen functies draaien op onze API; er zijn geen
        // edge functions meer bij een externe partij.
        return {
          data: null,
          error: { message: "Onbekende functie: " + name },
        } as any;
      }
      try {
        const res = await fetch(API_FUNCTIONS_BASE + route, {
          method: "POST",
          headers: await authHeaders(),
          credentials: "include",
          body: JSON.stringify((opts && opts.body) || {}),
        });
        const text = await res.text();
        if (!res.ok) {
          let message = "Fout bij het aanroepen van " + name;
          try {
            const parsed = JSON.parse(text);
            message = extractErrorMessage(parsed, message);
          } catch {
            /* geen json, neem de ruwe tekst */
          }
          return {
            data: null,
            error: { message, code: String(res.status), status: res.status, context: { body: text } },
          };
        }
        if (name === "generate-burgerinitiatief-pdf") {
          return { data: text, error: null };
        }
        try {
          return { data: JSON.parse(text), error: null };
        } catch {
          return { data: null, error: { message: "Onleesbaar antwoord van de API" } };
        }
      } catch (err) {
        return {
          data: null,
          error: { message: err instanceof Error ? err.message : String(err) },
        };
      }
    },
  },
};

export default supabase;
