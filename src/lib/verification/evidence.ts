/**
 * Level 3 - evidence research. Adapters return only sources that a real API returned.
 * The pipeline never invents a URL: if no adapter is configured, claims stay "pending".
 *
 * Configuration (server-side only):
 *   GOOGLE_FACT_CHECK_API_KEY  - Google Fact Check Tools API (ClaimReview records from fact-checkers)
 *   BRAVE_SEARCH_API_KEY       - Brave Search web results
 */

export interface RawEvidence {
  url: string;
  title: string;
  publisher?: string;
  publishedAt?: string;
  excerpt: string;
}

export interface EvidenceProvider {
  readonly name: string;
  search(query: string, limit: number): Promise<RawEvidence[]>;
}

const TIMEOUT_MS = 10_000;

function httpsOnly(items: RawEvidence[]): RawEvidence[] {
  return items.filter((i) => {
    try {
      return new URL(i.url).protocol === "https:";
    } catch {
      return false;
    }
  });
}

interface FactCheckResponse {
  claims?: Array<{
    text?: string;
    claimReview?: Array<{
      publisher?: { name?: string; site?: string };
      url?: string;
      title?: string;
      reviewDate?: string;
      textualRating?: string;
    }>;
  }>;
}

/** Google Fact Check Tools API: previously published fact-check reviews matching the claim. */
export function googleFactCheckProvider(apiKey: string): EvidenceProvider {
  return {
    name: "google-fact-check-tools",
    async search(query, limit) {
      const url = new URL("https://factchecktools.googleapis.com/v1alpha1/claims:search");
      url.searchParams.set("query", query);
      url.searchParams.set("languageCode", "en");
      url.searchParams.set("pageSize", String(Math.min(limit, 10)));
      url.searchParams.set("key", apiKey);
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`fact-check search responded ${res.status}`);
      const json = (await res.json()) as FactCheckResponse;
      const items: RawEvidence[] = [];
      for (const claim of json.claims ?? []) {
        for (const review of claim.claimReview ?? []) {
          if (!review.url || !review.title) continue;
          items.push({
            url: review.url,
            title: review.title,
            publisher: review.publisher?.name,
            publishedAt: review.reviewDate,
            excerpt: `Published rating: ${review.textualRating ?? "not stated"}. Reviewed claim: ${claim.text ?? ""}`,
          });
        }
      }
      return httpsOnly(items).slice(0, limit);
    },
  };
}

interface BraveResponse {
  web?: { results?: Array<{ url?: string; title?: string; description?: string; page_age?: string }> };
}

/** Brave Search API: general web results used as candidate primary sources. */
export function braveSearchProvider(apiKey: string): EvidenceProvider {
  return {
    name: "brave-search",
    async search(query, limit) {
      const url = new URL("https://api.search.brave.com/res/v1/web/search");
      url.searchParams.set("q", query);
      url.searchParams.set("count", String(Math.min(limit, 20)));
      const res = await fetch(url, {
        headers: { accept: "application/json", "x-subscription-token": apiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`web search responded ${res.status}`);
      const json = (await res.json()) as BraveResponse;
      const items: RawEvidence[] = (json.web?.results ?? [])
        .filter((r): r is { url: string; title: string; description?: string; page_age?: string } =>
          typeof r.url === "string" && typeof r.title === "string",
        )
        .map((r) => ({
          url: r.url,
          title: r.title,
          publishedAt: r.page_age,
          excerpt: r.description ?? "",
        }));
      return httpsOnly(items).slice(0, limit);
    },
  };
}

/** Combine configured providers. Returns null when none is configured. */
export function evidenceProviderFromEnv(env: NodeJS.ProcessEnv = process.env): EvidenceProvider | null {
  const providers: EvidenceProvider[] = [];
  if (env.GOOGLE_FACT_CHECK_API_KEY) providers.push(googleFactCheckProvider(env.GOOGLE_FACT_CHECK_API_KEY));
  if (env.BRAVE_SEARCH_API_KEY) providers.push(braveSearchProvider(env.BRAVE_SEARCH_API_KEY));
  if (providers.length === 0) return null;

  return {
    name: providers.map((p) => p.name).join("+"),
    async search(query, limit) {
      // Providers are queried independently; one failing provider does not discard the others.
      const settled = await Promise.allSettled(providers.map((p) => p.search(query, limit)));
      const merged = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
      if (merged.length === 0 && settled.every((s) => s.status === "rejected")) {
        throw new Error("all evidence providers failed");
      }
      return merged;
    },
  };
}
