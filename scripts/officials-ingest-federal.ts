/* P1-05 federal ingest adapter (spec §8, tickets P1-05; suites T05–T06).
   DRY-RUN by default: read-only public fetches, deterministic parsing, no
   DB writes, no paid APIs, no LLM guesses. It stages reviewed local
   evidence and prints per-body/per-person counts plus unresolved items —
   it never applies anything live.

   Catalog source (verified 2026-11-06): clerk.house.gov `/Votes/MemberVotes`
   (server-rendered cards; paginated, "1 - 10 of 314 Results" for the 119th
   Congress 2nd Session) and per-roll `/Votes/<year><roll>` member tables.
   The old EVS `.asp` endpoints are RETIRED (404) — recorded in the P1-01
   matrix. Senate roll calls are behind a bot wall (403 to scripted UA);
   congress.gov sponsorships likewise — both fail loudly with their access
   condition instead of quietly passing.

   Inclusion (H12, founder-approved): every individual recorded floor
   roll-call on FINAL PASSAGE inside the declared window. Stage comes from
   the official Vote Question text; anything unrecognized is `unknown` and
   quarantined, never silently promoted. Voice votes carry no individual
   record and are catalogued, not synthesized.

   Run: node scripts/officials-ingest-federal.ts [--details N] */

import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchSource, stripTags, type SourceRetrieval } from "./officials-fetch.ts";
import type { VoteStage } from "../src/types/schema.ts";

export interface RollEntry {
  roll: number;
  year: number;
  url: string;
  date: string | null;
  congress: string | null;
  bill: string | null;
  question: string;
  billTitle: string | null;
  voteType: string | null;
  status: string | null;
  stage: VoteStage;
  stageEvidence: string;
}

export interface MemberVoteCell {
  roll: number;
  member: string;
  choiceRaw: string;
  choice: "yea" | "nay" | "present" | "not_voting" | "absent" | "excused" | "unknown";
}

export interface HouseMemberRow {
  district: string;
  name: string;
  party: string;
}

/* --- stage classification from the official Vote Question (deterministic).
   Unknown is quarantined: never promoted to final passage (T06). --- */
export function classifyVoteQuestion(question: string): { stage: VoteStage; evidence: string } {
  const q = question.trim();
  const ev = `clerk.house.gov Vote Question: ${q}`;
  if (/^On Passage\b/i.test(q)) return { stage: "final_passage", evidence: ev };
  if (/^On Motion to Suspend the Rules and Pass\b/i.test(q)) return { stage: "final_passage", evidence: ev };
  if (/^On Agreeing to the (Amendment|Resolution)/i.test(q)) return { stage: "procedural", evidence: ev };
  if (/Cloture/i.test(q)) return { stage: "cloture", evidence: ev };
  if (/Committee/i.test(q)) return { stage: "committee", evidence: ev };
  if (/^On (Motion to (Table|Recommit|Proceed|Adjourn|Instruct)|Concurrence|Objection)/i.test(q)) {
    return { stage: "procedural", evidence: ev };
  }
  return { stage: "unknown", evidence: ev };
}

/* The Clerk prints "Sep 16, 2026, 07:05 PM" — the comma before the time
   makes new Date() return Invalid Date in V8, so parse it explicitly. */
export function parseVoteDate(s: string): Date | null {
  const m = s.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}), (\d{2}):(\d{2}) (AM|PM)$/);
  if (!m) return null;
  const months: Record<string, number> = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const mon = months[m[1]];
  if (mon === undefined) return null;
  let hour = Number(m[4]) % 12;
  if (m[6] === "PM") hour += 12;
  return new Date(Date.UTC(Number(m[3]), mon, Number(m[2]), hour, Number(m[5])));
}

const normChoice = (raw: string): MemberVoteCell["choice"] => {
  const r = raw.trim().toLowerCase();
  if (r === "yea" || r === "aye") return "yea";
  if (r === "nay" || r === "no") return "nay";
  if (r === "present") return "present";
  if (r.includes("not voting")) return "not_voting";
  if (r.includes("absent")) return "absent";
  if (r.includes("excused")) return "excused";
  return "unknown";
};

