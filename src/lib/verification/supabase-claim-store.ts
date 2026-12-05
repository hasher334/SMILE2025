import type { SupabaseRest } from "@/lib/server/supabase-rest";
import type { CachedRecord, ClaimStore } from "./cache";
import { normalizeClaim } from "./screening";
import type { Assessment, Classification, EvidenceItem, PipelineLevel } from "./types";

/**
 * Persistent Level 1 store in Supabase (table `claims`, see supabase/migrations/0001_init.sql).
 *
 * Only complete results reach this store; the pipeline never writes pending results. Source
 * excerpts are used to produce an assessment and are NOT stored. Titles and links are kept, so
 * the privacy notice can say so accurately.
 */

interface ClaimRow {
  claim_key: string;
  normalized_text: string;
  classification: Classification;
  explanation: string;
  evidence: Array<Omit<EvidenceItem, "excerpt">> | null;
  source_urls: string[] | null;
  limitations: string[] | null;
  pipeline_level: PipelineLevel;
  research_timestamp: string;
  expires_at: string;
  methodology_version: string;
}

const COLUMNS = [
  "claim_key",
  "normalized_text",
  "classification",
  "explanation",
  "evidence",
  "source_urls",
  "limitations",
  "pipeline_level",
  "research_timestamp",
  "expires_at",
  "methodology_version",
].join(",");

function toRecord(row: ClaimRow): CachedRecord {
  const citations: EvidenceItem[] = (row.evidence ?? []).map((e) => ({ ...e, excerpt: "" }));
  const assessment: Assessment = {
    claimId: "",
    claimText: row.normalized_text,
    classification: row.classification,
    status: "complete",
    explanation: row.explanation,
    citations,
    limitations: row.limitations ?? [],
    level: row.pipeline_level,
    fromCache: false,
    researchedAt: row.research_timestamp,
    expiresAt: row.expires_at,
    methodologyVersion: row.methodology_version,
  };
  return { assessment, storedAt: row.research_timestamp, expiresAt: row.expires_at };
}

export class SupabaseClaimStore implements ClaimStore {
  constructor(private readonly db: SupabaseRest) {}

  async get(key: string): Promise<CachedRecord | null> {
    const rows = await this.db.select<ClaimRow>("claims", { claim_key: `eq.${key}` }, {
      select: COLUMNS,
      limit: 1,
    });
    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async put(key: string, record: CachedRecord): Promise<void> {
    const a = record.assessment;
    await this.db.upsert(
      "claims",
      {
        claim_key: key,
        normalized_text: normalizeClaim(a.claimText),
        classification: a.classification,
        explanation: a.explanation,
        evidence: a.citations.map(({ id, url, title, publisher, publishedAt }) => ({
          id,
          url,
          title,
          publisher,
          publishedAt,
        })),
        source_urls: a.citations.map((c) => c.url),
        limitations: a.limitations,
        pipeline_level: a.level,
        research_timestamp: a.researchedAt ?? record.storedAt,
        expires_at: record.expiresAt,
        methodology_version: a.methodologyVersion,
      },
      "claim_key",
    );
  }
}
