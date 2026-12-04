import { describeRuntime } from "@/lib/verification/runtime";

export const runtime = "nodejs";

/**
 * Non-secret status for the Settings screen: which providers are configured, by name only.
 * Never returns keys, key prefixes or lengths.
 */
export function GET(): Response {
  const { aiProvider, evidenceProvider } = describeRuntime();
  return Response.json(
    {
      verification: { aiProvider, evidenceProvider, evidenceConfigured: evidenceProvider !== null },
      instagram: {
        configured: Boolean(process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_REDIRECT_URI),
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
