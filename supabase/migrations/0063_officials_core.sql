-- 0063_officials_core.sql — Phase 1 officials records (spec
-- docs/post-election/phase1-handoff.md §6 "Minimum data contract", final
-- spec rev 2 in know-your-vote-4 artifacts, tickets P1-02).
--
-- WHAT THIS IS. The officials spine: stable person identity independent of
-- candidacy, office (seat) with normalized position type, county coverage,
-- tenure (office_holder), recorded actions, body-level coverage checkpoints,
-- person/news associations and portrait provenance. None of these tables
-- existed before; nothing existing is altered. `candidate` stays
-- election/candidacy data — a candidate is LINKED to a person, never
-- repurposed into one (§6).
--
-- WHY SO MANY TABLES. Each record in §6 is a required logical record: the
-- support tables exist because of concrete schema gaps (no person identity,
-- no seat/coverage relation, no completeness checkpoint), not as a generic
-- graph engine. `official_action` deliberately has NO importance, key-vote,
-- party-comparison or score column (H12): inclusion is a pure rule in
-- src/lib/officials-surfacing.ts, not stored opinion.
--
-- RLS (the §6 security invariant), same shape as 0002/0011/0025/0062:
--   * anon may SELECT named public columns ONLY where verified_at IS NOT
--     NULL, the source FK is present, and every parent row is itself
--     verified and anon-visible (EXISTS subqueries, which run under the
--     caller's own RLS of the parent tables, so "visible parent" is the
--     database's judgement, not a duplicated one).
--   * anon gains no INSERT/UPDATE/DELETE anywhere. authenticated gains
--     nothing. There is no RPC and no SECURITY DEFINER here — privileged
--     ingest is a server-only service path with a dry-run default (app
--     side, packets B/C/D), and service reads must filter public readiness
--     themselves because service_role bypasses RLS.
--   * Private ingestion diagnostics (run_id, parser_version, missing_ids,
--     roster_reconciliation on official_body_checkpoint) are excluded from
--     the anon column grants. No verifier identity column exists on any of
--     these tables on purpose: verified_at is the publication decision
--     about the citation (a legacy `source` row has no verified timestamp
--     and none is invented — the new record's verification is the
--     decision).
--   * `source` itself is already anon-readable (0002), so source-parent
--     visibility is satisfied for every citation that points at it; the
--     source FK is still required, because a record with no citation is
--     not publishable.
--
-- IDENTITY. Text primary keys are assigned once in reviewed seed/ingest
-- data and never renamed (they are the stable identity the spec requires —
-- a person keeps one ID across candidacies and tenures; holder/term is
-- context, never identity). Names alone never auto-merge two people.
--
-- TENURES. Ranges are half-open: [term_start, term_end). A verified current
-- roster/appointment establishes an incumbent without waiting for any
-- contest's certification; a certified contest may create a `winner_elect`
-- row (which REQUIRES a certification reference) but never ends the
-- incumbent's tenure. Unknown dates are `pending_term_dates`, never an
-- invented January date. At most one `current` and one `winner_elect` per
-- seat — enforced by partial unique indexes so an overlapping claim fails
-- loudly instead of silently overwriting an incumbent (T03).
--
-- COMPLETENESS. official_action rows are catalogue entries, NOT a
-- completeness claim. Only official_body_checkpoint may assert coverage
-- (complete/incomplete/stale/unknown) per body and dataset, with expected
-- and parsed counts. A member-level boolean or count>0 is never sufficient
-- (§6). If a body is not complete, the surfacing rule hides votes for every
-- displayed member of that body (§7).
--
-- SCOPE. Phase 1 vocabulary includes reserved city/special-district
-- position types so the directory can label them "coming later" (H08/H09),
-- but no city or special-district row may ever be seeded — the seed
-- refuses them (scripts/officials-seed.ts, T04).
--
-- Deploy order: apply this BEFORE the seed (scripts/officials-seed.sql)
-- and before deploying the officials loaders. Not applied live by the
-- authoring worker: local-only packets generate reviewed SQL; a human
-- applies it after review (ledger row below is the reservation).
--
-- Rollback: drop the tables in FK order and revoke grants. Nothing else
-- references them at 0063 time (0064+ may add consumers — drop those
-- first):
--
--   DROP TABLE IF EXISTS official_portrait, official_person_news,
--     official_body_checkpoint, official_action, official_office_holder,
--     official_office_county, official_person_candidate, official_office,
--     official_person CASCADE;
--
-- Idempotent for policies/grants: column GRANTs are no-ops when held; each
-- policy is dropped and re-created. CREATE TABLE is not idempotent by
-- design (an applied migration is immutable — README rule 1).

-- ---------------------------------------------------------------------------
-- official_person — stable identity, independent of candidate IDs.
-- No residential/contact PII of any kind (§6).
-- ---------------------------------------------------------------------------
CREATE TABLE official_person (
  person_id          TEXT PRIMARY KEY,
  display_name       TEXT NOT NULL,
  legal_name         TEXT,
  -- Reviewed name variants only (legal/ballot aliases). Never used alone to
  -- merge identities (§6: "Names alone cannot auto-merge").
  aliases            TEXT[] NOT NULL DEFAULT '{}',
  identity_source_id TEXT NOT NULL REFERENCES source(source_id),
  verified_at        TIMESTAMPTZ
);

-- ---------------------------------------------------------------------------
-- official_person_candidate — the reviewed bridge between a person and one
-- of their candidacies. One person may have many candidacies; a candidate
-- links to at most one VERIFIED person (partial unique below, so an
-- unverified draft cannot block the reviewed row).
-- ---------------------------------------------------------------------------
CREATE TABLE official_person_candidate (
  person_id    TEXT NOT NULL REFERENCES official_person(person_id),
  candidate_id TEXT NOT NULL REFERENCES candidate(candidate_id),
  source_id    TEXT NOT NULL REFERENCES source(source_id),
  verified_at  TIMESTAMPTZ,
  PRIMARY KEY (person_id, candidate_id)
);

CREATE UNIQUE INDEX uq_official_person_candidate_person
  ON official_person_candidate (candidate_id)
  WHERE verified_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- official_office — one seat. Normalized position_type vocabulary is the
-- §5.3 directory vocabulary (14 launch types + 12 reserved). `county_mayor`
-- is a county office and must never collapse into city `mayor`. State
-- postal/FIPS accept a second state without seeding one (H10); federal
-- statewide jurisdiction is not a fake county (county_fips stays NULL).
-- ---------------------------------------------------------------------------

-- The three-way FIPS/level rule below, as a plain IMMUTABLE function so the
-- CHECK reads once instead of duplicating the FIPS pattern in three places.
-- Plain sql, no SECURITY DEFINER (0012/0020's lesson); EXECUTE granted
-- only where the table is readable.
CREATE FUNCTION office_county_level_check(
  state_fips TEXT, county_fips TEXT, level TEXT
) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE
  AS $$ SELECT CASE
    WHEN level = 'federal'  THEN county_fips IS NULL
    WHEN level = 'county'   THEN county_fips IS NOT NULL
                          AND county_fips ~ '^[0-9]{5}$'
                          AND county_fips LIKE state_fips || '%'
    ELSE county_fips IS NULL
      OR (county_fips ~ '^[0-9]{5}$' AND county_fips LIKE state_fips || '%')
  END $$;

REVOKE ALL ON FUNCTION office_county_level_check(TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION office_county_level_check(TEXT, TEXT, TEXT)
  TO service_role;

CREATE TABLE official_office (
  office_id      TEXT PRIMARY KEY,
  position_type  TEXT NOT NULL CHECK (position_type IN (
    -- launch vocabulary (D01/H08)
    'president','vice_president','us_senator','us_representative',
    'governor','lieutenant_governor','attorney_general',
    'chief_financial_officer','agriculture_commissioner',
    'state_senator','state_representative',
    'county_commissioner','county_mayor','county_executive',
    -- reserved groups, labelled later, never seeded in Phase 1 (H09)
    'county_sheriff','county_clerk','county_comptroller',
    'county_tax_collector','county_property_appraiser',
    'county_supervisor_of_elections','school_board',
    'school_superintendent','judicial','mayor','city_council',
    'special_district'
  )),
  level          TEXT NOT NULL CHECK (level IN ('federal','state','county')),
  body_name      TEXT,
  body_key       TEXT,
  state_postal   TEXT NOT NULL CHECK (state_postal ~ '^[A-Z]{2}$'),
  state_fips     TEXT NOT NULL CHECK (state_fips ~ '^[0-9]{2}$'),
  county_fips    TEXT,
  district_label TEXT,
  seat_sort_key  NUMERIC,
  selection_rule TEXT NOT NULL DEFAULT 'unknown'
    CHECK (selection_rule IN ('elected','appointed','retention','mixed','unknown')),
  source_id      TEXT NOT NULL REFERENCES source(source_id),
  verified_at    TIMESTAMPTZ,
  -- County FIPS must match the state; only a county-level seat carries one
  -- directly (federal and statewide seats reach counties through
  -- official_office_county instead).
  CONSTRAINT office_county_matches_state
    CHECK (office_county_level_check(state_fips, county_fips, level))
);

-- ---------------------------------------------------------------------------
-- official_office_county — which counties a seat serves, and how: `all` or
-- `part`. A district can intersect several counties; a county can contain
-- several districts. Effective range is half-open [effective_from,
-- effective_to). This relation is the ONLY county scoping truth — a
-- one-county field on a holder can never substitute for it (§6).
-- ---------------------------------------------------------------------------
CREATE TABLE official_office_county (
  office_id      TEXT NOT NULL REFERENCES official_office(office_id),
  county_fips    TEXT NOT NULL CHECK (county_fips ~ '^[0-9]{5}$'),
  state_fips     TEXT NOT NULL CHECK (state_fips ~ '^[0-9]{2}$'),
  relation       TEXT NOT NULL CHECK (relation IN ('all','part')),
  effective_from DATE,
  effective_to   DATE,
  source_id      TEXT NOT NULL REFERENCES source(source_id),
  verified_at    TIMESTAMPTZ,
  PRIMARY KEY (office_id, county_fips),
  CONSTRAINT coverage_county_matches_state
    CHECK (county_fips LIKE state_fips || '%'),
  CONSTRAINT coverage_half_open_range
    CHECK (effective_to IS NULL OR effective_from IS NULL
           OR effective_to > effective_from)
);

-- ---------------------------------------------------------------------------
-- official_office_holder — a tenure. Half-open [term_start, term_end);
-- service_start/service_end carry actual service where it differs from the
-- term. `selection_method` is per-person (election, retention and
-- appointment are different methods). candidacy/incumbency booleans are
-- never tenure proof and are not read here.
-- ---------------------------------------------------------------------------
CREATE TABLE official_office_holder (
  holder_id        TEXT PRIMARY KEY,
  office_id        TEXT NOT NULL REFERENCES official_office(office_id),
  person_id        TEXT NOT NULL REFERENCES official_person(person_id),
  -- Denormalized jurisdiction keys, kept consistent with the office by the
  -- seed/ingest writers and asserted by the migration verifier (T03).
  state_postal     TEXT NOT NULL CHECK (state_postal ~ '^[A-Z]{2}$'),
  state_fips       TEXT NOT NULL CHECK (state_fips ~ '^[0-9]{2}$'),
  county_fips      TEXT CHECK (county_fips IS NULL OR county_fips ~ '^[0-9]{5}$'),
  term_start       DATE,
  term_end         DATE,
  date_precision   TEXT NOT NULL DEFAULT 'unknown'
    CHECK (date_precision IN ('day','month','year','unknown')),
  tenure_status    TEXT NOT NULL
    CHECK (tenure_status IN ('current','former','winner_elect','pending_term_dates')),
  service_start    DATE,
  service_end      DATE,
  selection_method TEXT NOT NULL DEFAULT 'unknown'
    CHECK (selection_method IN ('elected','appointed','retention','mixed','unknown')),
  source_id        TEXT NOT NULL REFERENCES source(source_id),
  verified_at      TIMESTAMPTZ,
  -- Required for winner_elect: a certified contest is the only thing that
  -- establishes winner-elect evidence (§6 "Current vs winner-elect").
  certification_ref TEXT,
  CONSTRAINT holder_term_half_open
    CHECK (term_end IS NULL OR term_start IS NULL OR term_end > term_start),
  CONSTRAINT holder_service_half_open
    CHECK (service_end IS NULL OR service_start IS NULL
           OR service_end > service_start),
  -- current/former need a source-verified start; winner_elect may wait for
  -- taking-office evidence ("Dates unknown -> pending/roster assertion";
  -- a winner-elect row is exactly the state whose future term_start is not
  -- yet verified effective service).
  CONSTRAINT holder_dates_or_pending
    CHECK (tenure_status IN ('pending_term_dates', 'winner_elect')
           OR term_start IS NOT NULL),
  CONSTRAINT holder_winner_elect_needs_certification
    CHECK (tenure_status <> 'winner_elect' OR certification_ref IS NOT NULL),
  CONSTRAINT holder_county_matches_state
    CHECK (county_fips IS NULL OR county_fips LIKE state_fips || '%')
);

-- One current holder and at most one winner-elect per seat. A second claim
-- fails loudly instead of overwriting an incumbent (T03).
CREATE UNIQUE INDEX uq_official_holder_current
  ON official_office_holder (office_id) WHERE tenure_status = 'current';
CREATE UNIQUE INDEX uq_official_holder_winner_elect
  ON official_office_holder (office_id) WHERE tenure_status = 'winner_elect';

CREATE INDEX idx_official_holder_person ON official_office_holder (person_id);
CREATE INDEX idx_official_holder_office ON official_office_holder (office_id);

-- ---------------------------------------------------------------------------
-- official_action — one recorded action of one tenure. The unique
-- (body, event, tenure, kind) keeps repeated imports idempotent;
-- corrections version/source the same event rather than duplicating it (§8).
--
-- No importance, key-vote, party-comparison or score field — deliberately
-- (H12). vote_choice preserves the source's own facts (yea/nay/present/
-- not_voting/absent/excused/unknown); it is never an attendance or motive
-- judgment. Voice/unanimous votes with no individual record are catalogued
-- with kind='vote', vote_choice NULL — never synthesized as yea (§7).
-- ---------------------------------------------------------------------------
CREATE TABLE official_action (
  action_id          TEXT PRIMARY KEY,
  holder_id          TEXT NOT NULL REFERENCES official_office_holder(holder_id),
  body_key           TEXT NOT NULL,
  event_key          TEXT NOT NULL,
  kind               TEXT NOT NULL
    CHECK (kind IN ('vote','bill_sponsored','statement','attendance','other')),
  occurred_at        TIMESTAMPTZ NOT NULL,
  bill_id            TEXT,
  session_id         TEXT,
  summary            TEXT NOT NULL,
  vote_choice_raw    TEXT,
  vote_choice        TEXT CHECK (vote_choice IN (
    'yea','nay','present','not_voting','absent','excused','unknown')),
  vote_stage         TEXT CHECK (vote_stage IN (
    'final_passage','cloture','committee','procedural','other','unknown')),
  vote_stage_evidence TEXT,
  source_id          TEXT NOT NULL REFERENCES source(source_id),
  retrieved_at       TIMESTAMPTZ NOT NULL,
  verified_at        TIMESTAMPTZ,
  UNIQUE (body_key, event_key, holder_id, kind),
  -- A vote carries its official stage (possibly `unknown`, which the rule
  -- quarantines); a final-passage classification carries its evidence.
  CONSTRAINT action_vote_needs_stage
    CHECK (kind <> 'vote' OR vote_stage IS NOT NULL),
  CONSTRAINT action_final_passage_needs_evidence
    CHECK (vote_stage IS DISTINCT FROM 'final_passage'
           OR vote_stage_evidence IS NOT NULL),
  -- A vote choice exists only on votes.
  CONSTRAINT action_choice_only_on_votes
    CHECK (kind = 'vote' OR (vote_choice IS NULL AND vote_choice_raw IS NULL))
);

CREATE INDEX idx_official_action_holder ON official_action (holder_id);
CREATE INDEX idx_official_action_occurred ON official_action (occurred_at);
CREATE INDEX idx_official_action_body ON official_action (body_key, kind);

-- ---------------------------------------------------------------------------
-- official_body_checkpoint — the ONLY place coverage/completeness may be
-- asserted, per body and dataset, against the whole body's authoritative
-- event/member universe (§7). expected/parsed counts and the declared
-- window are the denominators; complete_through plus a successful full
-- reconciliation inside the freshness budget make it `complete`. 0/0
-- without an authoritative catalog is `unknown`, never complete.
-- ---------------------------------------------------------------------------
CREATE TABLE official_body_checkpoint (
  body_key             TEXT NOT NULL,
  dataset              TEXT NOT NULL
    CHECK (dataset IN ('votes','sponsorship','roster')),
  declared_window_start DATE,
  declared_window_end   DATE,
  declared_sessions    TEXT,
  catalog_source_ids   TEXT[] NOT NULL DEFAULT '{}',
  expected_count       INTEGER CHECK (expected_count IS NULL OR expected_count >= 0),
  parsed_count         INTEGER CHECK (parsed_count IS NULL OR parsed_count >= 0),
  -- Private ingestion diagnostics (below four): NOT in the anon grants.
  missing_ids          TEXT[] NOT NULL DEFAULT '{}',
  roster_reconciliation JSONB,
  parser_version       TEXT,
  run_id               TEXT,
  -- Public state:
  complete_through     DATE,
  last_full_reconciliation TIMESTAMPTZ,
  coverage_state       TEXT NOT NULL
    CHECK (coverage_state IN ('complete','incomplete','stale','unknown')),
  verified_at          TIMESTAMPTZ,
  PRIMARY KEY (body_key, dataset)
);

-- ---------------------------------------------------------------------------
-- official_person_news — stable person association for news. relation keeps
-- named vs related ambiguity honest; several people may attach to one
-- article with no "main" person (§6). Applied before pagination and
-- distinct counting in the loaders (§8).
-- ---------------------------------------------------------------------------
CREATE TABLE official_person_news (
  person_id      TEXT NOT NULL REFERENCES official_person(person_id),
  news_item_id   UUID NOT NULL REFERENCES news_item(id),
  relation       TEXT NOT NULL CHECK (relation IN ('named','related')),
  match_basis    TEXT,
  matcher_version TEXT,
  source_id      TEXT NOT NULL REFERENCES source(source_id),
  verified_at    TIMESTAMPTZ,
  PRIMARY KEY (person_id, news_item_id)
);

CREATE INDEX idx_official_person_news_item ON official_person_news (news_item_id);

-- ---------------------------------------------------------------------------
-- official_portrait — provenance. Official portrait with documented
-- source/rights, or any other image ONLY with founder confirmation
-- (photo_confirmed_at). Government hosting is not a blanket copyright
-- license; until provenance is recorded the UI shows initials (§6).
-- Identity verification and policy eligibility are two separate facts, both
-- stored. No administrative identity/email fields here.
-- ---------------------------------------------------------------------------
CREATE TABLE official_portrait (
  portrait_id          TEXT PRIMARY KEY,
  person_id            TEXT NOT NULL REFERENCES official_person(person_id),
  holder_id            TEXT REFERENCES official_office_holder(holder_id),
  image_url            TEXT NOT NULL,
  photo_source_id      TEXT NOT NULL REFERENCES source(source_id),
  photo_source_kind    TEXT NOT NULL
    CHECK (photo_source_kind IN ('official_portrait','other')),
  identity_verified_at TIMESTAMPTZ NOT NULL,
  credit_note          TEXT,
  photo_confirmed_at   TIMESTAMPTZ,
  verified_at          TIMESTAMPTZ NOT NULL,
  CONSTRAINT portrait_other_needs_founder_confirmation
    CHECK (photo_source_kind = 'official_portrait' OR photo_confirmed_at IS NOT NULL)
);

CREATE INDEX idx_official_portrait_person ON official_portrait (person_id);

-- ===========================================================================
-- RLS — verified-only anon reads, named public columns, zero writes.
-- ===========================================================================

ALTER TABLE official_person           ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_person_candidate ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_office           ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_office_county    ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_office_holder    ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_action           ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_body_checkpoint  ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_person_news      ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_portrait         ENABLE ROW LEVEL SECURITY;

-- 0002 revoked writes across the schema before these tables existed, and
-- Supabase's ALTER DEFAULT PRIVILEGES grants table-wide ALL at CREATE time
-- (0020's lesson: an explicit named-role grant survives a REVOKE ... FROM
-- PUBLIC, and a table-wide SELECT survives a column grant). So: REVOKE ALL
-- from anon/authenticated first — including SELECT — then grant ONLY the
-- named public columns below.
REVOKE ALL
  ON official_person, official_person_candidate, official_office,
     official_office_county, official_office_holder, official_action,
     official_body_checkpoint, official_person_news, official_portrait
  FROM anon, authenticated;

GRANT ALL ON official_person, official_person_candidate, official_office,
  official_office_county, official_office_holder, official_action,
  official_body_checkpoint, official_person_news, official_portrait
  TO service_role;

-- Named public columns. official_body_checkpoint's diagnostics
-- (missing_ids, roster_reconciliation, parser_version, run_id) are
-- deliberately absent.
GRANT SELECT (person_id, display_name, legal_name, aliases,
              identity_source_id, verified_at)
  ON official_person TO anon;
GRANT SELECT (person_id, candidate_id, source_id, verified_at)
  ON official_person_candidate TO anon;
GRANT SELECT (office_id, position_type, level, body_name, body_key,
              state_postal, state_fips, county_fips, district_label,
              seat_sort_key, selection_rule, source_id, verified_at)
  ON official_office TO anon;
GRANT SELECT (office_id, county_fips, state_fips, relation, effective_from,
              effective_to, source_id, verified_at)
  ON official_office_county TO anon;
GRANT SELECT (holder_id, office_id, person_id, state_postal, state_fips,
              county_fips, term_start, term_end, date_precision,
              tenure_status, service_start, service_end, selection_method,
              source_id, verified_at, certification_ref)
  ON official_office_holder TO anon;
GRANT SELECT (action_id, holder_id, body_key, event_key, kind, occurred_at,
              bill_id, session_id, summary, vote_choice_raw, vote_choice,
              vote_stage, vote_stage_evidence, source_id, retrieved_at,
              verified_at)
  ON official_action TO anon;
GRANT SELECT (body_key, dataset, declared_window_start, declared_window_end,
              declared_sessions, catalog_source_ids, expected_count,
              parsed_count, complete_through, last_full_reconciliation,
              coverage_state, verified_at)
  ON official_body_checkpoint TO anon;
GRANT SELECT (person_id, news_item_id, relation, match_basis,
              matcher_version, source_id, verified_at)
  ON official_person_news TO anon;
GRANT SELECT (portrait_id, person_id, holder_id, image_url,
              photo_source_id, photo_source_kind, identity_verified_at,
              credit_note, photo_confirmed_at, verified_at)
  ON official_portrait TO anon;

-- Verified rows only, with a non-null citation, and every parent row itself
-- verified. The EXISTS subqueries run as the querying role, so parent
-- tables' own RLS decides visibility — an unverified parent hides the
-- child, exactly as §6 requires. source is fully anon-visible (0002), so
-- its presence is the citation check.

DROP POLICY IF EXISTS anon_read_verified_official_person ON official_person;
CREATE POLICY anon_read_verified_official_person ON official_person
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL AND identity_source_id IS NOT NULL);

DROP POLICY IF EXISTS anon_read_verified_official_person_candidate ON official_person_candidate;
CREATE POLICY anon_read_verified_official_person_candidate ON official_person_candidate
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_person p
                 WHERE p.person_id = official_person_candidate.person_id
                   AND p.verified_at IS NOT NULL
                   AND p.identity_source_id IS NOT NULL)
    AND EXISTS (SELECT 1 FROM candidate c
                 WHERE c.candidate_id = official_person_candidate.candidate_id));

