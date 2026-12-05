import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptSecret, encryptSecret } from "@/lib/server/crypto";
import { MemoryConnectionStore } from "@/lib/server/connections";
import {
  connectInstagramAccount,
  deleteAccount,
  getAccessToken,
  resolveAccount,
  type AccountDeps,
} from "@/lib/server/account";
import { MemorySessionStore, SESSION_TTL_MS } from "@/lib/server/sessions";
import { json, makeFetch } from "./helpers/fake-fetch";

const DAY = 24 * 60 * 60 * 1000;
const REDIRECT = "https://verifeye.example/api/instagram/callback";
const SHORT = "SHORT-TOKEN-abc";
const LONG = "LONG-TOKEN-xyz-12345";
const START = new Date("2026-12-05T10:00:00Z");

function instagram(accountType = "BUSINESS") {
  return makeFetch((req) => {
    if (req.url.host === "api.instagram.com") return json({ access_token: SHORT, user_id: 1001 });
    if (req.url.pathname === "/access_token") return json({ access_token: LONG, expires_in: 5184000 });
    if (req.url.pathname === "/me") {
      return json({ user_id: "1001", username: "lakeside.studio", account_type: accountType });
    }
    return json({ error: "unexpected" }, 404);
  });
}

function setup(fetchImpl: typeof fetch) {
  const clock = { now: START };
  const sessions = new MemorySessionStore();
  const connections = new MemoryConnectionStore();
  const key = randomBytes(32);
  const deps: AccountDeps = { connections, sessions, key, fetchImpl, now: () => clock.now };
  return { deps, clock, sessions, connections, key };
}

const SIGN_IN = {
  code: "CODE#_",
  clientId: "app",
  clientSecret: "app-secret",
  redirectUri: REDIRECT,
  includeMessaging: false,
};

describe("connecting a professional account", () => {
  it("stores the token encrypted and never in plaintext", async () => {
    const ig = instagram();
    const { deps, connections } = setup(ig.fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);

    expect(out.ok).toBe(true);
    const stored = await connections.get("1001");
    expect(stored).not.toBeNull();
    expect(stored!.encryptedToken.includes(Buffer.from(LONG))).toBe(false);
    expect(stored!.encryptedToken.toString("latin1")).not.toContain(LONG);
    expect(decryptSecret(stored!.encryptedToken, deps.key)).toBe(LONG);
    expect(stored!.scopes).toEqual(["instagram_business_basic"]);
    expect(stored!.username).toBe("lakeside.studio");
  });

  it("exchanges the normalised code and never passes the token in a URL", async () => {
    const ig = instagram();
    const { deps } = setup(ig.fetch);
    await connectInstagramAccount(SIGN_IN, deps);

    const exchange = ig.calls.find((c) => c.url.host === "api.instagram.com")!;
    expect(new URLSearchParams(exchange.body ?? "").get("code")).toBe("CODE");
    // The authorisation exchange happens before any long-lived token exists, so its URL must never
    // carry one. Graph calls on graph.instagram.com do carry the token as Meta's examples show.
    for (const call of ig.calls.filter((c) => c.url.host === "api.instagram.com")) {
      expect(call.url.toString()).not.toContain(LONG);
    }
  });

  it("returns a session whose cookie value is not stored, only its hash", async () => {
    const { deps, sessions } = setup(instagram().fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);
    if (!out.ok) throw new Error("expected success");

    expect(out.session.token).not.toBe(LONG);
    expect(await sessions.find(out.session.token)).toBeNull();
    expect(sessions.size).toBe(1);
  });

  it("rejects personal accounts and stores nothing", async () => {
    const { deps, connections, sessions } = setup(instagram("PERSONAL").fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);

    expect(out).toMatchObject({ ok: false, reason: "personal_account" });
    expect(await connections.get("1001")).toBeNull();
    expect(sessions.size).toBe(0);
  });

  it("reports Instagram's refusal of the code and stores nothing", async () => {
    const f = makeFetch(() => json({ error_message: "Invalid code" }, 400));
    const { deps, connections } = setup(f.fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);

    expect(out).toEqual({ ok: false, reason: "instagram_error", message: "Invalid code" });
    expect(await connections.get("1001")).toBeNull();
  });
});

