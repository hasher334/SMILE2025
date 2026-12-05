import { screenSentence, claimKey } from "./claims";
import { aiScreen, type AiProvider } from "./ai";
import { isUsable, METHODOLOGY_VERSION, ttlForClaim, type CachedRecord, type ClaimStore } from "./cache";
import { cleanUntrusted, SYSTEM_GUARD, wrapUntrusted } from "./sanitize";
import { JudgeResultSchema, parseStrict, type JudgeResult } from "./schema";
import type { EvidenceProvider, RawEvidence } from "./evidence";
import {
  DEFINITIVE_CLASSIFICATIONS,
  type Assessment,
  type Claim,
  type Classification,
  type EvidenceItem,
  type PipelineLevel,
  type VerificationMode,
} from "./types";

/**
 * Progressive verification pipeline.
 *   Level 1  cache lookup (exact normalised claim; must be unexpired and same methodology)
 *   Level 2  screening (deterministic; optional AI refinement)
 *   Level 3  evidence research + AI judgement constrained to retrieved sources
 *   Level 4  research mode: second, contradiction-seeking query; two independent publishers required
 *
 * Invariants:
 *   - Definitive verdicts always cite at least one retrieved source.
 *   - Only retrieved sources can be cited; unknown ids are removed.
 *   - Anything that fails validation or lacks a provider returns status "pending", is never cached,
 *     and is never presented as a completed fact-check.
 */

export interface PipelineDeps {
  store: ClaimStore;
  ai: AiProvider | null;
  evidence: EvidenceProvider | null;
  /** Use the AI model for Level 2 refinement as well as the heuristic screen. */
  useAiScreening?: boolean;
  now?: () => Date;
}

const MAX_EVIDENCE = 8;
const MAX_CLAIM_CHARS = 500;

export async function verifyClaims(
  claims: Claim[],
  mode: VerificationMode,
  deps: PipelineDeps,
): Promise<Assessment[]> {
  return Promise.all(claims.map((c) => verifyClaim(c, mode, deps)));
}

