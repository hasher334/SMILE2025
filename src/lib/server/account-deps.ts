import { keyFromEnv } from "./crypto";
import type { AccountDeps } from "./account";
import { storesFromEnv } from "./stores";

/**
 * Account dependencies from the environment. Throws when the token key is missing, or when
 * production has no Supabase, so routes can answer 503 instead of storing data in memory.
 */
export function accountDeps(env: NodeJS.ProcessEnv = process.env): AccountDeps {
  const stores = storesFromEnv(env);
  if (env.NODE_ENV === "production" && !stores.supabaseConfigured) {
    throw new Error("Supabase is required for accounts in production");
  }
  return { connections: stores.connections, sessions: stores.sessions, key: keyFromEnv(env) };
}
