/* P1-12 association SQL: applicability against the real schema (0000–0063)
   on an embedded Postgres (PGlite), with the prerequisite seed applied.

   String assertions do not prove an INSERT applies (worker9 finding on the
   old generator: source has no note/verified_at and requires
   url_norm/type/lean_tag). This harness proves it:

     1. every migration applies in order;
     2. the officials seed applies (persons, sources, the 8 decided-seat
        transitions — the bridge's prerequisites);
     3. officials-associations.sql applies — the source row and all 8
        reviewed bridges land with their FKs intact;
     4. a second apply is a no-op (idempotence);
     5. the reviewed-bridge contract holds at the table: the partial unique
        index blocks a second VERIFIED person per candidate, a draft row
        (verified_at NULL) never blocks or resolves, and the reader-shape
        queries return exactly the reviewed rows.

   Local only — embedded Postgres in this process. Run:
   node scripts/verify-officials-associations.mjs */

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(root, "supabase", "migrations");

let failures = 0;
let checks = 0;
async function check(name, fn) {
  checks++;
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (e) {
    failures++;
    console.error(`FAIL  ${name}\n      ${e.message}`);
  }
}

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN;
  SET kyv.freeze_correction = 'pglite replay';
`);

const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
for (const file of files) {
  await check(`migration applies: ${file}`, async () => {
    await db.exec(await readFile(path.join(migrationsDir, file), "utf8"));
  });
}
if (failures > 0) {
  console.error(`\n${failures} migration(s) failed — skipping behavior checks`);
  process.exit(1);
}

const seed = await readFile(path.join(root, "scripts", "officials-seed.sql"), "utf8");
await check("prerequisite officials seed applies", async () => {
  await db.exec(seed);
});

const assoc = await readFile(path.join(root, "scripts", "officials-associations.sql"), "utf8");
await check("officials-associations.sql applies", async () => {
  await db.exec(assoc);
});

const one = async (sql) => {
  const r = await db.query(sql);
  return r.rows[0];
};

await check("the bridge source row lands with real source columns", async () => {
  const row = await one(
    `SELECT source_id, url_norm, type, lean_tag, retrieved_at FROM source WHERE source_id = 'src:md-decided-seats-2026'`
  );
  if (!row) throw new Error("source row missing");
  if (row.type !== "primary_doc") throw new Error(`type=${row.type}`);
  if (row.lean_tag !== "N/A") throw new Error(`lean_tag=${row.lean_tag}`);
  if (!row.url_norm) throw new Error("url_norm missing");
});

await check("all 8 reviewed bridge rows land with FKs intact", async () => {
  const r = await one(
    `SELECT count(*) AS n FROM official_person_candidate WHERE source_id = 'src:md-decided-seats-2026' AND verified_at IS NOT NULL`
  );
  if (Number(r.n) !== 8) throw new Error(`count=${r.n}`);
});

await check("every bridge row points at a real candidate and person", async () => {
  const r = await one(`
    SELECT count(*) AS n
    FROM official_person_candidate b
    LEFT JOIN candidate c ON c.candidate_id = b.candidate_id
    LEFT JOIN official_person p ON p.person_id = b.person_id
    WHERE b.source_id = 'src:md-decided-seats-2026'
      AND (c.candidate_id IS NULL OR p.person_id IS NULL)`);
  if (Number(r.n) !== 0) throw new Error(`orphans=${r.n}`);
});

/* Idempotence: a second apply changes nothing. */
const before = await one(`SELECT count(*) AS n FROM official_person_candidate`);
await check("second apply is a no-op (idempotence)", async () => {
  await db.exec(assoc);
  const after = await one(`SELECT count(*) AS n FROM official_person_candidate`);
  if (Number(after.n) !== Number(before.n))
    throw new Error(`count moved ${before.n} -> ${after.n}`);
  const src = await one(
    `SELECT count(*) AS n FROM source WHERE source_id = 'src:md-decided-seats-2026'`
  );
  if (Number(src.n) !== 1) throw new Error(`source rows=${src.n}`);
});

/* Reviewed-bridge contract at the table. */
await check("a second VERIFIED person for one candidate is refused (partial unique)", async () => {
  const dup = await one(
    `SELECT person_id FROM official_person WHERE person_id <> 'per:steve-gallon-iii' LIMIT 1`
  );
  if (!dup) throw new Error("need a second person row to probe with");
  let threw = false;
  try {
    await db.exec(
      `INSERT INTO official_person_candidate (person_id, candidate_id, source_id, verified_at)
       VALUES ('${dup.person_id}', 'FL-VF-DAD-2981', 'src:md-decided-seats-2026', '2026-11-06T00:00:00Z')`
    );
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("duplicate verified link was accepted");
});

await check("a draft row neither blocks nor resolves beside a reviewed row", async () => {
  const dup = await one(
    `SELECT person_id FROM official_person WHERE person_id <> 'per:steve-gallon-iii' LIMIT 1`
  );
  await db.exec(
    `INSERT INTO official_person_candidate (person_id, candidate_id, source_id, verified_at)
     VALUES ('${dup.person_id}', 'FL-VF-DAD-2981', 'src:md-decided-seats-2026', NULL)
     ON CONFLICT DO NOTHING`
  );
  const reviewed = await one(
    `SELECT count(*) AS n FROM official_person_candidate WHERE candidate_id = 'FL-VF-DAD-2981' AND verified_at IS NOT NULL`
  );
  if (Number(reviewed.n) !== 1) throw new Error(`reviewed rows=${reviewed.n}`);
});

/* Reader-shape queries (what personCandidates / candidatePerson resolve):
   reviewed rows only; one person per candidate. */
await check("candidatePerson shape resolves exactly the reviewed person", async () => {
  const r = await db.query(
    `SELECT person_id FROM official_person_candidate WHERE candidate_id = 'FL-VF-DAD-2981' AND verified_at IS NOT NULL`
  );
  if (r.rows.length !== 1 || r.rows[0].person_id !== "per:steve-gallon-iii")
    throw new Error(JSON.stringify(r.rows));
});

await check("personCandidates shape returns all reviewed candidacies for a person", async () => {
  const r = await db.query(
    `SELECT candidate_id FROM official_person_candidate WHERE person_id = 'per:danielle-cohen-higgins' AND verified_at IS NOT NULL`
  );
  if (r.rows.length !== 1 || r.rows[0].candidate_id !== "FL-VF-DAD-2962")
    throw new Error(JSON.stringify(r.rows));
});

await db.close();
console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
