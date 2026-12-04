/**
 * Technical feasibility matrix: what each Instagram capability can legitimately do today.
 * This file is the single source of truth for the UI (what is shown as live, restricted or
 * unavailable) and for docs/FEASIBILITY.md. Statuses are conservative: when uncertain, the
 * status is "restricted" and the note says what must be verified before launch.
 */

export type FeatureStatus = "supported" | "restricted" | "unavailable" | "prohibited";

export interface FeatureEntry {
  id: string;
  label: string;
  status: FeatureStatus;
  /** Which official mechanism provides access, or why none does. */
  route: string;
  /** What the app does instead, if anything. */
  fallback: string;
  /** Conditions that must be met before this feature is enabled for real users. */
  conditions: string[];
}

export const FEASIBILITY: FeatureEntry[] = [
  {
    id: "auth.business_login",
    label: "Sign in with Instagram (professional accounts)",
    status: "restricted",
    route: "Business Login for Instagram: the user signs in on Instagram's own page and grants scopes.",
    fallback: "Consumers on personal accounts cannot sign in through this route.",
    conditions: ["Meta app registered", "App Review for instagram_business_basic before non-developer users", "Privacy policy and data deletion callback"],
  },
  {
    id: "auth.password_capture",
    label: "Collect Instagram passwords or session cookies",
    status: "prohibited",
    route: "None. Not permitted by the spec or platform policy.",
    fallback: "Not implemented and not planned.",
    conditions: [],
  },
  {
    id: "content.own_professional_media",
    label: "Read the connected professional account's own posts, Reels and Stories",
    status: "restricted",
    route: "Instagram API with Instagram Login, media endpoints for the authorised account.",
    fallback: "Demo content is shown and labelled as demo until a live connection exists.",
    conditions: ["Authorised account token", "instagram_business_basic approved", "Token stored server-side only"],
  },
  {
    id: "feed.following",
    label: "Personalised home feed and following feed of other accounts",
    status: "unavailable",
    route: "No official API exposes another user's home or following feed.",
    fallback: "Not built. Planned: open the post in Instagram through its official link.",
    conditions: [],
  },
  {
    id: "feed.recommended",
    label: "Recommended content and Explore",
    status: "unavailable",
    route: "No official API exposes recommendations.",
    fallback: "This build's Explore grid shows demo items only, labelled as demo.",
    conditions: [],
  },
  {
    id: "stories.others",
    label: "Stories from accounts the user follows",
    status: "unavailable",
    route: "No official API exposes another user's Stories.",
    fallback: "This build's Stories row shows demo stories only, labelled as demo.",
    conditions: [],
  },
  {
    id: "reels.others",
    label: "Reels from other accounts",
    status: "unavailable",
    route: "No official API exposes other users' Reels for embedded playback.",
    fallback: "This build's Reels viewer plays demo Reels only. Planned: other Reels open in Instagram through its official link.",
    conditions: [],
  },
  {
    id: "posts.public_embed",
    label: "Verification of individual public posts by URL",
    status: "restricted",
    route: "oEmbed Read (public Facebook and Instagram pages and posts). Requires App Review.",
    fallback: "Not built yet. Planned: paste a public post URL and show embed metadata only, after App Review.",
    conditions: ["App Review for oEmbed Read", "Confirm the current response fields in Meta's reference before relying on them"],
  },
  {
    id: "messages.professional",
    label: "Direct messages for a connected professional account",
    status: "restricted",
    route: "Messaging API with instagram_business_manage_messages and webhooks.",
    fallback: "Messages screen states the feature is unavailable and does not show fake conversations.",
    conditions: [
      "App Review for instagram_business_manage_messages",
      "Replies only inside Meta's messaging window after a user has written first",
      "No cold outreach, no group messaging",
    ],
  },
  {
    id: "messages.personal_friends",
    label: "Messages with friends on personal accounts",
    status: "unavailable",
    route: "No official API covers personal-account direct messages.",
    fallback: "Not built. Planned: link out to the conversation in the Instagram app.",
    conditions: [],
  },
  {
    id: "social.likes_comments_others",
    label: "Like, comment and share on other accounts' content",
    status: "unavailable",
    route: "Not exposed for third-party apps.",
    fallback: "This build keeps like and bookmark states on this device only, for demo items. They do not reach Instagram.",
    conditions: [],
  },
  {
    id: "notifications.own_account",
    label: "Notifications about the connected account",
    status: "restricted",
    route: "Webhooks for the connected professional account (subscription and review required).",
    fallback: "This build's Notifications screen is empty. VerifEye does not generate fake activity.",
    conditions: ["Webhook endpoint with signature verification", "App Review"],
  },
  {
    id: "search.instagram",
    label: "Search Instagram accounts and hashtags",
    status: "unavailable",
    route: "Hashtag search is limited to a small number of business queries and is not a general search API.",
    fallback: "This build's Search covers demo content on this device only.",
    conditions: [],
  },
];

export function featureById(id: string): FeatureEntry | undefined {
  return FEASIBILITY.find((f) => f.id === id);
}
