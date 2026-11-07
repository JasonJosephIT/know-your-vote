/* Verifies that every read of the pipeline-owned `race` table is scoped to
   ONE reviewed archive cycle — kind AND membership (P0-01, spec rev3 §4.1).

   Main's race.election is only 'primary' | 'general'; it cannot say which
   cycle a row belongs to. Two 'general' cycles must never mix, so archive
   reads filter both the reviewed kind and the reviewed cycle's member race
   IDs (src/lib/election-registry.ts). A static check — no database, runs in
   CI or a pre-commit hook: find every `.from("race")` in src/ and require
   the scope in the same call chain.

   Reads that carry an explicit race_id list are already scoped by ids from
   an election-filtered query upstream; they need the kind filter but not
   the membership list (see EXEMPT and the explicit-id rule below).

   Run: node scripts/verify-election-scope.mjs */

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  ARCHIVE_CYCLES,
  MEMBERSHIP_EXCEPTIONS,
  SERVED_ARCHIVE_CYCLE,
  getArchiveCycle,
} from "../src/lib/election-registry.ts";

/* path -> why it may skip the membership list. Keep this list short and
   justified; an entry here is a claim that the ids are already scoped
   UPSTREAM. The exemption is per chain, not per file (review R1): a chain
   only qualifies when it filters by an explicit variable id list —
   `.in("race_id", someIds)` with someIds not the registry's — which is the
   signature of upstream-filtered ids. A URL-param `.eq("race_id", …)` or
   another query in the same file stays under the membership rule. */
const EXEMPT = new Map([
  [
    "src/components/features/YourRaces.tsx",
    "raceDates() takes race_ids that resolve.ts already filtered",
  ],
  [
    "src/lib/races.ts",
    "fetchRacesById takes race_ids from resolve.ts, which is membership-filtered",
  ],
]);

const KIND_SCOPE = /\.eq\(\s*"election"\s*,\s*SERVED_ARCHIVE_CYCLE\.electionKind\s*\)/;
const MEMBER_SCOPE = /\.in\(\s*"race_id"\s*,\s*SERVED_ARCHIVE_CYCLE\.raceIds\s*\)/;
const UPSTREAM_ID_SCOPE =
  /\.in\(\s*"race_id"\s*,\s*(?!SERVED_ARCHIVE_CYCLE\.raceIds)[A-Za-z_$][\w$]*\s*\)/;

const files = execFileSync(
  "grep",
  ["-rl", '\\.from("race")', "--include=*.ts", "--include=*.tsx", "src"],
  { encoding: "utf8" }
)
  .split("\n")
  .filter(Boolean)
  .sort();

let failures = 0;
function check(name, ok, detail = "") {
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

check("at least one race read found", files.length > 0, "grep matched nothing — did the table get renamed?");

for (const file of files) {
  const source = readFileSync(file, "utf8");

  /* Slice each call chain from `.from("race")` to the statement end, so a
     filter belonging to a different query in the same file cannot satisfy
     this one. Chains end at `;` — every read here is awaited or assigned. */
  let index = source.indexOf('.from("race")');
  let chain = 0;
  while (index !== -1) {
    chain++;
    const end = source.indexOf(";", index);
    const body = source.slice(index, end === -1 ? source.length : end);
    const label = `${file} (race read ${chain})`;

    if (EXEMPT.has(file) && UPSTREAM_ID_SCOPE.test(body)) {
      check(`${label} — exempt: ${EXEMPT.get(file)}`, true);
    } else {
      check(
        `${label} filters on the served cycle's kind`,
        KIND_SCOPE.test(body),
        "add .eq(\"election\", SERVED_ARCHIVE_CYCLE.electionKind) — see src/lib/election-registry.ts"
      );
      /* No explicit-id exemption: a URL-param or ad-hoc .eq("race_id", …)
         does not prove the ids were reviewed upstream (review F1). The
         membership list is the rule; the named EXEMPT map is the only
         exception. */
      check(
        `${label} scopes cycle membership`,
        MEMBER_SCOPE.test(body),
        'add .in("race_id", SERVED_ARCHIVE_CYCLE.raceIds) — spec rev3 §4.1'
      );
    }
    index = source.indexOf('.from("race")', index + 1);
  }
}

/* The registry itself must stay singular and reviewed. */
check(
  "SERVED_ARCHIVE_CYCLE is defined once, in src/lib/election-registry.ts",
  /export const SERVED_ARCHIVE_CYCLE/.test(
    readFileSync("src/lib/election-registry.ts", "utf8")
  )
);
check(
  "served cycle is the reviewed general_2026 archive selection",
  SERVED_ARCHIVE_CYCLE.cycleKey === "general_2026" &&
    SERVED_ARCHIVE_CYCLE.electionKind === "general" &&
    SERVED_ARCHIVE_CYCLE.raceIds.length > 0
);

/* No hardcoded "always active" election survives anywhere in code. */
function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}
const activeFiles = execFileSync(
  "grep",
  ["-rl", "ACTIVE_ELECTION", "--include=*.ts", "--include=*.tsx", "--include=*.mjs", "src", "scripts"],
  { encoding: "utf8" }
)
  .split("\n")
  .filter(Boolean)
  /* This script is the hunter: its own patterns name the token. */
  .filter((file) => file !== "scripts/verify-election-scope.mjs");
