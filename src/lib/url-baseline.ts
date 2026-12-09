/* P0-05: the known-public URL and canonical baseline (spec rev3 §11).

   Candidate and race pages carry traffic; this list is what must keep
   working. scripts/verify-urls.mjs fails when a listed route loses its
   page, its canonical tag, or its sitemap coverage — so a later change
   cannot quietly break an indexed URL. No live crawl is required: the
   offline checks are structural, and the optional live probes run only
   when VERIFY_SITE_URL is set.

   Legacy URLs are part of the contract (spec rev3 §5.1): existing
   `?zip=` links on these routes stay readable — query strings are not
   routes, and no legacy path is removed. */

export type UrlBaselineEntry = {
  /* Route path. Dynamic routes use the Next param name. */
  path: string;
  kind: "static" | "dynamic";
  /* The page file that must exist to serve it. */
  pageFile: string;
  /* The canonical this page must declare in its metadata (P0-05: a listed
     route that loses its canonical fails the baseline). Dynamic entries
     use the same param syntax as `path`. */
  canonical: string;
  /* false when the page builds its canonical from a helper rather than a
     literal the checker can match — presence is still required. */
  exactCanonical?: boolean;
};

const PUBLIC = "src/app/(public)";

export function buildUrlBaseline(): UrlBaselineEntry[] {
  return [
    { path: "/", kind: "static", pageFile: `${PUBLIC}/page.tsx`, canonical: "/" },
    { path: "/ballot", kind: "static", pageFile: `${PUBLIC}/ballot/page.tsx`, canonical: "/ballot" },
    { path: "/candidates", kind: "static", pageFile: `${PUBLIC}/candidates/page.tsx`, canonical: "/candidates" },
    { path: "/news", kind: "static", pageFile: `${PUBLIC}/news/page.tsx`, canonical: "/news" },
    { path: "/news/outlet", kind: "static", pageFile: `${PUBLIC}/news/outlet/page.tsx`, canonical: "/news/outlet" },
    { path: "/methodology", kind: "static", pageFile: `${PUBLIC}/methodology/page.tsx`, canonical: "/methodology" },
    { path: "/privacy", kind: "static", pageFile: `${PUBLIC}/privacy/page.tsx`, canonical: "/privacy" },
    { path: "/privacy/how-it-works", kind: "static", pageFile: `${PUBLIC}/privacy/how-it-works/page.tsx`, canonical: "/privacy/how-it-works" },
    { path: "/about", kind: "static", pageFile: `${PUBLIC}/about/page.tsx`, canonical: "/about" },
    { path: "/terms", kind: "static", pageFile: `${PUBLIC}/terms/page.tsx`, canonical: "/terms" },
    { path: "/races/:raceId", kind: "dynamic", pageFile: `${PUBLIC}/races/[raceId]/page.tsx`, canonical: "/races/:raceId" },
    /* This page builds its canonical with pickHref(raceId, selected), so
       only declaration presence is checked. */
    { path: "/races/:raceId/issues", kind: "dynamic", pageFile: `${PUBLIC}/races/[raceId]/issues/page.tsx`, canonical: "/races/:raceId/issues", exactCanonical: false },
    { path: "/candidates/:candidateId", kind: "dynamic", pageFile: `${PUBLIC}/candidates/[candidateId]/page.tsx`, canonical: "/candidates/:candidateId" },
    { path: "/measures/:measureId", kind: "dynamic", pageFile: `${PUBLIC}/measures/[measureId]/page.tsx`, canonical: "/measures/:measureId" },
    { path: "/news/outlet/:slug", kind: "dynamic", pageFile: `${PUBLIC}/news/outlet/[slug]/page.tsx`, canonical: "/news/outlet/:slug" },
  ];
}

/* The sitemap must keep covering these route families (P0-05). */
export function sitemapRequiredPrefixes(): string[] {
  return ["/candidates", "/races/", "/candidates/", "/measures/", "/news"];
}

/* Turns a baseline path into the metadata source form the page declares:
   `/races/:raceId` -> `/races/${raceId}` (template literal). */
export function canonicalSourceForm(entry: UrlBaselineEntry): string {
  return entry.canonical.replace(/:([A-Za-z]+)/g, "${$1}");
}
