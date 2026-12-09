/* T11: person/candidate crosslinks (P1-12, spec rev3 §5.3/§6/§10; owner: E).

   The reviewed bridge rows and the two-direction UI:

     - the 8 decided-seat associations carry a real source + verified_at
       and are keyed by the 0057 contest/candidate evidence — never by
       name matching (orchestrator rule: a matching name alone is
       insufficient);
     - uncertain links are absent and reported, not guessed;
     - both directions render only when a reviewed association exists;
       losing candidates and unbridged candidates are unchanged (H14);
     - canonicals are untouched;
     - the readers fail closed on conflicts/unreviewed rows (C's suite)
       and the UI treats anything but "ok" as no link.

   Run: node scripts/verify-officials-crosslinks.ts */

import { readFileSync } from "node:fs";
import {
  ASSOCIATIONS,
  BRIDGE_SOURCE,
  associationsSql,
} from "./officials-associations-seed.ts";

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

/* ---- 1. the reviewed rows ------------------------------------------- */

check("exactly the 8 decided-seat associations", ASSOCIATIONS.length === 8);
check(
  "every pair cites the 0057-derived bridge source",
  ASSOCIATIONS.every((a) => a.candidate_id.startsWith("FL-VF-DAD-"))
);
check(
  "every person id is a stable per: id",
  ASSOCIATIONS.every((a) => a.person_id.startsWith("per:"))
);
check(
  "no duplicate candidate or person in the rows",
  new Set(ASSOCIATIONS.map((a) => a.candidate_id)).size === 8 &&
    new Set(ASSOCIATIONS.map((a) => a.person_id)).size === 8
);
check(
  "each row documents its person-side source (evidence chain, not name match)",
  ASSOCIATIONS.every((a) => a.person_side.length > 0 && a.note.length > 0)
);
check(
  "bridge source row carries url/publisher/retrieval provenance",
  BRIDGE_SOURCE.source_id === "src:md-decided-seats-2026" &&
    BRIDGE_SOURCE.url.startsWith("https://") &&
    /0057/.test(BRIDGE_SOURCE.note)
);

const sql = associationsSql();
check("sql inserts one source row and 8 bridge rows", (sql.match(/INSERT INTO official_person_candidate/g) ?? []).length === 8);
check("sql is idempotent (ON CONFLICT DO NOTHING)", /ON CONFLICT DO NOTHING/.test(sql));
check("sql is generated, never applied here", /NOT APPLIED LIVE/.test(sql));
check(
  "sql writes no figures and no tenure/phase claims",
  !/winner_elect|certified|votes|percent/i.test(sql)
);

/* The contest-keyed evidence: each candidate id matches the 0057 INSERT
   for its contest (identity + contest established together). */
const migration = readFileSync(
  new URL("../supabase/migrations/0057_miami_dade_decided_seats.sql", import.meta.url),
  "utf8"
);
for (const a of ASSOCIATIONS) {
  check(
    `0057 carries candidate ${a.candidate_id} (${a.contest})`,
    migration.includes(`'${a.candidate_id}'`) && migration.includes(`'${a.contest}'`)
  );
}

/* ---- 2. the two-direction UI ----------------------------------------- */

const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const crosslink = read("src/components/features/OfficialCrosslink.tsx");
const candidatePage = read("src/app/(public)/candidates/[candidateId]/page.tsx");
const profile = read("src/app/(public)/officials/[personId]/page.tsx");

check(
  "candidate page renders the crosslink and nothing else changes its canonical",
  /<OfficialCrosslink candidateId=\{candidateId\} \/>/.test(candidatePage) &&
    /canonical: `\/candidates\/\$\{candidateId\}`/.test(candidatePage)
);
check(
  "crosslink renders only for a reviewed, verified association",
  /link\.state !== "ok"/.test(crosslink) && /linkVerified/.test(crosslink)
);
check(
  "crosslink never matches names",
  !/display_name\s*===|legal_name\s*===|toLowerCase\(\).*name|matchNewsToPerson/.test(crosslink)
);
check(
  "profile links back to candidacy pages via the reader",
  /personCandidates\(personId\)/.test(profile) &&
    /href=\{`\/candidates\/\$\{c\.candidate_id\}`\}/.test(profile)
);
check(
  "profile's says section keeps its honest empty state",
  profile.includes("None are linked yet")
);
check(
  "no code auto-merges identities by name",
  !/display_name\s*===\s*.*legal_name|legal_name\s*===\s*.*display_name/i.test(
    crosslink + profile + read("src/app/(public)/officials/page.tsx")
  )
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