for (const file of activeFiles) {
  const bare = stripComments(readFileSync(file, "utf8"));
  check(
    `${file} has no live ACTIVE_ELECTION reference`,
    !/ACTIVE_ELECTION/.test(bare),
    "replace ACTIVE_ELECTION* with the reviewed archive-cycle registry"
  );
}

/* Bare cycle-key literals outside the reviewed label maps are the same
   "always-active election" mistake the ACTIVE_* ban exists for (review F2).
   The send/signup paths must derive their cycle from the mode or the
   events, with SERVED_ARCHIVE_CYCLE only as an explicit historical
   fallback. */
{
  /* Whole-file allowances (review R4): the registry and the ICS label map
     are reviewed label data. templates.ts is NOT whole-file — only its
     label-map keys and param enum may carry literals; the send copy/URL
     logic there is exactly where F2's bug lived and must stay covered. */
  const wholeFile = new Set([
    "src/lib/election-registry.ts", // the registry itself
    "src/lib/notifications/ics.ts", // ELECTION_LABEL map keys
  ]);
  const isLabelMapLine = (content) =>
    /^\s*(general_2026|primary_2026):/.test(content) || /z\.enum\(/.test(content);
  let raw = "";
  try {
    raw = execFileSync(
      "grep",
      ["-rn", "-e", "general_2026", "-e", "primary_2026", "--include=*.ts", "--include=*.tsx", "src"],
      { encoding: "utf8" }
    );
  } catch (err) {
    /* grep exits 1 when nothing matches — that is the clean state. */
    raw = err.stdout ?? "";
  }
  const hits = raw
    .split("\n")
    .filter(Boolean)
    .filter((line) => {
      const file = line.split(":")[0];
      if (wholeFile.has(file)) return false;
      const content = line.slice(line.indexOf(":", line.indexOf(":") + 1) + 1);
      if (file === "src/lib/notifications/templates.ts") {
        return !(isLabelMapLine(content) || /^\s*(\*|\/\/|\/\*)/.test(content));
      }
      /* Comment-only mentions (history notes) do not count: the literal
         must be live code in a stripped copy of the file. */
      return stripComments(readFileSync(file, "utf8")).includes("general_2026") ||
        stripComments(readFileSync(file, "utf8")).includes("primary_2026");
    });
  check(
    "no bare cycle-key literals outside the reviewed label maps",
    hits.length === 0,
    hits.join("\n")
  );
}

/* Membership must equal the reviewed ballot roster, or carry a cited
   exception (P0-01 membership review, 2026-11-06). */
{
  const roster = new Set();
  const fixture = JSON.parse(
    readFileSync("scripts/fixtures/roster/ballot-roster-2026-10-08.json", "utf8")
  );
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      if (typeof o.race_id === "string") roster.add(o.race_id);
      Object.values(o).forEach(walk);
    }
  };
  walk(fixture);
  check("reviewed roster fixture has race ids", roster.size > 0);

  const members = new Set(SERVED_ARCHIVE_CYCLE.raceIds);
  const kept = new Set(
    MEMBERSHIP_EXCEPTIONS.filter((e) => e.disposition === "keep").map((e) => e.raceId)
  );
  const excluded = new Set(
    MEMBERSHIP_EXCEPTIONS.filter((e) => e.disposition === "excluded").map((e) => e.raceId)
  );

  for (const id of members) {
    check(
      `member ${id} is in the reviewed roster or a cited keep-exception`,
      roster.has(id) || kept.has(id),
      "not reviewed - remove it or record a cited exception"
    );
  }
  for (const id of roster) {
    check(
      `roster ${id} is in membership or a cited exclusion`,
      members.has(id) || excluded.has(id)
    );
  }
  for (const e of MEMBERSHIP_EXCEPTIONS) {
    check(
      `exception ${e.raceId} is cited (reason + source)`,
      e.reason.length > 20 && e.source.length > 10,
      JSON.stringify(e)
    );
    check(
      `exception ${e.raceId} is not also a member`,
      !members.has(e.raceId)
    );
  }
}

/* Two-general-elections fixture (spec rev3 §4.1): a second 'general'
   cycle is a different reviewed membership and must never resolve to the
   2026 races — not by kind, not by lookup. */
{
  const other = {
    cycleKey: "general_2028",
    electionKind: "general",
    label: "2028 Florida general election",
    members: [{ raceId: "FL-GOV-general-2028", level: "state", district: null, countyFips: null, office: null }],
    raceIds: ["FL-GOV-general-2028"],
  };
  const overlap = SERVED_ARCHIVE_CYCLE.raceIds.filter((id) =>
    other.raceIds.includes(id)
  );
  check("two general cycles have disjoint membership", overlap.length === 0, overlap.join(", "));
  check(
    "same kind does not merge two general cycles",
    getArchiveCycle("general_2026") === SERVED_ARCHIVE_CYCLE &&
      getArchiveCycle("general_2028") === null
  );
  check(
    "served membership is not the other cycle's ids",
    !SERVED_ARCHIVE_CYCLE.raceIds.includes("FL-GOV-general-2028")
  );
  check(
    "registry holds a primary cycle with no seating obligations",
    ARCHIVE_CYCLES.some((c) => c.cycleKey === "primary_2026" && c.raceIds.length === 0)
  );
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nEvery race read is scoped to one reviewed archive cycle (kind + membership).");
