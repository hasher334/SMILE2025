import { createHash, randomBytes } from "node:crypto";
import type { SupabaseRest } from "./supabase-rest";

/**
 * Sign-in sessions. The cookie holds a random token. The database holds only its SHA-256 hash, so a
 * leaked table cannot be replayed as cookies.
 */

export const SESSION_COOKIE = "verifeye_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SessionRecord {
  tokenHash: string;
  igUserId: string;
  createdAt: string;
  expiresAt: string;
}

export interface SessionStore {
  insert(record: SessionRecord): Promise<void>;
  find(tokenHash: string): Promise<SessionRecord | null>;
  deleteByHash(tokenHash: string): Promise<void>;
  deleteForUser(igUserId: string): Promise<void>;
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{40,64}$/;

export async function createSession(
  store: SessionStore,
  igUserId: string,
  now: Date,
): Promise<{ token: string; expiresAt: string }> {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  await store.insert({
    tokenHash: hashSessionToken(token),
    igUserId,
    createdAt: now.toISOString(),
    expiresAt,
  });
  return { token, expiresAt };
}

/** Returns the Instagram user id for a valid, unexpired session, or null. Expired rows are removed. */
export async function resolveSession(store: SessionStore, token: string, now: Date): Promise<string | null> {
  if (!TOKEN_SHAPE.test(token)) return null;
  const record = await store.find(hashSessionToken(token));
  if (!record) return null;
  if (Date.parse(record.expiresAt) <= now.getTime()) {
    await store.deleteByHash(record.tokenHash);
    return null;
  }
  return record.igUserId;
}

export class MemorySessionStore implements SessionStore {
  private readonly rows = new Map<string, SessionRecord>();

  async insert(record: SessionRecord): Promise<void> {
    this.rows.set(record.tokenHash, { ...record });
  }

  async find(tokenHash: string): Promise<SessionRecord | null> {
    const row = this.rows.get(tokenHash);
    return row ? { ...row } : null;
  }

  async deleteByHash(tokenHash: string): Promise<void> {
    this.rows.delete(tokenHash);
  }

  async deleteForUser(igUserId: string): Promise<void> {
    for (const [hash, row] of this.rows) {
      if (row.igUserId === igUserId) this.rows.delete(hash);
    }
  }

  get size(): number {
    return this.rows.size;
  }
}

interface SessionRow {
  token_hash: string;
  ig_user_id: string;
  created_at: string;
  expires_at: string;
}

export class SupabaseSessionStore implements SessionStore {
  constructor(private readonly db: SupabaseRest) {}

  async insert(r: SessionRecord): Promise<void> {
    await this.db.insert("sessions", {
      token_hash: r.tokenHash,
      ig_user_id: r.igUserId,
      created_at: r.createdAt,
      expires_at: r.expiresAt,
    });
  }

  async find(tokenHash: string): Promise<SessionRecord | null> {
    const rows = await this.db.select<SessionRow>("sessions", { token_hash: `eq.${tokenHash}` }, { limit: 1 });
    const row = rows[0];
    if (!row) return null;
    return {
      tokenHash: row.token_hash,
      igUserId: row.ig_user_id,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    };
  }

  async deleteByHash(tokenHash: string): Promise<void> {
    await this.db.remove("sessions", { token_hash: `eq.${tokenHash}` });
  }

  async deleteForUser(igUserId: string): Promise<void> {
    await this.db.remove("sessions", { ig_user_id: `eq.${igUserId}` });
  }
}
