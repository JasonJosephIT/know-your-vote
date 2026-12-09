/* Date-driven election mode (P0-01, spec rev3 §4.1, H19).

   Pure and clock-injectable: modeFor(events, now, scope) never reads a
   hidden system clock and never touches the network or database, so
   scripts/verify-election-mode.ts can drive it under Node's type
   stripping. getElectionMode() (src/lib/election-mode.ts) is the cached
   server wrapper.

   Mode precedence is deterministic (spec rev3 §4.1):
     1. an applicable election TODAY first          -> election-window
     2. nearest future election within 60 days      -> pre-election
     3. past election with unresolved transitions   -> post-election
     4. otherwise                                   -> off-season
   A later local election never displaces an election happening today.
   Concurrent cycles are all retained in `contexts`, ordered by stable
   cycle key. H19: there is NO fixed 30-day post-election cutoff — a scope
   stays post-election while its contests are uncertified or not yet
   seated, and unknown transition evidence stays visibly pending instead
   of timing out into "offices filled". Elapsed schedule never advances a
   phase: only reviewed actual evidence does.

   Only verified election rows count (verified_at stamped). Date math runs
   on America/New_York calendar days — Florida's Eastern day, the same
   boundary as easternToday in notifications/schedule.ts — never UTC
   midnight subtraction. */

import type { ElectionEvent } from "./notifications/election-events.ts";
import { easternToday, eventsForCounty } from "./notifications/schedule.ts";
import {
  SCHEDULE_REGISTRY,
  getArchiveCycle,
  transitionEntriesFor,
  type SourcedDate,
  type TransitionEntry,
} from "./election-registry.ts";

export type ElectionScope = {
  /* Two-letter state postal code. */
  state: string;
  /* Five-digit county FIPS, or null when the voter's county is unknown —
     unknown reads statewide rows only (a county event does not activate
     every county). */
  countyFips: string | null;
};

export type ElectionMode =
  | "off-season"
  | "pre-election"
  | "election-window"
  | "post-election";

/* True while election-bound features may act (P0-02, spec rev3 §4.2): the
   deadline banner, reminder signup, countdown and calendar promotion show
   only in these two modes. Post-election (H19: through taking office) and
   off-season keep them hidden — an official-resources link may remain. */
export function isElectionSeason(mode: ElectionMode): boolean {
  return mode === "pre-election" || mode === "election-window";
}

/* Per contest/jurisdiction phase (H18/H19). A primary ballot nominates and
   never reaches 'took_office'; phases only move on reviewed actual
   evidence. */
export type ContestPhase =
  | "unofficial"
  | "certified_winner_elect"
  | "took_office"
  | "unknown";

/* One applicable cycle/jurisdiction/contest context. contest is null for
   jurisdiction-wide entries (the usual pe0 shape). */
export type TransitionContext = {
  cycleKey: string;
  state: string;
  countyFips: string | null;
  raceId: string | null;
  phase: ContestPhase;
  certificationDate: SourcedDate | null;
  takeOfficeDate: SourcedDate | null;
  note?: string;
};

export type ModeContext = {
  mode: ElectionMode;
  /* The election driving the primary mode, past or future. null in
     off-season with no applicable event. */
  event: { cycleKey: string; electionDate: string } | null;
  /* Signed whole days from asOfLocalDate to event.electionDate (negative
     after election day). null when there is no applicable event. */
  daysTo: number | null;
  /* Today in the jurisdiction calendar (America/New_York). */
  asOfLocalDate: string;
  sourceStatus: "ok" | "unavailable";
  /* Verified elections 0-60 days ahead in scope (nav promotion, D08). */
  promoteElections: { cycleKey: string; electionDate: string; daysTo: number }[];
  /* Single phase when every applicable context agrees, else "mixed". */
  phase: ContestPhase | "mixed";
  /* Soonest applicable scheduled-or-actual certification date (the
     countdown target). Never labelled "certified" by its presence. */
  certificationDate: SourcedDate | null;
  /* Latest applicable scheduled-or-actual taking-office date — the date
     post-election can end once every obligation is seated. */
  takeOfficeDate: SourcedDate | null;
  /* All applicable cycle/jurisdiction/contest contexts. */
  contexts: TransitionContext[];
};

/* Day number of an ISO date, for DST-safe whole-day arithmetic. */
function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function daysBetween(fromIso: string, toIso: string): number {
  return dayNumber(toIso) - dayNumber(fromIso);
}

type CycleDates = {
  cycleKey: string;
  electionDate: string;
  daysTo: number;
};

/* One election_day date per cycle for this scope (county rows override
   statewide rows of the same cycle — eventsForCounty, 0043). Verified
   rows only. */
