/* Two reviewed registries owned by P0-01 (spec rev3 §4.1, H19).

   ARCHIVE_CYCLES replaces ACTIVE_ELECTION / ACTIVE_ELECTION_KIND /
   ACTIVE_ELECTION_LABEL. Main's race.election is only 'primary' | 'general',
   so a race row alone cannot say which cycle it belongs to — two 'general'
   cycles must never mix. Each cycle here therefore carries its REVIEWED
   member race IDs; archive reads filter kind AND membership. A future cycle
   without reviewed membership reads as honest not-loaded, never as these
   races. No ACTIVE_* export may return: these are archive selections, not
   an always-active election.

   Membership provenance (reviewed 2026-11-06): the union of race rows
   inserted in supabase/migrations (0031/0032/0057 and the original seeds)
   and the reviewed ballot roster fixture
   scripts/fixtures/roster/ballot-roster-2026-10-08.json. Measures
   (FL-AM*-general) live in the measure table and are excluded by
   construction — they never seat anyone (H19).

   SCHEDULE_REGISTRY is the cited in-code transition schedule (H19): no DB
   migration in pe0. It holds scheduled certification and taking-office
   dates with source URL + retrieval/verification times, and separate
   ACTUAL evidence — elapsed schedule never advances a phase. Statewide
   schedule does not imply county certification; different offices can take
   office on different dates. Missing data means unknown dates and no
   countdown, never a guessed date. */

import type { ElectionKind } from "@/types/schema";

export type ArchiveCycleMember = {
  raceId: string;
  level: "federal" | "state" | "county";
  district: string | null;
  countyFips: string | null;
  office: string | null;
};

export type ArchiveCycle = {
  cycleKey: string;
  electionKind: ElectionKind;
  label: string;
  members: readonly ArchiveCycleMember[];
  raceIds: string[];
};

export type SourcedDate = {
  /* ISO date, or null when the date itself is unknown. */
  date: string | null;
  /* 'scheduled' = a published plan; 'actual' = reviewed occurrence
     evidence; 'unknown' = nothing verified. A bare date without
     provenance is not sufficient (spec rev3 §4.1). */
  status: "scheduled" | "actual" | "unknown";
  sourceUrl: string | null;
  retrievedAt: string | null;
  verifiedAt: string | null;
};

export type TransitionEntry = {
  cycleKey: string;
  state: string;
  /* null = statewide/federal scope. A county entry covers only that
     county's contests; it is never implied by the statewide entry. */
  countyFips: string | null;
  /* null = jurisdiction-wide entry. A raceId scopes the entry to one
     contest (used when one office's dates differ from the rest). */
  raceId: string | null;
  scheduledCertification: SourcedDate | null;
  scheduledTakeOffice: SourcedDate | null;
  /* Reviewed actual evidence only. Elapsed schedule never lands here. */
  actualCertification: SourcedDate | null;
  actualTakeOffice: SourcedDate | null;
  note?: string;
};

function cycle(
  cycleKey: string,
  electionKind: ElectionKind,
  label: string,
  members: ArchiveCycleMember[]
): ArchiveCycle {
  return {
    cycleKey,
    electionKind,
    label,
    members,
    raceIds: members.map((m) => m.raceId),
  };
}

