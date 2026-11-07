/* Fixed-inclusion-rule checks (spec §7, tickets P1-04 + P1-09 seams, suites
   T05–T06). Pure-function tests: no DB, no clock (asOf is always an
   argument). Exit 0 only when every check passes.

   What would quietly undo H12 is any selectivity in the rule — a window
   edge that drops a real vote, a stage substitution, a synthesized
   voice-vote yes, a body shown half-complete — so those are the cases here.
   Also asserts the module's signature carries no party/importance/score
   input at all (issue 04 acceptance). */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bodyIsComplete,
  bySeatOrder,
  sponsorshipIsComplete,
  suppressBodyVotesForAll,
  surfaceActions,
  votesWindowFor,
  VOTES_WINDOW_MONTHS,
  BODY_FRESHNESS_HOURS,
} from "../src/lib/officials-surfacing.ts";
import type {
  OfficialAction,
  OfficialBodyCheckpoint,
} from "../src/types/schema.ts";

const ROOT = join(import.meta.dirname, "..");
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

const D = (s: string) => new Date(s);

function action(over: Partial<OfficialAction>): OfficialAction {
  return {
    action_id: "a1",
    holder_id: "h1",
    body_key: "us-house",
    event_key: "r1",
    kind: "vote",
    occurred_at: "2026-06-01T00:00:00Z",
    bill_id: null,
    session_id: null,
    summary: "Passage",
    vote_choice_raw: "Yea",
    vote_choice: "yea",
    vote_stage: "final_passage",
    vote_stage_evidence: "clerk table",
    source_id: "s1",
    retrieved_at: "2026-06-02T00:00:00Z",
    verified_at: "2026-06-02T00:00:00Z",
    ...over,
  };
}

function checkpoint(over: Partial<OfficialBodyCheckpoint> = {}): OfficialBodyCheckpoint {
  return {
    body_key: "us-house",
    dataset: "votes",
    declared_window_start: "2025-11-06",
    declared_window_end: "2026-11-06",
    declared_sessions: "119",
    catalog_source_ids: ["s-catalog"],
    expected_count: 100,
    parsed_count: 100,
    missing_ids: [],
    roster_reconciliation: null,
    parser_version: "v1",
    run_id: "r1",
    complete_through: "2026-11-06",
    last_full_reconciliation: "2026-11-06T00:00:00Z",
    coverage_state: "complete",
    verified_at: "2026-11-06T00:00:00Z",
    ...over,
  };
}

const catalog = (over: Record<string, unknown> = {}) => ({
  eligibleEventsInCatalog: 100,
  eligibleEventsParsed: 100,
  paginationComplete: true,
  ...over,
});

const roster = (over: Record<string, unknown> = {}) => ({
  memberCellsExpected: 53500,
  memberCellsReconciled: 53500,
  coveredTenuresApplicable: 30,
  coveredTenuresResolved: 30,
  unexplainedGaps: 0,
  ...over,
});

const asOf = D("2026-11-06T12:00:00Z");
const person = { person_id: "p1" };

/* ---------- window arithmetic (T06 lower/upper bounds, leap day) ---------- */

await check("window is trailing 12 calendar months, inclusive both ends", () => {
  const w = votesWindowFor(asOf);
  eq("months", VOTES_WINDOW_MONTHS, 12);
  eq("start", w.start.toISOString().slice(0, 10), "2025-11-06");
  eq("end", w.end.toISOString().slice(0, 10), "2026-11-06");
});

await check("leap-day asOf clamps the lower bound to month end", () => {
  const w = votesWindowFor(D("2027-02-28T00:00:00Z"));
  eq("start", w.start.toISOString().slice(0, 10), "2026-02-28");
  const leap = votesWindowFor(D("2028-02-29T00:00:00Z"));
  eq("leap start", leap.start.toISOString().slice(0, 10), "2027-02-28");
});

await check("lower bound inclusive, upper bound = asOf, future excluded", () => {
  const w = votesWindowFor(asOf);
  const s = (o: Partial<OfficialAction>) =>
    surfaceActions(person, [action(o)], w, asOf).votes.length;
  eq("on the boundary counts", s({ occurred_at: "2025-11-06T00:00:00Z" }), 1);
  eq("one day before is out", s({ occurred_at: "2025-11-05T23:59:59Z" }), 0);
  eq("asOf itself counts", s({ occurred_at: "2026-11-06T12:00:00Z" }), 1);
  eq("future action excluded", s({ occurred_at: "2026-11-07T00:00:00Z" }), 0);
});