DROP POLICY IF EXISTS anon_read_verified_official_office ON official_office;
CREATE POLICY anon_read_verified_official_office ON official_office
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL AND source_id IS NOT NULL);

DROP POLICY IF EXISTS anon_read_verified_official_office_county ON official_office_county;
CREATE POLICY anon_read_verified_official_office_county ON official_office_county
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_office o
                 WHERE o.office_id = official_office_county.office_id
                   AND o.verified_at IS NOT NULL
                   AND o.source_id IS NOT NULL));

DROP POLICY IF EXISTS anon_read_verified_official_office_holder ON official_office_holder;
CREATE POLICY anon_read_verified_official_office_holder ON official_office_holder
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_office o
                 WHERE o.office_id = official_office_holder.office_id
                   AND o.verified_at IS NOT NULL
                   AND o.source_id IS NOT NULL)
    AND EXISTS (SELECT 1 FROM official_person p
                 WHERE p.person_id = official_office_holder.person_id
                   AND p.verified_at IS NOT NULL
                   AND p.identity_source_id IS NOT NULL));

DROP POLICY IF EXISTS anon_read_verified_official_action ON official_action;
CREATE POLICY anon_read_verified_official_action ON official_action
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_office_holder h
                 WHERE h.holder_id = official_action.holder_id
                   AND h.verified_at IS NOT NULL
                   AND h.source_id IS NOT NULL));

