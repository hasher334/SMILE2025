"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSettings } from "./settings-context";
import { SiteFooter } from "./site-footer";
import { BellIcon, ExploreIcon, HomeIcon, MessageIcon, ProfileIcon, ReelsIcon, SearchIcon, SettingsIcon, ShieldIcon } from "./icons";

const NAV = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/explore", label: "Explore", Icon: ExploreIcon },
  { href: "/reels", label: "Reels", Icon: ReelsIcon },
  { href: "/messages", label: "Messages", Icon: MessageIcon },
  { href: "/notifications", label: "Notifications", Icon: BellIcon },
  { href: "/profile", label: "Profile", Icon: ProfileIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

const BOTTOM = ["/", "/search", "/explore", "/reels", "/profile"];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { settings } = useSettings();

  const verifyLabel = !settings.enabled
    ? "Verification off"
    : settings.mode === "passive"
      ? "Passive mode"
      : settings.mode === "enhanced"
        ? "Enhanced awareness"
        : "Research mode";

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <Link href="/" className="wordmark">
          VerifEye
        </Link>
        <nav>
          <ul>
            {NAV.map(({ href, label, Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link href={href} className={`nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
                    <Icon size={24} filled={active && href === "/"} />
                    <span>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <span className="status-pill">
            <ShieldIcon size={14} /> {verifyLabel}
          </span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link href="/" className="wordmark mobile-only">
            VerifEye
          </Link>
          <span className="status-pill">
            <ShieldIcon size={14} /> {verifyLabel}
          </span>
          <div className="topbar-icons">
            <Link href="/messages" aria-label="Messages" className="icon-link">
              <MessageIcon size={22} />
            </Link>
            <Link href="/notifications" aria-label="Notifications" className="icon-link">
              <BellIcon size={22} />
            </Link>
          </div>
        </header>

        <div className="demo-banner" role="note">
          Demo mode. Accounts and posts shown here are invented. Live content appears only after an authorised Instagram connection.
        </div>

        <main className="content">{children}</main>
        <SiteFooter />
      </div>

      <nav className="bottom-nav" aria-label="Primary">
        {NAV.filter((n) => BOTTOM.includes(n.href)).map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={`bn-link${active ? " active" : ""}`} aria-label={label} aria-current={active ? "page" : undefined}>
              <Icon size={24} filled={active && href === "/"} />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
