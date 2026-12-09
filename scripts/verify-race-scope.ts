/* "Show races for": the control on the home page and in Candidates → Your
   races that narrows either page to the statewide races, one county's races
   or one U.S. House district's race (founder, 2026-10-13: "Both pages").

   What must hold:

     1. parseRaceScope (src/lib/race-scope.ts) reads ?show= into one of four
        shapes, and anything it can't confirm is covered -- a county we don't
        cover, a district not in the covered list, junk, an empty list from a
        failed read -- is "all", the page as it was before the control.
     2. raceScopeValue writes each scope back as the value parseRaceScope
        reads, and districtOptions lists each covered district once, by
        number, with every covered county it reaches.
     3. RaceScopePicker is a plain GET form a voter can use with JavaScript
        off: a visible label, a native select named "show", a submit button,
        no onChange (WCAG 3.2.2: applied on submit, never on change), the
        options built from COVERED_COUNTIES and the covered districts, and no
        "use client".
     4. The home page passes ?show= to the parser, puts the picker right
        after the "On this page" row with action "/", and keeps today's
        rendering for "all": the shared ballot, the House-race step and the
        coverage summary, with the news column outside the switch so it
        stays in every view.
     5. Candidates → Your races puts the same picker on the races view with
        action "/candidates" and view=races, carries the URL's district and
        county but never a ZIP, and renders YourRaces, unchanged, for "all".
     6. Every narrowed view has a plain "See all races" link back.
     7. No "On this page" chip jumps to nothing: for every scope, each chip
        BallotAtAGlance keeps lands on a section the page renders in that
        scope (the House chip only with the House step, the statewide and
        ballot-question chips only with the shared ballot, the news chip
        only when HomeNews has stories to render), a row left with no chip
        renders nothing, and "all" keeps all four chips, the row as it was
        before the picker.

   Run: node scripts/verify-race-scope.ts */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COVERED_COUNTIES } from "../src/lib/counties.ts";
import {
  districtOptions,
  homeSections,
  parseRaceScope,
  raceScopeValue,
  type RaceScope,
} from "../src/lib/race-scope.ts";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");
/* Source with comments removed and whitespace collapsed, so a check reads
   the code and not a comment describing it. */
const code = (rel: string) =>
  read(rel)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}
const same = (a: RaceScope, b: RaceScope) =>
  JSON.stringify(a) === JSON.stringify(b);

console.log("1. parseRaceScope");
const COVERED = ["FL-20", "FL-25", "FL-27", "FL-10"];
const ALL: RaceScope = { kind: "all" };
const cases: Array<[string, string | string[] | undefined, readonly string[], RaceScope]> = [
  ["missing", undefined, COVERED, ALL],
  ["empty", "", COVERED, ALL],
  ["all", "all", COVERED, ALL],
  ["statewide", "statewide", COVERED, { kind: "statewide" }],
  ["covered county (Miami-Dade)", "county-12086", COVERED, { kind: "county", fips: "12086" }],
  ["covered county (Orange)", "county-12095", COVERED, { kind: "county", fips: "12095" }],
  ["uncovered county (Duval)", "county-12031", COVERED, ALL],
  ["county with no FIPS", "county-", COVERED, ALL],
  ["covered district", "district-FL-27", COVERED, { kind: "district", district: "FL-27" }],
  ["unknown district", "district-FL-99", COVERED, ALL],
  ["district outside the covered list", "district-FL-1", COVERED, ALL],
  ["district with the read failed (empty list)", "district-FL-27", [], ALL],
  ["junk", "<script>", COVERED, ALL],
  ["a bare FIPS", "12086", COVERED, ALL],
  ["a bare district", "FL-27", COVERED, ALL],
  ["case matters", "Statewide", COVERED, ALL],
  ["surrounding spaces", " statewide ", COVERED, { kind: "statewide" }],
  ["a repeated param: the first wins", ["county-12011", "statewide"], COVERED, { kind: "county", fips: "12011" }],
];
for (const [name, show, list, want] of cases) {
  const got = parseRaceScope(show, list);
  check(name, same(got, want), JSON.stringify(got));
}