/* --- catalog page parser (the MemberVotes card list) --- */
export function parseRollCatalogPage(html: string, url: string): { rolls: RollEntry[]; totalResults: number | null; pages: number | null } {
  void url; /* recorded by the caller's retrieval log */
  const totalMatch = html.match(/(\d+)\s*-\s*(\d+)\s*of\s*(\d+)\s*Results/i);
  const totalResults = totalMatch ? Number(totalMatch[3]) : null;
  /* Page size comes from the range ("1 - 10 of 314"); the pagination links
     are a WINDOW (10 at a time), not the page count — 314/10 = 32 pages. */
  const pageSize = totalMatch ? Number(totalMatch[2]) - Number(totalMatch[1]) + 1 : 10;
  const pages = totalResults !== null ? Math.ceil(totalResults / pageSize) : 1;

  const rolls: RollEntry[] = [];
  /* Split on the card wrapper, not on inner hrefs: the roll-number link
     and the "View Details" link both live inside one card, and the date
     line precedes the first of them. */
  const cards = html.split(/class="role-call-vote"/).slice(1);
  for (const card of cards) {
    const rollMatch = card.match(/aria-label="Roll number, (\d+)"/) ?? card.match(/href="\/Votes\/\d{4}(\d+)"/);
    const yearMatch = card.match(/href="\/Votes\/(\d{4})\d+"/);
    const dateMatch = card.match(/([A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2} [AP]M)/);
    const congressMatch = card.match(/(\d+(?:st|nd|rd|th) Congress, \d+(?:st|nd|rd|th) Session)/);
    const billMatch = card.match(/aria-label="bill number, ([^"]+)"/);
    const questionMatch = card.match(/<label>Vote Question:<\/label>\s*([^<]+)/i);
    const titleMatch = card.match(/<span class="billdesc">([^<]*)<\/span>/);
    const typeMatch = card.match(/<label>Vote Type:<\/label>\s*([^<]+)/i);
    const statusMatch = card.match(/<label>Status:<\/label>\s*([^<]+)/i);
    const roll = rollMatch ? Number(rollMatch[1]) : NaN;
    const year = yearMatch ? Number(yearMatch[1]) : NaN;
    const question = questionMatch ? questionMatch[1].trim() : "";
    if (!Number.isFinite(roll) || !question) continue;
    const { stage, evidence } = classifyVoteQuestion(question);
    rolls.push({
      roll,
      year,
      url: `https://clerk.house.gov/Votes/${year}${roll}`,
      date: dateMatch ? dateMatch[1] : null,
      congress: congressMatch ? congressMatch[1] : null,
      bill: billMatch ? billMatch[1].trim() : null,
      question,
      billTitle: titleMatch && titleMatch[1].trim() ? titleMatch[1].trim() : null,
      voteType: typeMatch ? typeMatch[1].trim() : null,
      status: statusMatch ? statusMatch[1].trim() : null,
      stage,
      stageEvidence: evidence,
    });
  }
  return { rolls, totalResults, pages };
}

