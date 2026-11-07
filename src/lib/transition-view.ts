/* The transition resolver (P1-15, spec rev3 §9/§9.1/H16/H18; packet H).

   One shared, pure seam between the snapshot layer and every surface that
   shows an election outcome: the /results route today, the P1-11 profile
   and P1-17 carousel next. It answers, per contest:

     - what the outcome may be CALLED (status label), and what it may be
       called with (outcome wording like "Elected unopposed");
     - whether any figures may appear at all (H16: only with a contest-
       specific certification instrument -- never reporting flags,
       schedules, 100% reporting or a claimed winner);
     - whether a projection block exists (H18: names only, labelled
       "Projected incoming · Unofficial returns", with source/as-of time)
       or must say "Projection unavailable";
     - the certification countdown copy (H19: a schedule supports a
       countdown only -- it is never certification).

   The ProjectionBlock type has no numeric fields on purpose: the H18
   boundary (no unofficial votes, percentages, margins, reporting numerals
   or rank in any public output) is structural, not a rendering habit.

   Wording rule (orchestrator, 2026-11-06): unopposed and primary-decided
   seats are never labelled "certified" without a certification source --
   "Elected unopposed" with its statute citation is the honest phrase. */

import type { CertifiedResultsResult } from "./officials.ts";
import type { TransitionEntry } from "./election-registry.ts";

type ContestRow = CertifiedResultsResult["contests"][number];

export type ProjectionBlock = {
  /* Exact label (§9.1). */
  label: "Projected incoming · Unofficial returns";
  /* Display names only. No vote totals, percentages, margins or rank --
     the type cannot carry them. */
  names: string[];
  asOf: string | null;
};

export type TransitionViewRow = {
  contestId: string;
  /* What the contest may be called right now. */
  statusLabel: string;
  /* How it was decided, when that is known and citable. */
  outcomeLabel: string | null;
  /* The reviewed evidence text (statute/canvass/certificate reference). */
  evidence: string | null;
  /* Whether THIS contest may ever show figures (H16 gate). */
  figures: "hidden" | "certificate_backed";
  showFigures: boolean;
  projection: ProjectionBlock | null;
  projectionNote: string | null;
};

const DECIDED_OUTCOME_LABEL: Record<string, string> = {
  unopposed: "Elected unopposed",
  elected_in_primary: "Elected in the August primary",
};

export function transitionViewRow(contest: ContestRow): TransitionViewRow {
  const decidedOutcome = DECIDED_OUTCOME_LABEL[contest.outcome_kind];
  const hasEvidence = contest.certificationEvidence !== null;

  /* Decided-without-numbers (§9): winner-elect from the statute or the
     primary canvass. Never "certified" without a certification source,
     and never figures -- not even if a number showed up somewhere. */
  if (decidedOutcome) {
    return {
      contestId: contest.contest_id,
      statusLabel: "Winner-elect",
      outcomeLabel: decidedOutcome,
      evidence: contest.certificationEvidence,
      figures: "hidden",
      showFigures: false,
      projection: projectionBlock(contest),
      projectionNote: projectionNote(contest),
    };
  }

  /* H16 gate: without a contest-specific certification instrument the
     contest is not yet certified, whatever else claims to know. */
  const certified = hasEvidence && (contest.phase === "certified_winner_elect" || contest.phase === "took_office");
  const statusLabel = certified
    ? contest.phase === "took_office"
      ? "Took office"
      : "Certified winner-elect"
    : "Not yet certified";

  return {
    contestId: contest.contest_id,
    statusLabel,
    outcomeLabel: null,
    evidence: certified ? contest.certificationEvidence : null,
    figures: certified ? "certificate_backed" : "hidden",
    showFigures: certified,
    projection: projectionBlock(contest),
    projectionNote: projectionNote(contest),
  };
}

function projectionBlock(contest: ContestRow): ProjectionBlock | null {
  if (contest.projection_status !== "projected") return null;
  if (!contest.projectedName) return null;
  return {
    label: "Projected incoming · Unofficial returns",
    names: [contest.projectedName],
    asOf: contest.projectionAsOf,
  };
}

function projectionNote(contest: ContestRow): string | null {
  if (contest.projection_status === "projected" && !contest.projectedName) {
    return "Projection unavailable";
  }
  if (contest.projection_status === "retracted") {
    return "A projection was retracted; none is shown.";
  }
  return null;
}

export type CountdownView =
  | { kind: "none"; copy: string }
  | {
      kind: "scheduled";
      copy: string;
      date: string;
      sourceUrl: string | null;
      asOf: string | null;
    }
  | {
      kind: "elapsed";
      copy: string;
      date: string;
      sourceUrl: string | null;
    };

