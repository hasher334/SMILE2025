import { createHash } from "node:crypto";
import { normalizeClaim } from "./screening";

/**
 * Server-side claim keys. Screening lives in screening.ts so it can also run in the browser;
 * this module adds the hash, which needs Node's crypto module.
 */
export {
  extractClaims,
  normalizeClaim,
  screenSentence,
  splitSentences,
  type ExtractionResult,
  type ScreenedSentence,
} from "./screening";

/** Stable cache key. Two posts with the same normalised claim share one assessment. */
export function claimKey(text: string): string {
  return createHash("sha256").update(normalizeClaim(text)).digest("hex");
}