/* --- per-roll member table (the "View Details" page) --- */
export function parseVoteDetail(html: string, roll: number): MemberVoteCell[] {
  const cells: MemberVoteCell[] = [];
  /* Member entries appear as "Last, First" beside a vote category header. */
  const segments = html.split(/aria-label="(?:yea|nay|present|not voting|absent|excused)[^"]*"/i);
  const categories = [...html.matchAll(/aria-label="([a-z ]+), \d+"/gi)].map((m) => m[1].toLowerCase());
  let catIdx = 0;
  for (let i = 1; i < segments.length; i++) {
    const cat = categories[catIdx++] ?? "unknown";
    const names = [...segments[i].matchAll(/>([A-Z][A-Za-z\.\'\-]+, [A-Z][A-Za-z\.\'\-]+(?: [A-Z][A-Za-z\.\'\-]+)?)</g)].map(
      (m) => m[1].trim()
    );
    for (const name of names) {
      cells.push({ roll, member: name, choiceRaw: cat, choice: normChoice(cat) });
    }
  }
  return cells;
}

/* --- house roster (FL delegation); phone/office-room columns never leave
   the parser — fixtures and staging carry no contact data (§8). --- */
export function parseHouseRoster(html: string): HouseMemberRow[] {
  const out: HouseMemberRow[] = [];
  const i = html.indexOf('caption id="state-florida"');
  if (i === -1) return out;
  const seg = html.slice(i, html.indexOf("</table>", i));
  for (const rowMatch of seg.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...rowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) =>
      stripTags(c[1]).replace(/- Vacancy$/, "").trim()
    );
    if (cells.length >= 3 && /^\d+(st|nd|rd|th)$/.test(cells[0])) {
      out.push({ district: cells[0], name: cells[1], party: cells[2] });
    }
  }
  return out;
}

/* ------------------------------- dry-run driver ------------------------------- */

const WINDOW_START = "2025-11-06"; /* H12: trailing 12 calendar months */

function stageDir(): string {
  const dir = path.join(tmpdir(), "kyv-officials-staging", "federal");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export async function runFederalIngest(maxDetails = 25): Promise<{
  catalogTotal: number | null;
  catalogParsed: number;
  eligible: number;
  detailPagesParsed: number;
  memberCells: number;
  flDelegation: HouseMemberRow[];
  perMemberCounts: Array<{ member: string; cells: number }>;
  unresolved: string[];
  retrievalLog: Array<Pick<SourceRetrieval, "url" | "status" | "verdict" | "sha256" | "retrievedAt">>;
}> {
  const log: Array<Pick<SourceRetrieval, "url" | "status" | "verdict" | "sha256" | "retrievedAt">> = [];
  const unresolved: string[] = [];
  const rolls: RollEntry[] = [];
  let catalogTotal: number | null = null;

  /* 1. full catalog pagination (every page visited — T06) */
  const index = await fetchSource("https://clerk.house.gov/Votes/MemberVotes?Page=1&CongressNum=119&Session=2nd");
  log.push({ url: index.url, status: index.status, verdict: index.verdict, sha256: index.sha256, retrievedAt: index.retrievedAt });
  if (index.verdict !== "ok") {
    unresolved.push(`roll-call catalog unreachable: ${index.url} -> ${index.verdict} (status ${index.status})`);
  } else {
    const first = parseRollCatalogPage(index.text, index.url);
    catalogTotal = first.totalResults;
    rolls.push(...first.rolls);
    const pages = first.pages ?? 1;
    for (let p = 2; p <= pages; p++) {
      const r = await fetchSource(`https://clerk.house.gov/Votes/MemberVotes?Page=${p}&CongressNum=119&Session=2nd`);
      log.push({ url: r.url, status: r.status, verdict: r.verdict, sha256: r.sha256, retrievedAt: r.retrievedAt });
      if (r.verdict !== "ok") {
        unresolved.push(`catalog page ${p} failed: ${r.verdict} (status ${r.status})`);
        break;
      }
      rolls.push(...parseRollCatalogPage(r.text, r.url).rolls);
    }
    if (catalogTotal !== null && rolls.length < catalogTotal) {
      unresolved.push(`catalog pagination incomplete: parsed ${rolls.length} of ${catalogTotal} declared results`);
    }
  }

  /* 2. eligibility: final passage inside the H12 window */
  const eligible = rolls.filter((r) => {
    if (r.stage !== "final_passage" || r.date === null) return false;
    const t = parseVoteDate(r.date);
    return t !== null && t >= new Date(WINDOW_START + "T00:00:00Z");
  });
  const quarantined = rolls.filter((r) => r.stage === "unknown");

  /* 3. FL delegation roster */
  const rosterFetch = await fetchSource("https://www.house.gov/representatives");
  log.push({ url: rosterFetch.url, status: rosterFetch.status, verdict: rosterFetch.verdict, sha256: rosterFetch.sha256, retrievedAt: rosterFetch.retrievedAt });
  const flDelegation = rosterFetch.verdict === "ok" ? parseHouseRoster(rosterFetch.text) : [];
  if (flDelegation.length === 0) unresolved.push("FL delegation roster not parsed from house.gov/representatives");

  /* 4. per-member cells from detail pages, budget-bounded and explicit */
  const cells: MemberVoteCell[] = [];
  let detailPagesParsed = 0;
  for (const roll of eligible.slice(0, maxDetails)) {
    const r = await fetchSource(roll.url);
    log.push({ url: r.url, status: r.status, verdict: r.verdict, sha256: r.sha256, retrievedAt: r.retrievedAt });
    if (r.verdict !== "ok") {
      unresolved.push(`roll ${roll.roll} detail failed: ${r.verdict}`);
      continue;
    }
    cells.push(...parseVoteDetail(r.text, roll.roll));
    detailPagesParsed++;
  }
  if (eligible.length > maxDetails) {
    unresolved.push(
      `detail budget bound: parsed member cells for ${detailPagesParsed} of ${eligible.length} eligible rolls (budget ${maxDetails}); body reconciliation is INCOMPLETE until every eligible roll is parsed`
    );
  }

  /* 5. sponsorships: congress.gov is bot-walled to scripted UAs */
  const sponsors = await fetchSource("https://www.congress.gov/bills-and-joint-resolutions");
  log.push({ url: sponsors.url, status: sponsors.status, verdict: sponsors.verdict, sha256: sponsors.sha256, retrievedAt: sponsors.retrievedAt });
  if (sponsors.verdict !== "ok") {
    unresolved.push(
      `sponsorship catalog blocked: congress.gov -> ${sponsors.verdict} (status ${sponsors.status}); sponsorship completeness stays unknown — no all-bills claim`
    );
  }

  const perMemberCounts = flDelegation.map((m) => ({
    member: m.name,
    cells: cells.filter((c) => c.member.startsWith(m.name.split(",")[0])).length,
  }));

  /* Stage evidence in system temp (working material); fixtures are the
     sanitized parser samples under scripts/fixtures/officials/. */
  writeFileSync(
    path.join(stageDir(), `federal-${Date.now()}.json`),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        window: { start: WINDOW_START, end: new Date().toISOString().slice(0, 10) },
        catalogTotal,
        catalogParsed: rolls.length,
        eligible: eligible.length,
        quarantinedUnknownStage: quarantined.map((r) => ({ roll: r.roll, question: r.question })),
        detailPagesParsed,
        memberCells: cells.length,
        flDelegation: flDelegation.map(({ district, name, party }) => ({ district, name, party })),
        perMemberCounts,
        unresolved,
        retrievalLog: log,
      },
      null,
      2
    )
  );

  return {
    catalogTotal,
    catalogParsed: rolls.length,
    eligible: eligible.length,
    detailPagesParsed,
    memberCells: cells.length,
    flDelegation,
    perMemberCounts,
    unresolved,
    retrievalLog: log,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const budgetArg = process.argv.indexOf("--details");
  const maxDetails = budgetArg > -1 ? Number(process.argv[budgetArg + 1]) || 25 : 25;
  const out = await runFederalIngest(maxDetails);
  console.log("=== P1-05 federal ingest (dry-run) ===");
  console.log(`roll-call catalog: parsed ${out.catalogParsed}${out.catalogTotal !== null ? ` of ${out.catalogTotal} declared` : ""} | eligible final-passage in window: ${out.eligible}`);
  console.log(`detail pages parsed: ${out.detailPagesParsed} | member-choice cells: ${out.memberCells}`);
  console.log(`FL delegation: ${out.flDelegation.length} members`);
  console.log("per-member cell counts (no padding):");
  for (const row of out.perMemberCounts) console.log(`  ${row.member}: ${row.cells}`);
  if (out.unresolved.length > 0) {
    console.log(`unresolved (${out.unresolved.length}):`);
    for (const u of out.unresolved) console.log(`  - ${u}`);
  }
}
