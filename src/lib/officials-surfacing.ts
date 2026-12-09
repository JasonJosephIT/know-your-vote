/* Which official actions a voter sees, and when a body's voting record may
   show at all (spec §7 "Surfacing and completeness contract", tickets P1-04
   and P1-09; the pure half of the H12 fixed inclusion rule).

   What a voter sees:
   - Votes: every individual RECORDED floor roll call on FINAL PASSAGE inside
     the declared window, across the person's verified tenures. Committee
     votes, procedural/cloture votes and any "important vote" selection are
     never substituted for that set. A voice/unanimous vote with no individual
     recorded choice is catalogued as "no individual record" at body level and
     never counts as this person's vote — no synthesized yes.
   - Bills: ALL primary-sponsored bills in the supported verified history,
     including failed, withdrawn and pending ones. Separate from the vote
     window; enacted-only would be a biased filter. Co-sponsorship is
     distinct and deferred (D04) — never silently counted as sponsorship.

   Why: the inclusion rule is deterministic and contains no party, importance
   or score input, so two people in the same body over the same window are
   measured against the same rule (H12, H17). There is no "key vote" flag on
   the records and none is read here.

   How to change: the window length is ONE constant below (H12, founder-
   approved 2026-11-06). Anything
   that would reintroduce selectivity — a per-person subset, an enacted-only
   filter, an importance or party term — is out of scope of this module and
   needs a founder decision recorded in the spec's decision ledger first.

   Completeness (bodyIsComplete): votes show for a body only when the WHOLE
   body's authoritative event/member universe reconciles — eligible events
   parsed / eligible events in the exhaustive paginated catalog, member-choice
   cells reconciled / source-defined expected cells, covered tenures resolved /
   applicable covered tenures, zero unexplained gaps, inside the freshness
   budget. Any failure hides votes for EVERY displayed member of that body
   (H13). Roster and sources stay. A member-level boolean or count>0 is never
   completeness; an unknown denominator is never completeness; 0/0 without an
   authoritative catalog is `unknown`, not an empty success.

   Recommended-pending-founder-confirmation decisions this module encodes
   (never treat as approved):
   - D04: sponsorship completeness is its own checkpoint and its own section;
     vote completeness neither implies nor suppresses it.
   - D09: 48-hour freshness for body actions/catalog, measured from the last
     SUCCESSFUL FULL reconciliation, not the last attempted run. Stale means
     the votes hide — it is not a claim that the old data was wrong.
   - D11: statements, attendance and outcome scoring are not launch feed
     requirements and are not surfaced by the vote/bill rule.

   Founder-approved, no longer proposed (spec rev 3):
   - H12 (2026-11-06, formerly D03): votes in the trailing 12 calendar
     months, inclusive lower bound, bounded above by the request `asOf`,
     plus all sponsored bills. The window constant below is that decision,
     not an open policy question.

   Pure functions only: no clock reads (asOf is an argument), no DB, no
   rendering. Loaders (src/lib/officials.ts) apply these server-side and put
   window, coverage and reason on the DTO. */

import type {
  BodyDataset,
  CoverageState,
  OfficialAction,
  OfficialBodyCheckpoint,
  OfficialOfficeHolder,
} from "../types/schema.ts";

/* -------------------------------------------------------------------------
   H12, founder-approved 2026-11-06 (spec rev 3; formerly proposed default
   D03): votes in the trailing 12 calendar months, inclusive lower bound,
   bounded above by the request `asOf`. Change this constant only with a new
   founder decision recorded in the decision ledger, and update the tests
   that pin the edges.
   ------------------------------------------------------------------------- */
export const VOTES_WINDOW_MONTHS = 12;

export interface ActionWindow {
  /** Inclusive lower bound. */
  start: Date;
  /** Inclusive upper bound — the request `asOf`, never a hidden clock. */
  end: Date;
}

/* Trailing N calendar months from asOf, inclusive both ends. Calendar-month
   arithmetic on the UTC date of `asOf` (a nonexistent day clamps to the
   month end: Feb 29 minus 12 months in a non-leap year is Feb 28). Callers
   pass the request instant; the window is a day-precision display period,
   and election-date mode arithmetic (which is jurisdiction-local) lives
   where the events are — never here. */
export function votesWindowFor(
  asOf: Date,
  months: number = VOTES_WINDOW_MONTHS
): ActionWindow {
  const y = asOf.getUTCFullYear();
  const m = asOf.getUTCMonth() - months;
  const d = asOf.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const start = new Date(Date.UTC(y, m, Math.min(d, lastDay)));
  return { start, end: asOf };
}

export interface SurfacedActions {
  /** Inclusion-rule votes (final passage, individually recorded, in window). */
  votes: OfficialAction[];
  /** All primary-sponsored bills in the supported history (D04). */
  bills: OfficialAction[];
  window: ActionWindow;
  /** True when votes were withheld for body-completeness reasons. */
  votesSuppressed: boolean;
  suppressionReason: string | null;
}