function applicableCycleDates(
  events: readonly ElectionEvent[],
  scope: ElectionScope,
  asOf: string
): CycleDates[] {
  /* Two definitions of "verified" meet at this seam (review F11): the mode
     filters on the public verified_at stamp (spec rev3 §4.1 says
     "verified_at stamped"; anon can never see verified_by), while the send
     paths filter on verified_by (election-events.ts). Schema allows either
     column alone (0007) — a row stamped with only one would answer one
     seam and not the other. Aligning the pair is a data/migration concern,
     out of pe0's no-migration scope. */
  const verified = events.filter(
    (e) =>
      e.event_type === "election_day" &&
      e.verified_at != null &&
      e.event_date != null
  );
  const applicable = eventsForCounty(
    verified as ElectionEvent[],
    scope.countyFips
  );
  const byCycle = new Map<string, string>();
  for (const e of applicable) {
    if (!byCycle.has(e.election)) byCycle.set(e.election, e.event_date);
  }
  return [...byCycle.entries()]
    .map(([cycleKey, electionDate]) => ({
      cycleKey,
      electionDate,
      daysTo: daysBetween(asOf, electionDate),
    }))
    .sort(
      (a, b) =>
        a.electionDate.localeCompare(b.electionDate) ||
        a.cycleKey.localeCompare(b.cycleKey)
    );
}

function phaseFor(
  entry: { actualCertification: SourcedDate | null; actualTakeOffice: SourcedDate | null },
  electionDate: string,
  asOf: string
): ContestPhase {
  if (entry.actualTakeOffice?.date) return "took_office";
  if (entry.actualCertification?.date) return "certified_winner_elect";
  /* Elapsed schedule never advances a phase. Before election day there is
     nothing to certify yet; from election day on, contests are unofficial
     until actual evidence lands. */
  return daysBetween(asOf, electionDate) > 0 ? "unknown" : "unofficial";
}

/* The transition obligations of one cycle for one scope (H19): the
   statewide/federal bucket plus the scope's county bucket when the cycle
   has county members there, plus any contest-level entries. A general
   cycle with no reviewed membership is honest not-loaded and stays
   pending; a primary cycle seats nobody and never blocks. */
function obligationsFor(
  cycleKey: string,
  scope: ElectionScope,
  electionDate: string,
  asOf: string,
  schedule: readonly TransitionEntry[]
): { unresolved: boolean; contexts: TransitionContext[] } {
  const cycleInfo = getArchiveCycle(cycleKey);
  if (!cycleInfo) {
    /* Unreviewed cycle: keep a visible pending context, never pretend the
       transitions completed. */
    return {
      unresolved: true,
      contexts: [
        {
          cycleKey,
          state: scope.state,
          countyFips: scope.countyFips,
          raceId: null,
          phase: "unknown",
          certificationDate: null,
          takeOfficeDate: null,
          note: "Cycle not in the reviewed archive registry; transitions unreviewed.",
        },
      ],
    };
  }
  if (cycleInfo.electionKind === "primary") {
    /* Primaries nominate; they seat no one. */
    return { unresolved: false, contexts: [] };
  }

  const entries = transitionEntriesFor(cycleKey, scope, schedule);
  const byCounty = new Map<string | null, TransitionEntry>();
  for (const e of entries) {
    if (e.raceId == null) byCounty.set(e.countyFips, e);
  }

  type Bucket = {
    countyFips: string | null;
    raceId: string | null;
    entry: TransitionEntry | null;
  };
  const buckets: Bucket[] = [];
  const wantsState = cycleInfo.members.some((m) => m.countyFips === null);
  const wantsCounty =
    scope.countyFips != null &&
    cycleInfo.members.some((m) => m.countyFips === scope.countyFips);
  if (wantsState) {
    buckets.push({
      countyFips: null,
      raceId: null,
      entry: byCounty.get(null) ?? null,
    });
  }
  if (wantsCounty && scope.countyFips != null) {
    buckets.push({
      countyFips: scope.countyFips,
      raceId: null,
      entry: byCounty.get(scope.countyFips) ?? null,
    });
  }
  /* Contest-level entries (one office on a different date) each add their
     own obligation. None exist in the pe0 registry. */
  for (const e of entries) {
    if (e.raceId != null) {
      buckets.push({ countyFips: e.countyFips, raceId: e.raceId, entry: e });
    }
  }

  const contexts: TransitionContext[] = buckets.map((b) => ({
    cycleKey,
    state: scope.state,
    countyFips: b.countyFips,
    raceId: b.raceId,
    /* Phase from THIS bucket's actual evidence — elapsed schedule never
       advances it. A missing bucket is unknown and stays pending. */
    phase: b.entry
      ? phaseFor(b.entry, electionDate, asOf)
      : daysBetween(asOf, electionDate) > 0
        ? "unknown"
        : "unofficial",
    /* Prefer reviewed actual evidence; fall back to the scheduled date.
       The status field is what the countdown labels from. */
    certificationDate: b.entry?.actualCertification ?? b.entry?.scheduledCertification ?? null,
    takeOfficeDate: b.entry?.actualTakeOffice ?? b.entry?.scheduledTakeOffice ?? null,
    ...(b.entry?.note ? { note: b.entry.note } : {}),
  }));

  return {
    unresolved:
      contexts.length === 0 || contexts.some((c) => c.phase !== "took_office"),
    contexts,
  };
}

