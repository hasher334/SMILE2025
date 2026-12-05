/**
 * Minimal Supabase/PostgREST client using the service role key. SERVER-SIDE ONLY.
 * Written against fetch so it runs on any Node host and can be tested without a database.
 * Errors carry the HTTP status only, never the response body or the key.
 */

export interface SupabaseConfig {
  url: string;
  serviceKey: string;
}

type FetchFn = typeof fetch;
const TIMEOUT_MS = 10_000;

export class SupabaseError extends Error {
  readonly status: number;
  constructor(operation: string, table: string, status: number) {
    super(`supabase ${operation} on ${table} responded ${status}`);
    this.name = "SupabaseError";
    this.status = status;
  }
}

/** bytea values travel as PostgreSQL hex text: \x followed by hex digits. */
export function toBytea(bytes: Buffer): string {
  return `\\x${bytes.toString("hex")}`;
}

export function fromBytea(value: unknown): Buffer {
  if (typeof value !== "string" || !value.startsWith("\\x")) throw new Error("unexpected bytea encoding");
  return Buffer.from(value.slice(2), "hex");
}

export class SupabaseRest {
  private readonly base: string;

  constructor(
    private readonly cfg: SupabaseConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    this.base = cfg.url.replace(/\/+$/, "");
  }

  private headers(prefer?: string): Record<string, string> {
    const headers: Record<string, string> = {
      apikey: this.cfg.serviceKey,
      authorization: `Bearer ${this.cfg.serviceKey}`,
      accept: "application/json",
    };
    if (prefer) headers.prefer = prefer;
    return headers;
  }

  private endpoint(table: string, params: Record<string, string>): string {
    const url = new URL(`${this.base}/rest/v1/${table}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    return url.toString();
  }

  /** filters use PostgREST syntax, e.g. { claim_key: "eq.abc" }. */
  async select<T>(
    table: string,
    filters: Record<string, string>,
    opts: { select?: string; limit?: number } = {},
  ): Promise<T[]> {
    const params: Record<string, string> = { ...filters, select: opts.select ?? "*" };
    if (opts.limit !== undefined) params.limit = String(opts.limit);
    const res = await this.fetchImpl(this.endpoint(table, params), {
      method: "GET",
      headers: this.headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new SupabaseError("select", table, res.status);
    return (await res.json()) as T[];
  }

  async upsert(table: string, row: Record<string, unknown>, onConflict: string): Promise<void> {
    const res = await this.fetchImpl(this.endpoint(table, { on_conflict: onConflict }), {
      method: "POST",
      headers: { ...this.headers("resolution=merge-duplicates,return=minimal"), "content-type": "application/json" },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new SupabaseError("upsert", table, res.status);
  }

  async insert(table: string, row: Record<string, unknown>): Promise<void> {
    const res = await this.fetchImpl(this.endpoint(table, {}), {
      method: "POST",
      headers: { ...this.headers("return=minimal"), "content-type": "application/json" },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new SupabaseError("insert", table, res.status);
  }

  async remove(table: string, filters: Record<string, string>): Promise<void> {
    const res = await this.fetchImpl(this.endpoint(table, filters), {
      method: "DELETE",
      headers: this.headers("return=minimal"),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new SupabaseError("delete", table, res.status);
  }
}