const GENERAL_2026_MEMBERS: ArchiveCycleMember[] = [
  { raceId: "FL-10-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-11-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-12-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-14-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-15-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-16-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-20-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-22-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-24-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-25-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-26-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-27-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-28-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-7-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-8-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-9-general", level: "federal", district: null, countyFips: null, office: null },
  { raceId: "FL-AGR-general", level: "state", district: null, countyFips: null, office: null },
  { raceId: "FL-ATG-general", level: "state", district: null, countyFips: null, office: null },
  { raceId: "FL-BRO-CC2-general", level: "county", district: "BRO-CC-2", countyFips: "12011", office: "Broward County Commission, District 2" },
  { raceId: "FL-BRO-CC4-general", level: "county", district: "BRO-CC-4", countyFips: "12011", office: "Broward County Commission, District 4" },
  { raceId: "FL-BRO-CC6-general", level: "county", district: "BRO-CC-6", countyFips: "12011", office: "Broward County Commission, District 6" },
  { raceId: "FL-BRO-CC8-general", level: "county", district: "BRO-CC-8", countyFips: "12011", office: "Broward County Commission, District 8" },
  { raceId: "FL-BRO-SB1-general", level: "county", district: "BRO-SB-1", countyFips: "12011", office: "Broward County School Board, District 1" },
  { raceId: "FL-BRO-SB4-general", level: "county", district: "BRO-SB-4", countyFips: "12011", office: "Broward County School Board, District 4" },
  { raceId: "FL-BRO-SB6-general", level: "county", district: "BRO-SB-6", countyFips: "12011", office: "Broward County School Board, District 6" },
  { raceId: "FL-BRO-SB7-general", level: "county", district: "BRO-SB-7", countyFips: "12011", office: "Broward County School Board, District 7" },
  { raceId: "FL-BRO-SBAL8-general", level: "county", district: "BRO-SBAL-8", countyFips: "12011", office: "Broward County School Board, At Large 8" },
  { raceId: "FL-CFO-general", level: "state", district: null, countyFips: null, office: null },
  { raceId: "FL-DAD-CC2-general", level: "county", district: "DAD-CC-2", countyFips: "12086", office: "Miami-Dade County Commission, District 2" },
  { raceId: "FL-DAD-CC5-general", level: "county", district: "DAD-CC-5", countyFips: "12086", office: "Miami-Dade County Commission, District 5" },
  { raceId: "FL-DAD-SB1-general", level: "county", district: "DAD-SB-1", countyFips: "12086", office: "Miami-Dade County School Board, District 1" },
  { raceId: "FL-DAD-SB2-general", level: "county", district: "DAD-SB-2", countyFips: "12086", office: "Miami-Dade County School Board, District 2" },
  { raceId: "FL-DAD-SB8-general", level: "county", district: "DAD-SB-8", countyFips: "12086", office: "Miami-Dade County School Board, District 8" },
  { raceId: "FL-GOV-general", level: "state", district: null, countyFips: null, office: null },
  { raceId: "FL-HIL-CC1-general", level: "county", district: "HIL-CC-1", countyFips: "12057", office: "Hillsborough County Commission, District 1" },
  { raceId: "FL-HIL-CC3-general", level: "county", district: "HIL-CC-3", countyFips: "12057", office: "Hillsborough County Commission, District 3" },
  { raceId: "FL-HIL-CC5-general", level: "county", district: "HIL-CC-5", countyFips: "12057", office: "Hillsborough County Commission, District 5" },
  { raceId: "FL-HIL-CC7-general", level: "county", district: "HIL-CC-7", countyFips: "12057", office: "Hillsborough County Commission, District 7" },
  { raceId: "FL-HIL-SB2-general", level: "county", district: "HIL-SB-2", countyFips: "12057", office: "Hillsborough County School Board, District 2" },
  { raceId: "FL-HIL-SB4-general", level: "county", district: "HIL-SB-4", countyFips: "12057", office: "Hillsborough County School Board, District 4" },
  { raceId: "FL-HIL-SB6-general", level: "county", district: "HIL-SB-6", countyFips: "12057", office: "Hillsborough County School Board, District 6" },
  { raceId: "FL-ORA-CC2-general", level: "county", district: "ORA-CC-2", countyFips: "12095", office: "Orange County Commission, District 2" },
  { raceId: "FL-ORA-CC4-general", level: "county", district: "ORA-CC-4", countyFips: "12095", office: "Orange County Commission, District 4" },
  { raceId: "FL-ORA-CC6-general", level: "county", district: "ORA-CC-6", countyFips: "12095", office: "Orange County Commission, District 6" },
  { raceId: "FL-ORA-CC7-general", level: "county", district: "ORA-CC-7", countyFips: "12095", office: "Orange County Commission, District 7" },
  { raceId: "FL-ORA-CC8-general", level: "county", district: "ORA-CC-8", countyFips: "12095", office: "Orange County Commission, District 8" },
  { raceId: "FL-ORA-CLERK-general", level: "county", district: "ORA-CLERK", countyFips: "12095", office: "Orange County Clerk of the Courts" },
  { raceId: "FL-ORA-MAYOR-general", level: "county", district: "ORA-MAYOR", countyFips: "12095", office: "Orange County Mayor" },
  { raceId: "FL-ORA-SB1-general", level: "county", district: "ORA-SB-1", countyFips: "12095", office: "Orange County School Board, District 1" },
  { raceId: "FL-ORA-SB2-general", level: "county", district: "ORA-SB-2", countyFips: "12095", office: "Orange County School Board, District 2" },
  { raceId: "FL-ORA-SB3-general", level: "county", district: "ORA-SB-3", countyFips: "12095", office: "Orange County School Board, District 3" },
  { raceId: "FL-ORA-SBCHAIR-general", level: "county", district: "ORA-SBCHAIR", countyFips: "12095", office: "Orange County School Board Chair" },
  { raceId: "FL-SEN-general", level: "federal", district: null, countyFips: null, office: null },
];