export type ModeForOptions = {
  /* A failed/missing date read is a safe fallback, not "no election". */
  sourceStatus?: "ok" | "unavailable";
  /* Transition schedule used for phases/countdowns. Defaults to the
     reviewed in-code registry; injectable so tests can drive actual
     certification/seat evidence without a migration (H19). */
  schedule?: readonly TransitionEntry[];
};

export function modeFor(
  events: readonly ElectionEvent[],
  now: Date,
  scope: ElectionScope,
  options: ModeForOptions = {}
): ModeContext {
  const sourceStatus = options.sourceStatus ?? "ok";
  const schedule = options.schedule ?? SCHEDULE_REGISTRY;
  const asOfLocalDate = easternToday(now);

  if (sourceStatus !== "ok") {
    /* Safe fallback (spec rev3 §4.1): no date read, no mode claims, no
       promotion, no countdown promises — not an assertion that no
       election exists. */
    return {
      mode: "off-season",
      event: null,
      daysTo: null,
      asOfLocalDate,
      sourceStatus: "unavailable",
      promoteElections: [],
      phase: "unknown",
      certificationDate: null,
      takeOfficeDate: null,
      contexts: [],
    };
  }

  const dates = applicableCycleDates(events, scope, asOfLocalDate);

  /* Post-election persists per scope while ANY of its obligations is not
     seated (H19). Phases come only from the schedule registry's reviewed
     actual evidence. */
  const perCycle = dates.map((d) => {
    const registryCycle = getArchiveCycle(d.cycleKey);
    const obligations = obligationsFor(d.cycleKey, scope, d.electionDate, asOfLocalDate, schedule);
    const seatingCycle =
      registryCycle == null || registryCycle.electionKind === "general";
    const unresolved = d.daysTo < 0 && seatingCycle && obligations.unresolved;
    return { ...d, contexts: obligations.contexts, unresolved };
  });

  const today = perCycle.filter((c) => c.daysTo === 0);
  const future = perCycle.filter((c) => c.daysTo > 0 && c.daysTo <= 60);
  const pastUnresolved = perCycle.filter((c) => c.unresolved);

  let mode: ElectionMode = "off-season";
  let primary: (typeof perCycle)[number] | null = null;
  if (today.length > 0) {
    mode = "election-window";
    primary = today[0];
  } else if (future.length > 0) {
    mode = "pre-election";
    primary = future[0];
  } else if (pastUnresolved.length > 0) {
    mode = "post-election";
    /* Most recent past election drives the context. */
    primary = pastUnresolved[pastUnresolved.length - 1];
  } else if (perCycle.length > 0) {
    /* Past elections whose transitions are all seated (or primaries):
       nothing actionable, nothing pending. */
    primary = perCycle[perCycle.length - 1];
  }

  const contexts = perCycle.flatMap((c) => c.contexts);
  const phases = [...new Set(contexts.map((c) => c.phase))];
  const phase: ContestPhase | "mixed" =
    phases.length === 0 ? "unknown" : phases.length === 1 ? phases[0] : "mixed";

  const certDates = contexts
    .map((c) => c.certificationDate)
    .filter((d): d is SourcedDate => d != null)
    .sort((a, b) => {
      const ad = a.date ?? "9999-99-99";
      const bd = b.date ?? "9999-99-99";
      return ad.localeCompare(bd);
    });
  const takeDates = contexts
    .map((c) => c.takeOfficeDate)
    .filter((d): d is SourcedDate => d != null)
    .sort((a, b) => {
      const ad = a.date ?? "";
      const bd = b.date ?? "";
      return ad.localeCompare(bd);
    });

  return {
    mode,
    event: primary
      ? { cycleKey: primary.cycleKey, electionDate: primary.electionDate }
      : null,
    daysTo: primary ? primary.daysTo : null,
    asOfLocalDate,
    sourceStatus: "ok",
    promoteElections: perCycle
      .filter((c) => c.daysTo >= 0 && c.daysTo <= 60)
      .map((c) => ({
        cycleKey: c.cycleKey,
        electionDate: c.electionDate,
        daysTo: c.daysTo,
      })),
    phase,
    certificationDate: certDates[0] ?? null,
    takeOfficeDate: takeDates[takeDates.length - 1] ?? null,
    contexts,
  };
}
