import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Authenticated encryption for stored Instagram access tokens (AES-256-GCM).
 *
 * Blob layout: [version: 1 byte][iv: 12 bytes][auth tag: 16 bytes][ciphertext].
 * The key comes from INSTAGRAM_TOKEN_ENCRYPTION_KEY (32 random bytes, base64). Without a valid key
 * the app stores nothing, so tokens can never be written in plaintext.
 */

const VERSION = 1;
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = 1 + IV_BYTES + TAG_BYTES;

export function keyFromEnv(env: Readonly<Record<string, string | undefined>> = process.env): Buffer {
  const raw = env.INSTAGRAM_TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error("INSTAGRAM_TOKEN_ENCRYPTION_KEY is not set");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("INSTAGRAM_TOKEN_ENCRYPTION_KEY must decode to 32 bytes");
  return key;
}

export function encryptSecret(plaintext: string, key: Buffer): Buffer {
  if (key.length !== 32) throw new Error("encryption key must be 32 bytes");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]);
}

/** Throws if the blob was altered or the key is wrong. Callers must not return partial output. */
export function decryptSecret(blob: Buffer, key: Buffer): string {
  if (key.length !== 32) throw new Error("encryption key must be 32 bytes");
  if (blob.length < HEADER_BYTES || blob[0] !== VERSION) throw new Error("unrecognised ciphertext");
  const iv = blob.subarray(1, 1 + IV_BYTES);
  const tag = blob.subarray(1 + IV_BYTES, HEADER_BYTES);
  const body = blob.subarray(HEADER_BYTES);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
