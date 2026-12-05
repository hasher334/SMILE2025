# VerifEye (proof of concept)

An Instagram-style browsing interface with independent, evidence-based fact-check indicators.
Tagline: *Your feed. Independently verified.*

This build is a **demo**. It runs on invented accounts and posts. It does not connect to live Instagram content.
Read [`docs/FEASIBILITY.md`](docs/FEASIBILITY.md) before planning any launch.

## What works today

| Area | State |
|---|---|
| Home feed, Stories row, Reels timeline, Explore grid, Search, Profile, Notifications, Messages, Settings | Built, demo data only, labelled "Demo" |
| Verification indicators (8 classifications), evidence sheet, Passive / Enhanced / Research modes, per-category control, full disable | Built |
| Verification pipeline Levels 1 to 4 (cache, screening, evidence research, contradiction-seeking pass) | Built. Live results need an AI judge and an evidence source (see below). |
| AI adapters for Anthropic, OpenAI and Gemini (strict JSON validation, fail closed) | Built. Not yet exercised against live APIs. |
| Evidence adapters: Google Fact Check Tools API, Brave Search | Built. Not yet exercised against live APIs. |
| Instagram Business Login: start, state-checked callback, code exchange, long-lived token, professional-account check, encrypted token storage, sessions, sign-out, disconnect and delete | Built. Not yet run against a live Meta app. Needs your app credentials and App Review. |
| Supabase schema with pgvector and RLS, plus persistent claim, connection and session stores | Built. The migration is checked against local PostgreSQL 16 with pgvector (`scripts/check-migration.sh`). Not applied to any hosted project. Without Supabase, data stays in memory. |
| Messaging with friends on personal accounts | **Not possible** through the official API. The Messages screen says so. |

## Behaviour without configuration

With no AI judge or evidence source configured, every factual claim shows **"Verification in progress"** with the reason. The app does not invent citations or verdicts. Opinions, predictions, questions and personal experience are classified as "Opinion" and are not researched.

## Running it

```bash
npm install
cp .env.example .env.local        # optional: add provider keys
npm run dev                       # http://localhost:3000
```

Checks:

```bash
npm run typecheck
npm test                          # 114 tests: screening, pipeline invariants, prompt injection, Instagram scopes and account rules, token encryption, sessions, Supabase mapping, source scan
npm run build
sudo -u postgres scripts/check-migration.sh   # needs a local PostgreSQL 16 with pgvector
```

## Configuration

Server-side variables only. Nothing is exposed to the browser. See `.env.example`.

- `VERIFEYE_AI_PROVIDER` and its key select the AI judge. Without one, claims stay pending.
- `GOOGLE_FACT_CHECK_API_KEY` and/or `BRAVE_SEARCH_API_KEY` supply evidence. Without one, claims stay pending.
- `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET`, `INSTAGRAM_REDIRECT_URI` and `INSTAGRAM_TOKEN_ENCRYPTION_KEY` enable sign-in. Without them the sign-in route returns 503. The encryption key is 32 random bytes in base64 (`openssl rand -base64 32`).
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` enable persistent storage. In production, accounts refuse to run on in-memory storage.

`GET /api/status` reports which providers are configured, by name only.

## Architecture

```
src/
  app/                    Next.js routes (pages and API)
    api/verify            POST: validated claims -> pipeline -> assessments (rate limited)
    api/instagram/*       Business Login start and callback (state checked, code exchanged on the server)
    api/account/*         Signed-in account, sign-out, disconnect and delete
    api/status            Non-secret configuration status
  components/             Feed, Stories, Reels, evidence sheet, settings context, hooks
  lib/
    verification/
      screening.ts        Level 2 rules (browser-safe)
      claims.ts           Server-side claim keys (sha256 of normalised text)
      cache.ts            Level 1 store and methodology versioning
      pipeline.ts         Levels 1 to 4 and the invariants
      ai.ts               Provider adapters
      evidence.ts         Evidence adapters
      schema.ts           Strict zod schemas for model output
      sanitize.ts         Untrusted-content wrapping and injection screening
    instagram/
      features.ts         Feasibility matrix (drives the Settings screen)
      oauth.ts            Authorisation URL and CSRF state cookie
      token.ts            Code exchange, long-lived token, refresh, profile (server only)
      config.ts           Meta app settings from the environment
    server/
      crypto.ts           AES-256-GCM for stored tokens (fails closed without a key)
      connections.ts      Connected accounts with encrypted tokens, in memory or Supabase
      sessions.ts         Sign-in sessions; only the SHA-256 of the cookie value is stored
      account.ts          Sign-in, session resolution, token refresh, deletion
      supabase-rest.ts    Minimal PostgREST client with the service role (server only)
      stores.ts           Chooses Supabase or in-memory stores from the environment
      ratelimit.ts        In-memory fixed-window limiter
    demo/content.ts       Invented demo data
supabase/migrations/      Schema with RLS
supabase/tests/           Assertions run by scripts/check-migration.sh
tests/                    Vitest suites
docs/FEASIBILITY.md       Investigation findings and open items
```

## Design rules this build follows

- **Verdicts need citations.** A "supported" or "contradicted" result must cite a source the pipeline actually retrieved. Unknown citation ids are dropped and the verdict is downgraded.
- **Pending is pending.** Failed retrieval, invalid model output or missing providers leave the claim pending. Pending results are never cached.
- **Research Mode needs two publishers** before a definitive verdict.
- **Untrusted text stays in its box.** Posts and sources are wrapped and the model cannot call tools or change accounts.
- **Scroll-aware work.** Only visible items are verified, and requests are aborted when an item scrolls away.
- **No credential capture.** The code never asks for an Instagram password and never reads Instagram's cookies or session ids (a test enforces this). VerifEye's own sign-in cookie holds a random token, and only its hash is stored.
- **Tokens stay on the server.** The Instagram access token is encrypted before it is stored and is never sent to the browser. Disconnect deletes it.

## Disclaimers and legal text

Every page shows the non-affiliation and AI-limitation disclaimers in its footer. Each assessment shows an AI note. `/about`, `/privacy` and `/terms` hold the disclaimers and policy text. That text is a draft until counsel reviews it. See `src/lib/legal/content.ts`.

## Publishing

`docs/PUBLISHING.md` lists what has to happen before the app can be published: accounts, legal review, the Meta app and App Review, the engineering still to be built, and configuration.

## Known gaps before any real launch

- Live sign-in has not been run against a real Meta app. The code-exchange parameters need checking against Meta's current reference.
- Live reads of connected accounts' media. Sign-in and storage are built; media reads are not.
- Semantic near-match reuse via pgvector embeddings. The column exists, but no embeddings are written.
- Challenge workflow for assessments (the button is disabled).
- Webhooks, consent records and data-export tooling.
- Latency and load tests. The spec's targets are not yet measured.
- Platform approvals listed in `docs/FEASIBILITY.md`.

## Brand

The name, palette, icons and layout are original. The product is not an official Meta or Instagram product and does not use their logos or trade dress.
