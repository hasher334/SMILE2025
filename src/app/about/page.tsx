import { LegalPage } from "@/components/legal-page";
import { ABOUT_SECTIONS } from "@/lib/legal/content";

export const metadata = { title: "About and disclaimers · VerifEye" };

export default function AboutPage() {
  return <LegalPage title="About and disclaimers" sections={ABOUT_SECTIONS} />;
}
