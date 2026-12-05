import { aiProviderFromEnv } from "./ai";
import { evidenceProviderFromEnv } from "./evidence";
import type { PipelineDeps } from "./pipeline";
import { storesFromEnv } from "@/lib/server/stores";

/**
 * Server-side wiring for verification. The claim cache is Supabase when configured, otherwise in
 * memory. No API key reaches the browser: this module is imported only by route handlers.
 */
export function getPipelineDeps(env: NodeJS.ProcessEnv = process.env): PipelineDeps {
  return {
    store: storesFromEnv(env).claims,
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
