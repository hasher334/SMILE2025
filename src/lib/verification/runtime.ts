import { aiProviderFromEnv } from "./ai";
import { MemoryClaimStore, type ClaimStore } from "./cache";
import { evidenceProviderFromEnv } from "./evidence";
import type { PipelineDeps } from "./pipeline";

/**
 * Server-side wiring. Reads environment variables once per process. No API key ever reaches
 * the browser: this module is imported only by route handlers.
 */
let store: ClaimStore | null = null;

export function getPipelineDeps(env: NodeJS.ProcessEnv = process.env): PipelineDeps {
  if (!store) store = new MemoryClaimStore();
  return {
    store,
    ai: aiProviderFromEnv(env),
    evidence: evidenceProviderFromEnv(env),
    useAiScreening: env.VERIFEYE_AI_SCREENING === "1",
  };
}

export function describeRuntime(env: NodeJS.ProcessEnv = process.env): {
  aiProvider: string | null;
  evidenceProvider: string | null;
} {
  const ai = aiProviderFromEnv(env);
  const ev = evidenceProviderFromEnv(env);
  return { aiProvider: ai?.name ?? null, evidenceProvider: ev?.name ?? null };
}
