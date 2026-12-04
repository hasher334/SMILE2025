import { parseStrict, ScreeningResultSchema, type ScreeningResult } from "./schema";

/**
 * AI provider adapters. Each adapter sends one prompt and returns the raw text of the reply.
 * Callers validate the reply with zod (parseStrict) and fail closed: an invalid or failed reply
 * never becomes a verdict.
 *
 * Configuration (server-side only, never exposed to the browser):
 *   VERIFEYE_AI_PROVIDER = anthropic | openai | gemini
 *   VERIFEYE_AI_MODEL    = model id (required for openai and gemini)
 *   ANTHROPIC_API_KEY | OPENAI_API_KEY | GEMINI_API_KEY
 */

export interface AiProvider {
  readonly name: string;
  complete(system: string, user: string): Promise<string>;
}

const TIMEOUT_MS = 20_000;

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`AI provider responded ${res.status}`);
  return res.json();
}

export function anthropicProvider(apiKey: string, model: string): AiProvider {
  return {
    name: "anthropic",
    async complete(system, user) {
      const json = (await postJson(
        "https://api.anthropic.com/v1/messages",
        { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        { model, max_tokens: 1024, system, messages: [{ role: "user", content: user }] },
      )) as { content?: Array<{ type: string; text?: string }> };
      return (json.content ?? [])
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("");
    },
  };
}

export function openAiProvider(apiKey: string, model: string): AiProvider {
  return {
    name: "openai",
    async complete(system, user) {
      const json = (await postJson(
        "https://api.openai.com/v1/chat/completions",
        { authorization: `Bearer ${apiKey}` },
        {
          model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        },
      )) as { choices?: Array<{ message?: { content?: string } }> };
      return json.choices?.[0]?.message?.content ?? "";
    },
  };
}

export function geminiProvider(apiKey: string, model: string): AiProvider {
  return {
    name: "gemini",
    async complete(system, user) {
      const json = (await postJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { "x-goog-api-key": apiKey },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json" },
        },
      )) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      return json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    },
  };
}

/** Build the configured provider from environment variables, or null if none is configured. */
export function aiProviderFromEnv(env: NodeJS.ProcessEnv = process.env): AiProvider | null {
  const provider = env.VERIFEYE_AI_PROVIDER;
  const model = env.VERIFEYE_AI_MODEL;
  if (provider === "anthropic" && env.ANTHROPIC_API_KEY) {
    return anthropicProvider(env.ANTHROPIC_API_KEY, model || "claude-sonnet-5-5");
  }
  if (provider === "openai" && env.OPENAI_API_KEY && model) {
    return openAiProvider(env.OPENAI_API_KEY, model);
  }
  if (provider === "gemini" && env.GEMINI_API_KEY && model) {
    return geminiProvider(env.GEMINI_API_KEY, model);
  }
  return null;
}

/**
 * Optional Level 2 AI screening. Returns null if the reply does not validate, in which case the
 * caller keeps the deterministic screening result.
 */
export async function aiScreen(
  ai: AiProvider,
  system: string,
  user: string,
): Promise<ScreeningResult | null> {
  try {
    const raw = await ai.complete(system, user);
    return parseStrict(ScreeningResultSchema, raw);
  } catch {
    return null;
  }
}
