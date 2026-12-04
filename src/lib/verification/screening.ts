import type { Claim } from "./types";

/**
 * Level 2 - rapid screening (deterministic first pass). Browser-safe: no Node imports, so the
 * feed can decide which sentences to send for verification without a network round trip.
 *
 * Purpose: decide whether a sentence contains a checkable factual assertion.
 * Opinions, predictions, questions, humour and personal experience are NOT sent to research.
 * The rules are deliberately conservative: when unsure, a sentence is treated as non-factual.
 */

export interface ScreenedSentence {
  text: string;
  factual: boolean;
  reason: string;
}

const QUESTION = /\?\s*$/;
const OPINION = /\b(i think|i feel|i believe|in my opinion|imo|honestly|personally|i love|i hate|best|worst|awful|amazing|terrible|beautiful|ugly|should|ought to)\b/i;
const PREDICTION = /\b(will|going to|might|may|could|predict(s|ed)?|forecast(s|ed)?|expect(s|ed)?|next (year|week|month|decade))\b/i;
const EXPERIENCE = /\bI\s+[a-z']+/;
const HUMOUR = /(\blol\b|\blmao\b|😂|🤣|😜)/i;
const FACT_SIGNAL =
  /\d|%|\$|€|£|\b(percent|million|billion|thousand)\b|\b(is|are|was|were|has|have|had|caused|increased|decreased|rose|fell|declined|banned|approved|passed|signed|died|born|won|lost|contains?)\b/i;

const MAX_CLAIMS_PER_ITEM = 20;

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function screenSentence(sentence: string): ScreenedSentence {
  const text = sentence.trim();
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  if (QUESTION.test(text)) return { text, factual: false, reason: "question" };
  if (HUMOUR.test(text)) return { text, factual: false, reason: "humour" };
  if (OPINION.test(text)) return { text, factual: false, reason: "opinion" };
  if (PREDICTION.test(text)) return { text, factual: false, reason: "prediction, not verifiable as a present fact" };
  if (EXPERIENCE.test(text)) return { text, factual: false, reason: "personal experience" };
  if (wordCount < 4) return { text, factual: false, reason: "too short to be a checkable assertion" };
  if (!FACT_SIGNAL.test(text)) return { text, factual: false, reason: "no checkable factual assertion detected" };

  return { text, factual: true, reason: "contains a checkable factual assertion" };
}

export interface ExtractionResult {
  claims: Claim[];
  skipped: ScreenedSentence[];
}

/** Extract checkable claims from one content item (post caption, Reel transcript, Story text). */
export function extractClaims(text: string, opts: { startSec?: number } = {}): ExtractionResult {
  const screened = splitSentences(text).map(screenSentence);
  const claims: Claim[] = [];
  const skipped: ScreenedSentence[] = [];

  for (const s of screened) {
    if (s.factual && claims.length < MAX_CLAIMS_PER_ITEM) {
      claims.push({ id: `c${claims.length + 1}`, text: s.text, startSec: opts.startSec });
    } else {
      skipped.push(s);
    }
  }
  return { claims, skipped };
}

/** Normalise a claim for exact-match caching: case, accents, punctuation and spacing. */
export function normalizeClaim(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%$€£.\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.+$/, "")
    .trim();
}
