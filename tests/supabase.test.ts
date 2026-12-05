import { describe, expect, it } from "vitest";
import { fromBytea, SupabaseError, SupabaseRest, toBytea } from "@/lib/server/supabase-rest";
import { SupabaseConnectionStore } from "@/lib/server/connections";
import { SupabaseSessionStore } from "@/lib/server/sessions";
import { SupabaseClaimStore } from "@/lib/verification/supabase-claim-store";
import { METHODOLOGY_VERSION, isUsable, type CachedRecord } from "@/lib/verification/cache";
import type { Assessment } from "@/lib/verification/types";
import { json, makeFetch } from "./helpers/fake-fetch";

const CONFIG = { url: "https://project.supabase.example/", serviceKey: "service-role-value" };
const NOW = new Date("2026-12-05T12:00:00Z");

describe("bytea encoding", () => {
  it("encodes to PostgreSQL hex format and back", () => {
    const bytes = Buffer.from([0, 1, 255]);
    expect(toBytea(bytes)).toBe("\\x0001ff");
    expect(fromBytea("\\x0001ff").equals(bytes)).toBe(true);
  });

  it("rejects values without the \\x prefix", () => {
    expect(() => fromBytea("0001ff")).toThrow(/bytea/);
  });
});

describe("PostgREST client", () => {
  it("sends the service key with every request and filters with PostgREST syntax", async () => {
    const f = makeFetch(() => json([{ ig_user_id: "1" }]));
    const db = new SupabaseRest(CONFIG, f.fetch);
    const rows = await db.select<{ ig_user_id: string }>("instagram_connections", { ig_user_id: "eq.1" }, { limit: 1 });

    expect(rows).toEqual([{ ig_user_id: "1" }]);
    const call = f.calls[0]!;
    expect(call.url.origin).toBe("https://project.supabase.example");
    expect(call.url.pathname).toBe("/rest/v1/instagram_connections");
    expect(call.url.searchParams.get("ig_user_id")).toBe("eq.1");
    expect(call.url.searchParams.get("limit")).toBe("1");
    expect(call.headers.get("apikey")).toBe(CONFIG.serviceKey);
    expect(call.headers.get("authorization")).toBe(`Bearer ${CONFIG.serviceKey}`);
  });

  it("upserts with merge-duplicates on the named conflict column", async () => {
    const f = makeFetch(() => new Response(null, { status: 201 }));
    await new SupabaseRest(CONFIG, f.fetch).upsert("instagram_connections", { ig_user_id: "1" }, "ig_user_id");

    const call = f.calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url.searchParams.get("on_conflict")).toBe("ig_user_id");
    expect(call.headers.get("prefer")).toBe("resolution=merge-duplicates,return=minimal");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ig_user_id: "1" });
  });

  it("deletes with a filter", async () => {
    const f = makeFetch(() => new Response(null, { status: 204 }));
    await new SupabaseRest(CONFIG, f.fetch).remove("sessions", { ig_user_id: "eq.1" });

    expect(f.calls[0]!.method).toBe("DELETE");
    expect(f.calls[0]!.url.searchParams.get("ig_user_id")).toBe("eq.1");
  });

  it("failures expose the status only, never the response body or the key", async () => {
    const f = makeFetch(() => new Response("row details leaked here", { status: 500 }));
    const err = (await new SupabaseRest(CONFIG, f.fetch).select("claims", {}).catch((e: unknown) => e)) as SupabaseError;

    expect(err).toBeInstanceOf(SupabaseError);
    expect(err.status).toBe(500);
    expect(err.message).not.toContain("row details leaked here");
    expect(err.message).not.toContain(CONFIG.serviceKey);
  });
});

describe("connection store", () => {
  it("writes the encrypted token as bytea hex and reads it back", async () => {
    const f = makeFetch((req) =>
      req.method === "POST"
        ? new Response(null, { status: 201 })
        : json([
            {
              ig_user_id: "1001",
              username: "lakeside.studio",
              account_type: "BUSINESS",
              encrypted_token: "\\x0102",
              token_issued_at: "2026-12-05T10:00:00Z",
              token_expires_at: "2027-02-03T10:00:00Z",
              scopes: ["instagram_business_basic"],
            },
          ]),
    );
    const store = new SupabaseConnectionStore(new SupabaseRest(CONFIG, f.fetch));

    await store.upsert({
      igUserId: "1001",
      username: "lakeside.studio",
      accountType: "BUSINESS",
      encryptedToken: Buffer.from([1, 2]),
      tokenIssuedAt: "2026-12-05T10:00:00Z",
      tokenExpiresAt: "2027-02-03T10:00:00Z",
      scopes: ["instagram_business_basic"],
    });
    const body = JSON.parse(f.calls[0]!.body ?? "{}") as Record<string, unknown>;
    expect(body.encrypted_token).toBe("\\x0102");
    expect(body).not.toHaveProperty("token");

    const row = await store.get("1001");
    expect(row?.encryptedToken.equals(Buffer.from([1, 2]))).toBe(true);
    expect(row?.accountType).toBe("BUSINESS");
  });
});

