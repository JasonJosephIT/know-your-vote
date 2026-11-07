/* P0-03 suite: interim post-election home notice (spec rev3 §4.2 — note
   this is the P0-03/notice seam, not spec §10's T03 schema/RLS suite).

   The notice renders only in post-election mode, says nothing about who
   won, and its countdown copy follows spec rev3 §4.1 exactly: SCHEDULED
   with source, date and AS-OF, scoped to its jurisdiction; an elapsed
   schedule says "confirmation not yet verified"; actual evidence gets its
   own line with the jurisdiction named; missing schedule says so plainly.
   Ballot sections carry the archive label in that mode.

   Run: node scripts/verify-election-notice.ts */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  POST_ELECTION_NEXT,
  POST_ELECTION_RESULTS,
  POST_ELECTION_THANKS,
  archiveLabel,
  certificationAchievedLine,
  certificationCountdown,
  certificationUnknownLine,
  postElectionHeading,
} from "../src/lib/scope-copy.ts";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");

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

/* ---- 1. countdown copy (spec rev3 §4.1; review F3/F4) ------------------ */
{
  const cert = {
    date: "2026-11-17",
    status: "scheduled",
    sourceUrl: "https://floridaelectionwatch.gov/Timeline",
    retrievedAt: "2026-11-06T19:22:24.000Z",
  };
  /* as-of deliberately differs from retrievedAt (review F3's counter-probe):
     the line must show what day the countdown counts from. */
  const upcoming = certificationCountdown(cert, "2026-11-10", "Statewide and federal contests");
  check(
    "future schedule: scoped countdown with source, date AND as-of",
    !!upcoming &&
      upcoming.startsWith("Statewide and federal contests: scheduled certification in 7 days") &&
      upcoming.includes("Nov 17, 2026") &&
      upcoming.includes("(as of Nov 10, 2026)") &&
      upcoming.includes("floridaelectionwatch.gov/Timeline") &&
      upcoming.includes("read Nov 6, 2026"),
    upcoming ?? "(null)"
  );
  check(
    "as-of is not the read date (they are rendered separately)",
    !!upcoming && /as of Nov 10/.test(upcoming) && /read Nov 6/.test(upcoming),
    upcoming ?? ""
  );
  check(
    "the countdown never says certified or winner",
    !!upcoming && !/certified|winner|won/i.test(upcoming),
    upcoming ?? ""
  );

  const passed = certificationCountdown(cert, "2026-11-20", "Miami-Dade County contests");
  check(
    "elapsed schedule: scoped, says confirmation is not yet verified",
    !!passed &&
      passed.startsWith("Miami-Dade County contests: scheduled certification date passed; confirmation not yet verified") &&
      passed.includes("(as of Nov 20, 2026)") &&
      !/winner/i.test(passed),
    passed ?? "(null)"
  );

  /* Actual evidence is NOT countdown copy (review F4). */
  check(
    "actual evidence never appears in the countdown",
    certificationCountdown({ ...cert, status: "actual" }, "2026-11-18", "Statewide and federal contests") === null
  );
  const achieved = certificationAchievedLine({ ...cert, status: "actual" }, "Orange County contests");
  check(
    "actual evidence gets its own line, jurisdiction named",
    !!achieved &&
      achieved.startsWith("Orange County contests: certified on Nov 17, 2026") &&
      achieved.includes("Timeline"),
    achieved ?? "(null)"
  );
  check(
    "the achieved line never names a winner",
    !!achieved && !/winner|won/i.test(achieved),
    achieved ?? ""
  );

  check("no certification date, no countdown line", certificationCountdown(null, "2026-11-06", "Statewide and federal contests") === null);
  check(
    "no source, no invented one",
    !/Source:/.test(certificationCountdown({ date: "2026-11-17", status: "scheduled", sourceUrl: null, retrievedAt: null }, "2026-11-06", "Statewide and federal contests") ?? "")
  );
  check(
    "a missing schedule is said plainly, not guessed",
    certificationUnknownLine("Broward County contests") ===
      "Broward County contests: certification date not yet verified."
  );
}

/* ---- 2. copy tone and cycle naming (review F7) ------------------------ */
{
  const copy = [
    postElectionHeading("2026 Florida general election"),
    POST_ELECTION_THANKS,
    POST_ELECTION_RESULTS,
    POST_ELECTION_NEXT,
  ].join(" ");
  check("notice copy names no winner", !/winner|won |elected|defeated|victor/i.test(copy), copy);
  check("notice copy thanks the reader", POST_ELECTION_THANKS.includes("Thanks for using"));
  check("notice copy says results are coming with source and date", POST_ELECTION_RESULTS.includes("source") && POST_ELECTION_RESULTS.includes("certified"));
  check("notice copy points at what is next", POST_ELECTION_NEXT.includes("officials") && POST_ELECTION_NEXT.includes("This Week"));
  check(
    "heading names the cycle from the registry label",
    postElectionHeading("2026 Florida general election") === "The 2026 Florida general election is over."
  );
  check(
    "unknown cycle gets an honest heading",
    postElectionHeading(null) === "This election is over."
  );
  check(
    "archive tag carries the served cycle's label",
    archiveLabel("2026 Florida general election") === "Archive: 2026 Florida general election"
  );
}

/* ---- 3. render gating per mode ---------------------------------------- */
{
  const notice = read("src/components/features/PostElectionNotice.tsx");
  check(
    "PostElectionNotice renders only in post-election mode",
    /if \(mode\.mode !== "post-election"\) return null;/.test(notice)
  );
  check(
    "ArchiveLabel renders only in post-election mode",
    notice.split("export function ArchiveLabel")[1]?.includes('mode.mode !== "post-election"') ?? false
  );
  check(
    "notice renders one line per obligation (review F4)",
    notice.includes("mode.contexts.map") &&
      notice.includes("certificationCountdown(") &&
      notice.includes("certificationUnknownLine(")
  );
  check(
    "obligation lines key by identity, not by text (review R3)",
    /key=\{line\.key\}/.test(notice) &&
      /\$\{context\.cycleKey\}:\$\{context\.countyFips \?\? "state"\}:\$\{context\.raceId \?\? "-"\}/.test(notice)
  );
  check(
    "multi-cycle lines name their cycle (review R3)",
    notice.includes("multiCycle") && notice.includes("context.cycleKey)?.label ?? context.cycleKey")
  );
  check(
    "notice never renders itself outside a mode prop",
    notice.includes("mode: ModeContext") && !notice.includes("getElectionMode")
  );

  const home = read("src/app/(public)/page.tsx");
  check(
    "home no longer renders the interim notice: the P1-14 hub shell replaces it",
    !home.includes("<PostElectionNotice")
  );
  /* Historical-election labelling moved with the preserved ballot
     landing (P1-14): one label per rendered ballot section, both
     branches (review F8), on /ballot — not deleted with the move. */
  const landing = read("src/components/features/BallotLanding.tsx");
  check(
    "the ballot landing labels every rendered ballot section (both branches)",
    (landing.match(/<ArchiveLabel mode=\{electionMode\} \/>/g) ?? []).length >= 3
  );
  check(
    "pre-election home path is unchanged: notice and labels are mode-gated only",
    !/<PostElectionNotice|<ArchiveLabel/.test(
      home
        .replace(/<PostElectionNotice mode=\{electionMode\} \/>/g, "")
        .replace(/<ArchiveLabel mode=\{electionMode\} \/>/g, "")
    )
  );
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
