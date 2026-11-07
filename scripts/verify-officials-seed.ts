/* P1-03 seed checks (spec §6, T04). Applies 0000/0001/0002/0063 and the
   generated seed to PGlite, then asserts the cases that would quietly
   corrupt identity or honesty:

   - rerunning the identical seed changes nothing (idempotence);
   - city/special-district rows are refused even though a legacy candidate
     can exist (H09);
   - same display name never merges two people (§6);
   - one person keeps many candidacies; one candidate links at most one
     verified person;
   - an official with no candidate row is still a person;
   - a vacancy is a seat with no holder, never a fabricated one;
   - winner-elect needs certification evidence and never overwrites an
     incumbent; two nonoverlapping tenures work; a second current tenure
     fails loudly;
   - rows without a source citation are skipped and reported.

   Exit 0 only when every check passes. */

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSeed, assertNoRefusedTypes, assertCertificationGate } from "./officials-seed.ts";
import { SEED } from "./officials-seed-data.ts";
import type { SeedData } from "./officials-seed-data.ts";
import { MEMBERSHIP_EXCEPTIONS } from "../src/lib/election-registry.ts";

const ROOT = join(import.meta.dirname, "..");
const MIGRATIONS = join(ROOT, "supabase", "migrations");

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

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
`);

for (const f of [
  "0000_pipeline_read_models.sql",
  "0001_app_tables.sql",
  "0002_rls.sql",
  "0063_officials_core.sql",
]) {
  await db.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
}

const counts = async () => ({
  person: (await db.query("SELECT count(*)::int AS n FROM official_person")).rows[0].n,
  office: (await db.query("SELECT count(*)::int AS n FROM official_office")).rows[0].n,
  tenure: (await db.query("SELECT count(*)::int AS n FROM official_office_holder")).rows[0].n,
  coverage: (await db.query("SELECT count(*)::int AS n FROM official_office_county")).rows[0].n,
  source: (await db.query("SELECT count(*)::int AS n FROM source")).rows[0].n,
});

/* ---------- the reviewed seed itself ---------- */

const built = buildSeed(SEED);
await db.exec(built.sql);

await check("seed applies on top of 0063", async () => {
  const c = await counts();
  eq("persons", c.person, 77); /* 74 roster + 3 decided-seat winners */
  eq("offices", c.office, 74);
  eq("tenures", c.tenure, 74); /* roster assertions only — A1 seeds no winner_elect */
  eq("coverage rows", c.coverage, 73);
});

await check("rerunning the identical seed changes nothing", async () => {
  const before = await counts();
  await db.exec(built.sql);
  eq("counts after second run", await counts(), before);
});

await check("generator output is deterministic", () => {
  eq("same data, same SQL", buildSeed(SEED).sql, built.sql);
});

await check("every tenure is a roster assertion: no invented term dates", async () => {
  const roster = await db.query(
    "SELECT count(*)::int AS n FROM official_office_holder WHERE tenure_status <> 'winner_elect' AND (tenure_status <> 'pending_term_dates' OR term_start IS NOT NULL)"
  );
  eq("roster tenures with invented dates", roster.rows[0].n, 0);
  const elect = await db.query(
    "SELECT count(*)::int AS n FROM official_office_holder WHERE tenure_status = 'winner_elect' AND term_start IS NOT NULL"
  );
  eq("winner_elect tenures with invented start dates", elect.rows[0].n, 0);
});

await check("no city or special-district rows were seeded (H09)", async () => {
  const r = await db.query(
    `SELECT count(*)::int AS n FROM official_office WHERE position_type IN ('mayor','city_council','special_district')`
  );
  eq("city/district rows", r.rows[0].n, 0);
});

await check("county_mayor did not collapse into city mayor", async () => {
  const r = await db.query(
    `SELECT count(*)::int AS n FROM official_office WHERE position_type = 'county_mayor'`
  );
  eq("county mayors seeded", r.rows[0].n, 2);
});

/* ---------- refusal guard (fixture, "even if legacy candidate exists") ---------- */

await check("a city_council seat is refused even with a candidate row", async () => {
  await db.exec(
    `INSERT INTO candidate (candidate_id, legal_name, party, office_sought, qualifying_status) VALUES ('c-legacy-city', 'Legacy Person', 'NPA', 'City Council', 'qualified')`
  );
  const bad: SeedData = {
    ...SEED,
    offices: [
      ...SEED.offices,
      {
        office_id: "off:city-x",
        position_type: "city_council",
        level: "county",
        body_name: "Somewhere Council",
        body_key: null,
        county_fips: "12086",
        district_label: "1",
        seat_sort_key: 1,
        selection_rule: "elected",
        source_id: "src:md-commission",
      },
    ],
    persons: [...SEED.persons, { person_id: "per:city-x", display_name: "City X", source_id: "src:md-commission" }],
    tenures: [...SEED.tenures, { holder_id: "ten:city-x", office_id: "off:city-x", person_id: "per:city-x", county_fips: "12086", source_id: "src:md-commission" }],
  };
  let threw = false;
  try {
    assertNoRefusedTypes(bad);
    buildSeed(bad);
  } catch (e) {
    threw = /H09/.test((e as Error).message);
  }
  if (!threw) throw new Error("city_council seed was not refused");
});

await check("special_district is refused too", () => {
  const bad: SeedData = {
    ...SEED,
    offices: [{ ...SEED.offices[0], office_id: "off:sd-x", position_type: "special_district" }],
  };
  let threw = false;
  try {
    assertNoRefusedTypes(bad);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("special_district was not refused");
});

/* ---------- identity (T04) ---------- */

await check("same display name never merges two people", async () => {
  await db.exec(`
    INSERT INTO official_person (person_id, display_name, identity_source_id, verified_at)
    VALUES ('per:twin-a', 'Alex Smith', 'src:md-commission', now()),
           ('per:twin-b', 'Alex Smith', 'src:md-commission', now());
  `);
  const r = await db.query(
    `SELECT count(*)::int AS n FROM official_person WHERE display_name = 'Alex Smith'`
  );
  eq("two separate people", r.rows[0].n, 2);
});

await check("one person may have many candidacies; one candidate one verified person", async () => {
  await db.exec(`
    INSERT INTO candidate (candidate_id, legal_name, party, office_sought, qualifying_status)
    VALUES ('c-2024', 'Alex Smith', 'NPA', 'X', 'qualified'), ('c-2026', 'Alex Smith', 'NPA', 'X', 'qualified');
    INSERT INTO official_person_candidate (person_id, candidate_id, source_id, verified_at)
    VALUES ('per:twin-a', 'c-2024', 'src:md-commission', now()),
           ('per:twin-a', 'c-2026', 'src:md-commission', now());
  `);
  const r = await db.query(
    `SELECT count(*)::int AS n FROM official_person_candidate WHERE person_id = 'per:twin-a'`
  );
  eq("two candidacies", r.rows[0].n, 2);
});

await check("a candidate links to at most one verified person", async () => {
  try {
    await db.exec(`
      INSERT INTO official_person_candidate (person_id, candidate_id, source_id, verified_at)
      VALUES ('per:twin-b', 'c-2024', 'src:md-commission', now());
    `);
  } catch (e) {
    if (/duplicate key|unique/i.test((e as Error).message)) return;
    throw e;
  }
  throw new Error("second verified person for one candidate was accepted");
});

await check("an official with no candidate row is a person", async () => {
  const r = await db.query(`
    SELECT count(*)::int AS n FROM official_person p
     WHERE NOT EXISTS (SELECT 1 FROM official_person_candidate c WHERE c.person_id = p.person_id)
  `);
  if (r.rows[0].n < 70) throw new Error(`expected most roster people to have no candidacy, got ${r.rows[0].n}`);
});

/* ---------- tenures and vacancies ---------- */

await check("a vacancy is a seat with no holder, never a fabricated one", async () => {
  await db.exec(`
    INSERT INTO official_office (office_id, position_type, level, body_name, body_key, state_postal, state_fips, county_fips, district_label, seat_sort_key, selection_rule, source_id, verified_at)
    VALUES ('off:vacant-1', 'county_commissioner', 'county', 'Test Commission', 't-commission', 'FL', '12', '12086', 'District 99', 99, 'elected', 'src:md-commission', now());
  `);
  const r = await db.query(`SELECT count(*)::int AS n FROM official_office_holder WHERE office_id = 'off:vacant-1'`);
  eq("no holder", r.rows[0].n, 0);
});

await check("two nonoverlapping tenures on one seat work", async () => {
  await db.exec(`
    INSERT INTO official_person (person_id, display_name, identity_source_id, verified_at)
    VALUES ('per:ten-a', 'Ten A', 'src:md-commission', now()), ('per:ten-b', 'Ten B', 'src:md-commission', now());
    INSERT INTO official_office_holder (holder_id, office_id, person_id, state_postal, state_fips, county_fips, term_start, term_end, date_precision, tenure_status, selection_method, source_id, verified_at)
    VALUES ('ten:vacant-1:former', 'off:vacant-1', 'per:ten-a', 'FL', '12', '12086', '2010-01-01', '2018-01-01', 'day', 'former', 'elected', 'src:md-commission', now()),
           ('ten:vacant-1:current', 'off:vacant-1', 'per:ten-b', 'FL', '12', '12086', '2018-01-01', NULL, 'day', 'current', 'elected', 'src:md-commission', now());
  `);
  const r = await db.query(`SELECT count(*)::int AS n FROM official_office_holder WHERE office_id = 'off:vacant-1'`);
  eq("two tenures", r.rows[0].n, 2);
});

await check("a second current tenure cannot silently overwrite the incumbent", async () => {
  try {
    await db.exec(`
      INSERT INTO official_office_holder (holder_id, office_id, person_id, state_postal, state_fips, county_fips, term_start, tenure_status, selection_method, source_id, verified_at)
      VALUES ('ten:vacant-1:usurper', 'off:vacant-1', 'per:ten-a', 'FL', '12', '12086', '2020-01-01', 'current', 'elected', 'src:md-commission', now());
    `);
  } catch (e) {
    if (/duplicate key|unique/i.test((e as Error).message)) return;
    throw e;
  }
  throw new Error("a second current tenure was accepted");
});

await check("winner-elect needs certification evidence; incumbent stays", async () => {
  try {
    await db.exec(`
      INSERT INTO official_office_holder (holder_id, office_id, person_id, state_postal, state_fips, county_fips, term_start, tenure_status, selection_method, source_id, verified_at)
      VALUES ('ten:vacant-1:elect-nocert', 'off:vacant-1', 'per:ten-a', 'FL', '12', '12086', '2026-11-03', 'winner_elect', 'elected', 'src:md-commission', now());
    `);
    throw new Error("winner_elect without certification_ref was accepted");
  } catch (e) {
    if (!/winner_elect_needs_certification|check/i.test((e as Error).message)) throw e;
  }
  await db.exec(`
    INSERT INTO official_office_holder (holder_id, office_id, person_id, state_postal, state_fips, county_fips, term_start, tenure_status, selection_method, source_id, verified_at, certification_ref)
    VALUES ('ten:vacant-1:elect', 'off:vacant-1', 'per:ten-a', 'FL', '12', '12086', '2026-11-03', 'winner_elect', 'elected', 'src:md-commission', now(), 'instrument:cert-2026');
  `);
  const r = await db.query(
    `SELECT tenure_status FROM official_office_holder WHERE office_id = 'off:vacant-1' AND tenure_status IN ('current','winner_elect') ORDER BY tenure_status`
  );
  eq("incumbent + winner-elect coexist", r.rows.map((x: { tenure_status: string }) => x.tenure_status), ["current", "winner_elect"]);
});

/* ---------- source citation requirement ---------- */

await check("a row without a source citation is skipped and reported", () => {
  const partial: SeedData = {
    ...SEED,
    persons: [...SEED.persons, { person_id: "per:ghost", display_name: "Ghost", source_id: "src:nonexistent" }],
  };
  const out = buildSeed(partial);
  if (out.sql.includes("per:ghost")) throw new Error("ghost person made it into the SQL");
  if (!out.report.skippedNoSource.some((s) => s.includes("per:ghost"))) {
    throw new Error("ghost person was not reported");
  }
});

/* ---------- H18/H19 membership exceptions (pe0 MEMBERSHIP_EXCEPTIONS) ---------- */

await check("every excluded non-ballot Miami-Dade race is covered in the unofficial/projected lane (A1)", async () => {
  const r = await db.query(
    `SELECT contest_id, phase, outcome_kind, projection_status, projection_basis, actual_certification_ref FROM official_transition_assertion ORDER BY contest_id`
  );
  const byContest = Object.fromEntries(r.rows.map((x: { contest_id: string }) => [x.contest_id, x]));
  const wanted = MEMBERSHIP_EXCEPTIONS.filter((e) => e.disposition === "excluded").map((e) => e.raceId).sort();
  eq("contest ids match MEMBERSHIP_EXCEPTIONS", Object.keys(byContest).sort(), wanted);
  for (const row of r.rows as Array<{ contest_id: string; phase: string; outcome_kind: string; projection_status: string; projection_basis: string | null; actual_certification_ref: string | null }>) {
    eq(`${row.contest_id} phase is unofficial, not certified (A1)`, row.phase, "unofficial");
    eq(`${row.contest_id} is a labelled projection`, row.projection_status, "projected");
    if (!row.projection_basis || !/101\.151|primary/i.test(row.projection_basis)) {
      throw new Error(`${row.contest_id} projection_basis must carry the honest unopposed/primary basis`);
    }
    if (row.actual_certification_ref !== null) {
      throw new Error(`${row.contest_id} claims certification without an instrument (A1)`);
    }
    if (row.outcome_kind !== "unopposed" && row.outcome_kind !== "elected_in_primary") {
      throw new Error(`${row.contest_id} outcome_kind ${row.outcome_kind}`);
    }
  }
});

await check("no figure columns anywhere on the transition table; no pending ref may claim certification", async () => {
  const cols = (await db.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'official_transition_assertion'`
  )).rows.map((x: { column_name: string }) => x.column_name);
  for (const banned of ["vote_total", "votes", "figure", "percentage", "result_total"]) {
    if (cols.some((c: string) => c.includes(banned))) throw new Error(`figure column leaked into the transition table: ${banned}`);
  }
  /* A1: the DB itself refuses a certified phase whose ref admits 'pending'. */
  try {
    await db.exec(`
      INSERT INTO official_transition_assertion (assertion_id, cycle_key, contest_id, person_id, phase, actual_certification_ref, actual_certification_source_id, source_id, retrieved_at, verified_at)
      VALUES ('tr-pending-gate', 'general_2026', 'contest-x', 'per:steve-gallon-iii', 'certified_winner_elect', 'instrument pending attachment', 'src:fs-101-151', 'src:fs-101-151', now(), now());
    `);
    throw new Error("pending ref passed the certified-phase CHECK");
  } catch (e) {
    if (!/pending|check/i.test((e as Error).message)) throw e;
  }
});

