/* T10: certified-results and transition policy (P1-15, spec rev3 §9/§9.1/§10;
   packet H). Owner: H.

   Drives the pure resolver in src/lib/transition-view.ts — no server, no
   clock, no database. What it pins:

     - H16: figures only for a counted contest with a contest-specific
       certification instrument; reporting flags, schedules or a claimed
       winner never open the gate;
     - the orchestrator's wording rule: unopposed / primary-decided seats
       are never labelled "certified" without a certification source;
     - H18: projections render as a names-only block with the exact
       "Projected incoming · Unofficial returns" label and carry no
       numeric fields at all; a projection without a name says
       "Projection unavailable"; a retraction removes the block;
     - H19: the countdown is a countdown — elapsed schedules say
       "confirmation not yet verified" and never advance a phase;
     - the evidence matrix counts partial certified coverage explicitly;
     - source checks: the route reads the public seams only, imports no
       prototype, and its slug map is closed.

   Run: node scripts/verify-officials-transitions.ts */

import { readFileSync } from "node:fs";
import {
  certificationCountdown,
  evidenceMatrix,
  transitionViewRow,
} from "../src/lib/transition-view.ts";
import type { CertifiedResultsResult } from "../src/lib/officials.ts";
import type { TransitionEntry } from "../src/lib/election-registry.ts";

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

type Contest = CertifiedResultsResult["contests"][number];
const contest = (over: Partial<Contest>): Contest => ({
  contest_id: "FL-TEST-general",
  phase: "unofficial",
  projection_status: "none",
  outcome_kind: "counted_contest",
  personId: "per:fixture",
  projectedName: null,
  projectedPersonId: null,
  projectionAsOf: null,
  certificationEvidence: null,
  figures: "pending",
  ...over,
});

/* ---- 1. decided-without-numbers (§9 / orchestrator wording) ----------- */

{
  const row = transitionViewRow(contest({ outcome_kind: "unopposed", phase: "certified_winner_elect", certificationEvidence: "F.S. 101.151(7) qualifying certification", figures: "no_figures" }));
  check("unopposed: winner-elect label", row.statusLabel === "Winner-elect");
  check("unopposed: 'Elected unopposed' wording", row.outcomeLabel === "Elected unopposed");
  check("unopposed: never labelled certified", !JSON.stringify(row).toLowerCase().includes("certified"));
  check("unopposed: figures hidden even with an evidence ref", row.figures === "hidden" && !row.showFigures);
  check("unopposed: evidence text is carried", row.evidence === "F.S. 101.151(7) qualifying certification");
}
{
  const row = transitionViewRow(contest({ outcome_kind: "elected_in_primary", phase: "certified_winner_elect", certificationEvidence: "Aug 18, 2026 primary canvass certification", figures: "no_figures" }));
  check("primary-decided: winner-elect label", row.statusLabel === "Winner-elect");
  check("primary-decided: 'Elected in the August primary'", row.outcomeLabel === "Elected in the August primary");
  check("primary-decided: never labelled certified", !JSON.stringify(row).toLowerCase().includes("certified"));
  check("primary-decided: figures hidden", row.figures === "hidden" && !row.showFigures);
}

/* ---- 2. H16 certificate gate for counted contests --------------------- */

{
  const certifiedRow = transitionViewRow(contest({ phase: "certified_winner_elect", certificationEvidence: "DOS certificate for contest X, version 3" }));
  check("counted + certificate: 'Certified winner-elect'", certifiedRow.statusLabel === "Certified winner-elect");
  check("counted + certificate: figures allowed", certifiedRow.showFigures && certifiedRow.figures === "certificate_backed");
}
{
  const noEvidence = transitionViewRow(contest({ phase: "certified_winner_elect" }));
  check(
    "counted phase without a certificate stays 'Not yet certified' (H16)",
    noEvidence.statusLabel === "Not yet certified" && !noEvidence.showFigures
  );
}
{
  const tookOffice = transitionViewRow(contest({ phase: "took_office", certificationEvidence: "cert-1" }));
  check("took office label with evidence", tookOffice.statusLabel === "Took office" && tookOffice.showFigures);
}
{
  const pending = transitionViewRow(contest({ phase: "pending" }));
  check("pending counted contest is 'Not yet certified'", pending.statusLabel === "Not yet certified" && !pending.showFigures);
}

/* ---- 3. H18 projections are names-only ------------------------------- */

