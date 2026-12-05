export interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

/** A fetch stand-in that records every request and answers with the handler's response. */
export function makeFetch(handler: (req: Recorded) => Response | Promise<Response>): {
  fetch: typeof fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const body =
      typeof init?.body === "string"
        ? init.body
        : init?.body instanceof URLSearchParams
          ? init.body.toString()
          : null;
    const rec: Recorded = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body,
    };
    calls.push(rec);
    return handler(rec);
  }) as typeof fetch;
  return { fetch: impl, calls };
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
