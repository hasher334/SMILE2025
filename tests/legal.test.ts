import { describe, expect, it } from "vitest";
import {
  ABOUT_SECTIONS,
  AI_NOTE,
  FOOTER_DISCLAIMERS,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
  TRADEMARK_LINE,
} from "@/lib/legal/content";

const allText = () =>
  [
    ...FOOTER_DISCLAIMERS,
    AI_NOTE,
    ...[ABOUT_SECTIONS, PRIVACY_SECTIONS, TERMS_SECTIONS].flatMap((sections) =>
      sections.flatMap((s) => [s.title, ...s.paragraphs, ...(s.items ?? [])]),
    ),
  ].join("\n");

describe("disclaimers", () => {
  it("state independence from Instagram and Meta on every page footer", () => {
    expect(FOOTER_DISCLAIMERS).toContain(TRADEMARK_LINE);
    expect(TRADEMARK_LINE).toMatch(/not made by, affiliated with, or endorsed by Instagram or Meta Platforms, Inc\./);
  });

  it("say AI assessments can be wrong and are not a final statement of truth", () => {
    expect(AI_NOTE).toMatch(/can be incomplete or wrong/);
    expect(FOOTER_DISCLAIMERS.join(" ")).toMatch(/not a final statement of truth/);
  });

  it("explain that pending means no verdict", () => {
    expect(FOOTER_DISCLAIMERS.join(" ")).toMatch(/'Verification in progress' means no verdict has been made/);
    expect(allText()).toMatch(/A pending check is never presented as finished/);
  });

  it("never claim approval or verification by Instagram or Meta", () => {
    expect(allText()).not.toMatch(/official instagram|meta-approved|approved by (instagram|meta)|endorsed by meta/i);
  });

  it("privacy text states that passwords and session cookies are not collected", () => {
    const privacy = PRIVACY_SECTIONS.flatMap((s) => s.paragraphs).join(" ");
    expect(privacy).toMatch(/do not ask for or store Instagram passwords/i);
    expect(privacy).toMatch(/do not read browser cookies or Instagram session identifiers/i);
  });

  it("every policy section has content", () => {
    for (const s of [...ABOUT_SECTIONS, ...PRIVACY_SECTIONS, ...TERMS_SECTIONS]) {
      expect(s.title.length).toBeGreaterThan(0);
      expect((s.paragraphs.length + (s.items?.length ?? 0))).toBeGreaterThan(0);
    }
  });
});
