# Technical feasibility: Instagram access for VerifEye

Status: working assumptions for the proof of concept, dated 2026-12-04.
The machine-readable matrix is `src/lib/instagram/features.ts`. The Settings screen renders the same data.

## Verification status of this document

- Meta's developer documentation could **not** be fetched directly from the build container (the egress proxy refused the connection). Findings below come from web search results that quote Meta's pages.
- Every "restricted" or "unavailable" status must be re-checked against the live Meta documentation and the Meta App Review requirements before launch.

## What the research found

| Topic | Finding | Source |
|---|---|---|
| Basic Display API | Reported as shut down on 4 Dec 2024, with no direct replacement for personal accounts. | [Meta: update on Instagram Basic Display API](https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api) (from search) |
| Instagram API with Instagram Login | Covers professional (Business and Creator) accounts. | [Business Login for Instagram](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) |
| Scopes | `instagram_business_basic` is the base scope. `instagram_business_manage_messages` is layered on top for messaging. | Same page |
| Messaging rules | Only users who have messaged the account first can be replied to. Standard replies sit inside a 24-hour window. A Human Agent tag extends this (reported as 7 days). No group messaging. Conversations inactive for 30 days drop out of the API. | [Messaging API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api), [Messenger Platform policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy) (from search) |
| Recent tag change | Search results report that from 27 Apr 2026, requests with CONFIRMED_EVENT_UPDATE, ACCOUNT_UPDATE or POST_PURCHASE_UPDATE tags return error 100. Verify before relying on tags. | Messaging changelog (from search) |
| oEmbed Read | Public Facebook and Instagram posts only. Needs App Review. Rate limits are published for app tokens. | [oEmbed Read](https://developers.facebook.com/documentation/development/features-reference/oembed-read), [oEmbed updates](https://developers.facebook.com/blog/post/2025/04/08/oembed-updates/) (from search) |
| oEmbed response fields | **Unresolved.** Sources disagree on whether `thumbnail_url` and related fields still exist and on the cut-over date (1 Oct vs 3 Nov 2025). The adapter must not depend on these fields until verified. | Same |

## Feasibility matrix

Legend: **supported** = official route exists for this use. **restricted** = official route exists but needs App Review, consent or a platform condition. **unavailable** = no official route. **prohibited** = not permitted by the spec or platform terms.

| Capability | Status | Route or reason | What the build does |
|---|---|---|---|
| Sign in with Instagram (professional accounts) | restricted | Business Login for Instagram, user signs in on Instagram's own page | Builds the authorisation URL with a CSRF `state`, exchanges the code on the server and stores the token encrypted. Not yet run against a live Meta app. |
| Collect passwords, session cookies or tokens from the Instagram site | **prohibited** | Not permitted | Not implemented. A test scans `src/` for browser cookie, session-id and password-field code. VerifEye's own sign-in cookie holds a random token, and only its hash is stored. |
| Own professional account's posts, Reels, Stories | restricted | Instagram API with Instagram Login | Demo content only. |
| Personalised home feed, following feed | unavailable | No official API | Demo feed only. |
| Recommended content, Explore | unavailable | No official API | Demo grid only. |
| Other people's Stories | unavailable | No official API | Demo Stories only. |
| Other people's Reels | unavailable | No official API for embedded playback | Demo Reels only. |
| Individual public posts by URL | restricted | oEmbed Read, App Review | Not built. |
| Direct messages, professional account | restricted | Messaging API, App Review, 24-hour window, reply only | Messages page explains the status. No fake conversations. Composer not built. |
| Direct messages with friends on personal accounts | unavailable | No official API | Messages page says so. Nothing is simulated. |
| Like, comment, share on others' content | unavailable | Not exposed | Like and bookmark are local to the device, for demo items. |
| Notifications for a connected account | restricted | Webhooks, App Review | Empty screen. |
| General Instagram search | unavailable | Hashtag search is limited | Searches demo content only. |

## Decisions that follow from this

1. **"Exact replica" is not pursued.** The spec asks for familiar interaction patterns without copying proprietary branding or misrepresenting the product as official. The UI uses its own name, palette, icons and layout.
2. **Friends' personal-account messages cannot be delivered through an official API.** Building that would require credential capture or scraping, which the spec and platform terms prohibit. The app says so rather than faking it.
3. **Verification works on content the app is authorised to process.** The verification engine takes explicit inputs (demo content, or content the user submits, or authorised media later). It never reaches into an account on its own.
4. **Without evidence and AI providers, every claim stays "pending".** The app never fabricates a citation or a verdict.

## Items to verify before launch

- Current Meta App Review requirements and data-use policy for each restricted scope.
- Exact Business Login token endpoint parameters. The build uses the documented authorisation and token hosts. The code-exchange form and the long-lived exchange were written from search results and not checked against Meta's live reference.
- oEmbed Read response schema.
- Current messaging window, tag and error-code rules.
- Rate limits for the messaging and media endpoints.
- Whether an AI provider's terms permit sending the claim text and source excerpts described in Settings.