export async function verifyClaim(claim: Claim, mode: VerificationMode, deps: PipelineDeps): Promise<Assessment> {
  const now = deps.now?.() ?? new Date();
  const text = cleanUntrusted(claim.text, MAX_CLAIM_CHARS);
  const base = { claimId: claim.id, claimText: text };

  // Level 1 - instant recognition
  const key = claimKey(text);
  // A failing cache must not fail verification: treat a read error as a miss.
  const cached = await deps.store.get(key).catch(() => null);
  if (cached && isUsable(cached, now)) {
    return { ...cached.assessment, ...base, fromCache: true, level: 1 };
  }

  // Level 2 - screening. Non-factual sentences never reach research.
  const screened = screenSentence(text);
  if (!screened.factual) {
    return completeAssessment(base, {
      classification: "opinion",
      explanation: `Not treated as a factual claim (${screened.reason}).`,
      citations: [],
      limitations: [],
      level: 2,
      researchedAt: null,
      expiresAt: null,
    });
  }
  if (deps.useAiScreening && deps.ai) {
    // AI screening can only reject a claim as non-factual; it cannot make one factual.
    const verdict = await aiScreen(deps.ai, SYSTEM_GUARD, screeningPrompt(text));
    const item = verdict?.items.find((i) => i.id === "c") ?? verdict?.items[0];
    if (item && item.factual === false) {
      return completeAssessment(base, {
        classification: "opinion",
        explanation: `Not treated as a factual claim (${cleanUntrusted(item.reason, 200)}).`,
        citations: [],
        limitations: [],
        level: 2,
        researchedAt: null,
        expiresAt: null,
      });
    }
  }

  // Missing providers: stay pending. No verdict, no citations, no caching.
  if (!deps.evidence) {
    return pendingAssessment(base, 3, now, "Evidence retrieval is not configured for this deployment, so no verdict has been made.", [
      "No evidence source is configured.",
    ]);
  }
  if (!deps.ai) {
    return pendingAssessment(base, 3, now, "No AI judge is configured for this deployment, so no verdict has been made.", [
      "No AI judge is configured.",
    ]);
  }

  // Level 3 - evidence research
  let raw: RawEvidence[];
  try {
    raw = await deps.evidence.search(text, MAX_EVIDENCE);
  } catch {
    return pendingAssessment(base, 3, now, "Evidence retrieval failed. No verdict has been made; the claim can be checked again.", [
      "Evidence retrieval failed.",
    ]);
  }

  // Level 4 - research mode runs a second pass that actively looks for contradicting sources.
  let level: PipelineLevel = 3;
  const limitations: string[] = [];
  if (mode === "research") {
    level = 4;
    try {
      raw = mergeEvidence(raw, await deps.evidence.search(`${text} fact check`, MAX_EVIDENCE));
    } catch {
      limitations.push("The contradiction-seeking search failed; the verdict relies on the first search only.");
    }
  }

  const evidence = toEvidenceItems(raw);
  if (evidence.length === 0) {
    return persistAndReturn(deps.store, key, base, now, {
      classification: "insufficient_evidence",
      explanation: "No credible sources were returned for this claim, so it cannot be verified.",
      citations: [],
      limitations: [...limitations, "No sources were retrieved."],
      level,
      researchedAt: now.toISOString(),
    });
  }

  // Judge - the model may cite only the evidence items supplied here.
  const judged = await judge(text, evidence, deps.ai);
  if (!judged) {
    return pendingAssessment(base, level, now, "The AI assessment did not pass validation, so no verdict has been recorded.", [
      "Assessment failed schema validation.",
    ]);
  }

  const enforced = enforceInvariants(judged, evidence, level);
  return persistAndReturn(deps.store, key, base, now, {
    classification: enforced.classification,
    explanation: judged.explanation,
    citations: enforced.citations,
    limitations: [...limitations, ...enforced.limitations].slice(0, 6),
    level,
    researchedAt: now.toISOString(),
  });
}

/* ------------------------------------------------------------------ helpers */

interface Base {
  claimId: string;
  claimText: string;
}

interface Completed {
  classification: Classification;
  explanation: string;
  citations: EvidenceItem[];
  limitations: string[];
  level: PipelineLevel;
  researchedAt: string | null;
  expiresAt: string | null;
}

function completeAssessment(base: Base, c: Completed): Assessment {
  return {
    ...base,
    ...c,
    status: "complete",
    fromCache: false,
    methodologyVersion: METHODOLOGY_VERSION,
  };
}

function pendingAssessment(
  base: Base,
  level: PipelineLevel,
  _now: Date,
  explanation: string,
  limitations: string[],
): Assessment {
  return {
    ...base,
    classification: "verification_in_progress",
    status: "pending",
    explanation,
    citations: [],
    limitations,
    level,
    fromCache: false,
    researchedAt: null,
    expiresAt: null,
    methodologyVersion: METHODOLOGY_VERSION,
  };
}

/** Store complete results only. Pending results are returned to the caller and never cached. */
async function persistAndReturn(
  store: ClaimStore,
  key: string,
  base: Base,
  now: Date,
  c: Omit<Completed, "expiresAt"> & { researchedAt: string },
): Promise<Assessment> {
  const expiresAt = new Date(now.getTime() + ttlForClaim(base.claimText)).toISOString();
  const assessment = completeAssessment(base, { ...c, expiresAt });
  const record: CachedRecord = { assessment, storedAt: now.toISOString(), expiresAt };
  // A failed write only means the next request re-checks the claim.
  await store.put(key, record).catch(() => undefined);
  return assessment;
}

