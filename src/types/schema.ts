/* Read-model types mirroring CAP_Schema_v1.md (pipeline-owned, read-only
   for this app) exactly as stored in Supabase. */

/* The DoE PartyCode, verbatim. Migration 0013 dropped the CHECK that used to
   force everything outside REP/DEM/NPA into 'other' — IND, LPF and CPF are all
   printed ballot lines in the target races, and B1 also found MGT, which the
   DoE ships with an EMPTY description. So this is a string, not a union: the
   column is no longer constrained, and a type that claimed otherwise would be
   lying about the data. Known codes get labels in PartyChip, which is the one
   place the list lives. */
export type Party = string;

/* candidate.ballot_status (migration 0013). Only `ballot` is briefed, audited
   or shown — see data-architecture.md D1, decided by the founder 2026-09-07. */
export type BallotStatus = "ballot" | "write_in" | "excluded";

/* candidate.qualifying_status. `unopposed` was added by migration 0023: it is
   the DoE's `UNO` code carried through ingest rather than derived, because
   nobody filing against a candidate is what F.S. 101.151(7) turns on — that
   contest is not printed on the ballot at all. It lives here and not on
   BallotStatus because the two are different axes: an unopposed candidate is
   still a ballot-tier filing, briefed and shown like any other
   (ballots-handoff.md §2 F2, decision D-B, founder 2026-09-07). */
/* `elected_in_primary` was added by 0032 for county offices, and it is NOT a
   synonym for `unopposed`. An unopposed candidate drew nobody; a candidate
   elected in the primary beat someone — Florida's nonpartisan county races
   (school board, and county offices in charter counties) end in August when
   someone clears 50%. Both contests are absent from the November ballot, and
   for opposite reasons, so telling a voter "elected without opposition" about
   the second is simply false. Same reasoning that kept `unopposed` from being
   derived from candidate count under D-B: two different facts that look
   identical once you only count rows. */
export type QualifyingStatus =
  | "qualified"
  | "unopposed"
  | "elected_in_primary"
  | "withdrawn"
  | "other";

export type Verdict =
  | "accurate"
  | "mostly_accurate"
  | "mixed"
  | "mostly_inaccurate"
  | "inaccurate"
  | "unverifiable";

export type ClaimBucket = "verifiable_fact" | "stated_position" | "outside_opinion";

export type VerificationStatus = "verified" | "single_source" | "unverified";

/* 'county' arrived with 0031 (county commission, school board, county mayor,
   clerk of the courts). These come from the county Supervisors of Elections,
   not the DoE export, and they are the only level whose `district` is not a
   bare number — see 0031 on why nothing resolves a voter to one yet. */
export type RaceLevel = "federal" | "state" | "county";

export type ElectionKind = "primary" | "general";

export interface KeyDates {
  primary_date?: string;
  general_date?: string;
  registration_deadline?: string;
}

export interface Race {
  race_id: string;
  office: string;
  level: RaceLevel;
  district: string | null;
  election: ElectionKind;
  is_open_seat: boolean;
  incumbent_id: string | null;
  candidate_ids: string[];
  key_dates: KeyDates;
}

export interface Candidate {
  candidate_id: string;
  legal_name: string;
  party: Party;
  office_sought: string;
  is_incumbent: boolean;
  qualifying_status: QualifyingStatus;
  ballot_status: BallotStatus;
  prior_offices: string[];
  official_site: string | null;
  fec_id: string | null;
  /* 0049_roster_completeness (spec 2026-10-08-roster-completeness §3.2):
     the URL that decides is_incumbent and the date it was first read. Both
     null means "unknown", which is all a false meant before 0049. Read only
     through src/lib/incumbency.ts. */
  incumbency_source: string | null;
  incumbency_verified_at: string | null;
  /* 0049_roster_completeness (spec 2026-10-08-roster-completeness §3.2):
     the Governor ticket's running mate as the Division of Elections prints
     it (D6), the canDetail URL it was read from and the read date. All three
     null on every other row. Read only through src/lib/running-mate.ts. */
  running_mate: string | null;
  running_mate_source: string | null;
  running_mate_verified_at: string | null;
}

export interface CandidateSocialAccount {
  id: string;
  candidate_id: string;
  platform: string;
  handle: string;
  handle_norm: string;
  url: string | null;
  provenance: "linked_from_official_site" | "doe_filing" | "fec_filing";
  provenance_source_id: string | null;
  status: "verified" | "unverified" | "disputed";
  verified_at: string | null;
}

export interface Source {
  source_id: string;
  url: string;
  url_norm: string;
  publisher: string;
  type: "factual_reporting" | "opinion" | "primary_doc" | "candidate_self";
  /* 'unrated' (migration 0028) is the recorded absence of a rating, distinct
     from 'N/A' ("a lean does not apply"). See src/lib/news-labels.ts rule 3. */
  lean_tag: "left" | "center-left" | "center" | "center-right" | "right" | "N/A" | "unrated";
  retrieved_at: string;
}