describe("session store", () => {
  it("stores the hash column and maps rows back", async () => {
    const f = makeFetch((req) =>
      req.method === "POST"
        ? new Response(null, { status: 201 })
        : json([
            {
              token_hash: "a".repeat(64),
              ig_user_id: "1001",
              created_at: "2026-12-05T10:00:00Z",
              expires_at: "2027-01-04T10:00:00Z",
            },
          ]),
    );
    const store = new SupabaseSessionStore(new SupabaseRest(CONFIG, f.fetch));
    await store.insert({
      tokenHash: "a".repeat(64),
      igUserId: "1001",
      createdAt: "2026-12-05T10:00:00Z",
      expiresAt: "2027-01-04T10:00:00Z",
    });
    expect(JSON.parse(f.calls[0]!.body ?? "{}")).toMatchObject({ token_hash: "a".repeat(64), ig_user_id: "1001" });

    const found = await store.find("a".repeat(64));
    expect(found?.igUserId).toBe("1001");
  });
});

describe("claim store", () => {
  const assessment: Assessment = {
    claimId: "c1",
    claimText: "Water boils at 100 C at sea level",
    classification: "supported_by_evidence",
    status: "complete",
    explanation: "Two independent sources agree.",
    citations: [
      {
        id: "e1",
        url: "https://example.org/boiling",
        title: "Boiling point of water",
        publisher: "Example",
        publishedAt: "2020-01-01",
        excerpt: "SECRET-EXCERPT-TEXT",
      },
    ],
    limitations: ["Depends on pressure."],
    level: 3,
    fromCache: false,
    researchedAt: "2026-12-05T10:00:00Z",
    expiresAt: "2027-01-04T10:00:00Z",
    methodologyVersion: METHODOLOGY_VERSION,
  };
  const record: CachedRecord = {
    assessment,
    storedAt: "2026-12-05T10:00:00Z",
    expiresAt: "2027-01-04T10:00:00Z",
  };

  it("stores titles and links but never source excerpts", async () => {
    const f = makeFetch(() => new Response(null, { status: 201 }));
    await new SupabaseClaimStore(new SupabaseRest(CONFIG, f.fetch)).put("key-1", record);

    const body = f.calls[0]!.body ?? "";
    expect(body).not.toContain("SECRET-EXCERPT-TEXT");
    const row = JSON.parse(body) as Record<string, unknown>;
    expect(row.claim_key).toBe("key-1");
    expect(row.source_urls).toEqual(["https://example.org/boiling"]);
    expect(row.pipeline_level).toBe(3);
    expect(row.classification).toBe("supported_by_evidence");
    expect(f.calls[0]!.url.searchParams.get("on_conflict")).toBe("claim_key");
  });

  it("maps a stored row back into a usable cache record", async () => {
    const f = makeFetch(() =>
      json([
        {
          claim_key: "key-1",
          normalized_text: "water boils at 100 c at sea level",
          classification: "supported_by_evidence",
          explanation: "Two independent sources agree.",
          evidence: [{ id: "e1", url: "https://example.org/boiling", title: "Boiling point of water" }],
          source_urls: ["https://example.org/boiling"],
          limitations: ["Depends on pressure."],
          pipeline_level: 3,
          research_timestamp: "2026-12-05T10:00:00Z",
          expires_at: "2027-01-04T10:00:00Z",
          methodology_version: METHODOLOGY_VERSION,
        },
      ]),
    );
    const found = await new SupabaseClaimStore(new SupabaseRest(CONFIG, f.fetch)).get("key-1");

    expect(found?.assessment.citations[0]?.excerpt).toBe("");
    expect(found?.assessment.status).toBe("complete");
    expect(found && isUsable(found, NOW)).toBe(true);
  });

  it("returns null when no row matches", async () => {
    const f = makeFetch(() => json([]));
    expect(await new SupabaseClaimStore(new SupabaseRest(CONFIG, f.fetch)).get("missing")).toBeNull();
  });
});