DROP POLICY IF EXISTS anon_read_verified_official_body_checkpoint ON official_body_checkpoint;
CREATE POLICY anon_read_verified_official_body_checkpoint ON official_body_checkpoint
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL);

DROP POLICY IF EXISTS anon_read_verified_official_person_news ON official_person_news;
CREATE POLICY anon_read_verified_official_person_news ON official_person_news
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_person p
                 WHERE p.person_id = official_person_news.person_id
                   AND p.verified_at IS NOT NULL
                   AND p.identity_source_id IS NOT NULL)
    AND EXISTS (SELECT 1 FROM news_item n WHERE n.id = official_person_news.news_item_id));

DROP POLICY IF EXISTS anon_read_verified_official_portrait ON official_portrait;
CREATE POLICY anon_read_verified_official_portrait ON official_portrait
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND photo_source_id IS NOT NULL
    AND identity_verified_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_person p
                 WHERE p.person_id = official_portrait.person_id
                   AND p.verified_at IS NOT NULL
                   AND p.identity_source_id IS NOT NULL));

-- ---------------------------------------------------------------------------
-- official_transition_assertion — the projection/transition record (spec §6
-- "Official transition assertion", rev 3; H18/H19). P1-02 owns the
-- persistence and DTO SHAPE; P1-15 (packet H) owns the reviewed
-- snapshot/import/projection resolver that writes through it.
--
-- State machine per contest (§9/rev 3): `unofficial` (may carry a labelled
-- projection) -> `certified_winner_elect` ONLY on certification evidence ->
-- `took_office` ONLY on actual verified taking-office evidence. Scheduled
-- dates support countdowns only and never advance a phase; elapsed dates
-- prove nothing. A verified assertion means the source and LABEL were
-- checked — it never turns an unofficial projection into a verified winner.
--
-- Projections may be corrected/retracted: mark the old row with
-- superseded_by/retracted_at and insert the new one. History is preserved,
-- stable person identity persists through every transition, and a
-- projection NEVER creates a current or winner_elect tenure (those live in
-- official_office_holder under their own evidence rules). No unofficial
-- vote FIGURES are stored here — names-only (H18: no unofficial vote
-- figures in UI/API/share data).
-- ---------------------------------------------------------------------------
CREATE TABLE official_transition_assertion (
  assertion_id      TEXT PRIMARY KEY,
  cycle_key         TEXT NOT NULL,
  contest_id        TEXT NOT NULL,
  office_id         TEXT REFERENCES official_office(office_id),
  person_id         TEXT NOT NULL REFERENCES official_person(person_id),
  phase             TEXT NOT NULL DEFAULT 'pending'
    CHECK (phase IN ('pending','unofficial','certified_winner_elect','took_office')),
  projection_status TEXT NOT NULL DEFAULT 'none'
    CHECK (projection_status IN ('none','projected','corrected','retracted')),
  projection_basis  TEXT,
  -- How the contest was decided. A counted contest may carry certified
  -- figures (H16); unopposed (F.S. 101.151(7)) and primary-decided seats
  -- are decided WITHOUT numbers and must never show any (§9): the UI
  -- carries names and outcome kind only. `unknown` is the safe default.
  outcome_kind      TEXT NOT NULL DEFAULT 'unknown'
    CHECK (outcome_kind IN ('counted_contest','unopposed','elected_in_primary','appointed','unknown')),
  -- Unofficial return source, with its retrieval and as-of times.
  projection_source_id    TEXT REFERENCES source(source_id),
  projection_retrieved_at TIMESTAMPTZ,
  projection_as_of        TIMESTAMPTZ,
  -- Sourced schedule objects — countdowns only, never phase evidence.
  scheduled_certification_at        TIMESTAMPTZ,
  scheduled_certification_source_id TEXT REFERENCES source(source_id),
  scheduled_take_office_at          TIMESTAMPTZ,
  scheduled_take_office_source_id   TEXT REFERENCES source(source_id),
  -- Actual evidence, stored separately from any schedule.
  actual_certification_ref      TEXT,
  actual_certification_source_id TEXT REFERENCES source(source_id),
  actual_certification_at       DATE,
  actual_service_ref            TEXT,
  actual_service_source_id      TEXT REFERENCES source(source_id),
  actual_service_started_at     DATE,
  -- Correction/retraction without deleting history (append-only).
  superseded_by TEXT REFERENCES official_transition_assertion(assertion_id),
  retracted_at  TIMESTAMPTZ,
  -- The assertion's own citation and verification (the §6 RLS invariant).
  source_id     TEXT NOT NULL REFERENCES source(source_id),
  retrieved_at  TIMESTAMPTZ NOT NULL,
  verified_at   TIMESTAMPTZ,
  CONSTRAINT transition_phase_needs_actual_evidence CHECK (
    (phase = 'certified_winner_elect'
      AND actual_certification_ref IS NOT NULL
      AND actual_certification_source_id IS NOT NULL)
    OR (phase = 'took_office'
      AND actual_service_ref IS NOT NULL
      AND actual_service_source_id IS NOT NULL)
    OR phase IN ('pending', 'unofficial')
  ),
  -- A1 (C review): a ref admitting "pending attachment" is not a
  -- certification instrument and must never satisfy a certified phase.
  CONSTRAINT transition_pending_ref_is_not_certification CHECK (
    phase IN ('pending', 'unofficial')
    OR actual_certification_ref !~* 'pending'
  ),
  CONSTRAINT transition_projection_needs_basis_and_source CHECK (
    projection_status = 'none'
    OR (projection_basis IS NOT NULL AND projection_source_id IS NOT NULL)
  ),
  CONSTRAINT transition_no_self_supersede
    CHECK (superseded_by IS DISTINCT FROM assertion_id)
);

