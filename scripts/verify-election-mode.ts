/* T01: date-driven election mode and context (P0-01, spec rev3 §4.1/§10).

   Drives the pure modeFor(events, now, scope) seam with fixtures — no
   server, no env, no database, no clock. Every case the sheet lists:

     - day 61 vs 60 vs 0 vs +1 (and the absence of any +30/+31 cutoff);
     - post-election persists past day 30 until sourced taking-office
       transitions complete, independently per jurisdiction;
     - an applicable election today beats a later local election within 60
       days, with both cycles retained;
     - equal-date cycles ordered stably;
     - UTC midnight and DST never shift the Florida calendar day;
     - no events and a failed read;
     - concurrent cycles and a county-local event;
     - unverified rows never count;
     - explicit historical cycle context;
     - two "general" cycles never mix;
     - scheduled vs actual certification/take-office dates keep sources;
     - elapsed schedule never auto-advances a phase;
     - mixed phases and unknown dates preserved;
     - sourced countdown data and the no-migration schedule registry.

   Run: node scripts/verify-election-mode.ts */

import type { ElectionEvent } from "../src/lib/notifications/election-events.ts";
import { modeFor, type ElectionScope } from "../src/lib/election.ts";
import {
  SCHEDULE_REGISTRY,
  SERVED_ARCHIVE_CYCLE,
  type TransitionEntry,
} from "../src/lib/election-registry.ts";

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

const FL: ElectionScope = { state: "FL", countyFips: null };
const DADE: ElectionScope = { state: "FL", countyFips: "12086" };
const ORANGE: ElectionScope = { state: "FL", countyFips: "12095" };

const V = "2026-11-06T12:00:00.000Z"; // any verification stamp

function day(
  electionDate: string,
  opts: Partial<ElectionEvent> & { election?: string } = {}
): ElectionEvent {
  return {
    id: `ev-${electionDate}-${opts.election ?? "general_2026"}-${opts.county_fips ?? "state"}-${Math.random().toString(36).slice(2, 8)}`,
    event_type: "election_day",
    election: opts.election ?? "general_2026",
    county_fips: opts.county_fips ?? null,
    event_date: electionDate,
    rule: null,
    details_url: "https://example.org/official",
    verified_at: opts.verified_at ?? V,
    ...opts,
  } as ElectionEvent;
}

/* Midday Eastern (16:00Z in EST, 16:00Z in EDT is 12:00 local) is safely
   inside the Florida day either way. */
function at(isoLocalDay: string): Date {
  return new Date(`${isoLocalDay}T16:00:00.000Z`);
}

const GENERAL_DAY = "2026-11-03";
const events2026 = [day(GENERAL_DAY)];

/* ---- 1. day 61 vs 60 vs 0 vs +1 ---------------------------------------- */

{
  const d61 = at("2026-09-03"); // 61 days before Nov 3
  const d60 = at("2026-09-04");
  const d0 = at(GENERAL_DAY);
  const d1 = at("2026-11-04");
  const m61 = modeFor(events2026, d61, FL);
  const m60 = modeFor(events2026, d60, FL);
  const m0 = modeFor(events2026, d0, FL);
  const m1 = modeFor(events2026, d1, FL);
  check("day 61 is off-season", m61.mode === "off-season", m61.mode);
  check("day 60 is pre-election (inclusive bound)", m60.mode === "pre-election", m60.mode);
  check("day 0 is election-window", m0.mode === "election-window", m0.mode);
  check("day 0 has daysTo 0", m0.daysTo === 0, String(m0.daysTo));
  check("day +1 is post-election (no 30-day cutoff)", m1.mode === "post-election", m1.mode);
  check("daysTo is signed after election day", m1.daysTo === -1, String(m1.daysTo));

  /* No +30/+31 cutoff: still post-election long after. */
  const m31 = modeFor(events2026, at("2026-12-04"), FL);
  const m90 = modeFor(events2026, at("2027-02-01"), FL);
  check("day +31 is still post-election", m31.mode === "post-election", m31.mode);
  check("day +90 is still post-election while unresolved", m90.mode === "post-election", m90.mode);
}

/* ---- 2. transitions: scheduled countdown, phases, seating -------------- */

