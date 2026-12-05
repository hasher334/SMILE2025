import { describe, expect, it } from "vitest";
import { decodeStateCookie, encodeStateCookie, scopesFor } from "@/lib/instagram/oauth";

describe("state cookie", () => {
  it("round-trips the state and the messaging choice", () => {
    expect(decodeStateCookie(encodeStateCookie({ state: "abc", messaging: true }))).toEqual({
      state: "abc",
      messaging: true,
    });
  });

  it("rejects a missing, malformed or oversized value", () => {
    expect(decodeStateCookie(undefined)).toBeNull();
    expect(decodeStateCookie("%%%not-base64")).toBeNull();
    expect(decodeStateCookie("a".repeat(513))).toBeNull();
  });

  it("rejects a payload with the wrong types or missing fields", () => {
    const wrongType = Buffer.from('{"state":1,"messaging":false}').toString("base64url");
    const missingFlag = Buffer.from('{"state":"abc"}').toString("base64url");
    expect(decodeStateCookie(wrongType)).toBeNull();
    expect(decodeStateCookie(missingFlag)).toBeNull();
  });
});

describe("requested scopes", () => {
  it("asks for the base scope only unless messaging is chosen", () => {
    expect(scopesFor(false)).toEqual(["instagram_business_basic"]);
    expect(scopesFor(true)).toEqual(["instagram_business_basic", "instagram_business_manage_messages"]);
  });
});
