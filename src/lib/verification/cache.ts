import type { Assessment } from "./types";

/**
 * Level 1 - instant recognition store.
 *
 * Only complete, definitive or insufficient-evidence results are cached. Pending results are
 * never stored, so a temporary outage cannot leave a permanent "verification in progress".
 * This in-memory store is for the proof of concept. The production store is the Postgres
 * `claims` table in supabase/migrations/0001_init.sql (pgvector for semantic near-matches).
 */

export const METHODOLOGY_VERSION = "2026-12-01.1";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_TTL_MS = 30 * DAY_MS;
const TIME_SENSITIVE_TTL_MS = 1 * DAY_MS;
const TIME_SENSITIVE = /\b(today|tonight|this (week|month|year)|currently|right now|latest|just|yesterday)\b/i;

export function ttlForClaim(text: string): number {
  return TIME_SENSITIVE.test(text) ? TIME_SENSITIVE_TTL_MS : DEFAULT_TTL_MS;
}

export interface CachedRecord {
  assessment: Assessment;
  storedAt: string;
  expiresAt: string;
}

export interface ClaimStore {
  get(key: string): Promise<CachedRecord | null>;
  put(key: string, record: CachedRecord): Promise<void>;
}

export class MemoryClaimStore implements ClaimStore {
  private readonly records = new Map<string, CachedRecord>();

  async get(key: string): Promise<CachedRecord | null> {
    return this.records.get(key) ?? null;
  }

  async put(key: string, record: CachedRecord): Promise<void> {
    this.records.set(key, record);
  }

  get size(): number {
    return this.records.size;
  }
}

/** A record is usable only if it is unexpired AND was produced by the current methodology. */
export function isUsable(record: CachedRecord, now: Date): boolean {
  return (
    record.assessment.methodologyVersion === METHODOLOGY_VERSION &&
    new Date(record.expiresAt).getTime() > now.getTime() &&
    record.assessment.status === "complete"
  );
}