export interface Claim {
  claim_id: string;
  candidate_id: string;
  race_id: string;
  issue_id: string | null;
  text: string;
  bucket: ClaimBucket;
  attributed: boolean;
  derived_from: string | null;
  verdict: Verdict | null;
  verification: VerificationStatus;
}

export interface Issue {
  issue_id: string;
  race_id: string;
  tier: "spine" | "candidate";
  candidate_id: string | null;
  title: string;
  description: string | null;
  source_id: string | null;
  display_order: number;
}

export interface Position {
  position_id: string;
  candidate_id: string;
  race_id: string;
  issue_id: string;
  stance_summary: string;
  claim_ids: string[];
  attributed: boolean;
  coverage: "stated" | "no_stated_position_found";
}

export interface ProfileAudit {
  word_count?: number;
  verifiable_fact_count?: number;
  stated_position_count?: number;
  fact_checks_performed?: number;
  spine_issue_count?: number;
  spine_issues_covered?: number;
  balance_check_passed?: boolean;
  flag_reason?:
    | "scrutiny_halt"
    | "stated_position_asymmetry"
    | "issue_coverage_asymmetry"
    | null;
  flagged_at?: string | null;
}

export interface Profile {
  candidate_id: string;
  race_id: string;
  facts: string[];
  positions: string[];
  opinions: string[];
  audit: ProfileAudit;
}

/* ---------------------------------------------------------------------------
   Officials read models (migration 0063_officials_core.sql, spec §6, P1-02).

   Stable identity first: `official_person` is NOT the `candidate` table and
   never becomes it — a candidate is LINKED to a person
   (`official_person_candidate`), one person may have many candidacies, and
   names alone never merge two people. Holder/term is context, never
   identity (D02), so a person keeps one ID across elections and their news
   follows them.

   No importance, key-vote, party-comparison or score field exists on any of
   these records (H12): which actions surface is a pure rule in
   src/lib/officials-surfacing.ts, never stored opinion. */

export type OfficialLevel = "federal" | "state" | "county";

export type SelectionRule =
  | "elected"
  | "appointed"
  | "retention"
  | "mixed"
  | "unknown";

export type TenureStatus =
  | "current"
  | "former"
  | "winner_elect"
  | "pending_term_dates";

export type DatePrecision = "day" | "month" | "year" | "unknown";

export type OfficialActionKind =
  | "vote"
  | "bill_sponsored"
  | "statement"
  | "attendance"
  | "other";

/* The source's own vote facts. Never an attendance or motive judgment (§7):
   `unknown` is what a source says when it does not separate the categories. */
export type VoteChoice =
  | "yea"
  | "nay"
  | "present"
  | "not_voting"
  | "absent"
  | "excused"
  | "unknown";

export type VoteStage =
  | "final_passage"
  | "cloture"
  | "committee"
  | "procedural"
  | "other"
  | "unknown";

export type BodyDataset = "votes" | "sponsorship" | "roster";

/* Only `official_body_checkpoint` may assert coverage. A complete claim
   needs the whole body's authoritative catalog reconciled (§7); `unknown`
   includes the 0/0 case that no catalog has proven. */
export type CoverageState = "complete" | "incomplete" | "stale" | "unknown";

export type PortraitSourceKind = "official_portrait" | "other";

/* The §5.3 directory vocabulary — 14 launch types plus 12 reserved groups
   the directory labels "coming in a later update" / "not yet covered" (H08,
   H09). `county_mayor` is a county office and must never collapse into
   city `mayor`. Seed data for `mayor`, `city_council` and `special_district`
   is refused outright in Phase 1 (T04), even when a legacy candidate row
   exists. The fixed display order lives in src/lib/officials-positions.ts,
   one place with this union. */
export type PositionType =
  | "president"
  | "vice_president"
  | "us_senator"
  | "us_representative"
  | "governor"
  | "lieutenant_governor"
  | "attorney_general"
  | "chief_financial_officer"
  | "agriculture_commissioner"
  | "state_senator"
  | "state_representative"
  | "county_commissioner"
  | "county_mayor"
  | "county_executive"
  | "county_sheriff"
  | "county_clerk"
  | "county_comptroller"
  | "county_tax_collector"
  | "county_property_appraiser"
  | "county_supervisor_of_elections"
  | "school_board"
  | "school_superintendent"
  | "judicial"
  | "mayor"
  | "city_council"
  | "special_district";

export interface OfficialPerson {
  person_id: string;
  display_name: string;
  legal_name: string | null;
  aliases: string[];
  identity_source_id: string;
  verified_at: string | null;
}

export interface OfficialPersonCandidate {
  person_id: string;
  candidate_id: string;
  source_id: string;
  verified_at: string | null;
}