/* ---------- inclusion rule (T06 stages, voice votes, sponsorship) ---------- */

await check("only final-passage votes surface; committee/cloture never substitute", () => {
  const w = votesWindowFor(asOf);
  const acts = [
    action({ action_id: "v1", vote_stage: "final_passage" }),
    action({ action_id: "v2", vote_stage: "cloture" }),
    action({ action_id: "v3", vote_stage: "committee" }),
    action({ action_id: "v4", vote_stage: "procedural" }),
    action({ action_id: "v5", vote_stage: "unknown" }),
    action({ action_id: "v6", vote_stage: "final_passage", kind: "statement" }),
  ];
  eq("ids", surfaceActions(person, acts, w, asOf).votes.map((a) => a.action_id), ["v1"]);
});

await check("a voice vote with no individual record never becomes this person's yes", () => {
  const w = votesWindowFor(asOf);
  const voice = action({
    action_id: "voice",
    vote_choice: null,
    vote_choice_raw: "Voice vote",
    vote_stage: "final_passage",
  });
  const got = surfaceActions(person, [voice], w, asOf);
  eq("votes", got.votes.length, 0);
  eq("unknown is still a recorded choice", surfaceActions(
    person,
    [action({ vote_choice: "unknown" })],
    w,
    asOf
  ).votes.length, 1);
});

await check("sponsorship is complete-history, never a windowed subset", () => {
  const w = votesWindowFor(asOf);
  const acts = [
    action({ action_id: "b1", kind: "bill_sponsored", occurred_at: "2019-01-01T00:00:00Z", vote_choice: null, vote_choice_raw: null, vote_stage: null, vote_stage_evidence: null }),
    action({ action_id: "b2", kind: "bill_sponsored", occurred_at: "2026-10-01T00:00:00Z", vote_choice: null, vote_choice_raw: null, vote_stage: null, vote_stage_evidence: null }),
    action({ action_id: "b3", kind: "bill_sponsored", occurred_at: "2026-11-08T00:00:00Z", vote_choice: null, vote_choice_raw: null, vote_stage: null, vote_stage_evidence: null }),
  ];
  eq("all sponsored bills", surfaceActions(person, acts, w, asOf).bills.map((a) => a.action_id), ["b1", "b2", "b3"]);
});

/* ---------- body completeness (T05) ---------- */

await check("a full body with one missing member cell suppresses every member", () => {
  const got = bodyIsComplete(checkpoint(), catalog(), roster({ memberCellsReconciled: 53499 }), asOf);
  eq("complete", got.complete, false);
  eq("coverage", got.coverage, "incomplete");
  eq("reason", got.reason, "gap");
});

await check("one unmapped covered tenure suppresses all", () => {
  const got = bodyIsComplete(checkpoint(), catalog(), roster({ coveredTenuresResolved: 29 }), asOf);
  eq("complete", got.complete, false);
  eq("reason", got.reason, "gap");
});

await check("unexplained gaps suppress even at 100/100", () => {
  const got = bodyIsComplete(checkpoint(), catalog(), roster({ unexplainedGaps: 1 }), asOf);
  eq("complete", got.complete, false);
});

await check("a stale checkpoint suppresses all despite complete counts", () => {
  const cp = checkpoint({ last_full_reconciliation: "2026-11-03T00:00:00Z" });
  const got = bodyIsComplete(cp, catalog(), roster(), D("2026-11-06T12:00:00Z"));
  eq("complete", got.complete, false);
  eq("coverage", got.coverage, "stale");
  const fresh = bodyIsComplete(
    checkpoint({ last_full_reconciliation: "2026-11-05T00:00:00Z" }),
    catalog(),
    roster(),
    D("2026-11-06T12:00:00Z")
  );
  eq("fresh within budget", fresh.complete, true);
  eq("budget hours", BODY_FRESHNESS_HOURS, 48);
});

await check("an authoritative verified zero catalog allows a genuine empty state", () => {
  const got = bodyIsComplete(
    checkpoint({ expected_count: 0, parsed_count: 0 }),
    catalog({ eligibleEventsInCatalog: 0, eligibleEventsParsed: 0 }),
    roster({ memberCellsExpected: 0, memberCellsReconciled: 0 }),
    asOf
  );
  eq("complete", got.complete, true);
});

