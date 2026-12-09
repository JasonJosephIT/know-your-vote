/* P0-05: the known-public URL and canonical baseline (spec rev3 §11).

   Fails when a listed route loses its page file, its canonical metadata,
   or its sitemap coverage — "a known URL starts returning non-200 or
   loses canonical", checked structurally so no live crawl is required.
   With VERIFY_SITE_URL set (e.g. https://knowyour.vote) the static routes
   are also fetched: each must return 200 and a rel="canonical" link.

   Also runs the unit checks on the URL list builder itself.

   Run: node scripts/verify-urls.mjs */

import { readFileSync, existsSync } from "node:fs";
import {
  buildUrlBaseline,
  canonicalSourceForm,
  sitemapRequiredPrefixes,
} from "../src/lib/url-baseline.ts";

let failures = 0;
function check(name, ok, detail = "") {
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

const baseline = buildUrlBaseline();

/* ---- the builder itself ------------------------------------------------ */
check("baseline is non-empty", baseline.length > 0);
check(
  "baseline paths are unique",
  new Set(baseline.map((e) => e.path)).size === baseline.length
);
check(
  "every entry names a page, a kind and a canonical",
  baseline.every((e) => e.pageFile && e.canonical && (e.kind === "static" || e.kind === "dynamic"))
);
check(
  "static entries start at / and dynamic entries use :params",
  baseline.every((e) =>
    e.kind === "static" ? e.path === "/" || e.path.startsWith("/") : e.path.includes(":")
  )
);

/* ---- route files exist (a known URL cannot 404 structurally) ----------- */
for (const entry of baseline) {
  check(`${entry.path} has a page file (${entry.pageFile})`, existsSync(entry.pageFile));
}

/* ---- canonical metadata declared -------------------------------------- */
for (const entry of baseline) {
  const source = readFileSync(entry.pageFile, "utf8");
  const hasCanonical = /canonical\s*:/.test(source);
  check(`${entry.path} declares a canonical`, hasCanonical, "add alternates: { canonical } to the page metadata");
  if (entry.exactCanonical !== false) {
    const wanted = canonicalSourceForm(entry);
    /* Match the declared canonical VALUE (quotes or template literal), not
       a bare substring (review F10): `"/"` must not pass on any slash. */
    const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exact = new RegExp("canonical:\\s*[\"'`]" + escaped + "[\"'`]");
    check(
      `${entry.path} canonical matches the baseline (${wanted})`,
      exact.test(source),
      "the declared canonical drifted from the baseline entry"
    );
  }
}

/* ---- sitemap covers the required route families ----------------------- */
{
  const sitemap = readFileSync("src/app/sitemap.ts", "utf8");
  for (const prefix of sitemapRequiredPrefixes()) {
    check(
      `sitemap covers ${prefix}`,
      sitemap.includes(`\${BASE}${prefix}`) || sitemap.includes(`"${prefix}`),
      "add the route family to src/app/sitemap.ts"
    );
  }
  check(
    "sitemap still lists the static public pages",
    sitemap.includes("${BASE}/candidates") && sitemap.includes("${BASE}/news") && sitemap.includes("${BASE}/ballot")
  );
}

/* ---- optional live probes (no crawl required) ------------------------- */
const live = process.env.VERIFY_SITE_URL;
if (live) {
  const statics = baseline.filter((e) => e.kind === "static");
  for (const entry of statics) {
    const url = `${live.replace(/\/$/, "")}${entry.path === "/" ? "/" : entry.path}`;
    try {
      const res = await fetch(url, { redirect: "follow" });
      check(`live ${entry.path} returns 200`, res.status === 200, `status ${res.status}`);
      const html = await res.text();
      check(`live ${entry.path} emits rel=canonical`, html.includes('rel="canonical"'));
    } catch (err) {
      check(`live ${entry.path} returns 200`, false, String(err));
    }
  }
} else {
  console.log("  --  live probes skipped (VERIFY_SITE_URL not set)");
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nURL and canonical baseline holds.");
