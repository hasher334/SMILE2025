import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { buildAuthorizeUrl, stateMatches } from "@/lib/instagram/oauth";
import { FEASIBILITY, featureById } from "@/lib/instagram/features";
import { rateLimit, resetRateLimits } from "@/lib/server/ratelimit";

describe("Business Login authorisation URL", () => {
  it("requests only the base scope unless messaging is enabled", () => {
    const url = new URL(
      buildAuthorizeUrl({ clientId: "123", redirectUri: "https://verifeye.example/cb", state: "abc", includeMessaging: false }),
    );
    expect(url.host).toBe("www.instagram.com");
    expect(url.searchParams.get("scope")).toBe("instagram_business_basic");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("state")).toBe("abc");
  });

  it("adds the messaging scope only when requested", () => {
    const url = new URL(
      buildAuthorizeUrl({ clientId: "123", redirectUri: "https://verifeye.example/cb", state: "abc", includeMessaging: true }),
    );
    expect(url.searchParams.get("scope")).toBe("instagram_business_basic,instagram_business_manage_messages");
  });
});

describe("CSRF state comparison", () => {
  it("accepts only an exact match", () => {
    expect(stateMatches("abcdef", "abcdef")).toBe(true);
    expect(stateMatches("abcdef", "abcdeg")).toBe(false);
    expect(stateMatches("abcdef", "abc")).toBe(false);
    expect(stateMatches(undefined, "abc")).toBe(false);
    expect(stateMatches("abc", null)).toBe(false);
  });
});

describe("feasibility matrix", () => {
  it("marks personal-account friend messages as unavailable, with a fallback", () => {
    const f = featureById("messages.personal_friends");
    expect(f?.status).toBe("unavailable");
    expect(f?.fallback.length).toBeGreaterThan(0);
  });

  it("every unavailable or restricted feature says what the app does instead", () => {
    for (const f of FEASIBILITY) {
      if (f.status === "unavailable" || f.status === "restricted") {
        expect(f.fallback.length, f.id).toBeGreaterThan(0);
      }
    }
  });

  it("password and cookie capture is prohibited, never supported", () => {
    const entry = featureById("auth.password_capture");
    expect(entry?.status).toBe("prohibited");
  });

  it("restricted features list the conditions that must be met", () => {
    for (const f of FEASIBILITY.filter((x) => x.status === "restricted")) {
      expect(f.conditions.length, f.id).toBeGreaterThan(0);
    }
  });
});

describe("source scan: no credential or session capture", () => {
  const SRC = path.resolve(__dirname, "../src");
  const FORBIDDEN = [/document\.cookie/, /sessionid/i, /instagram\.com\/accounts\/login/i, /input\s+type=["']password/i];

  function walk(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full, out);
      else if (/\.(ts|tsx)$/.test(name)) out.push(full);
    }
    return out;
  }

  it("contains no code that reads cookies, session ids or password fields", () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN) {
        if (pattern.test(text)) hits.push(`${path.relative(SRC, file)} matches ${pattern}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("rate limiter", () => {
  it("blocks requests above the limit inside the window", () => {
    resetRateLimits();
    const now = 1_000_000;
    expect(rateLimit("k", 2, 60_000, now).allowed).toBe(true);
    expect(rateLimit("k", 2, 60_000, now).allowed).toBe(true);
    const third = rateLimit("k", 2, 60_000, now);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);
    expect(rateLimit("k", 2, 60_000, now + 61_000).allowed).toBe(true);
  });
});