export function toEvidenceItems(raw: RawEvidence[]): EvidenceItem[] {
  const seen = new Set<string>();
  const items: EvidenceItem[] = [];
  for (const r of raw) {
    if (seen.has(r.url) || items.length >= MAX_EVIDENCE) continue;
    seen.add(r.url);
    items.push({
      id: `e${items.length + 1}`,
      url: r.url,
      title: cleanUntrusted(r.title, 200),
      publisher: r.publisher ? cleanUntrusted(r.publisher, 100) : hostOf(r.url),
      publishedAt: r.publishedAt ? cleanUntrusted(r.publishedAt, 40) : undefined,
      excerpt: cleanUntrusted(r.excerpt, 600),
    });
  }
  return items;
}

function mergeEvidence(a: RawEvidence[], b: RawEvidence[]): RawEvidence[] {
  const urls = new Set(a.map((x) => x.url));
  return [...a, ...b.filter((x) => !urls.has(x.url))];
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

function screeningPrompt(text: string): string {
  return (
    `Decide whether the sentence below is a checkable factual assertion (not opinion, prediction, question or personal experience).\n` +
    `Sentence: ${wrapUntrusted(text, MAX_CLAIM_CHARS)}\n` +
    `Return JSON: {"items":[{"id":"c","factual":boolean,"reason":string}]}`
  );
}

async function judge(text: string, evidence: EvidenceItem[], ai: AiProvider): Promise<JudgeResult | null> {
  const evidenceBlock = evidence
    .map(
      (e) =>
        `[${e.id}] ${wrapUntrusted(e.title, 200)}\n` +
        `publisher: ${e.publisher ?? "unknown"} | date: ${e.publishedAt ?? "unknown"} | url: ${e.url}\n` +
        `excerpt: ${wrapUntrusted(e.excerpt, 600)}`,
    )
    .join("\n\n");

  const user =
    `Assess the claim using ONLY the evidence list below.\n\n` +
    `Claim: ${wrapUntrusted(text, MAX_CLAIM_CHARS)}\n\n` +
    `Evidence:\n${evidenceBlock}\n\n` +
    `Return JSON with keys: "classification" (one of supported_by_evidence, missing_important_context, misleading, ` +
    `contradicted_by_evidence, insufficient_evidence, disputed), "explanation" (string, plain language, no citations written inline), ` +
    `"limitations" (array of strings), "citedEvidenceIds" (array of ids such as "e1").\n` +
    `Use supported_by_evidence or contradicted_by_evidence only when a cited item directly supports or contradicts the claim. ` +
    `Otherwise use insufficient_evidence. Never invent sources or ids.`;

  try {
    const raw = await ai.complete(SYSTEM_GUARD, user);
    const parsed = parseStrict(JudgeResultSchema, raw);
    if (!parsed) return null;
    // Opinion and in-progress are not judge outputs.
    if (parsed.classification === "verification_in_progress" || parsed.classification === "opinion") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function enforceInvariants(
  judged: JudgeResult,
  evidence: EvidenceItem[],
  level: PipelineLevel,
): { classification: Classification; citations: EvidenceItem[]; limitations: string[] } {
  const known = new Map(evidence.map((e) => [e.id, e]));
  const uniqueIds = [...new Set(judged.citedEvidenceIds)];
  const citations = uniqueIds.map((id) => known.get(id)).filter((e): e is EvidenceItem => Boolean(e));
  const limitations: string[] = [];

  if (citations.length !== uniqueIds.length) {
    limitations.push("Some cited sources were not in the retrieved list and were removed.");
  }

  let classification = judged.classification as Classification;
  if (DEFINITIVE_CLASSIFICATIONS.includes(classification)) {
    if (citations.length === 0) {
      classification = "insufficient_evidence";
      limitations.push("No retrieved source supports the verdict, so it was downgraded.");
    } else if (level === 4 && distinctPublishers(citations) < 2) {
      classification = "insufficient_evidence";
      limitations.push("Research mode needs at least two independent publishers before a definitive verdict.");
    }
  }
  return { classification, citations, limitations };
}

export function distinctPublishers(items: EvidenceItem[]): number {
  return new Set(items.map((i) => (i.publisher ?? hostOf(i.url)).toLowerCase())).size;
}
