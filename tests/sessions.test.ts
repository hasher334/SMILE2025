import { describe, expect, it } from "vitest";
import {
  createSession,
  hashSessionToken,
  MemorySessionStore,
  newSessionToken,
  resolveSession,
  SESSION_TTL_MS,
} from "@/lib/server/sessions";

const NOW = new Date("2026-12-05T10:00:00Z");

describe("session tokens", () => {
  it("are random, URL-safe and long enough to resist guessing", () => {
    const a = newSessionToken();
    const b = newSessionToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("hash deterministically to 64 hex characters that differ from the token", () => {
    const token = newSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });

  it("are stored as a hash only", async () => {
    const store = new MemorySessionStore();
    const { token, expiresAt } = await createSession(store, "1001", NOW);

    expect(await store.find(token)).toBeNull();
    const row = await store.find(hashSessionToken(token));
    expect(row?.igUserId).toBe("1001");
    expect(JSON.stringify(row)).not.toContain(token);
    expect(Date.parse(expiresAt) - NOW.getTime()).toBe(SESSION_TTL_MS);
  });

  it("resolve to the account before expiry", async () => {
    const store = new MemorySessionStore();
    const { token } = await createSession(store, "1001", NOW);
    expect(await resolveSession(store, token, new Date(NOW.getTime() + DAY_MS))).toBe("1001");
  });

  it("are rejected at expiry and the row is removed", async () => {
    const store = new MemorySessionStore();
    const { token } = await createSession(store, "1001", NOW);
    const after = new Date(NOW.getTime() + SESSION_TTL_MS);

    expect(await resolveSession(store, token, after)).toBeNull();
    expect(store.size).toBe(0);
  });

  it("malformed cookie values are rejected before any lookup", async () => {
    const store = new MemorySessionStore();
    await createSession(store, "1001", NOW);
    expect(await resolveSession(store, "short", NOW)).toBeNull();
    expect(await resolveSession(store, "x".repeat(200), NOW)).toBeNull();
    expect(store.size).toBe(1);
  });

  it("can be removed for one account without touching others", async () => {
    const store = new MemorySessionStore();
    await createSession(store, "1001", NOW);
    await createSession(store, "1001", NOW);
    const keep = await createSession(store, "2002", NOW);

    await store.deleteForUser("1001");
    expect(store.size).toBe(1);
    expect(await resolveSession(store, keep.token, NOW)).toBe("2002");
  });
});

const DAY_MS = 24 * 60 * 60 * 1000;
