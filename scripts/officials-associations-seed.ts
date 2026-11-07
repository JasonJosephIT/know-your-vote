/* P1-12 reviewed person/candidate association rows (spec rev3 §6; owner: E).

   Evidence chain per row — NOT name matching (orchestrator, 2026-11-06):
   0057_miami_dade_decided_seats.sql establishes candidate identity and
   contest (sole candidate of each decided Miami-Dade contest, with
   qualifying status and an official incumbency source read 2026-10-13);
   C's officials seed establishes the sourced stable person for the same
   contest (SEED_DECIDED_PERSONS / SEED_TRANSITIONS, contest-keyed). The
   bridge row is the reviewed claim that those two records are the same
   individual — corroborated by the shared contest and office, never by
   name alone.

   Rows cite one real source row: `src:md-decided-seats-2026` (the
   VoterFocus candidate-list read recorded in 0057). Person-side sources
   are documented here per row. Uncertain links would stay ABSENT and be
   reported — all eight pairs below hold contest+office+reviewed-seed
   evidence, so all eight are written.

   Output is reviewed local SQL (officials-seed pattern): idempotent,
   never applied live by this worker. Run: node scripts/officials-associations-seed.ts */

const RETRIEVED_AT = "2026-11-06T00:00:00Z";

/* The bridge source row — real `source` columns only (0000 schema:
   source_id, url, url_norm UNIQUE, publisher, type, lean_tag,
   retrieved_at). There is NO note and NO verified_at on source (rev3:
   never invent source.verified_at), so the provenance narrative lives in
   the SQL comments and the ASSOCIATIONS notes below.

   type/lean per the existing generator convention (officials-seed.ts):
   the row records the reviewed candidate-list document behind 0057, so
   `primary_doc` with lean `N/A` (a lean does not apply). */
export const BRIDGE_SOURCE = {
  source_id: "src:md-decided-seats-2026",
  url: "https://www.voterfocus.com/CampaignFinance/candidate_pr.php?c=miamidade",
  url_norm: "www.voterfocus.com/campaignfinance/candidate_pr.php?c=miamidade",
  publisher: "VoterFocus (Miami-Dade candidate list)",
  type: "primary_doc",
  lean_tag: "N/A",
  note:
    "Candidate list read 2026-10-13 01:29 UTC, recorded in " +
    "supabase/migrations/0057_miami_dade_decided_seats.sql: candidate " +
    "identity, contest and 'Elected' status for the 8 decided Miami-Dade " +
    "seats. Person side: C's officials seed (SEED_DECIDED_PERSONS / " +
    "SEED_TRANSITIONS), contest-keyed. Name agreement alone would not " +
    "have been sufficient.",
};

type Pair = {
  contest: string;
  candidate_id: string;
  person_id: string;
  /* Person-side identity source (documented; rows cite BRIDGE_SOURCE). */
  person_side: string;
  note: string;
};

/* The 8 decided seats, in MEMBERSHIP_EXCEPTIONS order. Candidate ids and
   names from 0057's INSERTs; person ids from C's seed mapping. */
export const ASSOCIATIONS: Pair[] = [
  {
    contest: "FL-DAD-CC1-general",
    candidate_id: "FL-VF-DAD-2981",
    person_id: "per:steve-gallon-iii",
    person_side: "src:fs-101-151 + 0057 (open seat, sole unopposed candidate)",
    note: "Gallon succeeds Gilbert in District 1; contest-keyed, not name-matched",
  },
  {
    contest: "FL-DAD-CC4-general",
    candidate_id: "FL-VF-DAD-2954",
    person_id: "per:micky-steinberg",
    person_side: "src:md-commission (roster holder, re-elected)",
    note: "incumbent pairing on the same seat in 0057",
  },
  {
    contest: "FL-DAD-CC6-general",
    candidate_id: "FL-VF-DAD-2922",
    person_id: "per:natalie-milian-orbis",
    person_side: "src:md-commission (roster holder, re-elected)",
    note: "incumbent pairing on the same seat in 0057",
  },
  {
    contest: "FL-DAD-CC8-general",
    candidate_id: "FL-VF-DAD-2962",
    person_id: "per:danielle-cohen-higgins",
    person_side: "src:md-commission (roster holder, re-elected)",
    note: "elected_in_primary; incumbent pairing on the same seat in 0057",
  },
  {
    contest: "FL-DAD-CC10-general",
    candidate_id: "FL-VF-DAD-2972",
    person_id: "per:anthony-rodriguez",
    person_side: "src:md-commission (roster holder, re-elected)",
    note: "incumbent pairing on the same seat in 0057",
  },
  {
    contest: "FL-DAD-CC12-general",
    candidate_id: "FL-VF-DAD-2955",
    person_id: "per:juan-carlos-jc-bermudez",
    person_side: "src:md-commission (roster holder, re-elected)",
    note: "incumbent pairing on the same seat in 0057",
  },
  {
    contest: "FL-DAD-SB4-general",
    candidate_id: "FL-VF-DAD-2956",
    person_id: "per:roberto-j-alonso",
    person_side: "src:fs-101-151 + 0057 (dadeschools.net/SchoolBoard/members)",
    note: "school-board incumbent pairing in 0057; board is outside the Phase 1 roster (D01)",
  },
  {
    contest: "FL-DAD-SB6-general",
    candidate_id: "FL-VF-DAD-2914",
    person_id: "per:maria-rojas",
    person_side: "src:fs-101-151 + 0057 (dadeschools.net/SchoolBoard/members)",
    note: "0057 legal_name 'Maria \"Mari Tere\" Rojas' -> seed person 'Maria Rojas'; contest+office evidence, not name matching",
  },
];

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

export function associationsSql(): string {
  const L: string[] = [
    `-- Generated by scripts/officials-associations-seed.ts — do not edit by hand.`,
    `-- P1-12 reviewed person<->candidate bridges (spec rev3 §6). Evidence:`,
    `-- 0057 decided-seat provenance + C's sourced persons, contest-keyed.`,
    `-- Provenance: ${BRIDGE_SOURCE.note}`,
    `-- Idempotent: ON CONFLICT DO NOTHING. NOT APPLIED LIVE by this worker.`,
    `--`,
    `INSERT INTO source (source_id, url, url_norm, publisher, type, lean_tag, retrieved_at)`,
    `VALUES (${q(BRIDGE_SOURCE.source_id)}, ${q(BRIDGE_SOURCE.url)}, ${q(BRIDGE_SOURCE.url_norm)}, ${q(BRIDGE_SOURCE.publisher)}, ${q(BRIDGE_SOURCE.type)}, ${q(BRIDGE_SOURCE.lean_tag)}, '${RETRIEVED_AT}')`,
    `ON CONFLICT (source_id) DO NOTHING;`,
    ``,
  ];
  for (const a of ASSOCIATIONS) {
    L.push(
      `-- ${a.contest}: ${a.note}; person side: ${a.person_side}`,
      `INSERT INTO official_person_candidate (person_id, candidate_id, source_id, verified_at)`,
      `VALUES (${q(a.person_id)}, ${q(a.candidate_id)}, ${q(BRIDGE_SOURCE.source_id)}, '${RETRIEVED_AT}')`,
      `ON CONFLICT DO NOTHING;`
    );
  }
  return L.join("\n") + "\n";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(associationsSql());
}