describe("sessions", () => {
  it("resolves to the account while the session is valid and stops after 30 days", async () => {
    const { deps, clock } = setup(instagram().fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);
    if (!out.ok) throw new Error("expected success");

    expect(await resolveAccount(out.session.token, deps)).toEqual({
      igUserId: "1001",
      username: "lakeside.studio",
      accountType: "BUSINESS",
    });
    clock.now = new Date(START.getTime() + SESSION_TTL_MS + 1000);
    expect(await resolveAccount(out.session.token, deps)).toBeNull();
  });
});

describe("token refresh", () => {
  async function seed(deps: AccountDeps, issuedAgoMs: number, expiresInMs: number) {
    await deps.connections.upsert({
      igUserId: "1001",
      username: "lakeside.studio",
      accountType: "BUSINESS",
      encryptedToken: encryptSecret("CURRENT", deps.key),
      tokenIssuedAt: new Date(START.getTime() - issuedAgoMs).toISOString(),
      tokenExpiresAt: new Date(START.getTime() + expiresInMs).toISOString(),
      scopes: ["instagram_business_basic"],
    });
  }

  it("returns the stored token without calling Instagram while it is less than 24 hours old", async () => {
    const f = makeFetch(() => json({}, 500));
    const { deps } = setup(f.fetch);
    await seed(deps, 60 * 60 * 1000, 10 * DAY);

    expect(await getAccessToken("1001", deps)).toBe("CURRENT");
    expect(f.calls.length).toBe(0);
  });

  it("refreshes once the token is at least a day old and close to expiry", async () => {
    const f = makeFetch(() => json({ access_token: "REFRESHED", expires_in: 5184000 }));
    const { deps, connections } = setup(f.fetch);
    await seed(deps, 2 * DAY, 10 * DAY);

    expect(await getAccessToken("1001", deps)).toBe("REFRESHED");
    expect(f.calls[0]!.url.searchParams.get("grant_type")).toBe("ig_refresh_token");

    const stored = await connections.get("1001");
    expect(decryptSecret(stored!.encryptedToken, deps.key)).toBe("REFRESHED");
    expect(stored!.tokenIssuedAt).toBe(START.toISOString());
  });

  it("does not refresh a token that is old but not close to expiry", async () => {
    const f = makeFetch(() => json({}, 500));
    const { deps } = setup(f.fetch);
    await seed(deps, 2 * DAY, 40 * DAY);

    expect(await getAccessToken("1001", deps)).toBe("CURRENT");
    expect(f.calls.length).toBe(0);
  });

  it("returns null for an expired token without calling Instagram", async () => {
    const f = makeFetch(() => json({}, 500));
    const { deps } = setup(f.fetch);
    await seed(deps, 61 * DAY, -DAY);

    expect(await getAccessToken("1001", deps)).toBeNull();
    expect(f.calls.length).toBe(0);
  });

  it("returns null, not an exception, when Instagram refuses the refresh", async () => {
    const f = makeFetch(() => json({ error_message: "Token expired" }, 400));
    const { deps } = setup(f.fetch);
    await seed(deps, 2 * DAY, 5 * DAY);

    expect(await getAccessToken("1001", deps)).toBeNull();
  });
});

describe("deleting an account", () => {
  it("removes the connection, its encrypted token and every session", async () => {
    const { deps, connections, sessions } = setup(instagram().fetch);
    const out = await connectInstagramAccount(SIGN_IN, deps);
    if (!out.ok) throw new Error("expected success");

    await deleteAccount("1001", deps);

    expect(await connections.get("1001")).toBeNull();
    expect(sessions.size).toBe(0);
    expect(await resolveAccount(out.session.token, deps)).toBeNull();
    expect(await getAccessToken("1001", deps)).toBeNull();
  });
});
