import Link from "next/link";
import { FOOTER_DISCLAIMERS } from "@/lib/legal/content";

/** Disclaimers shown at the bottom of every page. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <ul>
        {FOOTER_DISCLAIMERS.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <nav aria-label="Policies">
        <Link href="/about">About and disclaimers</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </footer>
  );
}