{
  const afterElection = at("2026-11-10"); // between election and certification

  /* Default registry: scheduled state certification, nothing actual. */
  const m = modeFor(events2026, afterElection, FL);
  check("between election and certification: post-election", m.mode === "post-election", m.mode);
  check("phase is unofficial (schedule never self-upgrades)", m.phase === "unofficial", String(m.phase));
  check(
    "countdown target is the scheduled certification date",
    m.certificationDate?.date === "2026-11-17" && m.certificationDate.status === "scheduled",
    JSON.stringify(m.certificationDate)
  );
  check(
    "scheduled date keeps its source provenance",
    m.certificationDate?.sourceUrl === "https://floridaelectionwatch.gov/Timeline" &&
      m.certificationDate.retrievedAt === "2026-11-06T19:22:24Z",
    JSON.stringify(m.certificationDate)
  );
  check("no take-office date is invented", m.takeOfficeDate === null, JSON.stringify(m.takeOfficeDate));

  /* Past schedule NEVER auto-advances a phase (H19). */
  const pastSchedule = modeFor(events2026, at("2026-11-20"), FL);
  check(
    "elapsed scheduled certification does not certify",
    pastSchedule.phase === "unofficial" && pastSchedule.mode === "post-election",
    `${pastSchedule.phase}/${pastSchedule.mode}`
  );
  check(
    "elapsed schedule stays labelled scheduled",
    pastSchedule.certificationDate?.status === "scheduled",
    JSON.stringify(pastSchedule.certificationDate)
  );

  /* Actual certification only -> winner-elect phase, still post-election. */
  const certified: TransitionEntry[] = SCHEDULE_REGISTRY.map((e) =>
    e.countyFips === null && e.raceId === null
      ? {
          ...e,
          actualCertification: {
            date: "2026-11-17",
            status: "actual",
            sourceUrl: "https://example.org/certificate",
            retrievedAt: "2026-11-17T15:00:00.000Z",
            verifiedAt: "2026-11-17T15:00:00.000Z",
          },
        }
      : e
  );
  const mCert = modeFor(events2026, at("2026-11-18"), FL, { schedule: certified });
  check(
    "certified but not seated is winner-elect and still post-election",
    mCert.phase === "certified_winner_elect" && mCert.mode === "post-election",
    `${mCert.phase}/${mCert.mode}`
  );
  check(
    "actual certification date retains its sources",
    mCert.certificationDate?.status === "actual" &&
      mCert.certificationDate.sourceUrl === "https://example.org/certificate",
    JSON.stringify(mCert.certificationDate)
  );
}

/* ---- 3. seating ends post-election per jurisdiction ------------------- */

{
  const actual = (date: string) => ({
    date,
    status: "actual" as const,
    sourceUrl: "https://example.org/swearing-in",
    retrievedAt: `${date}T15:00:00.000Z`,
    verifiedAt: `${date}T15:00:00.000Z`,
  });
  /* State seated and Miami-Dade seated; Orange still pending. */
  const schedule: TransitionEntry[] = SCHEDULE_REGISTRY.map((e) => {
    if (e.countyFips === null && e.raceId === null)
      return { ...e, actualTakeOffice: actual("2027-01-05") };
    if (e.countyFips === "12086")
      return {
        ...e,
        actualCertification: actual("2026-11-16"),
        actualTakeOffice: actual("2027-01-04"),
      };
    return e;
  });
  const now = at("2027-01-06");
  const dade = modeFor(events2026, now, DADE, { schedule });
  const orange = modeFor(events2026, now, ORANGE, { schedule });
  check(
    "seated scope leaves post-election (off-season)",
    dade.mode === "off-season" && dade.phase === "took_office",
    `${dade.mode}/${dade.phase}`
  );
  check(
    "unseated neighbouring county stays post-election (mixed phase, never a false summary)",
    orange.mode === "post-election" && orange.phase === "mixed",
    `${orange.mode}/${orange.phase}`
  );
  check(
    "the two jurisdictions are in different phases (mixed is never faked)",
    dade.phase !== orange.phase
  );
  const late = at("2027-03-01"); // way past day 30
  check(
    "independence holds past day 30",
    modeFor(events2026, late, DADE, { schedule }).mode === "off-season" &&
      modeFor(events2026, late, ORANGE, { schedule }).mode === "post-election"
  );
  /* Unknown-county scope reads statewide only: statewide seated -> resolved. */
  const unknown = modeFor(events2026, now, FL, { schedule });
  check(
    "unknown county follows the statewide bucket only",
    unknown.mode === "off-season",
    unknown.mode
  );
}

