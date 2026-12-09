"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DistrictChip } from "@/components/features/DistrictChip";
import { DONATE_URL } from "@/components/features/SitePrompts";
import {
  isActivePath,
  navItems,
  type NavItem,
  type NavKey,
} from "@/components/nav/nav-model";

/* One data model (nav-model.ts), two renderings: the phone bar below and
   the desktop bar above are the same items in the same order — only the
   chrome around them differs (ADR-001 shell parity). The four labels are
   H15's exactly: This Week, Officials, News, Elections. No fifth tab.

   Icons stay on the theme's 20-unit grid (20px outline set, interface
   review 2026-10-05): currentColor, 1.75 stroke, drawn here as the nav
   always has — a bare <svg> inside a size-[20px] span. */
const icons: Record<NavKey, React.ReactNode> = {
  /* Calendar. */
  "this-week": (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
      <path
        d="M3.5 8.5h13M7 2.75v3.5M13 2.75v3.5"
        strokeLinecap="round"
      />
    </svg>
  ),
  /* Person — the officials themselves, same figure the old Candidates
     tab used. */
  officials: (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <circle cx="10" cy="7" r="3" />
      <path
        d="M4.5 16.5c.8-2.6 3-4 5.5-4s4.7 1.4 5.5 4"
        strokeLinecap="round"
      />
    </svg>
  ),
  news: (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <path d="M4 5.5h9.5v10H5.5A1.5 1.5 0 0 1 4 14V5.5Z" />
      <path
        d="M13.5 8H16v6.5a1 1 0 0 1-1 1h-1.5M6.5 8.5H11M6.5 11h4.5M6.5 13h3"
        strokeLinecap="round"
      />
    </svg>
  ),
  /* The ballot sheet — elections, races, candidates, measures, results. */
  elections: (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <rect x="4" y="3.5" width="12" height="13" rx="1.5" />
      <path
        d="M7 8h6M7 11h6M7 14h3.5"
        strokeLinecap="round"
      />
    </svg>
  ),
};

/* Donations go through Zeffy, off-site. Same pill size as the district chip so
   the two sit together in either bar (a 1px border like the chip's, so the
   two boxes really are the same height); filled so it reads as an action. */
function DonateLink({ className = "" }: { className?: string }) {
  return (
    <a
      href={DONATE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`items-center rounded-full border border-primary bg-primary px-3 py-1 text-caption text-on-primary transition-colors hover:border-primary-hover hover:bg-primary-hover ${className}`}
    >
      Donate
    </a>
  );
}

export function SectionNav({
  promoteElections = false,
}: {
  /* True when the server mode seam reports a verified election 0-60 days
     ahead (D08): Elections takes the first slot. Defaults to the
     canonical order so the client island is correct before hydration. */
  promoteElections?: boolean;
}) {
  const pathname = usePathname();
  const items: readonly (NavItem & { icon: React.ReactNode })[] = navItems(
    promoteElections
  ).map((item) => ({ ...item, icon: icons[item.key] }));

  /* The operator console (/admin) is a separate surface with its own nav and
     chrome — the voter section nav never belongs there, and must not linger in
     the DOM/tab order behind the console's full-screen shell. */
  if (pathname.startsWith("/admin")) return null;

  return (
    <>
      {/* Mobile: the section nav is at the bottom, so the chip gets its own slim
          bar at the top — the corner voters look in for a location selector.
          Hidden at md:, where it sits in the nav itself.

          A <header>, not a <div> (a11y audit 2026-10-04, fix 5; axe
          "region"). As a child of <body> it is the page's banner landmark,
          so screen-reader users moving by landmark reach Donate and the
          district chip, the only place to change or forget a saved district.
          From md it is display: none and the nav carries both.

          On a short screen (500px tall or less: a landscape phone, or 200%
          and 400% zoom) it is static instead of fixed, at the top of the
          page, and scrolls away with it (globals.css, short:). */}
      <header
        className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-border bg-surface px-3 py-2 short:static md:hidden"
        style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
      >
        <DonateLink className="flex" />
        <DistrictChip />
      </header>

      {/* Static on a short screen too, so it renders where it sits in the
          DOM: at the top of the page, under the header below md. In the flow
          it drops the shadow, which marks a bar floating over the page, and
          its top border becomes a bottom one, so below md the two bars share
          one line between them and the page starts under a line, as it
          does under the md bar. */}
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface shadow-elevation-2 short:static short:border-t-0 short:border-b short:shadow-none md:top-0 md:bottom-auto md:border-t-0 md:border-b"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between px-2 md:px-5">
          <Link
            href="/"
            className="hidden rounded-sm px-2 py-2 font-heading text-h3 text-primary md:block"
          >
            Know Your Vote
          </Link>
          <div className="flex w-full items-stretch justify-around gap-1 p-2 md:w-auto md:justify-end md:gap-2">
            {items.map((item) => {
              const active = isActivePath(pathname, item);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-w-[72px] flex-col items-center gap-[2px] rounded-sm px-2 py-2 text-caption transition-colors md:min-w-[76px] ${
                    active
                      ? "bg-primary-muted text-primary-hover"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  {/* size-[20px], the icons' own grid: this theme's
                      spacing-5 is 24px, which drew them at 1.2x
                      (interface review 2026-10-05). */}
                  <span className="size-[20px]">{item.icon}</span>
                  {item.label}
                  {active && (
                    <span
                      aria-hidden
                      className="absolute bottom-[2px] h-[2px] w-4 rounded-full bg-accent"
                    />
                  )}
                </Link>
              );
            })}
            <DonateLink className="hidden self-center md:flex" />
            <DistrictChip className="hidden self-center md:flex" />
          </div>
        </div>
      </nav>
    </>
  );
}
