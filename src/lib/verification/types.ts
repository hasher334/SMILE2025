/**
 * Shared verification types.
 *
 * Invariants (enforced in pipeline.ts and covered by tests):
 *  - A verdict of "supported_by_evidence" or "contradicted_by_evidence" must cite
 *    at least one real evidence item that was actually retrieved.
 *  - "verification_in_progress" is the only classification allowed while status is "pending".
 *  - Level 4 needs at least two distinct publishers before a definitive verdict.
 */

export const CLASSIFICATIONS = [
  "supported_by_evidence",
  "missing_important_context",
  "misleading",
  "contradicted_by_evidence",
  "insufficient_evidence",
  "disputed",
  "opinion",
  "verification_in_progress",
] as const;

export type Classification = (typeof CLASSIFICATIONS)[number];

export const DEFINITIVE_CLASSIFICATIONS: readonly Classification[] = [
  "supported_by_evidence",
  "contradicted_by_evidence",
];

export type VerificationMode = "passive" | "enhanced" | "research";

export type PipelineLevel = 1 | 2 | 3 | 4;

export interface Claim {
  /** Stable id within one content item, e.g. "c1". */
  id: string;
  text: string;
  /** Optional timestamp for video/Reels claims, in seconds. */
  startSec?: number;
}

export interface EvidenceItem {
  /** Id handed to the AI judge; the judge may only cite ids it was given. */
  id: string;
  url: string;
  title: string;
  publisher?: string;
  publishedAt?: string;
  excerpt: string;
}

export interface Assessment {
  claimId: string;
  claimText: string;
  classification: Classification;
  status: "complete" | "pending";
  explanation: string;
  citations: EvidenceItem[];
  limitations: string[];
  /** Level at which the result was produced (1 = cached). */
  level: PipelineLevel;
  fromCache: boolean;
  researchedAt: string | null;
  expiresAt: string | null;
  methodologyVersion: string;
}

export interface VerifyRequest {
  claims: Claim[];
  mode: VerificationMode;
}

export interface VerifyResponse {
  assessments: Assessment[];
  /** True when this deployment has no evidence provider; results are "pending", never fabricated. */
  evidenceProviderConfigured: boolean;
}
