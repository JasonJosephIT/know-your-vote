/* P1-07 county ingest adapter (spec §8, ticket P1-07). Dry-run only:
   reconciles the four covered counties' official commission/executive
   rosters against the reviewed seed, and emits ROSTER-ONLY coverage
   checkpoints — which the surfacing rule reads as "votes hidden for every
   member of this body" (H13), never as a completeness claim.

   County agendas/minutes are ingest evidence, not a meetings calendar (§7).
   Where machine-readable recorded votes do not exist, the body launches
   roster-only and the gap is reported — a convenient subset of agenda PDFs
   is never "completeness".

   Run: node scripts/officials-ingest-county.ts */

import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchSource } from "./officials-fetch.ts";
import { SEED } from "./officials-seed-data.ts";

export interface CountyRosterRow {
  name: string;
  seatLabel: string | null;
}

export interface CountyReconciliation {
  countyFips: string;
  countyName: string;
  sourceVerifiedNames: number;
  seedRosterSeats: number;
  matchedBySeat: number;
  namesOnSourceMissingFromSeed: string[];
  namesInSeedMissingFromSource: string[];
  votesMachineReadable: false;
  checkpoint: "roster_only";
}

/* Reconcile one county: source-stated roster rows vs the seed's county
   seats. Matching is by normalized display name against the reviewed seed
   (names alone never merge identities — this is a reconciliation report,
   not an identity decision). */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

export function reconcileCountyRoster(
  countyFips: string,
  countyName: string,
  sourceRows: CountyRosterRow[]
): CountyReconciliation {
  const seedNames = new Set(SEED.persons.map((p) => norm(p.display_name)));
  const seedSeats = SEED.offices.filter(
    (o) => o.level === "county" && o.county_fips === countyFips && o.position_type !== "county_mayor"
  );

  const sourceNorm = sourceRows.map((r) => ({ ...r, key: norm(r.name) }));
  const namesMissing = sourceNorm.filter((r) => !seedNames.has(r.key)).map((r) => r.name);
  const seedNamesForCounty = SEED.offices
    .filter((o) => o.county_fips === countyFips)
    .map((o) => {
      const t = SEED.tenures.find((x) => x.office_id === o.office_id);
      return t ? SEED.persons.find((p) => p.person_id === t.person_id)?.display_name ?? null : null;
    })
    .filter((x): x is string => x !== null);
  const missingFromSource = seedNamesForCounty.filter((n) => !sourceNorm.some((r) => r.key === norm(n)));

  return {
    countyFips,
    countyName,
    sourceVerifiedNames: sourceRows.length,
    seedRosterSeats: seedSeats.length,
    matchedBySeat: seedSeats.length - missingFromSource.length,
    namesOnSourceMissingFromSeed: namesMissing,
    namesInSeedMissingFromSource: missingFromSource,
    votesMachineReadable: false,
    checkpoint: "roster_only",
  };
}

/* Nav/footer text wears title case too — filter to person-shaped names and
   drop a deny list of the site-chrome words seen in real captures. */
const NAME_DENY =
  /District|Commission|County|Meeting|Search|Public|Home|Menu|Services|Government|Contact|Privacy|Policy|Board|Offic|News|Calendar|Video|Archive|Icon|Profile|Preferences|Sign|Interest|Pickup|Taxes|Passes|Bill Pay|Apps|Press|Social|Media|Portal|Benefits|Employee|Labor|Relations|Reports|Agenda|Engagement|Trade|Consortium|Division|Hall of Fame|ADA|Applications|Data|Directory|Site Map|Center|Agencies|Consumer|Involved|Orlando|Volunteer|Economic|Business|Resources|Upload|Career|Fire|Rescue|Corrections|Jobs|Hiring|Hub|Enrollment|Retirement|Follow|Area|MINDMATTERS|Examiner|Disclaimer|Chairman|Vice Chairman|Related|Links|Operations|Pages|Outside|Real Estate|Septic|Sewer|Transportation|Surtax|Property|Investment|Service|Stay Safe|EEO|Statement|Retirees|Provide|Feedback|Update|Logout|Out|Mobile|Transit|Water|Pay|Bulky|Waste|Clerk|Sheriff|Login|Categories|Information|Open|Stay|About|Film|Protocol|Women|Wire|Miami|Information|Description|TV|Title/i;

