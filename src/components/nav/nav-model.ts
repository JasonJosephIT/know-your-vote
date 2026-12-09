/* The section nav's data model (P1-13, spec rev3 §5.3, H15).

   Four items, one model, rendered for both breakpoints by SectionNav: the
   phone bottom bar and the desktop top bar are the same list in the same
   order, only the chrome around them differs (ADR-001 shell parity). The
   order is the only mode-aware part:

     default:  This Week, Officials, News, Elections
     promoted: Elections first (a verified election 0-60 days ahead —
               ModeContext.promoteElections, D08), then the same rest order

   Nothing else reorders: never party, prominence, or "where the voter
   clicked last". H15 forbids a fifth item (no Decisions tab) and names
   these four labels exactly.

   `alsoMatch` absorbs the election family under Elections: the preserved
   election landing (/ballot) plus /races, /candidates, /measures and
   /results (rev3 §5.3 active-state matrix). Elections never links to "/":
   that is This Week's target — the civic root after P1-14 — and pointing
   Elections there would "pretend the root remains the ballot" (rev3 §5.3).
   Old public URLs keep working and keep lighting Elections.

   Pure and server-free on purpose: scripts/verify-nav-section.ts drives
   this seam under plain node (T01/T11 active-state and ordering cases). */

export type NavKey = "this-week" | "officials" | "news" | "elections";

export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  /* Extra path prefixes that light this item. Matched as exact-or-prefix
     with a "/" boundary ("/ballot" never matches "/ballot-mark"). "/" is
     thereby an exact match: startsWith("//") is always false. */
  alsoMatch: readonly string[];
};

export const NAV_ITEMS: readonly NavItem[] = [
  {
    key: "this-week",
    href: "/",
    label: "This Week",
    alsoMatch: [],
  },
  {
    key: "officials",
    href: "/officials",
    label: "Officials",
    alsoMatch: [],
  },
  {
    key: "news",
    href: "/news",
    label: "News",
    alsoMatch: [],
  },
  {
    key: "elections",
    href: "/ballot",
    label: "Elections",
    alsoMatch: ["/races", "/candidates", "/measures", "/results"],
  },
];

/* The nav order. promoteElections is true when the server mode seam
   reports at least one verified election 0-60 days ahead in the scope it
   was read with (D08); with no such election the canonical order stands.
   An unavailable source yields no promotion (safe fallback, §4.1), never
   a wrong-first Elections tab. */
export function navItems(promoteElections: boolean): readonly NavItem[] {
  if (!promoteElections) return NAV_ITEMS;
  const elections = NAV_ITEMS.filter((item) => item.key === "elections");
  const rest = NAV_ITEMS.filter((item) => item.key !== "elections");
  return [...elections, ...rest];
}

export function isActivePath(pathname: string, item: NavItem): boolean {
  return [item.href, ...item.alsoMatch].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`)
  );
}

/* The item a pathname lights, or null when none does (e.g. /admin, /about,
   /methodology — real pages, deliberately not nav sections). */
export function activeNavItem(pathname: string): NavItem | null {
  return navItems(false).find((item) => isActivePath(pathname, item)) ?? null;
}