/* H19 countdown: a published schedule supports a countdown and nothing
   else. Once the date passes without an actual instrument, the copy says
   so -- it never advances a phase and never says "certified" (rev3 §4.1). */
export function certificationCountdown(
  entry: TransitionEntry | null,
  now: Date
): CountdownView {
  const scheduled = entry?.scheduledCertification ?? null;
  if (!scheduled?.date) {
    return {
      kind: "none",
      copy:
        entry?.note ??
        "No certification schedule has been verified for this scope.",
    };
  }
  const asOf = scheduled.retrievedAt;
  const sourceUrl = scheduled.sourceUrl;
  const elapsed = now.getTime() >= Date.parse(`${scheduled.date}T23:59:59Z`);
  if (elapsed) {
    return {
      kind: "elapsed",
      copy: "Scheduled certification date passed; confirmation not yet verified.",
      date: scheduled.date,
      sourceUrl,
    };
  }
  return {
    kind: "scheduled",
    copy: `Scheduled certification in ${scheduled.date}`,
    date: scheduled.date,
    sourceUrl,
    asOf,
  };
}

export type EvidenceMatrix = {
  countedTotal: number;
  certifiedCounted: number;
  pendingCounted: number;
  decidedWithoutFigures: number;
  projected: number;
};

/* The results evidence matrix (packet H deliverable): what each contest
   class is allowed to show right now. Counts are explicit -- partial
   certified coverage is stated, never implied complete (§9). */
export function evidenceMatrix(rows: readonly TransitionViewRow[]): EvidenceMatrix {
  let countedTotal = 0;
  let certifiedCounted = 0;
  let decidedWithoutFigures = 0;
  let projected = 0;
  for (const r of rows) {
    if (r.figures === "hidden" && r.outcomeLabel) {
      decidedWithoutFigures++;
    } else {
      countedTotal++;
      if (r.showFigures) certifiedCounted++;
    }
    if (r.projection) projected++;
  }
  return {
    countedTotal,
    certifiedCounted,
    pendingCounted: countedTotal - certifiedCounted,
    decidedWithoutFigures,
    projected,
  };
}

/* ---- person-side views (P1-11 profile, P1-17 carousel) ---------------- */

/* How a decided evidence reference describes the outcome. The refs are the
   reviewed strings the snapshot layer writes (statute / primary canvass);
   anything unrecognized claims nothing. */
export function outcomeFromEvidenceRef(
  ref: string | null
): "unopposed" | "elected_in_primary" | null {
  if (!ref) return null;
  if (/101\.151/.test(ref)) return "unopposed";
  if (/primary canvass/i.test(ref)) return "elected_in_primary";
  return null;
}

export type TenureTransitionView = {
  statusLabel: string;
  outcomeLabel: string | null;
  evidence: string | null;
};

/* The transition status a tenure may claim (§6 "Current vs winner-elect"):
   a certified contest can establish winner-elect evidence but never ends
   the incumbent's tenure; unknown term dates stay "not yet verified" and
   never invent a January date. No pre-certification winner labels. */
export function tenureTransitionView(tenure: {
  tenure_status: string;
  certification_ref: string | null;
}): TenureTransitionView {
  if (tenure.tenure_status === "winner_elect") {
    const outcome = outcomeFromEvidenceRef(tenure.certification_ref);
    return {
      statusLabel: "Winner-elect",
      outcomeLabel: outcome ? (DECIDED_OUTCOME_LABEL[outcome] ?? null) : null,
      evidence: tenure.certification_ref,
    };
  }
  if (tenure.tenure_status === "pending_term_dates") {
    return {
      statusLabel: "Term dates not yet verified",
      outcomeLabel: null,
      evidence: null,
    };
  }
  return {
    statusLabel: tenure.tenure_status === "current" ? "Current" : "Former",
    outcomeLabel: null,
    evidence: null,
  };
}

/* A person's projected-incoming status, if a reviewed snapshot supports
   one (H18). Match is on the stable person id (projectedPersonId; C's
   `projectedName` is the resolved display name, never an id). A
   projection is separate from current tenure and never replaces or
   changes it. */
export function projectionForPerson(
  contests: readonly ContestRow[],
  personId: string
): { block: ProjectionBlock | null; note: string | null } {
  const match = contests.find((c) => c.projectedPersonId === personId);
  if (!match) return { block: null, note: null };
  const row = transitionViewRow(match);
  return { block: row.projection, note: row.projectionNote };
}
