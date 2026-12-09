/* T07–T10: the county-hub carousel and stable-person news (P1-17, spec
   rev3 §5.1/§5.2/§7/§10; owner: F).

   Drives the pure matcher (person-news-match.ts) and source-checks the
   hub components and the /api/news extension:

     - T08 matcher: full name -> named, surname alone -> related (and
       stays related when ambiguous), multi-name articles match each
       person independently, aliases count, every result records the
       matcher version;
     - §5.2 share contract: state+county always travel with official=,
       never a raw address/ZIP/coordinate;
     - exact copy: the no-news and failure strings, the H18 group label,
       the city "coming in a later update" note;
     - the person relation is applied by C's loader before pagination
       (no limit(50) proxy in the official branch);
     - names-only projections: no unofficial numerals in the hub subtree.

   Run: node scripts/verify-county-hub.ts */

import { readFileSync } from "node:fs";
import {
  matchNewsToPerson,
  MATCHER_VERSION,
} from "../src/lib/person-news-match.ts";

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

/* ---- 1. T08 matcher --------------------------------------------------- */

const person = {
  display_name: "Alexandra Chen",
  legal_name: null,
  aliases: ["Alex Chen"],
};
const otherChen = { display_name: "Robert Chen" };

{
  const m = matchNewsToPerson({ title: "Alexandra Chen speaks on housing" }, person);
  check("full name in title -> named", m.relation === "named");
  check("basis records where the name hit", m.basis === "full-name-in-title:Alexandra Chen");
  check("matcher version is recorded", m.matcherVersion === MATCHER_VERSION);
}
{
  const m = matchNewsToPerson({ title: "Commission news", summary: "Alexandra Chen voted yes." }, person);
  check("full name in summary -> named (weaker basis)", m.relation === "named" && m.basis === "full-name-in-summary:Alexandra Chen");
}
{
  const m = matchNewsToPerson({ title: "Chen secures funding for ports" }, person);
  check("surname alone -> related, never named", m.relation === "related");
  check("surname-only basis", m.basis === "surname-only:chen");
}
{
  const m = matchNewsToPerson({ title: "Chen secures funding for ports" }, person, [otherChen]);
  check("ambiguous surname stays related (T08)", m.relation === "related");
  check("ambiguity is recorded, not guessed away", m.basis === "ambiguous-surname:chen");
}
{
  const m = matchNewsToPerson({ title: "Alex Chen rallies volunteers" }, person);
  check("reviewed alias matches as named", m.relation === "named");
}
{
  /* A multi-name article matches each person independently; no "main". */
  const a = matchNewsToPerson({ title: "Alexandra Chen and Robert Chen debate" }, person, [otherChen]);
  const b = matchNewsToPerson({ title: "Alexandra Chen and Robert Chen debate" }, otherChen, [person]);
  check("multi-name article: each person matches on their own name", a.relation === "named" && b.relation === "named");
}
{
  const m = matchNewsToPerson({ title: "Unrelated headline about ports" }, person);
  check("no mention -> none", m.relation === "none" && m.basis === null);
}

/* ---- 2. source checks: hub, carousel, API ----------------------------- */

const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\\u2019/g, "\u2019");
const hub = read("src/components/features/CountyHub.tsx");
const carousel = read("src/components/features/CountyCarousel.tsx");
const api = read("src/app/api/news/route.ts");

check(
  "share URL carries state and county (§5.1/§5.2)",
  /shareBase = `\/\?state=/.test(hub) && /&county=/.test(hub)
);
check(
  "share URL never carries address/ZIP/coordinates",
  !/[?&](zip|address|lat|lng)=|\bcoordinates?\b/i.test(hub + carousel)
);
check(
  "selection appends official= to the share base",
  /&official=\$\{encodeURIComponent\(personId\)\}/.test(carousel)
);
check(
  "no-news copy is exact (§5.2)",
  hub.includes("We haven\u2019t collected recent stories for this person.")
);
check(
  "pipeline-failure copy is exact (§5.2)",
  hub.includes("We couldn\u2019t load these stories.")
);
check(
  "H18 group label is exact for the hub (§5.2)",
  hub.includes("Projected incoming \u00b7 Unofficial")
);
check(
  "the city note is exact and present",
  hub.includes("Citywide view and city officials: coming in a later update.")
);
check(
  "unknown selection keeps the unfiltered hub (§5.2)",
  hub.includes("That selection is unavailable. The county roster below is unfiltered.")
);
check(
  "verified outsider gets the mismatch state and a profile link",
  hub.includes("doesn&rsquo;t serve this county") && /\/officials\//.test(hub)
);
check(
  "selection announces the panel title, not the feed (§5.2)",
  /aria-live="polite"/.test(hub)
);
check(
  "carousel buttons carry aria-pressed and stable person keys",
  /aria-pressed={selected}/.test(carousel) && /key=\{id\}/.test(carousel)
);
check(
  "no autoplay or carousel timers",
  !/setInterval|autoplay|setTimeout\(.*scroll/i.test(carousel)
);
check(
  "api accepts the official person param (§8)",
  /official: z/.test(api) && /getOfficialNews\(/.test(api)
);
check(
  "official branch does not use the 50-row limit as a count",
  !/limit\(50\)/.test(api.split("if (parsed.data.official)")[1]?.split("let metro")[0] ?? "limit(50)")
);
check(
  "names-only: no unofficial numerals in the hub subtree (H18)",
  !/percent|margin|votes:|reporting/i.test(hub)
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
