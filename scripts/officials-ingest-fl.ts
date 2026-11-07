/* P1-06 Florida legislature ingest adapter (spec §8, ticket P1-06).
   Same contract as the federal adapter: dry-run default, deterministic
   parsing, bounded fetches, staged local evidence, no DB writes.

   Full-body denominator evidence is recorded even though the display
   subset is the covered counties: completeness is judged on the whole
   body (§7). The member->county intersection is UNRESOLVED (no verified
   district->county crosswalk — P1-01 matrix) and is reported as a gap,
   never faked (§5.1 "no fake district crosswalk").

   Run: node scripts/officials-ingest-fl.ts */

import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchSource, stripTags } from "./officials-fetch.ts";

export interface FlMemberRow {
  chamber: "fl-house" | "fl-senate";
  district: string | null;
  name: string;
}

export function parseFlHouseRoster(html: string): FlMemberRow[] {
  const out: FlMemberRow[] = [];
  const text = stripTags(html);
  /* Representative listings read like "District 1 - Name" / name tables;
     keep only rows that name a district, and record the raw evidence. */
  for (const m of text.matchAll(/District\s*(\d{1,3})\s*[-–—|:]\s*([A-Z][A-Za-z\.\'\-]+(?:\s+[A-Z][A-Za-z\.\'\-]+){1,4})/g)) {
    out.push({ chamber: "fl-house", district: m[1], name: m[2].trim() });
  }
  return out;
}

export function parseFlSenateRoster(html: string): FlMemberRow[] {
  const out: FlMemberRow[] = [];
  const text = stripTags(html);
  for (const m of text.matchAll(/Senator\s+([A-Z][A-Za-z\.\'\-]+(?:\s+[A-Z][A-Za-z\.\'\-]+){1,4})/g)) {
    out.push({ chamber: "fl-senate", district: null, name: m[1].trim() });
  }
  return out;
}

/* myfloridahouse.gov/Sections/Votes/myvotes.aspx — the vote index. */
export function parseMyVotesIndex(html: string): Array<{ label: string; url: string | null }> {
  const out: Array<{ label: string; url: string | null }> = [];
  for (const m of html.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([^<]{3,80})<\/a>/g)) {
    if (/vote|roll|journal/i.test(m[1] + m[2])) out.push({ label: stripTags(m[2]).trim(), url: m[1] });
  }
  return out;
}

function stageDir(): string {
  const dir = path.join(tmpdir(), "kyv-officials-staging", "fl");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export async function runFlIngest(): Promise<{
  houseRosterCount: number;
  senateRosterCount: number;
  coveredIntersection: number;
  voteIndexLinks: number;
  unresolved: string[];
}> {
  const unresolved: string[] = [];

  const house = await fetchSource("https://www.flhouse.gov/Sections/Representatives/representatives.aspx");
  const houseRows = house.verdict === "ok" ? parseFlHouseRoster(house.text) : [];
  if (house.verdict !== "ok") unresolved.push(`FL House roster: ${house.verdict} (status ${house.status})`);
  if (houseRows.length > 0 && houseRows.length < 120) {
    unresolved.push(`FL House roster parsed ${houseRows.length} of 120 seats — verify parser coverage against the source page before any import`);
  }

  const senate = await fetchSource("https://www.flsenate.gov/Senators");
  const senateRows = senate.verdict === "ok" ? parseFlSenateRoster(senate.text) : [];
  if (senate.verdict !== "ok") unresolved.push(`FL Senate roster: ${senate.verdict} (status ${senate.status})`);

  const votes = await fetchSource("https://www.myfloridahouse.gov/Sections/Votes/myvotes.aspx");
  const voteLinks = votes.verdict === "ok" ? parseMyVotesIndex(votes.text) : [];
  if (votes.verdict !== "ok") unresolved.push(`FL House vote index: ${votes.verdict} (status ${votes.status})`);

  /* The whole-body denominators (§7): roster sizes are the universe even
     though only covered-county members are displayed. */
  const houseDenominator = houseRows.length > 0 ? houseRows.length : null;
  const senateDenominator = senateRows.length > 0 ? senateRows.length : null;

  unresolved.push(
    "FL legislator -> covered-county intersection UNRESOLVED (no verified district->county crosswalk, P1-01): covered member set cannot be derived without a source; full-body denominators recorded instead (" +
      `house roster ${houseDenominator ?? "?"}/120, senate roster ${senateDenominator ?? "?"}/40); no fake crosswalk`
  );
  unresolved.push(
    "FL Senate roll-call vote index path not confirmed (P1-01 matrix: /Session/Votes* probes 404 on 2026-11-06); re-discover before P1-06 vote ingest"
  );

  writeFileSync(
    path.join(stageDir(), `fl-${Date.now()}.json`),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        houseRosterCount: houseRows.length,
        senateRosterCount: senateRows.length,
        houseDenominator,
        senateDenominator,
        voteIndexLinks: voteLinks.length,
        unresolved,
        retrieval: [
          { url: house.url, status: house.status, verdict: house.verdict, sha256: house.sha256 },
          { url: senate.url, status: senate.status, verdict: senate.verdict, sha256: senate.sha256 },
          { url: votes.url, status: votes.status, verdict: votes.verdict, sha256: votes.sha256 },
        ],
      },
      null,
      2
    )
  );

  return {
    houseRosterCount: houseRows.length,
    senateRosterCount: senateRows.length,
    coveredIntersection: 0,
    voteIndexLinks: voteLinks.length,
    unresolved,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = await runFlIngest();
  console.log("=== P1-06 FL legislature ingest (dry-run) ===");
  console.log(`house roster parsed: ${out.houseRosterCount} | senate roster parsed: ${out.senateRosterCount} | vote-index links: ${out.voteIndexLinks}`);
  console.log(`covered-county intersection: ${out.coveredIntersection} (unresolved crosswalk — see below)`);
  for (const u of out.unresolved) console.log(`  - ${u}`);
}