{
  const projected = transitionViewRow(contest({ projection_status: "projected", projectedName: "Fixture Person", projectionAsOf: "2026-11-06T20:00:00Z" }));
  check("projection block exists", projected.projection !== null);
  check(
    "exact H18 label",
    projected.projection?.label === "Projected incoming · Unofficial returns"
  );
  check("projection carries the name and as-of", projected.projection?.names.join() === "Fixture Person" && projected.projection?.asOf === "2026-11-06T20:00:00Z");
  const keys = JSON.stringify(projected.projection);
  check(
    "no numeric outcome fields anywhere in the projection block",
    !/"(votes|percent|percentage|margin|reporting|rank|total)/i.test(keys)
  );
  check("a projection never flips the status to a winner label", projected.statusLabel === "Not yet certified");
}
{
  const orphan = transitionViewRow(contest({ projection_status: "projected", projectedName: null }));
  check("projection without a name says 'Projection unavailable'", orphan.projectionNote === "Projection unavailable" && orphan.projection === null);
}
{
  const retracted = transitionViewRow(contest({ projection_status: "retracted", projectedName: "Fixture Person" }));
  check("a retraction removes the projection block", retracted.projection === null && retracted.projectionNote !== null);
}

/* ---- 4. H19 countdown is a countdown --------------------------------- */

const entry = (over: Partial<TransitionEntry>): TransitionEntry => ({
  cycleKey: "general_2026",
  state: "FL",
  countyFips: null,
  raceId: null,
  scheduledCertification: null,
  scheduledTakeOffice: null,
  actualCertification: null,
  actualTakeOffice: null,
  ...over,
});
{
  const c = certificationCountdown(
    entry({
      scheduledCertification: {
        date: "2026-11-17",
        status: "scheduled",
        sourceUrl: "https://floridaelectionwatch.gov/Timeline",
        retrievedAt: "2026-11-06T19:22:24Z",
        verifiedAt: "2026-11-06T19:22:24Z",
      },
    }),
    new Date("2026-11-06T12:00:00Z")
  );
  check("scheduled countdown copy", c.kind === "scheduled" && c.copy === "Scheduled certification in 2026-11-17");
  check("scheduled countdown carries source and as-of", c.kind === "scheduled" && c.sourceUrl !== null && c.asOf === "2026-11-06T19:22:24Z");
}
{
  const c = certificationCountdown(
    entry({
      scheduledCertification: {
        date: "2026-11-17",
        status: "scheduled",
        sourceUrl: "https://floridaelectionwatch.gov/Timeline",
        retrievedAt: "2026-11-06T19:22:24Z",
        verifiedAt: "2026-11-06T19:22:24Z",
      },
    }),
    new Date("2026-11-18T12:00:00Z")
  );
  check(
    "elapsed schedule never says certified",
    c.kind === "elapsed" &&
      c.copy === "Scheduled certification date passed; confirmation not yet verified."
  );
}
{
  const c = certificationCountdown(entry({ note: "County schedule not yet verified." }), new Date("2026-11-06T12:00:00Z"));
  check("no schedule -> the registry note, no promise", c.kind === "none" && c.copy === "County schedule not yet verified.");
}

/* ---- 5. evidence matrix counts partial coverage ---------------------- */

{
  const rows = [
    transitionViewRow(contest({ contest_id: "A", outcome_kind: "unopposed", certificationEvidence: "statute", phase: "certified_winner_elect" })),
    transitionViewRow(contest({ contest_id: "B", phase: "certified_winner_elect", certificationEvidence: "cert-B" })),
    transitionViewRow(contest({ contest_id: "C", phase: "unofficial" })),
    transitionViewRow(contest({ contest_id: "D", phase: "unofficial" })),
    transitionViewRow(contest({ contest_id: "E", projection_status: "projected", projectedName: "Fixture Person" })),
  ];
  const m = evidenceMatrix(rows);
  check("matrix: decided without figures counted", m.decidedWithoutFigures === 1);
  check("matrix: counted total excludes decided", m.countedTotal === 4);
  check("matrix: certified counted is explicit", m.certifiedCounted === 1);
  check("matrix: pending is the honest remainder", m.pendingCounted === 3);
  check("matrix: projections counted", m.projected === 1);
}

/* ---- 6. source checks ------------------------------------------------ */

const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const route = read("src/app/(public)/results/[election]/page.tsx");
check(
  "route reads the public seams only",
  /from "@\/lib\/officials"/.test(route) && !/supabase/i.test(route)
);
check(
  "route never renders vote/percent placeholders",
  !/percent|vote count|votes:/i.test(route)
);
check(
  "route does not import the unpublished local results prototype",
  !/worker-5|unofficial-results|results-prototype/i.test(route)
);
check(
  "unknown results slugs 404 (closed slug map)",
  /if \(!cycleKey\) notFound\(\)/.test(route)
);
check(
  "the decided section uses membership exceptions, not a guessed list",
  /MEMBERSHIP_EXCEPTIONS/.test(route)
);
check(
  "countdown copy comes from the resolver, not inline strings",
  /certificationCountdown/.test(route)
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
