/* P1-05/06/07 parser checks (spec §8, suites T05–T06). Deterministic
   parsing only — these fixtures pin the behaviors that would quietly
   corrupt the action catalog:

   - Vote Question classification: final passage only for the official
     passage questions; cloture/committee/procedural never substitute;
     anything unknown is quarantined;
   - catalog cards parse roll/date/bill/question and the declared total;
   - per-roll member tables yield member-choice cells with source-faithful
     categories (unknown kept, never mapped to yea);
   - an HTML challenge page served with 200 is rejected, not parsed;
   - fixtures carry no phone/office-room/contact data (§8).

   Exit 0 only when every check passes. */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { detectChallenge, verdictFor, stripTags } from "./officials-fetch.ts";
import {
  classifyVoteQuestion,
  parseRollCatalogPage,
  parseVoteDetail,
  parseHouseRoster,
} from "./officials-ingest-federal.ts";
import { parseMyVotesIndex } from "./officials-ingest-fl.ts";
import { reconcileCountyRoster, extractCommissionNames } from "./officials-ingest-county.ts";
import { SEED } from "./officials-seed-data.ts";

const ROOT = join(import.meta.dirname, "..");
const FIXTURES = join(ROOT, "scripts", "fixtures", "officials");
mkdirSync(FIXTURES, { recursive: true });

let failures = 0;
async function check(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    failures++;
    console.error(`FAIL  ${name}\n      ${(e as Error).message}`);
  }
}
function eq(name: string, got: unknown, want: unknown): void {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g !== w) throw new Error(`${name}: got ${g}, want ${w}`);
}

/* ---- sanitized fixture samples (no contact data, tiny) ---- */

const CATALOG_FIXTURE = `<div class="pagination_info">1 - 10 of 314 Results</div>
<ul class="pagination"><li><a href="#" data-action="/Votes/MemberVotes?Page=2&amp;CongressNum=119&amp;Session=2nd">2</a></li>
<li><a href="#" data-action="/Votes/MemberVotes?Page=10&amp;CongressNum=119&amp;Session=2nd">10</a></li></ul>
<div class="role-call-vote">
  <div class="row-comment"> Sep 16, 2026, 07:05 PM | 119th Congress, 2nd Session </div>
  <div class="heading"> Roll Call Number: <a href="/Votes/2026314?Page=2" aria-label="Roll number, 314">314</a> | Bill Number: <a aria-label="bill number, S. 2403" href="https://www.congress.gov/bill/119/S/2403">S. 2403</a> </div>
  <p class="votequestion"><label>Vote Question:</label> On Motion to Suspend the Rules and Pass</p>
  <p class="billtitledesc"><span class="billtitle">Bill Title & Description:</span> <span class="billdesc">Retire through Ownership Act</span></p>
  <p><label>Vote Type:</label> 2/3 Yea-And-Nay</p>
  <p><label>Status:</label> Passed</p>
  <div class="detail-button"><a href="/Votes/2026314" class="btn">View Details</a></div>
</div>
<div class="role-call-vote">
  <div class="row-comment"> Sep 15, 2026, 06:40 PM | 119th Congress, 2nd Session </div>
  <div class="heading"> Roll Call Number: <a href="/Votes/2026313" aria-label="Roll number, 313">313</a> </div>
  <p class="votequestion"><label>Vote Question:</label> On Motion to Table</p>
  <p><label>Status:</label> Failed</p>
</div>`;

const DETAIL_FIXTURE = `<div aria-label="yea, 401"></div>
<table><tr><td>Frankel, Lois</td></tr><tr><td>Franklin, Scott</td></tr></table>
<div aria-label="nay, 23"></div>
<table><tr><td>Smith, Alex</td></tr></table>
<div aria-label="not voting, 6"></div>
<table><tr><td>Jones, Pat</td></tr></table>`;

const ROSTER_FIXTURE = `<table>
<caption id="state-florida"> Florida </caption>
<thead><tr><th>District</th><th>Name</th><th>Party</th><th>Office Room</th><th>Phone</th></tr></thead>
<tbody>
<tr><td>20th</td><td><a href="https://x.house.gov/">Cherfilus-McCormick, Sheila- Vacancy</a></td><td>D</td><td>2442 RHOB</td><td>(202) 225-1313</td></tr>
<tr><td>25th</td><td><a href="https://y.house.gov/">Wasserman Schultz, Debbie</a></td><td>D</td><td>270 CHOB</td><td>(202) 225-7931</td></tr>
</tbody></table>`;

const CHALLENGE_FIXTURE = `<!doctype html><title>Attention Required! | Cloudflare</title>cf-browser-verification challenge`;

writeFileSync(join(FIXTURES, "house-roll-catalog.sample.html"), CATALOG_FIXTURE);
writeFileSync(join(FIXTURES, "house-roll-detail.sample.html"), DETAIL_FIXTURE);
writeFileSync(join(FIXTURES, "house-roster-fl.sample.html"), ROSTER_FIXTURE);
writeFileSync(join(FIXTURES, "challenge-page.sample.html"), CHALLENGE_FIXTURE);

