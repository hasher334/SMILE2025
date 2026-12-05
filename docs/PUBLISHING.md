# Publishing checklist

Status: **not ready to publish.** The app runs in demo mode. The Instagram sign-in flow is built but has not been run against a Meta app. No live Instagram content is shown, no AI or evidence providers are configured, and its legal text is a draft. The steps below are in the order they usually have to happen.

Meta's current App Review and Platform Terms could not be opened from the build environment. Check them directly at developers.facebook.com before you rely on anything here.

## 1. Decide the launch scope

- Launch as sign-in for **professional (Business or Creator) accounts**. Show their own content and, if approved, public content from business or creator accounts they name.
- Do **not** promise friends' feeds, personal-account messages or other people's Stories. The official API doesn't provide them, and the app says so.

## 2. Accounts you need to create (you)

- A company or individual entity to own the app, with a business email address.
- A **Meta developer account** and a **Meta Business Portfolio**. Complete **business verification**. It is usually required for Advanced Access to the permissions.
- A domain name and HTTPS hosting.
- A **Supabase** project for staging and one for production.
- An **AI provider** account with billing: Anthropic, OpenAI or Google Gemini.
- A **Google Cloud** project with the Fact Check Tools API enabled, and/or a **Brave Search API** plan. Check each provider's terms on caching and storing results, because the pipeline caches verdicts.
- Counsel to review the legal pages.
- Optional: a **Stripe** account if the $4.99 Pro tier ships. An **Apple developer** account if you want an iOS app. The current build is a web app, so an iOS app is separate work.

## 3. Legal text (you and counsel)

- Replace every `[bracketed]` placeholder in `src/lib/legal/content.ts`. That covers the contact address, named providers, minimum age, governing law, liability and warranty wording.
- Clear `LEGAL_DRAFT_NOTICE` once counsel has approved the text.
- Publish the privacy policy and terms at stable public URLs. Meta requires a privacy policy URL and a data-deletion URL or callback for apps that handle user data.

## 4. Meta app setup (you)

- Create an app with the Instagram use case and enable **Business Login for Instagram**.
- Register the production redirect URI: `https://<your-domain>/api/instagram/callback`.
- Add the privacy policy, terms and data-deletion URLs, an app icon and a category.
- Put the app secret in `INSTAGRAM_CLIENT_SECRET`. Generate `INSTAGRAM_TOKEN_ENCRYPTION_KEY` with `openssl rand -base64 32`, use a different key for each environment, and keep it in your secret store. If it is lost, every stored token becomes unreadable and users must reconnect.
- Create test professional accounts for App Review.
- Choose the permissions to request:
  - `instagram_business_basic`: needed for the core feature.
  - `instagram_business_manage_messages`: only if messaging ships. The API only lets you reply inside Meta's messaging window, after the person has written first.
  - Business Discovery: only after its permission and Page requirements are confirmed.

## 5. App Review (you, with our help on screencasts)

- For each permission, submit a written use case, a screencast of the feature working end to end with a real professional account, and test instructions for the reviewer.
- **Reviewers need a working sign-in.** The flow is built, but it has not yet been run against your Meta app. Run it end to end with a test professional account before you submit, and record the screencast from that run.
- Demo data cannot pass review for permissions that read live data.
- Meta can reject a submission or ask for changes. Plan for at least one round.

## 6. Engineering still needed (us)

- Confirm Meta's code-exchange and long-lived token parameters against the live Business Login reference, then run one real sign-in end to end. The build was written without that check.
- Live reads of connected accounts' posts, Reels and Stories where the permissions allow it. Respect the copyright and download settings.
- Business Discovery adapter for public accounts named by the user, behind a feature flag.
- pgvector near-match reuse. The Supabase claim store is built. Embeddings and their model are not chosen yet.
- Data export. Account deletion is built (Settings, Disconnect and delete my data). Other settings are still stored on the device only.
- Webhook signature verification, if messaging or notifications ship.
- Rate limiting shared across instances. The current limiter is in memory.
- A challenge workflow for assessments. The button is disabled.
- Measured latency and load tests against the spec targets. Nothing has been measured yet.
- An accessibility audit and a security review.

## 7. Configuration and secrets (you)

- Enter the values from `.env.example` in the host's secret store, never in git: AI provider key and model, evidence keys, Instagram client ID and redirect URI, Supabase URL and service key.
- Run `scripts/check-migration.sh` against a local PostgreSQL with pgvector, then apply `supabase/migrations/0001_init.sql` to staging first, then production.
- Check that the AI and evidence providers' terms allow the storage and caching the pipeline performs.

## 8. Before going live

- Turn on the AI and evidence providers, and confirm that verdicts show real citations.
- Keep the demo labels on any demo item. Remove the demo banner only for live pages.
- Check that the disclaimers appear in the footer on every page and in the evidence panel.
- Run `npm run typecheck`, `npm test` and `npm run build` in CI.
- Set up error and provider-failure monitoring.
- Agree a process for correcting wrong assessments, and publish it.