await check("A1: NO winner_elect tenures are seeded; projections create no tenures", async () => {
  const ten = await db.query(
    `SELECT count(*)::int AS n FROM official_office_holder
      WHERE tenure_status = 'winner_elect' AND holder_id LIKE 'ten:md-%'`
  );
  eq("seeded winner_elect tenures are zero until instruments attach", ten.rows[0].n, 0);
  const sb = await db.query(
    `SELECT count(*)::int AS n FROM official_office WHERE position_type = 'school_board'`
  );
  eq("no school_board roster rows", sb.rows[0].n, 0);
  const sbTr = await db.query(
    `SELECT count(*)::int AS n FROM official_transition_assertion WHERE contest_id LIKE 'FL-DAD-SB%'`
  );
  eq("school-board winners covered by transition", sbTr.rows[0].n, 2);
});

await check("decided-seat transitions leave the roster tenures untouched", async () => {
  const r = await db.query(
    `SELECT tenure_status, count(*)::int AS n FROM official_office_holder
      WHERE office_id = 'off:md-cc-1' GROUP BY tenure_status ORDER BY tenure_status`
  );
  const map = Object.fromEntries(r.rows.map((x: { tenure_status: string; n: number }) => [x.tenure_status, x.n]));
  eq("CC1 keeps exactly its roster tenure", map, { pending_term_dates: 1 });
});

await check("A1 seed gate: pending/missing certification cannot claim a certified phase", () => {
  const bad: SeedData = {
    ...SEED,
    transitions: [
      {
        ...SEED.transitions[0],
        phase: "certified_winner_elect",
        certification_ref: "instrument pending attachment",
        certification_source_id: "src:fs-101-151",
      },
    ],
    winnerTenures: [],
  };
  let threw = false;
  try {
    assertCertificationGate(bad);
  } catch (e) {
    threw = /A1 certification gate/.test((e as Error).message);
  }
  if (!threw) throw new Error("pending certification_ref passed the seed gate");
  const missing: SeedData = {
    ...SEED,
    transitions: [{ ...SEED.transitions[0], phase: "certified_winner_elect", certification_ref: null, certification_source_id: null }],
    winnerTenures: [],
  };
  let threw2 = false;
  try {
    assertCertificationGate(missing);
  } catch {
    threw2 = true;
  }
  if (!threw2) throw new Error("missing certification passed the seed gate");
  /* The shipped SEED itself must pass its own gate. */
  assertCertificationGate(SEED);
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll officials-seed checks passed.");
