/* T01/T11: the section nav model (P1-13, spec rev3 §5.3 / §10).

   Drives the pure seam in src/components/nav/nav-model.ts — no server, no
   DOM, no clock. What it pins:

     - exactly four items with H15's labels (This Week, Officials, News,
       Elections) and no fifth tab;
     - canonical order vs D08 promotion (Elections first when the mode
       seam reports a verified election 0-60 days ahead);
     - the active-state matrix from rev3 §5.3: /, /officials/*, /news/*,
       /ballot, /races/*, /candidates/*, /measures/*, /results/*;
     - old public URLs (the election family) keep lighting Elections and
       stay reachable — nothing redirects away from them;
     - Elections never points at "/" (the civic root is This Week's);
     - "/" is an exact match, and prefixes match on a "/" boundary only;
     - exactly one section lights at a time; non-sections (/about,
       /methodology, /admin) light none.

   Run: node scripts/verify-nav-section.ts */

import { readFileSync } from "node:fs";
import {
  activeNavItem,
  isActivePath,
  NAV_ITEMS,
  navItems,
} from "../src/components/nav/nav-model.ts";

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

/* --- 1. The model itself: four items, H15 labels, no fifth tab --------- */

check("exactly four items (H15, no fifth tab)", NAV_ITEMS.length === 4);
check(
  "labels are H15's exactly",
  NAV_ITEMS.map((i) => i.label).join("|") ===
    "This Week|Officials|News|Elections",
  NAV_ITEMS.map((i) => i.label).join("|")
);
check(
  "canonical order: This Week, Officials, News, Elections",
  navItems(false).map((i) => i.key).join("|") ===
    "this-week|officials|news|elections"
);

/* --- 2. Mode-aware ordering (D08) ------------------------------------- */

check(
  "promoted order: Elections first, rest canonical",
  navItems(true).map((i) => i.key).join("|") ===
    "elections|this-week|officials|news"
);
check(
  "promotion is a permutation — nothing dropped or duplicated",
  [...navItems(true)].map((i) => i.key).sort().join("|") ===
    [...NAV_ITEMS].map((i) => i.key).sort().join("|")
);

/* --- 3. Route contract ------------------------------------------------ */

const elections = NAV_ITEMS.find((i) => i.key === "elections")!;
check(
  "Elections links to the preserved election landing, never to /",
  elections.href === "/ballot" && !elections.alsoMatch.includes("/"),
  elections.href
);
check(
  "Elections absorbs the election family",
  ["/races", "/candidates", "/measures", "/results"].every((p) =>
    elections.alsoMatch.includes(p)
  ),
  elections.alsoMatch.join("|")
);
check(
  "This Week owns the civic root",
  NAV_ITEMS.find((i) => i.key === "this-week")!.href === "/"
);

/* --- 4. Active-state matrix (rev3 §5.3) ------------------------------- */

const expected: [string, string | null][] = [
  ["/", "this-week"],
  ["/officials", "officials"],
  ["/officials/some-person-id", "officials"],
  ["/news", "news"],
  ["/news/some-person-id", "news"],
  ["/ballot", "elections"],
  ["/races/some-race", "elections"],
  ["/candidates/some-candidate", "elections"],
  ["/measures/some-measure", "elections"],
  ["/results", "elections"],
  ["/results/2026-general", "elections"],
  /* Non-sections: real pages, deliberately not in the nav. */
  ["/about", null],
  ["/methodology", null],
  ["/admin", null],
  ["/admin/queue", null],
  /* Prefix boundary: "/ballot" must not light "/ballot-mark". */
  ["/ballot-mark", null],
  ["/newss", null],
  ["/officialsx", null],
];

for (const [path, key] of expected) {
  const item = activeNavItem(path);
  const got = item ? item.key : null;
  check(
    `active(${path}) === ${key}`,
    got === key,
    `got ${got}`
  );
}

/* Every tested path lights at most one section. */
for (const [path] of expected) {
  const lit = NAV_ITEMS.filter((item) => isActivePath(path, item));
  check(
    `exactly one section at most: ${path}`,
    lit.length <= 1,
    lit.map((i) => i.key).join("|")
  );
}

/* Old public URLs light Elections and nothing else (P1-13 acceptance:
   "All old URLs still reachable and highlight 'Elections'"). */
for (const path of ["/ballot", "/races/x", "/candidates/x", "/measures/x"]) {
  check(
    `old URL highlights Elections: ${path}`,
    activeNavItem(path)?.key === "elections"
  );
}

/* --- 5. P1-13 review P3s: the caching contract ------------------------ */

/* N3: SectionNavMode must stay request-API-free and scope-constant. A
   cookie or header read here would make every shared-layout page dynamic
   (or leak one visitor's county into cached HTML). */
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const strip = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const navMode = strip(read("src/components/nav/SectionNavMode.tsx"));
check(
  "SectionNavMode reads no cookies/headers/searchParams (layout stays static-safe)",
  !/\b(cookies|headers|searchParams|draftMode|connection|unstable_noStore)\b/.test(
    navMode.replace(/getElectionMode|promoteElections|SectionNav/g, "")
  ) && !/next\/headers/.test(navMode)
);
check(
  "SectionNavMode scope is the constant statewide read",
  /countyFips:\s*null/.test(navMode) && !/DISTRICT_COOKIE|COUNTY_COOKIE|kyv\./.test(navMode)
);
check(
  "SectionNavMode reads the verified mode seam only",
  /getElectionMode\(/.test(navMode)
);

/* N2: static pages bake the nav order at build, so every public page must
   refresh at least daily (revalidate <= 86400) or be per-request dynamic.
   That bounds how stale the D08 promotion can be when the 60-day window
   opens or an election passes. */
const PAGES = [
  "src/app/(public)/about/page.tsx",
  "src/app/(public)/ballot/page.tsx",
  "src/app/(public)/candidates/page.tsx",
  "src/app/(public)/candidates/[candidateId]/page.tsx",
  "src/app/(public)/measures/[measureId]/page.tsx",
  "src/app/(public)/methodology/page.tsx",
  "src/app/(public)/news/page.tsx",
  "src/app/(public)/news/outlet/page.tsx",
  "src/app/(public)/news/outlet/[slug]/page.tsx",
  "src/app/(public)/officials/page.tsx",
  "src/app/(public)/officials/directory/page.tsx",
  "src/app/(public)/page.tsx",
  "src/app/(public)/privacy/page.tsx",
  "src/app/(public)/privacy/how-it-works/page.tsx",
  "src/app/(public)/races/[raceId]/page.tsx",
  "src/app/(public)/races/[raceId]/issues/page.tsx",
  "src/app/(public)/results/[election]/page.tsx",
  "src/app/(public)/terms/page.tsx",
];
for (const p of PAGES) {
  const src = strip(read(p));
  const dynamic = /cookies\(\)|force-dynamic/.test(src);
  const m = src.match(/export const revalidate = (\d+)/);
  const ok = dynamic || (m !== null && Number(m[1]) <= 86400);
  check(
    `nav order cannot stay stale >1 day: ${p}`,
    ok,
    dynamic ? "dynamic" : m ? `revalidate=${m[1]}` : "no revalidate, not dynamic"
  );
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