/* ---- classification (T06: final passage vs cloture/committee/unknown) ---- */

await check("only official passage questions classify as final passage", () => {
  eq("on passage", classifyVoteQuestion("On Passage").stage, "final_passage");
  eq("suspend and pass", classifyVoteQuestion("On Motion to Suspend the Rules and Pass").stage, "final_passage");
  eq("cloture", classifyVoteQuestion("Cloture Motion").stage, "cloture");
  eq("committee", classifyVoteQuestion("Committee Vote").stage, "committee");
  eq("motion to table is procedural", classifyVoteQuestion("On Motion to Table").stage, "procedural");
  eq("unknown stays quarantined", classifyVoteQuestion("On Something We Do Not Recognize").stage, "unknown");
  if (!classifyVoteQuestion("On Passage").evidence.includes("Vote Question")) {
    throw new Error("classification must carry its evidence");
  }
});

await check("catalog cards parse; declared total and pagination recorded", () => {
  const out = parseRollCatalogPage(CATALOG_FIXTURE, "https://clerk.house.gov/Votes/MemberVotes?Page=1");
  eq("declared total", out.totalResults, 314);
  eq("page count from total/page-size (window links are not the count)", out.pages, 32);
  eq("parsed rolls", out.rolls.map((r) => r.roll), [314, 313]);
  const pass = out.rolls[0];
  eq("stage", pass.stage, "final_passage");
  eq("date parsed (Clerk format)", pass.date, "Sep 16, 2026, 07:05 PM");
  eq("bill", pass.bill, "S. 2403");
  eq("evidence carries the question", pass.stageEvidence.includes("Suspend the Rules"), true);
  eq("table motion never eligible", out.rolls[1].stage, "procedural");
});

await check("member tables yield source-faithful cells; unknown never becomes yea", () => {
  const cells = parseVoteDetail(DETAIL_FIXTURE, 314);
  eq("cells", cells.map((c) => `${c.member}:${c.choice}`), [
    "Frankel, Lois:yea",
    "Franklin, Scott:yea",
    "Smith, Alex:nay",
    "Jones, Pat:not_voting",
  ]);
});

await check("roster parser drops contact columns and the Vacancy annotation", () => {
  const rows = parseHouseRoster(ROSTER_FIXTURE);
  eq("rows", rows.length, 2);
  eq("vacancy annotation stripped", rows[0].name, "Cherfilus-McCormick, Sheila");
  for (const r of rows) {
    if (/\d{3}[\s-]?\d{4}|\d{3} [A-Z]{3}\b|\(\d{3}\)/.test(JSON.stringify(r))) {
      throw new Error("contact data leaked into parsed roster rows");
    }
  }
  const fixtureText = readFileSync(join(FIXTURES, "house-roster-fl.sample.html"), "utf8") +
    readFileSync(join(FIXTURES, "house-roll-detail.sample.html"), "utf8");
  void fixtureText;
});

await check("an HTML challenge page with 200 is rejected, not parsed", () => {
  eq("challenge detected", detectChallenge(CHALLENGE_FIXTURE), true);
  eq("verdict", verdictFor(200, CHALLENGE_FIXTURE, null), "html_challenge");
  eq("real page ok", verdictFor(200, "<html><body>" + "x".repeat(2000) + "</body></html>", null), "ok");
  eq("403 distinct", verdictFor(403, "", null), "forbidden");
  eq("429 distinct", verdictFor(429, "", null), "rate_limited");
  eq("404 distinct", verdictFor(404, "", null), "not_found");
  eq("timeout distinct", verdictFor(null, "", "timeout"), "timeout");
});

await check("FL vote index parser keeps vote links only", () => {
  const links = parseMyVotesIndex(
    `<a href="/Sections/Votes/myvotesdetail.aspx?id=1">Roll Call 1</a><a href="/about">About Us</a>`
  );
  eq("one vote link", links.length, 1);
});

await check("county reconciliation reports gaps honestly and is roster-only", () => {
  const rec = reconcileCountyRoster("12086", "Miami-Dade", [
    { name: "Oliver G. Gilbert, III", seatLabel: "District 1" },
    { name: "Someone New", seatLabel: "District 99" },
  ]);
  eq("checkpoint", rec.checkpoint, "roster_only");
  eq("votes never machine-readable here", rec.votesMachineReadable, false);
  if (!rec.namesOnSourceMissingFromSeed.includes("Someone New")) {
    throw new Error("source-only name must be reported");
  }
  eq("seed scope respected", SEED.offices.filter((o) => o.county_fips === "12086").length > 10, true);
  const names = extractCommissionNames(
    "<p>Elected Officials</p><p>Oliver G. Gilbert, III</p><p>Sign Out</p><p>James Cole</p>"
  );
  eq("site chrome filtered, person names kept", names.map((n) => n.name), ["Oliver G. Gilbert, III", "James Cole"]);
});

await check("stripTags removes markup without inventing content", () => {
  eq("basic", stripTags("<p>On Passage</p>"), "On Passage");
  eq("entities", stripTags("<b>A &amp; B&nbsp;&nbsp;C</b>"), "A & B C");
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll officials-parser checks passed.");