/* ---- 4. election today beats a later local election ------------------- */

{
  const local = day(GENERAL_DAY, {
    election: "ora_special_2026",
    county_fips: "12095",
    event_date: "2026-11-03",
  });
  const laterLocal = day("2026-12-01", {
    election: "ora_runoff_2026",
    county_fips: "12095",
  });
  const both = [...events2026, laterLocal];
  const m = modeFor(both, at(GENERAL_DAY), ORANGE);
  check(
    "an election today wins over a later local election within 60 days",
    m.mode === "election-window" && m.event?.cycleKey === "general_2026",
    `${m.mode}/${m.event?.cycleKey}`
  );
  check(
    "both cycles are retained in context",
    m.promoteElections.some((p) => p.cycleKey === "ora_runoff_2026") &&
      m.promoteElections.some((p) => p.cycleKey === "general_2026"),
    JSON.stringify(m.promoteElections)
  );

  /* Nearest future within 60 days is primary pre-election. */
  const mPre = modeFor(both, at("2026-11-20"), ORANGE);
  check(
    "nearest future within 60 days is pre-election",
    mPre.mode === "pre-election" && mPre.event?.cycleKey === "ora_runoff_2026",
    `${mPre.mode}/${mPre.event?.cycleKey}`
  );
  check(
    "unresolved past transition contexts remain in the DTO",
    mPre.contexts.some((c) => c.cycleKey === "general_2026"),
    JSON.stringify(mPre.contexts.map((c) => c.cycleKey))
  );

  /* Equal dates: stable cycle-key order. */
  const sameDay = day(GENERAL_DAY, { election: "aaa_same_day" });
  const mEq = modeFor([day(GENERAL_DAY, { election: "zzz_same_day" }), sameDay], at(GENERAL_DAY), FL);
  check(
    "equal-date cycles pick the stable cycle key first",
    mEq.event?.cycleKey === "aaa_same_day",
    mEq.event?.cycleKey
  );
  void local;
}

/* ---- 5. UTC midnight and DST ------------------------------------------ */

{
  /* 2026-11-04T02:00Z is Nov 3, 22:00 EDT — still the Florida election day. */
  const lateEvening = new Date("2026-11-04T02:00:00.000Z");
  const m = modeFor(events2026, lateEvening, FL);
  check("UTC evening still counts as the Florida election day", m.mode === "election-window", m.mode);
  check("asOfLocalDate is the Eastern day", m.asOfLocalDate === "2026-11-03", m.asOfLocalDate);

  /* DST ended 2026-11-01; 05:30Z that day is 01:30 EDT (before the switch
     at 06:00Z) — Nov 1 either way. 2026-11-01T04:30Z is 00:30 EDT, Oct 31
     is only reachable from 03:59Z or earlier. */
  const dstEdge = modeFor(events2026, new Date("2026-11-01T04:30:00.000Z"), FL);
  check("DST edge keeps the Eastern calendar day", dstEdge.asOfLocalDate === "2026-11-01", dstEdge.asOfLocalDate);
  const preMidnight = modeFor(events2026, new Date("2026-11-01T03:30:00.000Z"), FL);
  check("pre-midnight Eastern is the previous day", preMidnight.asOfLocalDate === "2026-10-31", preMidnight.asOfLocalDate);
}

/* ---- 6. no events, error, no verification ----------------------------- */

