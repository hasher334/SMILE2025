import { describe, expect, it } from "vitest";
import {
  exchangeCodeForShortLivedToken,
  exchangeForLongLivedToken,
  fetchProfile,
  GRAPH_IG_URL,
  INSTAGRAM_TOKEN_URL,
  InstagramApiError,
  isProfessionalAccount,
  normalizeAuthCode,
  refreshLongLivedToken,
} from "@/lib/instagram/token";
import { json, makeFetch } from "./helpers/fake-fetch";

const REDIRECT = "https://verifeye.example/api/instagram/callback";
const APP = { clientId: "app-id", clientSecret: "app-secret", redirectUri: REDIRECT };

describe("authorisation code", () => {
  it("strips the trailing #_ that Instagram can append", () => {
    expect(normalizeAuthCode("AQB-code#_")).toBe("AQB-code");
    expect(normalizeAuthCode("AQB-code")).toBe("AQB-code");
  });
});

describe("code exchange (short-lived token)", () => {
  it("posts the form to the token endpoint, keeping the secret out of the URL", async () => {
    const f = makeFetch(() => json({ access_token: "SHORT", user_id: 1234 }));
    const result = await exchangeCodeForShortLivedToken({ ...APP, code: "AQB#_" }, f.fetch);

    expect(result).toEqual({ accessToken: "SHORT", userId: "1234" });
    const call = f.calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url.toString()).toBe(INSTAGRAM_TOKEN_URL);
    expect(call.url.search).toBe("");
    expect(call.headers.get("content-type")).toBe("application/x-www-form-urlencoded");

    const form = new URLSearchParams(call.body ?? "");
    expect(form.get("grant_type")).toBe("authorization_code");
    expect(form.get("client_id")).toBe("app-id");
    expect(form.get("client_secret")).toBe("app-secret");
    expect(form.get("redirect_uri")).toBe(REDIRECT);
    expect(form.get("code")).toBe("AQB");
  });

  it("accepts the data-array response shape", async () => {
    const f = makeFetch(() => json({ data: [{ access_token: "SHORT", user_id: "99" }] }));
    const result = await exchangeCodeForShortLivedToken({ ...APP, code: "c" }, f.fetch);
    expect(result.userId).toBe("99");
  });

  it("reports Meta's message and never echoes the authorisation code", async () => {
    const f = makeFetch(() =>
      json({ error_type: "OAuthException", code: 400, error_message: "Invalid authorization code" }, 400),
    );
    const err = (await exchangeCodeForShortLivedToken({ ...APP, code: "SECRET-CODE-VALUE" }, f.fetch).catch(
      (e: unknown) => e,
    )) as InstagramApiError;

    expect(err).toBeInstanceOf(InstagramApiError);
    expect(err.status).toBe(400);
    expect(err.message).toBe("Invalid authorization code");
    expect(err.message).not.toContain("SECRET-CODE-VALUE");
  });

  it("rejects a response that carries no token", async () => {
    const f = makeFetch(() => json({ nothing: true }));
    await expect(exchangeCodeForShortLivedToken({ ...APP, code: "c" }, f.fetch)).rejects.toThrow(
      /Unexpected token response/,
    );
  });

  it("rejects a non-JSON body", async () => {
    const f = makeFetch(() => new Response("<html>maintenance</html>", { status: 200 }));
    await expect(exchangeCodeForShortLivedToken({ ...APP, code: "c" }, f.fetch)).rejects.toThrow(
      /Unexpected token response/,
    );
  });
});

describe("long-lived token", () => {
  it("exchanges through the Graph host with the grant as query parameters", async () => {
    const f = makeFetch(() => json({ access_token: "LONG", token_type: "bearer", expires_in: 5184000 }));
    const result = await exchangeForLongLivedToken({ clientSecret: "s", accessToken: "SHORT" }, f.fetch);

    expect(result).toEqual({ accessToken: "LONG", expiresInSec: 5184000 });
    const u = f.calls[0]!.url;
    expect(u.origin).toBe(GRAPH_IG_URL);
    expect(u.pathname).toBe("/access_token");
    expect(u.searchParams.get("grant_type")).toBe("ig_exchange_token");
    expect(u.searchParams.get("client_secret")).toBe("s");
    expect(u.searchParams.get("access_token")).toBe("SHORT");
  });

  it("defaults to 60 days when expires_in is missing", async () => {
    const f = makeFetch(() => json({ access_token: "LONG" }));
    const result = await exchangeForLongLivedToken({ clientSecret: "s", accessToken: "SHORT" }, f.fetch);
    expect(result.expiresInSec).toBe(60 * 24 * 60 * 60);
  });
});

describe("refresh", () => {
  it("uses the ig_refresh_token grant and never sends a secret", async () => {
    const f = makeFetch(() => json({ access_token: "NEXT", expires_in: 5184000 }));
    const result = await refreshLongLivedToken({ accessToken: "CURRENT" }, f.fetch);

    expect(result.accessToken).toBe("NEXT");
    const u = f.calls[0]!.url;
    expect(u.pathname).toBe("/refresh_access_token");
    expect(u.searchParams.get("grant_type")).toBe("ig_refresh_token");
    expect(u.searchParams.has("client_secret")).toBe(false);
  });
});

describe("profile", () => {
  it("requests user_id, username and account_type and upper-cases the type", async () => {
    const f = makeFetch(() => json({ user_id: "1001", username: "lakeside.studio", account_type: "media_creator" }));
    const profile = await fetchProfile({ accessToken: "T" }, f.fetch);

    expect(profile).toEqual({ userId: "1001", username: "lakeside.studio", accountType: "MEDIA_CREATOR" });
    expect(f.calls[0]!.url.pathname).toBe("/me");
    expect(f.calls[0]!.url.searchParams.get("fields")).toBe("user_id,username,account_type");
  });

  it("rejects an incomplete profile", async () => {
    const f = makeFetch(() => json({ username: "someone" }));
    await expect(fetchProfile({ accessToken: "T" }, f.fetch)).rejects.toThrow(/Unexpected profile response/);
  });
});

describe("account type policy", () => {
  it("allows only Business and Creator accounts", () => {
    expect(isProfessionalAccount("BUSINESS")).toBe(true);
    expect(isProfessionalAccount("media_creator")).toBe(true);
    expect(isProfessionalAccount("PERSONAL")).toBe(false);
    expect(isProfessionalAccount("")).toBe(false);
  });
});
