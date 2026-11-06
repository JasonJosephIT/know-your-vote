/* T03: interim post-election home notice (P0-03, spec rev3 §4.2).

   The notice renders only in post-election mode, says nothing about who
   won, and its countdown copy follows spec rev3 §4.1 exactly: SCHEDULED
   with source and as-of date, "confirmation not yet verified" once the
   date passes, never "certified" or "winner-elect" from a schedule.
   Ballot sections carry the archive label in that mode.

   Run: node scripts/verify-election-notice.ts */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  POST_ELECTION_ARCHIVE_LABEL,
  POST_ELECTION_HEADING,
  POST_ELECTION_NEXT,
  POST_ELECTION_RESULTS,
  POST_ELECTION_THANKS,
  certificationCountdown,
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

/* ---- 1. countdown copy (spec rev3 §4.1) -------------------------------- */
{
  const cert = {
    date: "2026-11-17",
    status: "scheduled",
    sourceUrl: "https://floridaelectionwatch.gov/Timeline",
    retrievedAt: "2026-11-06T19:22:24.000Z",
  };
  const upcoming = certificationCountdown(cert, "2026-11-06");
  check(
    "future schedule reads as a countdown with source and as-of date",
    !!upcoming &&
      upcoming.includes("Scheduled certification in 11 days") &&
      upcoming.includes("Nov 17, 2026") &&
      upcoming.includes("floridaelectionwatch.gov/Timeline") &&
      upcoming.includes("Nov 6, 2026"),
    upcoming ?? "(null)"
  );
  check(
    "the countdown never says certified or winner",
    !!upcoming && !/certified|winner|won/i.test(upcoming),
    upcoming ?? ""
  );

  const passed = certificationCountdown(cert, "2026-11-20");
  check(
    "an elapsed schedule says confirmation is not yet verified",
    !!passed &&
      passed.includes("Scheduled certification date passed; confirmation not yet verified") &&
      !/winner/i.test(passed),
    passed ?? "(null)"
  );

  const actual = certificationCountdown(
    { ...cert, status: "actual" },
    "2026-11-18"
  );
  check(
    "actual evidence may state certification with its source",
    !!actual && actual.includes("The state certified the results on Nov 17, 2026") && actual.includes("Timeline"),
    actual ?? "(null)"
  );

  check("no certification date, no countdown line", certificationCountdown(null, "2026-11-06") === null);
  check(
    "no source, no invented one",
    !/Source:/.test(certificationCountdown({ date: "2026-11-17", status: "scheduled", sourceUrl: null, retrievedAt: null }, "2026-11-06") ?? "")
  );
}

/* ---- 2. copy tone: no winner claim ------------------------------------ */
{
  const copy = [
    POST_ELECTION_HEADING,
    POST_ELECTION_THANKS,
    POST_ELECTION_RESULTS,
    POST_ELECTION_NEXT,
    POST_ELECTION_ARCHIVE_LABEL,
  ].join(" ");
  check("notice copy names no winner", !/winner|won |elected|defeated|victor/i.test(copy), copy);
  check("notice copy thanks the reader", POST_ELECTION_THANKS.includes("Thanks for using"));
  check("notice copy says results are coming with source and date", POST_ELECTION_RESULTS.includes("source") && POST_ELECTION_RESULTS.includes("certified"));
  check("notice copy points at what is next", POST_ELECTION_NEXT.includes("officials") && POST_ELECTION_NEXT.includes("This Week"));
  check("archive label names the 2026 general", /archive: 2026 general/i.test(POST_ELECTION_ARCHIVE_LABEL));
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
    "notice never renders itself outside a mode prop",
    notice.includes("mode: ModeContext") && !notice.includes("getElectionMode")
  );

  const home = read("src/app/(public)/page.tsx");
  check(
    "home renders the notice at the top, ballot content below",
    home.indexOf("<PostElectionNotice") < home.indexOf("<BallotAtAGlance")
  );
  check(
    "home labels the ballot sections in that mode",
    (home.match(/<ArchiveLabel mode=\{electionMode\} \/>/g) ?? []).length >= 2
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