/* The fixed inclusion rule for one person. `actions` is the person's full
   verified action set across their verified tenures — the caller must not
   pre-trim to "newest N" (§7: paginate AFTER the eligible set exists).
   `holderById` (optional) keeps historical actions on their actual tenure;
   tenures are context, never identity. */
export function surfaceActions(
  _person: { person_id: string },
  actions: readonly OfficialAction[],
  window: ActionWindow,
  asOf: Date
): SurfacedActions {
  const inWindow = (a: OfficialAction): boolean => {
    const t = new Date(a.occurred_at).getTime();
    return t >= window.start.getTime() && t <= window.end.getTime() && t <= asOf.getTime();
  };

  const votes = actions.filter(
    (a) =>
      a.kind === "vote" &&
      a.vote_stage === "final_passage" &&
      /* An individual recorded choice only. vote_choice NULL is a
         voice/unanimous vote with "no individual record" — catalogue entry,
         not this person's vote (§7). `unknown` IS a recorded category and
         stays. */
      a.vote_choice !== null &&
      inWindow(a)
  );

  /* Sponsorship is deliberately NOT window-bounded (D04): the supported
     history is declared by the sponsorship checkpoint, and picking a subset
     here would be exactly the selectivity H12 forbids. */
  const bills = actions.filter((a) => a.kind === "bill_sponsored");

  return {
    votes,
    bills,
    window,
    votesSuppressed: false,
    suppressionReason: null,
  };
}

/* -------------------------------------------------------------------------
   Body completeness
   ------------------------------------------------------------------------- */

/* The whole body's authoritative catalog, for the window under request. */
export interface SourceCatalogEvidence {
  /** Eligible (final-passage) events in the exhaustive paginated catalog.
      null = unknown/unverifiable denominator → never complete. */
  eligibleEventsInCatalog: number | null;
  eligibleEventsParsed: number | null;
  /** Every catalog page visited; a partial crawl is not a denominator. */
  paginationComplete: boolean;
}

/* Member/roster reconciliation for the same body and window. */
export interface RosterHistoryEvidence {
  /** Source-defined expected member-choice cells over those events. */
  memberCellsExpected: number | null;
  memberCellsReconciled: number | null;
  /** Covered tenures that apply to the window (the display subset may be
      smaller; completeness is judged on the whole body). */
  coveredTenuresApplicable: number | null;
  coveredTenuresResolved: number | null;
  /** Mapping/reconciliation failures, including out-of-scope IDs kept only
      in evidence. Any > 0 hides the body's votes (§7). */
  unexplainedGaps: number;
}

export interface BodyCompleteness {
  complete: boolean;
  coverage: CoverageState;
  /** Why not, as a stable code: unknown_denominator | gap | stale |
      window_uncovered | incomplete_catalog | zero_without_catalog. */
  reason: string | null;
  denominators: {
    events: string;
    cells: string;
    tenures: string;
  };
}

/* Freshness budget for body actions/catalog (D09), in hours. TO-adjacent:
   the budget is a conservative proposed default — the spec records it under
   D09, not as founder approval. */
export const BODY_FRESHNESS_HOURS = 48;

const ratio = (parsed: number | null, expected: number | null): string =>
  expected === null || parsed === null ? "?/?" : `${parsed}/${expected}`;

/* Is this body's dataset safe to show for any member? Judge per body and
   window against the WHOLE body's universe, even when the app displays only
   covered members (§7). */
