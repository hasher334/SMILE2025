import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptSecret, encryptSecret, keyFromEnv } from "@/lib/server/crypto";

const KEY = randomBytes(32);
const TOKEN = "IGQVJ-example-access-token-0123456789";

describe("token encryption (AES-256-GCM)", () => {
  it("round-trips a token", () => {
    expect(decryptSecret(encryptSecret(TOKEN, KEY), KEY)).toBe(TOKEN);
  });

  it("never writes the plaintext into the stored blob", () => {
    const blob = encryptSecret(TOKEN, KEY);
    expect(blob.includes(Buffer.from(TOKEN))).toBe(false);
    expect(blob.toString("latin1")).not.toContain(TOKEN);
  });

  it("uses a fresh nonce for every encryption", () => {
    expect(encryptSecret(TOKEN, KEY).equals(encryptSecret(TOKEN, KEY))).toBe(false);
  });

  it("rejects a blob that was altered", () => {
    const blob = encryptSecret(TOKEN, KEY);
    blob[blob.length - 1] ^= 0x01;
    expect(() => decryptSecret(blob, KEY)).toThrow();
  });

  it("rejects a blob read with the wrong key", () => {
    expect(() => decryptSecret(encryptSecret(TOKEN, KEY), randomBytes(32))).toThrow();
  });

  it("rejects an unknown version byte and a truncated blob", () => {
    const blob = encryptSecret(TOKEN, KEY);
    const wrongVersion = Buffer.from(blob);
    wrongVersion[0] = 9;
    expect(() => decryptSecret(wrongVersion, KEY)).toThrow(/unrecognised/);
    expect(() => decryptSecret(blob.subarray(0, 10), KEY)).toThrow(/unrecognised/);
  });

  it("refuses keys that are not 32 bytes", () => {
    expect(() => encryptSecret(TOKEN, randomBytes(16))).toThrow(/32 bytes/);
    expect(() => decryptSecret(Buffer.alloc(64), randomBytes(16))).toThrow(/32 bytes/);
  });
});

describe("keyFromEnv", () => {
  it("fails closed when the key is unset", () => {
    expect(() => keyFromEnv({})).toThrow(/not set/);
  });

  it("fails closed when the key does not decode to 32 bytes", () => {
    const short = { INSTAGRAM_TOKEN_ENCRYPTION_KEY: randomBytes(16).toString("base64") };
    expect(() => keyFromEnv(short)).toThrow(/32 bytes/);
  });

  it("accepts 32 random bytes in base64", () => {
    const raw = randomBytes(32);
    const key = keyFromEnv({ INSTAGRAM_TOKEN_ENCRYPTION_KEY: raw.toString("base64") });
    expect(key.equals(raw)).toBe(true);
  });
});