/* Reviewed membership exceptions (P0-01 membership review, 2026-11-06).

   THE DISPOSITION RULE IS FIXTURE MEMBERSHIP: general_2026 membership is
   exactly the reviewed ballot-roster fixture (scripts/fixtures/roster/
   ballot-roster-2026-10-08.json) plus any 'keep' exception below — not
   "on the Nov 3 ballot". Equally off-ballot decided seats (e.g.
   FL-BRO-CC2-general, unopposed) ARE members because the fixture carries
   them; these eight are NOT because the fixture predates their migration
   (0057, read 2026-10-13). Do not "fix" the asymmetry by adding these or
   dropping the Broward seats: change the fixture after review, or record
   a cited exception.

   The race rows stay in the database (draft publication) — nothing is
   deleted, and a later founder decision to publish one is a cited 'keep'
   exception plus fixture review, not a silent edit. Reasons below carry
   the provenance (F.S. 101.151(7) / elected_in_primary) as evidence, not
   as the disposition rule. */
export type MembershipException = {
  raceId: string;
  /* 'keep' = accepted into general membership with a citation.
     'excluded' = documented and deliberately NOT in membership. */
  disposition: "keep" | "excluded";
  reason: string;
  source: string;
};

export const MEMBERSHIP_EXCEPTIONS: readonly MembershipException[] = [
  {
    raceId: "FL-DAD-CC1-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Steve Gallon III); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql (F.S. 101.151(7) rule)",
  },
  {
    raceId: "FL-DAD-CC4-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Micky Steinberg); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
  {
    raceId: "FL-DAD-CC6-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Natalie Milian Orbis); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
  {
    raceId: "FL-DAD-CC8-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: decided in the August 18, 2026 primary (Danielle Cohen " +
      "Higgins beat John Edward DuBois and Martha Vega Hero; " +
      "elected_in_primary). Not moved to primary_2026.members: the race " +
      "row carries election='general', so a primary-scoped read could " +
      "never reach it — documented here instead.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus 'Elected' status, read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql (elected_in_primary definition)",
  },
  {
    raceId: "FL-DAD-CC10-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Anthony Rodriguez); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
  {
    raceId: "FL-DAD-CC12-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Juan Carlos Bermudez); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
  {
    raceId: "FL-DAD-SB4-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Roberto J. Alonso); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
  {
    raceId: "FL-DAD-SB6-general",
    disposition: "excluded",
    reason:
      "Not in the reviewed ballot-roster fixture (the disposition rule). " +
      "Provenance: unopposed — no opponent filed (Maria Rojas); " +
      "F.S. 101.151(7) keeps the contest off the ballot.",
    source:
      "supabase/migrations/0057_miami_dade_decided_seats.sql (VoterFocus list read 2026-10-13); " +
      "supabase/migrations/0032_county_seats_decided.sql",
  },
];

/* Primary ballots nominate; they seat no one, so they can never hold
   post-election open (H19). The app's race table holds no reviewed
   primary-cycle races — empty membership is the honest state. */
const PRIMARY_2026_MEMBERS: ArchiveCycleMember[] = [];

export const ARCHIVE_CYCLES: readonly ArchiveCycle[] = [
  cycle(
    "general_2026",
    "general",
    "2026 Florida general election",
    GENERAL_2026_MEMBERS
  ),
  cycle(
    "primary_2026",
    "primary",
    "2026 Florida primary election",
    PRIMARY_2026_MEMBERS
  ),
];

/* Which archive cycle the app's ballot/race surfaces currently render.
   A historical-route selection — NOT a claim that an election is active.
   Callers must scope reads with .eq("election", SERVED_ARCHIVE_CYCLE.electionKind)
   and .in("race_id", SERVED_ARCHIVE_CYCLE.raceIds). */
export const SERVED_ARCHIVE_CYCLE: ArchiveCycle = ARCHIVE_CYCLES[0];

export function getArchiveCycle(cycleKey: string): ArchiveCycle | null {
  return ARCHIVE_CYCLES.find((c) => c.cycleKey === cycleKey) ?? null;
}

/* --- schedule registry (H19) ------------------------------------------- */

/* FL Election Watch Timeline, retrieved 2026-11-06T19:22:24Z (spec rev3 §9
   primary-source check; page SHA-256 70547d00606cb53c4f66890460aad82ae4f88f5ab250bd4504dcb80bbcbfee71).
   The page schedules first unofficial returns Nov 7, county official
   returns Nov 16, and statewide commission certification Nov 17 08:00.
   "County official returns" is NOT a county certification date and is not
   recorded as one. The page labels itself unofficial. */
const FL_TIMELINE_URL = "https://floridaelectionwatch.gov/Timeline";
const FL_TIMELINE_RETRIEVED_AT = "2026-11-06T19:22:24Z";

const FL_STATE_SCHEDULED_CERTIFICATION: SourcedDate = {
  date: "2026-11-17",
  status: "scheduled",
  sourceUrl: FL_TIMELINE_URL,
  retrievedAt: FL_TIMELINE_RETRIEVED_AT,
  /* Verified as a live official schedule page in the spec's primary-source
     check; not founder-countersigned. */
  verifiedAt: FL_TIMELINE_RETRIEVED_AT,
};

/* No verified taking-office source exists yet for any 2026 contest, and
   "never substitute a single statewide January date" (H19) — so every
   take-office date stays null until a cited per-office or per-jurisdiction
   schedule lands here. */
export const SCHEDULE_REGISTRY: readonly TransitionEntry[] = [
  {
    cycleKey: "general_2026",
    state: "FL",
    countyFips: null,
    raceId: null,
    scheduledCertification: FL_STATE_SCHEDULED_CERTIFICATION,
    scheduledTakeOffice: null,
    actualCertification: null,
    actualTakeOffice: null,
    note:
      "Statewide/federal contests. County official returns are scheduled " +
      "2026-11-16 on the same timeline; that is not county certification.",
  },
  {
    cycleKey: "general_2026",
    state: "FL",
    countyFips: "12086",
    raceId: null,
    scheduledCertification: null,
    scheduledTakeOffice: null,
    actualCertification: null,
    actualTakeOffice: null,
    note: "Miami-Dade canvassing/certification schedule not yet verified (spec §9).",
  },
  {
    cycleKey: "general_2026",
    state: "FL",
    countyFips: "12011",
    raceId: null,
    scheduledCertification: null,
    scheduledTakeOffice: null,
    actualCertification: null,
    actualTakeOffice: null,
    note: "Broward canvassing/certification schedule not yet verified (spec §9).",
  },
  {
    cycleKey: "general_2026",
    state: "FL",
    countyFips: "12057",
    raceId: null,
    scheduledCertification: null,
    scheduledTakeOffice: null,
    actualCertification: null,
    actualTakeOffice: null,
    note: "Hillsborough canvassing/certification schedule not yet verified (spec §9).",
  },
  {
    cycleKey: "general_2026",
    state: "FL",
    countyFips: "12095",
    raceId: null,
    scheduledCertification: null,
    scheduledTakeOffice: null,
    actualCertification: null,
    actualTakeOffice: null,
    note: "Orange canvassing/certification schedule not yet verified (spec §9).",
  },
];

/* Entries whose jurisdiction covers the scope. A county entry covers only
   its county; the state entry covers the statewide/federal obligation.
   Both apply to a known county — one obligation each (H19: a scope stays
   post-election while ANY of its contests is unresolved). */
export function transitionEntriesFor(
  cycleKey: string,
  scope: { state: string; countyFips: string | null },
  schedule: readonly TransitionEntry[] = SCHEDULE_REGISTRY
): TransitionEntry[] {
  return schedule.filter(
    (e) =>
      e.cycleKey === cycleKey &&
      e.state === scope.state &&
      (e.countyFips === null || e.countyFips === scope.countyFips)
  );
}
