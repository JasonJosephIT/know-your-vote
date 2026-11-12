# Statewide pipelines schema — spec (plan A.3)

Status: spec only. **No migration is written yet.** Tickets in `issues/`.
Written 2026-11-12, statewide week 1 item 4. Builds on `0063_officials_core.sql` (unmerged; reconciled, see `supabase/migrations/README.md`).

Inputs: statewide plan (AO artifact `know-your-vote-48/plan.md`, A.1–A.5, B.3–B.7, C); founder decisions 2026-11-12 (STATUS.md); `docs/post-election/orange-sources.md`; pe2 ticket 01 (`civic_event`, on `claude/civics-app-strategy-redesign-22e49c`).

## 1. Rules every table follows (same as 0063)

1. **Text primary keys**, assigned once, never renamed.
2. **RLS:** anon SELECTs named public columns only where `verified_at IS NOT NULL` and every parent is anon-visible (EXISTS subqueries). anon/authenticated get no writes. No SECURITY DEFINER, no RPC.
3. **Citation required:** every publishable row has `source_url` (official page) and an evidence block: `retrieved_at`, `http_status`, `content_sha256`, `parser_version`, `run_id`. Diagnostics (`parser_version`, `run_id`, raw counts) are excluded from anon grants.
4. **Dry-run by default:** ingest writes nothing unless called with an explicit write flag on the server-only service path. Service reads filter readiness themselves (service_role bypasses RLS).
5. **No scores:** no importance, popularity, attendance-judgement or lean-score column anywhere. Ordering is date then jurisdiction (plan §C).
6. **No personal data from permits or notices:** no person names, phone numbers or emails columns exist, so they cannot be stored by mistake (decision 3).
7. **Next free migration number at write time.** pe2 ticket 01 reserved "0064" for `civic_event`; whichever lands first takes 0064 and the other renumbers. One table group per migration.

## 2. Tables

### 2.1 `jurisdiction`

Replaces the hard-coded `COVERED_COUNTIES` (`src/lib/counties.ts`) as the source of truth; the TS constant stays until a ticket switches readers.

| Column | Type | Notes |
|---|---|---|
| `jurisdiction_id` | text PK | e.g. `fl`, `fl-12095` (county FIPS), `fl-12095-orlando`, `fl-12095-ocps` |
| `kind` | text CHECK in (`state`,`county`,`municipality`,`school_board`,`special_district`) | |
| `name` | text | official name ("City of Orlando") |
| `parent_id` | text FK → jurisdiction | county for cities; state for counties |
| `county_fips` | text | `^[0-9]{5}$` when kind ≠ state (same check style as `office_county_level_check`) |
| `census_geoid` | text NULL | from inventory `municipalities.csv` |
| `official_site_url` | text NULL | |
| `seed_source` | text | inventory file + retrieval date |
| `verified_at` | timestamptz NULL | |

Seed: 67 counties (`counties.csv`), 411 municipalities (`municipalities.csv`), Orange school board. Municipality→county crosswalk is `not_collected` in the inventory: seed Orange's 13 by hand from `orange-sources.md` §5; others stay unlinked (no guessed parent).

### 2.2 `source_endpoint`

The registry. One row per thing we fetch. `orange-sources.md` becomes its first seed.

| Column | Type | Notes |
|---|---|---|
| `endpoint_id` | text PK | e.g. `ora-legistar-events` |
| `jurisdiction_id` | FK | |
| `module` | text CHECK in (`officials`,`meetings`,`notices`,`permits`,`news`,`events`,`elections`) | |
| `url` | text | |
| `adapter` | text | adapter name + version, e.g. `legistar@1` |
| `cadence_minutes` | int | |
| `terms_note` | text | robots/terms summary + date read |
| `access_state` | text CHECK in (`open`,`permission_pending`,`permission_granted`,`links_only`,`blocked`) | floridapublicnotices = `permission_pending` |
| `health_state` | text CHECK in (`healthy`,`degraded`,`broken`,`quarantined`) | B.3; written only by the health monitor |
| `last_status`, `last_sha256`, `last_item_count`, `last_ok_at`, `last_run_at` | | |
| `failure_count` | int | consecutive |
| `item_count_median_28d` | numeric NULL | for zero/collapse/spike checks |
| `go_live_at` | timestamptz NULL | human decision (B.6 item 4); NULL = dry-run only |

anon: none of this table is public except a view used by coverage labels (2.3).

### 2.3 `coverage_status`

Derived, never typed. One row per jurisdiction × module. Recomputed after each fetch run.