export interface OfficialOffice {
  office_id: string;
  position_type: PositionType;
  level: OfficialLevel;
  body_name: string | null;
  body_key: string | null;
  state_postal: string;
  state_fips: string;
  county_fips: string | null;
  district_label: string | null;
  seat_sort_key: number | null;
  selection_rule: SelectionRule;
  source_id: string;
  verified_at: string | null;
}

export interface OfficialOfficeCounty {
  office_id: string;
  county_fips: string;
  state_fips: string;
  relation: "all" | "part";
  effective_from: string | null;
  effective_to: string | null;
  source_id: string;
  verified_at: string | null;
}

export interface OfficialOfficeHolder {
  holder_id: string;
  office_id: string;
  person_id: string;
  state_postal: string;
  state_fips: string;
  county_fips: string | null;
  term_start: string | null;
  term_end: string | null;
  date_precision: DatePrecision;
  tenure_status: TenureStatus;
  service_start: string | null;
  service_end: string | null;
  selection_method: SelectionRule;
  source_id: string;
  verified_at: string | null;
  /* Winner-elect evidence only — a certified contest. Never inferred from
     reporting flags or a claimed winner (H16). */
  certification_ref: string | null;
}

export interface OfficialAction {
  action_id: string;
  holder_id: string;
  body_key: string;
  event_key: string;
  kind: OfficialActionKind;
  occurred_at: string;
  bill_id: string | null;
  session_id: string | null;
  summary: string;
  vote_choice_raw: string | null;
  vote_choice: VoteChoice | null;
  vote_stage: VoteStage | null;
  vote_stage_evidence: string | null;
  source_id: string;
  retrieved_at: string;
  verified_at: string | null;
}

export interface OfficialBodyCheckpoint {
  body_key: string;
  dataset: BodyDataset;
  declared_window_start: string | null;
  declared_window_end: string | null;
  declared_sessions: string | null;
  catalog_source_ids: string[];
  expected_count: number | null;
  parsed_count: number | null;
  /* Private ingestion diagnostics — excluded from anon column grants. */
  missing_ids: string[];
  roster_reconciliation: unknown;
  parser_version: string | null;
  run_id: string | null;
  complete_through: string | null;
  last_full_reconciliation: string | null;
  coverage_state: CoverageState;
  verified_at: string | null;
}

export interface OfficialPersonNews {
  person_id: string;
  news_item_id: string;
  relation: "named" | "related";
  match_basis: string | null;
  matcher_version: string | null;
  source_id: string;
  verified_at: string | null;
}

export interface OfficialPortrait {
  portrait_id: string;
  person_id: string;
  holder_id: string | null;
  image_url: string;
  photo_source_id: string;
  photo_source_kind: PortraitSourceKind;
  identity_verified_at: string;
  credit_note: string | null;
  /* Founder confirmation for any non-official image (H07). NULL on
     `official_portrait` rows; required by CHECK on `other`. */
  photo_confirmed_at: string | null;
  verified_at: string;
}

/* Official transition assertion (migration 0063, spec §6 rev 3; H18/H19).
   Projection -> certified winner-elect -> took office, per contest. A
   projection is a source-attributed UNOFFICIAL name assertion: it is never
   an incumbent, never a winner-elect, and never creates a tenure. Scheduled
   dates are countdown support only. P1-02 owns this shape; P1-15 writes
   reviewed snapshots through it. */
export type TransitionPhase =
  | "pending"
  | "unofficial"
  | "certified_winner_elect"
  | "took_office";

export type ProjectionStatus = "none" | "projected" | "corrected" | "retracted";

/* How the contest was decided (0063, §9/H16): a counted contest may carry
   certified figures; unopposed (F.S. 101.151(7)) and primary-decided seats
   are decided without numbers and must never show any. */
export type OutcomeKind =
  | "counted_contest"
  | "unopposed"
  | "elected_in_primary"
  | "appointed"
  | "unknown";

export interface OfficialTransitionAssertion {
  assertion_id: string;
  cycle_key: string;
  contest_id: string;
  office_id: string | null;
  person_id: string;
  phase: TransitionPhase;
  projection_status: ProjectionStatus;
  projection_basis: string | null;
  outcome_kind: OutcomeKind;
  projection_source_id: string | null;
  projection_retrieved_at: string | null;
  projection_as_of: string | null;
  scheduled_certification_at: string | null;
  scheduled_certification_source_id: string | null;
  scheduled_take_office_at: string | null;
  scheduled_take_office_source_id: string | null;
  actual_certification_ref: string | null;
  actual_certification_source_id: string | null;
  actual_certification_at: string | null;
  actual_service_ref: string | null;
  actual_service_source_id: string | null;
  actual_service_started_at: string | null;
  superseded_by: string | null;
  retracted_at: string | null;
  source_id: string;
  retrieved_at: string;
  verified_at: string | null;
}