{
  const mNone = modeFor([], at("2026-11-10"), FL);
  check("no events is off-season with sourceStatus ok", mNone.mode === "off-season" && mNone.sourceStatus === "ok");
  check("no events invents no countdown", mNone.certificationDate === null && mNone.contexts.length === 0);

  const mErr = modeFor([], at("2026-11-03"), FL, { sourceStatus: "unavailable" });
  check(
    "failed read is off-season + unavailable, no promotion",
    mErr.mode === "off-season" && mErr.sourceStatus === "unavailable" && mErr.promoteElections.length === 0,
    `${mErr.mode}/${mErr.sourceStatus}`
  );
  check("failed read claims no phase", mErr.phase === "unknown", String(mErr.phase));

  const unverified = [day(GENERAL_DAY, { verified_at: null })];
  const mUn = modeFor(unverified, at(GENERAL_DAY), FL);
  check("unverified rows never count", mUn.mode === "off-season", mUn.mode);
}

/* ---- 7. county-local events and county override ----------------------- */

{
  const countyOnly = day("2026-12-15", { election: "dad_special_2026", county_fips: "12086" });
  const mDade = modeFor([...events2026, countyOnly], at("2026-11-20"), DADE);
  const mOrange = modeFor([...events2026, countyOnly], at("2026-11-20"), ORANGE);
  const mUnknown = modeFor([...events2026, countyOnly], at("2026-11-20"), FL);
  check(
    "a county event activates its own county",
    mDade.mode === "pre-election" && mDade.event?.cycleKey === "dad_special_2026",
    `${mDade.mode}/${mDade.event?.cycleKey}`
  );
  check("a county event does not activate every county", mOrange.mode === "post-election", mOrange.mode);
  check("unknown county reads statewide only", mUnknown.mode === "post-election", mUnknown.mode);

  /* County election_day row overrides the statewide row of the same cycle. */
  const override = day("2026-12-20", { election: "general_2026", county_fips: "12086" });
  const mOverride = modeFor([...events2026, override], at("2026-11-25"), DADE);
  check(
    "county election day replaces the statewide row for that county",
    mOverride.event?.electionDate === "2026-12-20",
    mOverride.event?.electionDate
  );
}

/* ---- 8. two general cycles never mix; historical context explicit ----- */

{
  const futureGeneral = day("2028-11-07", { election: "general_2028" });
  const m = modeFor([...events2026, futureGeneral], at("2026-12-01"), FL);
  const keys = m.contexts.map((c) => c.cycleKey);
  check("contexts name every cycle separately", keys.includes("general_2026"), JSON.stringify(keys));
  check(
    "an unreviewed future cycle is honest not-loaded, not 2026 races",
    keys.includes("general_2028") &&
      m.contexts.find((c) => c.cycleKey === "general_2028")?.note?.includes("not in the reviewed archive registry") === true,
    JSON.stringify(m.contexts)
  );
  check(
    "the historical cycle stays explicit in the DTO",
    m.contexts.some((c) => c.cycleKey === SERVED_ARCHIVE_CYCLE.cycleKey)
  );
  check(
    "phases of different cycles never merge into one lie",
    m.phase === "mixed" || m.phase === "unknown",
    String(m.phase)
  );

  /* Primary cycles seat nobody: they never hold post-election open. */
  const primaryOnly = [day("2026-08-18", { election: "primary_2026" })];
  const mPrimary = modeFor(primaryOnly, at("2026-11-10"), FL);
  check("a past primary leaves no post-election hangover", mPrimary.mode === "off-season", mPrimary.mode);
}

/* ---- 9. registry shape: sourced, no migration ------------------------- */

{
  check("schedule registry is in-code data (no migration in pe0)", Array.isArray(SCHEDULE_REGISTRY) && SCHEDULE_REGISTRY.length > 0);
  const state = SCHEDULE_REGISTRY.find((e) => e.countyFips === null && e.cycleKey === "general_2026");
  check(
    "state entry carries a sourced scheduled certification",
    state?.scheduledCertification?.status === "scheduled" &&
      !!state.scheduledCertification.sourceUrl &&
      !!state.scheduledCertification.retrievedAt,
    JSON.stringify(state?.scheduledCertification)
  );
  check(
    "no entry invents an actual transition without evidence",
    SCHEDULE_REGISTRY.every((e) => e.actualCertification === null && e.actualTakeOffice === null)
  );
  check(
    "counties carry their own entries; statewide never implies county",
    SCHEDULE_REGISTRY.some((e) => e.countyFips === "12086") &&
      SCHEDULE_REGISTRY.filter((e) => e.cycleKey === "general_2026").length >= 5
  );
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
