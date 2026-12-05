import { fromBytea, toBytea, type SupabaseRest } from "./supabase-rest";

/**
 * Connected Instagram accounts. The access token is stored encrypted (see crypto.ts); this
 * module never sees it in plaintext.
 */

export interface StoredConnection {
  igUserId: string;
  username: string;
  accountType: string;
  encryptedToken: Buffer;
  tokenIssuedAt: string;
  tokenExpiresAt: string;
  scopes: string[];
}

export interface ConnectionStore {
  upsert(connection: StoredConnection): Promise<void>;
  get(igUserId: string): Promise<StoredConnection | null>;
  delete(igUserId: string): Promise<void>;
}

function copy(c: StoredConnection): StoredConnection {
  return { ...c, encryptedToken: Buffer.from(c.encryptedToken), scopes: [...c.scopes] };
}

/** Development and tests only. Connections are lost on restart. */
export class MemoryConnectionStore implements ConnectionStore {
  private readonly rows = new Map<string, StoredConnection>();

  async upsert(connection: StoredConnection): Promise<void> {
    this.rows.set(connection.igUserId, copy(connection));
  }

  async get(igUserId: string): Promise<StoredConnection | null> {
    const row = this.rows.get(igUserId);
    return row ? copy(row) : null;
  }

  async delete(igUserId: string): Promise<void> {
    this.rows.delete(igUserId);
  }
}

interface ConnectionRow {
  ig_user_id: string;
  username: string;
  account_type: string;
  encrypted_token: unknown;
  token_issued_at: string;
  token_expires_at: string;
  scopes: string[] | null;
}

export class SupabaseConnectionStore implements ConnectionStore {
  constructor(private readonly db: SupabaseRest) {}

  async upsert(c: StoredConnection): Promise<void> {
    await this.db.upsert(
      "instagram_connections",
      {
        ig_user_id: c.igUserId,
        username: c.username,
        account_type: c.accountType,
        encrypted_token: toBytea(c.encryptedToken),
        token_issued_at: c.tokenIssuedAt,
        token_expires_at: c.tokenExpiresAt,
        scopes: c.scopes,
        updated_at: new Date().toISOString(),
      },
      "ig_user_id",
    );
  }

  async get(igUserId: string): Promise<StoredConnection | null> {
    const rows = await this.db.select<ConnectionRow>(
      "instagram_connections",
      { ig_user_id: `eq.${igUserId}` },
      { limit: 1 },
    );
    const row = rows[0];
    if (!row) return null;
    return {
      igUserId: row.ig_user_id,
      username: row.username,
      accountType: row.account_type,
      encryptedToken: fromBytea(row.encrypted_token),
      tokenIssuedAt: row.token_issued_at,
      tokenExpiresAt: row.token_expires_at,
      scopes: row.scopes ?? [],
    };
  }

  async delete(igUserId: string): Promise<void> {
    await this.db.remove("instagram_connections", { ig_user_id: `eq.${igUserId}` });
  }
}