CREATE INDEX idx_official_transition_contest
  ON official_transition_assertion (cycle_key, contest_id);
CREATE INDEX idx_official_transition_person
  ON official_transition_assertion (person_id);

ALTER TABLE official_transition_assertion ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON official_transition_assertion FROM anon, authenticated;
GRANT ALL ON official_transition_assertion TO service_role;

GRANT SELECT (assertion_id, cycle_key, contest_id, office_id, person_id,
              phase, projection_status, projection_basis, outcome_kind,
              projection_source_id, projection_retrieved_at,
              projection_as_of, scheduled_certification_at,
              scheduled_certification_source_id, scheduled_take_office_at,
              scheduled_take_office_source_id, actual_certification_ref,
              actual_certification_source_id, actual_certification_at,
              actual_service_ref, actual_service_source_id,
              actual_service_started_at, superseded_by, retracted_at,
              source_id, retrieved_at, verified_at)
  ON official_transition_assertion TO anon;

DROP POLICY IF EXISTS anon_read_verified_official_transition
  ON official_transition_assertion;
CREATE POLICY anon_read_verified_official_transition
  ON official_transition_assertion
  FOR SELECT TO anon
  USING (verified_at IS NOT NULL
    AND source_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM official_person p
                 WHERE p.person_id = official_transition_assertion.person_id
                   AND p.verified_at IS NOT NULL
                   AND p.identity_source_id IS NOT NULL)
    AND (office_id IS NULL OR EXISTS (
          SELECT 1 FROM official_office o
           WHERE o.office_id = official_transition_assertion.office_id
             AND o.verified_at IS NOT NULL
             AND o.source_id IS NOT NULL)));