export function extractCommissionNames(html: string): CountyRosterRow[] {
  const rows: CountyRosterRow[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/>([A-Z][A-Za-z\u00C0-\u00FF\.\'\-, "]{3,42})</g)) {
    const name = m[1].trim().replace(/\s+/g, " ");
    if (!/^[A-Z][A-Za-z\u00C0-\u00FF\.\'\-]+(?: [A-Z\""][A-Za-z\u00C0-\u00FF\.\'\-\""]*){1,4}(?:, (?:III|II|IV|Jr\.?|Sr\.?))?$/.test(name)) continue;
    if (name.split(" ").length < 2) continue;
    if (NAME_DENY.test(name)) continue;
    if (!seen.has(name)) {
      seen.add(name);
      rows.push({ name, seatLabel: null });
    }
  }
  return rows;
}

function stageDir(): string {
  const dir = path.join(tmpdir(), "kyv-officials-staging", "county");
  mkdirSync(dir, { recursive: true });
  return dir;
}

const COUNTY_PAGES: Array<{ fips: string; name: string; url: string }> = [
  { fips: "12086", name: "Miami-Dade", url: "https://www.miamidade.gov/global/government/commission/home.page" },
  { fips: "12011", name: "Broward", url: "https://www.broward.org/commission" },
  { fips: "12057", name: "Hillsborough", url: "https://www.hillsboroughcounty.org/en/government/board-of-county-commissioners" },
  { fips: "12095", name: "Orange", url: "https://www.orangecountyfl.net/BoardofCommissioners.aspx" },
];

export async function runCountyIngest(): Promise<{
  reconciliations: CountyReconciliation[];
  unresolved: string[];
}> {
  const unresolved: string[] = [];
  const reconciliations: CountyReconciliation[] = [];

  for (const c of COUNTY_PAGES) {
    const r = await fetchSource(c.url);
    if (r.verdict !== "ok") {
      /* Broward is Cloudflare-walled to scripted UAs (P1-01 matrix) —
         record the access condition; a browser-rendered fetch is the
         known workaround. The seed's 2026-11-06 review stands. */
      reconciliations.push({
        countyFips: c.fips,
        countyName: c.name,
        sourceVerifiedNames: 0,
        seedRosterSeats: SEED.offices.filter((o) => o.county_fips === c.fips && o.level === "county").length,
        matchedBySeat: 0,
        namesOnSourceMissingFromSeed: [],
        namesInSeedMissingFromSource: [],
        votesMachineReadable: false,
        checkpoint: "roster_only",
      });
      unresolved.push(
        `${c.name} roster re-fetch failed: ${r.verdict} (status ${r.status}) — seed's reviewed roster stands; re-verify when access allows`
      );
      continue;
    }
    const names = extractCommissionNames(r.text);
    reconciliations.push(reconcileCountyRoster(c.fips, c.name, names));
  }

  /* Per spec §7: county votes surface only under the same body-wide
     complete-catalog rule with an explicit vote-stage policy. No county
     vote feed was ingested here, so every checkpoint is roster-only and
     the vote section hides for every member of each body. */
  unresolved.push(
    "county recorded votes: no machine-readable vote feed ingested in this pass — all four bodies carry roster_only checkpoints and the votes section hides for every member (H13); county exec roster covered under D01 (Miami-Dade and Orange mayors)"
  );

  writeFileSync(
    path.join(stageDir(), `county-${Date.now()}.json`),
    JSON.stringify({ generatedAt: new Date().toISOString(), reconciliations, unresolved }, null, 2)
  );

  return { reconciliations, unresolved };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = await runCountyIngest();
  console.log("=== P1-07 county ingest (dry-run) ===");
  for (const r of out.reconciliations) {
    console.log(
      `${r.countyName} (${r.countyFips}): source names ${r.sourceVerifiedNames}, seed seats ${r.seedRosterSeats}, matched ${r.matchedBySeat}, checkpoint=${r.checkpoint}`
    );
    if (r.namesOnSourceMissingFromSeed.length > 0) console.log(`   source-only: ${r.namesOnSourceMissingFromSeed.join("; ")}`);
    if (r.namesInSeedMissingFromSource.length > 0) console.log(`   seed-only: ${r.namesInSeedMissingFromSource.join("; ")}`);
  }
  for (const u of out.unresolved) console.log(`  - ${u}`);
}
