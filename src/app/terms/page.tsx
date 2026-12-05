import { LegalPage } from "@/components/legal-page";
import { TERMS_SECTIONS } from "@/lib/legal/content";

export const metadata = { title: "Terms · VerifEye" };

export default function TermsPage() {
  return <LegalPage title="Terms" sections={TERMS_SECTIONS} />;
}
