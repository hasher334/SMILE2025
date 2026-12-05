/**
 * Disclaimers and policy text shown in the app.
 * DRAFT: this text has not been reviewed by counsel. Replace every [bracketed] placeholder and
 * clear LEGAL_DRAFT_NOTICE before publishing. Keep this file free of client secrets.
 */

export const CONTACT_PLACEHOLDER = "[Contact address to be added before publication]";

export const LEGAL_DRAFT_NOTICE =
  "Draft text. It has not been reviewed by counsel and must be reviewed before this app is published.";

export const TRADEMARK_LINE =
  "Instagram is a trademark of Meta Platforms, Inc. VerifEye is not made by, affiliated with, or endorsed by Instagram or Meta Platforms, Inc.";

/** Shown under every assessment in the evidence panel. */
export const AI_NOTE =
  "This assessment was produced with AI and is based only on the sources listed. It can be incomplete or wrong. Check the sources before you rely on it.";

/** Shown in the footer of every page. */
export const FOOTER_DISCLAIMERS: string[] = [
  TRADEMARK_LINE,
  "Assessments are AI-assisted, can be wrong, and are not a final statement of truth. 'Verification in progress' means no verdict has been made.",
  "Not professional advice. Do not rely on an assessment for medical, legal or financial decisions without checking a qualified source.",
];

export interface LegalSection {
  title: string;
  paragraphs: string[];
  items?: string[];
}

export const ABOUT_SECTIONS: LegalSection[] = [
  {
    title: "What VerifEye is",
    paragraphs: [
      "VerifEye is an independent app that shows checks of factual claims alongside the content people read, watch and share. It helps people see where a claim is supported, contradicted or missing context.",
      "VerifEye currently runs as a demonstration. The accounts, posts and Reels shown are invented and labelled as demo.",
    ],
  },
  {
    title: "Independence and trademarks",
    paragraphs: [
      TRADEMARK_LINE,
      "Any mention of Instagram describes the service that VerifEye's sign-in and content features would connect to. It does not mean Instagram has reviewed, approved or stands behind VerifEye's assessments.",
    ],
  },
  {
    title: "What the labels mean",
    paragraphs: ["Each label applies to one specific claim, not to a whole post or video."],
    items: [
      "Supported by evidence: at least one retrieved source directly supports the claim. The sources are listed.",
      "Contradicted by evidence: at least one retrieved source directly contradicts the claim.",
      "Missing important context: the claim may be accurate, but sources show that something important is left out.",
      "Misleading: sources show that the claim, as worded, gives a false impression.",
      "Disputed: credible sources disagree.",
      "Insufficient evidence: the retrieved sources do not settle the claim. This is not a finding that the claim is false.",
      "Opinion: a statement of opinion, prediction, question or personal experience. It is not checked.",
      "Verification in progress: no verdict has been made yet. A pending check is never presented as finished.",
    ],
  },
  {
    title: "Limits",
    paragraphs: [
      "AI models make mistakes. Sources can be out of date, incomplete or wrong. A verdict reflects the evidence that could be retrieved when the check ran, and it can change when new evidence appears.",
      "VerifEye does not check content it has not been authorised to process. It does not read private messages, and it does not read accounts you have no permission to access.",
      "An assessment is not professional advice. Do not rely on one for medical, legal or financial decisions without checking a qualified source.",
    ],
  },
  {
    title: "Your control",
    paragraphs: [
      "In Settings you can turn verification off, choose a mode (Passive, Enhanced awareness or Research), and choose which categories are checked. Turning verification off stops checks and removes indicators.",
    ],
  },
  {
    title: "Corrections and contact",
    paragraphs: [
      "If you think an assessment is wrong, tell us the claim and the source you think is relevant. A formal challenge process is not built yet.",
      CONTACT_PLACEHOLDER,
    ],
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: "What we collect",
    paragraphs: [],
    items: [
      "Settings you choose. Stored on your device. Likes and bookmarks in demo mode are kept in memory only and clear when the page reloads.",
      "The text of a claim you are checking, up to 500 characters. We store the title and link of each source retrieved for a claim, but not its excerpt.",
      "When you connect an Instagram professional account: the account's numeric identifier and username, and an access token. The token is encrypted on our server. We request only the permissions you grant on Instagram's sign-in page.",
      "A sign-in cookie for VerifEye. It holds a random value that is httpOnly, and we store only a hash of it.",
      "Basic request information needed to run the service and prevent abuse, such as IP address and request times.",
    ],
  },
  {
    title: "What we do not collect",
    paragraphs: [
      "We do not ask for or store Instagram passwords. We do not read browser cookies or Instagram session identifiers. We do not analyse private messages by default. We do not sell personal data.",
    ],
  },
  {
    title: "Who processes data",
    paragraphs: [
      "AI model providers and evidence search providers receive claim text and source excerpts to produce assessments. Our hosting and database providers store the service's data.",
      "[Named providers to be listed before publication.]",
    ],
  },
  {
    title: "How long we keep data",
    paragraphs: [
      "Cached assessments expire after one day for time-sensitive claims and after thirty days for other claims. Sign-in sessions last thirty days.",
      "When you choose Disconnect and delete my data in Settings, we delete your stored access token, your sign-in sessions and your settings. Disconnecting does not remove VerifEye from your Instagram account. Remove VerifEye from your account's connected apps on Instagram to revoke its access.",
    ],
  },
  {
    title: "Your choices and deleting your data",
    paragraphs: [
      "You can turn verification off, sign out, or disconnect your Instagram account at any time in Settings. Disconnecting deletes the data described above.",
      "For any other request about your data, contact us at the address below.",
      CONTACT_PLACEHOLDER,
    ],
  },
  {
    title: "Children",
    paragraphs: ["VerifEye is not directed at children under 13. [Minimum age to be confirmed with counsel.]"],
  },
  {
    title: "Changes",
    paragraphs: ["We will post changes to this page and update the date at the top."],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: "The service",
    paragraphs: [
      "VerifEye provides demonstration features and, when enabled, checks of content you choose to submit or connect.",
    ],
  },
  {
    title: "Not affiliated",
    paragraphs: [TRADEMARK_LINE],
  },
  {
    title: "Assessments are information",
    paragraphs: [
      "Assessments are informational. You are responsible for checking the sources and for the decisions you make based on them.",
    ],
  },
  {
    title: "Acceptable use",
    paragraphs: [
      "Do not use VerifEye to harass people, to target private individuals, or to try to access accounts or data you are not authorised to access.",
    ],
  },
  {
    title: "Third-party services",
    paragraphs: [
      "Instagram, AI providers and evidence providers have their own terms, which also apply to your use of their services through VerifEye.",
    ],
  },
  {
    title: "No warranty",
    paragraphs: [
      "The service is provided as is, without warranties of accuracy, availability or fitness for a particular purpose, to the extent the law allows. [Counsel to confirm wording.]",
    ],
  },
  {
    title: "Limitation of liability",
    paragraphs: ["[To be drafted by counsel.]"],
  },
  {
    title: "Governing law and contact",
    paragraphs: ["[Governing law to be drafted by counsel.]", CONTACT_PLACEHOLDER],
  },
];
