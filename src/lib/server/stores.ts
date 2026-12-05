import type { ClaimStore } from "@/lib/verification/cache";
import { MemoryClaimStore } from "@/lib/verification/cache";
import { SupabaseClaimStore } from "@/lib/verification/supabase-claim-store";
import { MemoryConnectionStore, SupabaseConnectionStore, type ConnectionStore } from "./connections";
import { MemorySessionStore, SupabaseSessionStore, type SessionStore } from "./sessions";
import { SupabaseRest } from "./supabase-rest";

/**
 * Chooses persistent Supabase stores when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set,
 * and in-memory stores otherwise. Account routes refuse to run on memory stores in production.
 */

export interface Stores {
  claims: ClaimStore;
  connections: ConnectionStore;
  sessions: SessionStore;
  supabaseConfigured: boolean;
}

let cached: Stores | null = null;

export function storesFromEnv(env: NodeJS.ProcessEnv = process.env): Stores {
  if (cached) return cached;
  const url = env.SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    const db = new SupabaseRest({ url, serviceKey });
    cached = {
      claims: new SupabaseClaimStore(db),
      connections: new SupabaseConnectionStore(db),
      sessions: new SupabaseSessionStore(db),
      supabaseConfigured: true,
    };
  } else {
    cached = {
      claims: new MemoryClaimStore(),
      connections: new MemoryConnectionStore(),
      sessions: new MemorySessionStore(),
      supabaseConfigured: false,
    };
  }
  return cached;
}
