import { LegalPage } from "@/components/legal-page";
import { PRIVACY_SECTIONS } from "@/lib/legal/content";

export const metadata = { title: "Privacy · VerifEye" };

export default function PrivacyPage() {
  return <LegalPage title="Privacy" sections={PRIVACY_SECTIONS} />;
}
