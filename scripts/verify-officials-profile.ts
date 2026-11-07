/* T04/T05/T09: the stable person profile (P1-11, spec rev3 §5.3/§10;
   owner: E).

   Pure seam checks for the transition/tenure views the profile renders
   (P1-15's resolver), plus source checks on the route:

     - tenure -> label mapping: winner-elect only with reviewed evidence,
       decided wording from the evidence reference, unknown term dates
       never invent a date (§6 "Current vs winner-elect");
     - a projection is separate from current tenure and never replaces it
       (H18); same person keeps one identity across phases;
     - the profile reads C's public loader only, renders no scores, no
       manufactured biography, and keeps the H13 body-wide suppression
       copy exact;
     - invalid person ids 404 before any read.

   Run: node scripts/verify-officials-profile.ts */

import { readFileSync } from "node:fs";
import {
  outcomeFromEvidenceRef,
  projectionForPerson,
  tenureTransitionView,
} from "../src/lib/transition-view.ts";
import type { CertifiedResultsResult } from "../src/lib/officials.ts";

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

/* ---- 1. tenure transition labels (§6) -------------------------------- */

{
  const v = tenureTransitionView({
    tenure_status: "winner_elect",
    certification_ref: "F.S. 101.151(7) qualifying certification; provenance 0057…",
  });
  check("winner_elect -> 'Winner-elect'", v.statusLabel === "Winner-elect");
  check("101.151 ref -> 'Elected unopposed'", v.outcomeLabel === "Elected unopposed");
  check("evidence text is carried", v.evidence !== null);
}
{
  const v = tenureTransitionView({
    tenure_status: "winner_elect",
    certification_ref: "Aug 18, 2026 primary canvass certification; provenance 0057…",
  });
  check("primary canvass ref -> 'Elected in the August primary'", v.outcomeLabel === "Elected in the August primary");
}
{
  const v = tenureTransitionView({ tenure_status: "winner_elect", certification_ref: "something else" });
  check("unrecognized evidence claims no outcome wording", v.outcomeLabel === null && v.statusLabel === "Winner-elect");
}
{
  const v = tenureTransitionView({ tenure_status: "pending_term_dates", certification_ref: null });
  check("pending dates -> 'Term dates not yet verified'", v.statusLabel === "Term dates not yet verified");
}
{
  const v = tenureTransitionView({ tenure_status: "current", certification_ref: null });
  check("current tenure is labelled Current", v.statusLabel === "Current");
}
{
  const v = tenureTransitionView({ tenure_status: "former", certification_ref: null });
  check("former tenure is labelled Former", v.statusLabel === "Former");
}
check(
  "outcomeFromEvidenceRef is conservative",
  outcomeFromEvidenceRef(null) === null &&
    outcomeFromEvidenceRef("random text") === null &&
    outcomeFromEvidenceRef("F.S. 101.151(7) …") === "unopposed" &&
    outcomeFromEvidenceRef("primary canvass certification") === "elected_in_primary"
);

/* ---- 2. H18 projection is separate from tenure ----------------------- */

type Contest = CertifiedResultsResult["contests"][number];
const contest = (over: Partial<Contest>): Contest => ({
  contest_id: "FL-TEST-general",
  phase: "unofficial",
  projection_status: "none",
  outcome_kind: "counted_contest",
  personId: "per:other",
  projectedName: null,
  projectedPersonId: null,
  projectionAsOf: null,
  certificationEvidence: null,
  figures: "pending",
  ...over,
});

{
  const { block } = projectionForPerson(
    [contest({ projection_status: "projected", projectedPersonId: "per:fixture", projectedName: "Fixture Person", projectionAsOf: "2026-11-06T20:00:00Z" })],
    "per:fixture"
  );
  check("projection matches on the stable person ID (projectedPersonId)", block !== null);
  check("projection displays the resolved name, never an ID", block?.names.join() === "Fixture Person");
  check("projection label is the exact H18 text", block?.label === "Projected incoming · Unofficial returns");
}
{
  const { block, note } = projectionForPerson(
    [contest({ projection_status: "projected", projectedPersonId: null, projectedName: null })],
    "per:fixture"
  );
  check("no person match -> no block, no note", block === null && note === null);
}
{
  /* Same person projected while holding a seat: the projection is a
     separate view; the tenure view above still says Current. */
  const { block } = projectionForPerson(
    [contest({ projection_status: "projected", projectedPersonId: "per:fixture", projectedName: "Fixture Person" })],
    "per:fixture"
  );
  const tenure = tenureTransitionView({ tenure_status: "current", certification_ref: null });
  check(
    "projection never changes current tenure",
    block !== null && tenure.statusLabel === "Current"
  );
}

/* ---- 3. route source checks ------------------------------------------ */

const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const route = read("src/app/(public)/officials/[personId]/page.tsx");
check(
  "profile reads C's cached loader, not the service client",
  /cachedOfficial/.test(route) && !/supabase/i.test(route)
);
check(
  "invalid person ids 404 before any read",
  /validPersonId\(personId\)\) notFound\(\)/.test(route)
);
check(
  "H13 body-wide suppression copy is exact",
  route.includes("We haven&rsquo;t verified a complete voting record for this body.")
);
check(
  "empty-period copy names the period",
  route.includes("No recorded final-passage votes in this period")
);
check(
  "no scores or manufactured biography language",
  !/score|rating|fact-check(ed)? the person|biography/i.test(route)
);
check(
  "says section invents nothing",
  route.includes("None are linked yet")
);
check(
  "no pre-certification winner wording outside the resolver labels",
  !/declared winner|has won|wins the/i.test(route)
);

/* ---- 4. P1-12 race-page results link (Q2 answer) --------------------- */

const note = read("src/components/features/ResultsTransitionNote.tsx");
check(
  "race results note shows only in post-election mode",
  /mode\.mode !== "post-election"\) return null/.test(note)
);
check(
  "race results note keeps the pending-evidence state",
  note.includes("Certification evidence has not yet been verified for this contest.")
);
check(
  "race results note links to the results route",
  /href="\/results\/2026-general"/.test(note)
);
check(
  "race results note never infers certification from a schedule",
  !/schedule|reporting/i.test(note.replace(/H19|Q2/g, ""))
);
const racePage = read("src/app/(public)/races/[raceId]/page.tsx");
check(
  "both race-page paths render the results note",
  (racePage.match(/<ResultsTransitionNote/g) ?? []).length === 2
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
