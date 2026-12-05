export interface InstagramConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Null until the Meta app is configured. Routes answer 503 rather than fake a connection. */
export function instagramConfigFromEnv(env: NodeJS.ProcessEnv = process.env): InstagramConfig | null {
  const clientId = env.INSTAGRAM_CLIENT_ID;
  const clientSecret = env.INSTAGRAM_CLIENT_SECRET;
  const redirectUri = env.INSTAGRAM_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}