export function bodyIsComplete(
  checkpoint: OfficialBodyCheckpoint | null,
  sourceCatalog: SourceCatalogEvidence,
  rosterHistory: RosterHistoryEvidence,
  asOf: Date
): BodyCompleteness {
  const denominators = {
    events: ratio(sourceCatalog.eligibleEventsParsed, sourceCatalog.eligibleEventsInCatalog),
    cells: ratio(rosterHistory.memberCellsReconciled, rosterHistory.memberCellsExpected),
    tenures: ratio(rosterHistory.coveredTenuresResolved, rosterHistory.coveredTenuresApplicable),
  };

  const fail = (coverage: CoverageState, reason: string): BodyCompleteness => ({
    complete: false,
    coverage,
    reason,
    denominators,
  });

  if (!checkpoint || checkpoint.verified_at === null) {
    return fail("unknown", "zero_without_catalog");
  }

  /* An unknown or unverifiable denominator is not complete — ever. */
  if (
    sourceCatalog.eligibleEventsInCatalog === null ||
    sourceCatalog.eligibleEventsParsed === null ||
    rosterHistory.memberCellsExpected === null ||
    rosterHistory.memberCellsReconciled === null ||
    rosterHistory.coveredTenuresApplicable === null ||
    rosterHistory.coveredTenuresResolved === null
  ) {
    return fail("unknown", "unknown_denominator");
  }

  if (!sourceCatalog.paginationComplete) {
    return fail("incomplete", "incomplete_catalog");
  }

  /* 0/0 is complete ONLY when the checkpoint says so with a successful
     reconciliation — i.e. an authoritative catalog proved the zero. A
     genuine zero-event period (no final-passage votes that term) is fine;
     a catalog nobody ran is `unknown`. */
  const zeroCase =
    sourceCatalog.eligibleEventsInCatalog === 0 &&
    sourceCatalog.eligibleEventsParsed === 0;
  if (zeroCase && checkpoint.coverage_state !== "complete") {
    return fail("unknown", "zero_without_catalog");
  }

  if (
    sourceCatalog.eligibleEventsParsed !== sourceCatalog.eligibleEventsInCatalog ||
    rosterHistory.memberCellsReconciled !== rosterHistory.memberCellsExpected ||
    rosterHistory.coveredTenuresResolved !== rosterHistory.coveredTenuresApplicable ||
    rosterHistory.unexplainedGaps > 0
  ) {
    return fail("incomplete", "gap");
  }

  if (checkpoint.complete_through === null) {
    return fail("incomplete", "window_uncovered");
  }

  /* Freshness (D09): measured from the last SUCCESSFUL FULL reconciliation.
     A stale checkpoint hides votes even if it once said complete — cache
     expiry must never leave an old complete=true public. */
  const reconciledAt = checkpoint.last_full_reconciliation
    ? new Date(checkpoint.last_full_reconciliation).getTime()
    : null;
  if (reconciledAt === null) {
    return fail("stale", "stale");
  }
  const ageHours = (asOf.getTime() - reconciledAt) / 36e5;
  if (ageHours > BODY_FRESHNESS_HOURS) {
    return fail("stale", "stale");
  }

  return { complete: true, coverage: "complete", reason: null, denominators };
}

/* The all-or-none-per-body sentence from §7, as data: when any covered
   member's mapping or reconciliation fails, votes hide for every displayed
   member of that body. `memberCompleteness` is per-member input; the body
   fails as a whole if ANY member failed. Roster and sources always stay. */
export function suppressBodyVotesForAll(
  memberCompleteness: readonly { personId: string; ok: boolean }[]
): boolean {
  return memberCompleteness.some((m) => !m.ok);
}

/* Sponsorship has its own checkpoint (D04): vote completeness must neither
   imply it nor suppress a separately complete bills section. */
export function sponsorshipIsComplete(
  checkpoint: OfficialBodyCheckpoint | null,
  asOf: Date
): { complete: boolean; coverage: CoverageState; reason: string | null } {
  if (!checkpoint || checkpoint.verified_at === null) {
    return { complete: false, coverage: "unknown", reason: "zero_without_catalog" };
  }
  if (
    checkpoint.expected_count === null ||
    checkpoint.parsed_count === null ||
    checkpoint.parsed_count !== checkpoint.expected_count ||
    checkpoint.complete_through === null
  ) {
    return { complete: false, coverage: "incomplete", reason: "gap" };
  }
  const reconciledAt = checkpoint.last_full_reconciliation
    ? new Date(checkpoint.last_full_reconciliation).getTime()
    : null;
  if (reconciledAt === null || (asOf.getTime() - reconciledAt) / 36e5 > BODY_FRESHNESS_HOURS) {
    return { complete: false, coverage: "stale", reason: "stale" };
  }
  return { complete: true, coverage: "complete", reason: null };
}

/* Helpers the loaders reuse so ordering rules stay in one place with the
   rule they belong to (§5.2): county → state → federal, then fixed position
   rank, then natural numeric seat order, then stable seat/person ID
   tie-break. No party, photo, news count, tenure length or prominence. */
export const LEVEL_RANK = { county: 0, state: 1, federal: 2 } as const;

export function seatOrderKey(seat: {
  level: keyof typeof LEVEL_RANK;
  positionOrder: number;
  seat_sort_key: number | null;
  office_id: string;
}): [number, number, number, string] {
  return [
    LEVEL_RANK[seat.level],
    seat.positionOrder,
    seat.seat_sort_key ?? Number.MAX_SAFE_INTEGER,
    seat.office_id,
  ];
}

export function bySeatOrder(
  a: Parameters<typeof seatOrderKey>[0],
  b: Parameters<typeof seatOrderKey>[0]
): number {
  const ka = seatOrderKey(a);
  const kb = seatOrderKey(b);
  if (ka[0] !== kb[0]) return ka[0] - kb[0];
  if (ka[1] !== kb[1]) return ka[1] - kb[1];
  if (ka[2] !== kb[2]) return ka[2] - kb[2];
  return ka[3].localeCompare(kb[3]);
}

/* Kept for loader typing: a tenure reference on a surfaced action set. */
export type { OfficialOfficeHolder, BodyDataset };