console.log("\n2. raceScopeValue and districtOptions");
for (const scope of [
  ALL,
  { kind: "statewide" } as RaceScope,
  ...COVERED_COUNTIES.map((c): RaceScope => ({ kind: "county", fips: c.fips })),
  ...COVERED.map((d): RaceScope => ({ kind: "district", district: d })),
]) {
  check(
    `${raceScopeValue(scope)} reads back as itself`,
    same(parseRaceScope(raceScopeValue(scope), COVERED), scope)
  );
}
const options = districtOptions([
  { district: "FL-27", countyName: "Miami-Dade" },
  { district: "FL-20", countyName: "Miami-Dade" },
  { district: "FL-20", countyName: "Broward" },
  { district: "FL-9", countyName: "Orange" },
  { district: "FL-10", countyName: "Orange" },
]);
check(
  "each district once, sorted by number (9 before 10 before 20)",
  options.map((o) => o.district).join(",") === "FL-9,FL-10,FL-20,FL-27",
  options.map((o) => o.district).join(",")
);
check(
  "a district across a county line names both covered counties, in COVERED_COUNTIES order",
  options.find((o) => o.district === "FL-20")?.counties === "Miami-Dade and Broward",
  options.find((o) => o.district === "FL-20")?.counties
);
check("no pairs, no options", districtOptions([]).length === 0);