| Column | Type | Notes |
|---|---|---|
| `jurisdiction_id`, `module` | PK | |
| `label` | text CHECK in (`covered`,`partial`,`statewide_only`,`paused`) | plan A.1 |
| `reason` | text | voter-facing, pipeline-describing ("County commission only. City councils not yet.") — never describes the county |
| `endpoints_total`, `endpoints_healthy` | int | |
| `completeness_check` | text CHECK in (`passed`,`failed`,`not_run`) | |
| `paused_since` | date NULL | |
| `computed_at` | timestamptz | |

Rule: `covered` requires all endpoints healthy **and** completeness passed. Any broken endpoint downgrades automatically. "Fetched nothing" (run failed or zero against a non-zero median) is `degraded`, never "nothing there" (criterion 7).

### 2.4 `civic_event` (pe2 ticket 01, extended)

pe2 columns kept: `id`, `kind`, body/office link, `title`, `starts_at`, `ends_at`, `location`, `agenda_url`, `source`, `verified_at`. Changes:

- `kind` CHECK in (`public_meeting`,`hearing`,`deadline`,`session`,`community_event`). Two card types stay separate in UI (plan §C).
- add `jurisdiction_id` FK, `host_body` text, `official_url` text (the host's own page), `status` CHECK in (`scheduled`,`cancelled_per_source`,`changed_per_source`), `last_rechecked_at`.
- add `official_office_id` FK NULL → `official_office` for office-hosted events (plan §D), same treatment for every official.
- add `source_endpoint_id` FK and the evidence block (rule 3).
- Government-hosted only: CHECK not possible; enforced by adapter rule + test (decision 4).

### 2.5 `public_notice`

| Column | Type | Notes |
|---|---|---|
| `notice_id` | text PK | stable hash of source id + issuing body |
| `jurisdiction_id` | FK | |
| `notice_type` | text CHECK in (`hearing`,`ordinance`,`zoning`,`budget`,`bid`) | decision 3 — the CHECK is the allowlist; private-party types cannot be stored |
| `issuing_body` | text | a government body |
| `title` | text | |
| `first_published_on` | date | s. 50.0311(2) requires it on the source |
| `hearing_at` | timestamptz NULL | |
| `source_url` | text | link out; **no full text column** |
| `publisher` | text | newspaper or website named by the source |
| evidence block, `source_endpoint_id`, `verified_at` | | |

### 2.6 `permit`

| Column | Type | Notes |
|---|---|---|
| `permit_id` | text PK | `{jurisdiction}:{permit_number}` |
| `jurisdiction_id` | FK | |
| `permit_number` | text | |
| `application_type`, `work_type` | text | |
| `status` | text | as published |
| `applied_on`, `issued_on` | date NULL | |
| `estimated_cost` | numeric NULL | |
| `district` | text NULL | commissioner district |
| `neighborhood` | text NULL | |
| `address` | text NULL | **only if founder approves** (orange-sources.md §7 item 5); otherwise column omitted |
| `selection_rule` | text | id of the fixed published rule that admitted it (decision 3) |
| evidence block, `source_endpoint_id`, `verified_at` | | |

Never stored: owner names, contractor names/addresses/phones, private provider names (Orlando columns listed in orange-sources.md §3). Ingest drops them before any write, and a test asserts the drop.

### 2.7 `audit_event`

Append-only (no UPDATE/DELETE grant to anyone but the owner role; trigger rejects UPDATE/DELETE).

| Column | Type | Notes |
|---|---|---|
| `audit_id` | bigint identity PK | |
| `at` | timestamptz | |
| `actor_kind` | text CHECK in (`agent`,`job`,`human`) | |
| `actor` | text | agent/job name + version, or `founder` |
| `subject_table`, `subject_id` | text | |
| `input_sha256` | text NULL | |
| `rule` | text | rule fired, e.g. `class1.auto_publish@0.95` |
| `confidence` | numeric NULL | |
| `decision` | text CHECK in (`publish`,`queue`,`drop`,`quarantine`,`restore`,`correct`) | |
| `before`, `after` | jsonb NULL | |

Not anon-readable. Public corrections log stays the existing process (`docs/general-election/corrections/README.md`).

## 3. Publishing gate (decision 2)

Class 1 (government record, no claim about a person, confidence ≥ 0.95) may set `verified_at` automatically, writing an `audit_event`. Class 2 (0.70–0.95) goes to `review_item`. Below 0.70 is dropped with a logged reason. Anything naming a person, any summary, any neutrality call: always human. Revisit thresholds after 200 audited items.

## 4. Out of scope here

Area picker UI, `/florida` page, digest send, repair agent, moving jobs to server schedules (decision 5) — separate tickets.