await check("0/0 without catalog evidence is unknown, never complete", () => {
  const noProof = bodyIsComplete(
    checkpoint({ expected_count: 0, parsed_count: 0, coverage_state: "unknown" }),
    catalog({ eligibleEventsInCatalog: 0, eligibleEventsParsed: 0 }),
    roster({ memberCellsExpected: 0, memberCellsReconciled: 0 }),
    asOf
  );
  eq("complete", noProof.complete, false);
  eq("coverage", noProof.coverage, "unknown");
  const none = bodyIsComplete(null, catalog(), roster(), asOf);
  eq("no checkpoint", none.complete, false);
});

await check("unknown or unverifiable denominators are never complete", () => {
  const got = bodyIsComplete(
    checkpoint(),
    catalog({ eligibleEventsInCatalog: null }),
    roster(),
    asOf
  );
  eq("complete", got.complete, false);
  eq("reason", got.reason, "unknown_denominator");
});

await check("a partial catalog crawl is not a denominator", () => {
  const got = bodyIsComplete(checkpoint(), catalog({ paginationComplete: false }), roster(), asOf);
  eq("reason", got.reason, "incomplete_catalog");
});

await check("incomplete pagination with equal counts is still incomplete", () => {
  const got = bodyIsComplete(checkpoint({ complete_through: null }), catalog(), roster(), asOf);
  eq("reason", got.reason, "window_uncovered");
});

await check("all-or-none: any failed member hides votes for the whole body", () => {
  eq("all ok", suppressBodyVotesForAll([
    { personId: "a", ok: true },
    { personId: "b", ok: true },
  ]), false);
  eq("one fails", suppressBodyVotesForAll([
    { personId: "a", ok: true },
    { personId: "b", ok: false },
  ]), true);
});

await check("sponsorship completeness is independent of vote completeness", () => {
  const ok = sponsorshipIsComplete(
    checkpoint({ dataset: "sponsorship", expected_count: 12, parsed_count: 12 }),
    asOf
  );
  eq("complete", ok.complete, true);
  const partial = sponsorshipIsComplete(
    checkpoint({ dataset: "sponsorship", expected_count: 12, parsed_count: 11 }),
    asOf
  );
  eq("incomplete", partial.complete, false);
  eq("independent of votes checkpoint", partial.coverage, "incomplete");
});

/* ---------- ordering neutrality (§5.2) ---------- */

await check("seat order is level, position rank, seat number, then id — nothing else", () => {
  const seats = [
    { level: "federal" as const, positionOrder: 3, seat_sort_key: 20, office_id: "o-b" },
    { level: "county" as const, positionOrder: 11, seat_sort_key: 2, office_id: "o-d" },
    { level: "state" as const, positionOrder: 10, seat_sort_key: null, office_id: "o-c" },
    { level: "county" as const, positionOrder: 11, seat_sort_key: 1, office_id: "o-a" },
    { level: "federal" as const, positionOrder: 3, seat_sort_key: 20, office_id: "o-a" },
  ];
  eq("order", [...seats].sort(bySeatOrder).map((s) => s.office_id), ["o-a", "o-d", "o-c", "o-a", "o-b"]);
});

/* ---------- the signature itself (issue 04: no party/importance/score) ---------- */

await check("the rule module reads no party, importance, key-vote or score input", () => {
  const text = readFileSync(join(ROOT, "src/lib/officials-surfacing.ts"), "utf8");
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  for (const banned of [/\bparty\b/i, /\bimportance\b/i, /\bkey[_-]?vote/i, /\bscore\b/i]) {
    if (banned.test(stripped)) throw new Error(`banned identifier matches ${banned}`);
  }
  /* Rev 3: the window is founder-approved (H12, formerly D03). The old
     TO-FLIP / author-proposed marker must be gone, and the constant must
     carry the H12 decision reference. */
  if (/TO[- ]?FLIP/i.test(text)) throw new Error("TO-FLIP marker must be gone (H12 approved)");
  if (/AUTHOR-PROPOSED/i.test(text)) throw new Error("author-proposed marker must be gone (H12 approved)");
  if (!/H12/.test(text)) throw new Error("window constant must cite H12");
  if (VOTES_WINDOW_MONTHS !== 12) throw new Error("H12 window is 12 calendar months");
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll officials-surfacing checks passed.");