console.log("\n3. RaceScopePicker");
const pickerRaw = read("src/components/features/RaceScopePicker.tsx");
const picker = code("src/components/features/RaceScopePicker.tsx");
check("is a server component (no \"use client\")", !/["']use client["']/.test(pickerRaw));
check("is a GET form with the action it is given", /<form action=\{action\} method="get"/.test(picker));
check(
  "has a visible label \"Show races for\" tied to the select",
  /<label htmlFor="race-scope" className="(?![^"]*sr-only)[^"]*">\s*Show races for\s*<\/label>/.test(picker) &&
    /<select key=\{raceScopeValue\(scope\)\} id="race-scope" name=\{RACE_SCOPE_PARAM\}/.test(picker)
);
check("the select's name is show", /RACE_SCOPE_PARAM = "show"/.test(read("src/lib/race-scope.ts")));
check("no onChange anywhere: applied on submit, never on change", !/onChange|onInput|\.submit\(/.test(picker));
check("has a submit button labelled Show", /<Button type="submit" variant="secondary"> Show <\/Button>/.test(picker));
check(
  "uses the site's select recipe (16px text-body, border-border-input)",
  /className="[^"]*\bborder-border-input\b[^"]*\btext-body\b[^"]*"/.test(picker)
);
check("preselects the current choice", /defaultValue=\{raceScopeValue\(scope\)\}/.test(picker));
check(
  "options: All races, Statewide races, then the two groups",
  /<option value="all">All races<\/option> <option value="statewide">Statewide races<\/option> <optgroup label="County races">/.test(picker) &&
    /<optgroup label="U.S. House district">/.test(picker)
);
check(
  "county options come from COVERED_COUNTIES as county-<fips>",
  /COVERED_COUNTIES\.map\(\(c\) => \( <option key=\{c\.fips\} value=\{`county-\$\{c\.fips\}`\}>/.test(picker)
);
check(
  "district options come from the covered districts as district-<district>",
  /districts\.map\(\(d\) => \( <option key=\{d\.district\} value=\{`district-\$\{d\.district\}`\}>/.test(picker)
);
check("hidden inputs are only what the page passes in", /type="hidden" name=\{name\} value=\{value\}/.test(picker));
check("fits a 320px screen: full width below sm, min-w-0", /w-full min-w-0[^"]*sm:w-auto/.test(picker));

console.log("\n4. Home page and the preserved ballot landing (P1-14)");
const home = code("src/app/(public)/page.tsx");
const landing = code("src/components/features/BallotLanding.tsx");
check(
  "home passes ?show= through to the preserved landing at the same URL (H14)",
  /<BallotLanding show=\{sp\.show\} electionMode=\{electionMode\} \/>/.test(home)
);
check(
  "the landing reads ?show= and passes it to the parser with the covered districts",
  /parseRaceScope\( show, districts\.map\(\(d\) => d\.district\) \)/.test(landing)
);
check(
  "the picker sits right after the \"On this page\" row, with action \"/ballot\"",
  /(?:<ArchiveLabel mode=\{electionMode\} \/> )?<BallotAtAGlance sections=\{homeSections\(scope\)\} \/> <RaceScopePicker action="\/ballot" scope=\{scope\} districts=\{districtOptions\(districts\)\} \/>/.test(landing)
);
check("a narrowed view says what it shows and links back to the landing", /<ScopeNote scope=\{scope\} allHref="\/ballot" \/>/.test(landing));
check(
  "county and district render ScopedRaces; all and statewide the shared ballot, tracked as before",
  /scope\.kind === "county" \|\| scope\.kind === "district" \? \( <> (?:<ArchiveLabel mode=\{electionMode\} \/> )?<ScopedRaces scope=\{scope\} \/> <\/> \) : \( <> (?:<ArchiveLabel mode=\{electionMode\} \/> )?\{ballotRendered && <TrackView event="ballot_viewed" \/>\} <SharedBallot seam \/> <\/> \)/.test(landing)
);
{
  const gate = landing.indexOf("{showAll && (");
  const block = gate >= 0 ? landing.slice(gate) : "";
  check("showAll is exactly the \"all\" scope", /const showAll = scope\.kind === "all";/.test(landing));
  check(
    "the zigzag and the House-race step show only for \"all\"",
    gate >= 0 &&
      /<SectionDivider variant="zigzag" \/>/.test(block) &&
      /<section id="house-race"/.test(block) &&
      /<LocationEntry/.test(block) &&
      /See your races for \{saved\.district\}/.test(block)
  );
  /* A narrowed view is exactly the landing — no coverage summary — and
     the hub home keeps its one summary after the news (home PR A). */
  check(
    "the coverage summary shows only on the whole view, never in a narrowed one",
    !landing.includes("<CoverageSummary") &&
      (home.match(/<CoverageSummary/g) ?? []).length === 1 &&
      home.indexOf("<CoverageSummary") > home.indexOf("<HomeNews")
  );
  check(
    "the masthead, banner and news column are outside the switch; the jump list stays in every scoped view",
    home.indexOf("<HomeMasthead />") < home.indexOf("{legacyScope ?") &&
      home.indexOf("<DeadlineBanner") < home.indexOf("{legacyScope ?") &&
      home.indexOf("<VotingResources") < home.indexOf("{legacyScope ?") &&
      home.indexOf("<HomeNews") > home.indexOf("{legacyScope ?") &&
      landing.indexOf("<BallotAtAGlance") < landing.indexOf('scope.kind === "county"')
  );
}

console.log("\n5. Candidates → Your races");
const cand = code("src/app/(public)/candidates/page.tsx");
check("reads ?show= and passes it to the parser", /parseRaceScope\( sp\.show, districts\.map\(\(d\) => d\.district\) \)/.test(cand));
check(
  "the picker is on the races view, action \"/candidates\", with the hidden fields",
  /\{view === "races" && \( <RaceScopePicker action="\/candidates" scope=\{raceScope\} districts=\{districtOptions\(districts\)\} hidden=\{pickerHidden\} \/> \)\}/.test(cand)
);
check("its hidden fields start with view=races", /const pickerHidden: Record<string, string> = \{ view: "races" \};/.test(cand));
check(
  "carries a district only with its county (worked out from an old ZIP or a one-county district), never a ZIP or an address",
  /if \(sp\.district && pickerCounty\) pickerHidden\.district = sp\.district;/.test(cand) &&
    /if \(pickerCounty\) pickerHidden\.county = pickerCounty;/.test(cand) &&
    /pickerCounty = \(await resolveZip\(zip\)\)\.countyFips;/.test(cand) &&
    !/pickerHidden\.(zip|address)|pickerHidden\[/.test(cand)
);
check(
  "\"all\" is today's YourRaces, unchanged",
  /\{view === "races" && raceScope\.kind === "all" && \( <YourRaces zip=\{zip\} district=\{district\} county=\{county\} scope=\{scope\} \/> \)\}/.test(cand)
);
check(
  "statewide, county and district need no location",
  /raceScope\.kind === "statewide" && <SharedBallot \/>/.test(cand) &&
    /\(raceScope\.kind === "county" \|\| raceScope\.kind === "district"\) && \( <ScopedRaces scope=\{raceScope\} \/> \)/.test(cand)
);
check("a narrowed view links back to the races view", /<ScopeNote scope=\{raceScope\} allHref=\{allRacesHref\} \/>/.test(cand));

console.log("\n6. ScopedRaces");
const scoped = code("src/components/features/ScopedRaces.tsx");
check("is a server component", !/["']use client["']/.test(read("src/components/features/ScopedRaces.tsx")));
check("a county shows its races through racesForCounty and CountyRaces", /await racesForCounty\(fips\)/.test(scoped) && /<CountyRaces county=\{county\.name\} races=\{races\} \/>/.test(scoped));
check("a district shows its House race through districtRace", /await districtRace\(district\)/.test(scoped));
check(
  "a decided district race is said as not on the ballot, with the holder and DECIDED_TAG",
  /won&rsquo;t be printed on the November ballot/.test(scoped) && /DECIDED_TAG\[decided\.decided\]/.test(scoped)
);
check("a failed district read says so (houseRaceNotLoaded)", /houseRaceNotLoaded\(district\)/.test(scoped));
check("the way back is a plain \"See all races\" link", /<Link href=\{allHref\}[^>]*> See all races <\/Link>/.test(scoped));
check("headings are h2, under each page's h1", /<h2 id="district-race-heading"/.test(scoped) && /<h2 id="county-races-heading"/.test(scoped));

console.log("\n7. \"On this page\" never jumps to nothing");
{
  /* Which chip each section flag gates, read from BallotAtAGlance's chip
     list: each entry from its guard to its href. */
  const glance = code("src/components/features/BallotAtAGlance.tsx");
  const list = glance.slice(glance.indexOf("const chips = ["), glance.indexOf("].filter(Boolean)"));
  const entry = (target: string) => {
    const at = list.indexOf(`href: "#${target}"`);
    if (at < 0) return "";
    const start = Math.max(list.lastIndexOf("},", at), list.lastIndexOf("[", at));
    return list.slice(start, at);
  };
  check(
    "each chip is gated by its section's flag; the news chip by whether HomeNews has stories",
    /^(?:\[|\},) statewide && races\.length > 0 && \{/.test(entry("statewide-races")) &&
      /^(?:\[|\},) questions && measures\.length > 0 && \{/.test(entry("ballot-questions")) &&
      /^(?:\[|\},) house && \{/.test(entry("house-race")) &&
      /^(?:\[|\},) news && \{ label: "Election news", $/.test(entry("home-news")),
    ["statewide-races", "ballot-questions", "house-race", "home-news"].map(entry).join(" | ")
  );
  {
    /* news is the same read and filter HomeNews renders from: HomeNews
       returns null exactly when railItems() is empty. */
    const news = code("src/components/features/HomeNews.tsx");
    check(
      "the news chip waits on homeNewsHasItems, which is HomeNews's own items",
      /const \[races, measures, news\] = await Promise\.all\(\[ getStatewideRaces\(\), getActiveMeasures\(\), homeNewsHasItems\(\), \]\);/.test(glance) &&
        /export async function homeNewsHasItems\(\) \{ return \(await railItems\(\)\)\.length > 0; \}/.test(news) &&
        /const items = await railItems\(\); if \(items\.length === 0\) return null;/.test(news) &&
        /catch \{ return \[\]; \}/.test(news)
    );
  }
  check(
    "an unpassed flag is true, so the row with no sections is the row as before",
    /const \{ statewide = true, questions = true, house = true \} = sections;/.test(glance)
  );
  check(
    "a row with no chip left renders nothing",
    /\]\.filter\(Boolean\) as \{ label: string; href: string; className\?: string \}\[\]; if \(chips\.length === 0\) return null;/.test(glance)
  );
  check(
    "a row with only the phones-only news chip is phones-only too (no empty row on a desktop)",
    /chips\.every\(\(c\) => c\.className === "lg:hidden"\) \? "flex flex-col gap-2 lg:hidden" : "flex flex-col gap-2"/.test(glance) &&
      /<nav aria-labelledby="on-this-page" className=\{rowClass\}>/.test(glance)
  );

  /* What the home page renders, per scope, from the switches checked in 4:
     the shared ballot (#statewide-races in SharedBallot, #ballot-questions
     in BallotQuestions, which SharedBallot renders) outside county and
     district; the House step (#house-race) only under showAll, which is
     exactly "all"; the news (#home-news) in every view, when HomeNews has
     stories, and nowhere when it has none. */
  check(
    "the jump targets are where the switches put them",
    /<section id="statewide-races"/.test(read("src/components/features/SharedBallot.tsx")) &&
      /<BallotQuestions \/>/.test(code("src/components/features/SharedBallot.tsx")) &&
      /<section id="ballot-questions"/.test(read("src/components/features/BallotQuestions.tsx")) &&
      /id="home-news"/.test(read("src/components/features/NewsRail.tsx")) &&
      (landing.match(/id="house-race"/g) ?? []).length === 1 &&
      landing.indexOf('id="house-race"') > landing.indexOf("{showAll && (")
  );
  const rendered = (scope: RaceScope, news: boolean) => {
    const shared = scope.kind !== "county" && scope.kind !== "district";
    return new Set([
      ...(shared ? ["statewide-races", "ballot-questions"] : []),
      ...(scope.kind === "all" ? ["house-race"] : []),
      ...(news ? ["home-news"] : []),
    ]);
  };
  const chipsFor = (scope: RaceScope, news: boolean) => {
    const s = homeSections(scope);
    return [
      ...(s.statewide ? ["statewide-races"] : []),
      ...(s.questions ? ["ballot-questions"] : []),
      ...(s.house ? ["house-race"] : []),
      ...(news ? ["home-news"] : []),
    ];
  };
  for (const news of [true, false]) {
    for (const scope of [
      ALL,
      { kind: "statewide" } as RaceScope,
      ...COVERED_COUNTIES.map((c): RaceScope => ({ kind: "county", fips: c.fips })),
      { kind: "district", district: "FL-27" } as RaceScope,
      { kind: "district", district: "FL-10" } as RaceScope,
    ]) {
      const chips = chipsFor(scope, news);
      const there = rendered(scope, news);
      const dead = chips.filter((c) => !there.has(c));
      const missing = [...there].filter((t) => !chips.includes(t));
      check(
        `${raceScopeValue(scope)}, ${news ? "with" : "without"} news: every chip lands on a rendered section, and every section has its chip`,
        dead.length === 0 && missing.length === 0,
        `dead: ${dead.join(", ") || "none"}; missing: ${missing.join(", ") || "none"}`
      );
    }
  }
  check(
    "\"all\" with news keeps all four chips",
    chipsFor(ALL, true).join(",") === "statewide-races,ballot-questions,house-race,home-news"
  );
  check(
    "a county or district view without news has no chip, so the row renders nothing",
    chipsFor({ kind: "district", district: "FL-27" }, false).length === 0 &&
      COVERED_COUNTIES.every((c) => chipsFor({ kind: "county", fips: c.fips }, false).length === 0)
  );
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nverify-race-scope: all checks passed.");
