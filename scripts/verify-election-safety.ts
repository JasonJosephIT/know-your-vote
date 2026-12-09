/* T02: election-bound feature safety (P0-02, spec rev3 §4.2).

   Banner, reminder signup, key dates, ICS and the reminder cron act only
   in pre-election / election-window. Post-election (H19: until the
   contests are seated) and off-season keep them hidden or silently
   empty, subscribers are never touched, and a rehearsal cannot smuggle a
   send past the no-event gate.

   Behavior of the pure modules where possible, source checks where the
   code is a route or component. No server, no env, no database.

   Run: node scripts/verify-election-safety.ts */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildElectionCalendar } from "../src/lib/notifications/ics.ts";
import {
  dueReminders,
  dueRemindersByScope,
  isoDaysBefore,
  noUpcomingReason,
} from "../src/lib/notifications/schedule.ts";
import { isElectionSeason } from "../src/lib/election.ts";
import {
  REMINDER_OFFSETS,
} from "../src/lib/notifications/schedule.ts";
import type { ElectionEvent } from "../src/lib/notifications/election-events.ts";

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

function ev(eventDate: string, id: string): ElectionEvent {
  return {
    id,
    event_type: "election_day",
    election: "general_2026",
    county_fips: null,
    event_date: eventDate,
    rule: null,
    details_url: "https://example.org/official",
    verified_at: "2026-11-06T12:00:00.000Z",
  } as ElectionEvent;
}

/* ---- 1. ICS: historical cycle is a valid empty calendar ---------------- */
{
  const empty = buildElectionCalendar("general_2026", []);
  check(
    "empty calendar is a well-formed VCALENDAR",
    empty.startsWith("BEGIN:VCALENDAR") && empty.trimEnd().endsWith("END:VCALENDAR")
  );
  check("empty calendar holds no VEVENT", !empty.includes("BEGIN:VEVENT"), empty);

  const past = [ev("2026-11-03", "ev-a"), ev("2026-10-05", "ev-b")];
  const file = buildElectionCalendar("general_2026", past);
  check(
    "UIDs stay stable per event (never republished under new UIDs)",
    file.includes("UID:ev-a@knowyourvote") && file.includes("UID:ev-b@knowyourvote")
  );
  check(
    "SEQUENCE is carried on the same UID",
    /UID:ev-a@knowyourvote[\s\S]*?SEQUENCE:\d+/.test(file)
  );
}

/* ---- 2. reminders never schedule past election day --------------------- */
{
  /* Every REMINDER_OFFSETS rule lands on or before its event date, so for
     the 2026 general nothing can fire after Nov 3. */
  const generalDay = "2026-11-03";
  const rules = REMINDER_OFFSETS.map((r) => isoDaysBefore(generalDay, r.offset_days));
  check(
    "no reminder rule lands after election day",
    rules.every((d) => d <= generalDay),
    JSON.stringify(rules)
  );

  const events: ElectionEvent[] = [
    { ...ev("2026-10-05", "ev-reg"), event_type: "registration_deadline" },
    { ...ev(generalDay, "ev-day") },
  ];
  const after = dueReminders(events as ElectionEvent[], "2026-11-04");
  check("cron has nothing due the day after election day", after.length === 0);
  const longAfter = dueReminders(events as ElectionEvent[], "2027-03-01");
  check("cron has nothing due months later", longAfter.length === 0);
  check(
    "dueRemindersByScope is equally empty (no cohort expansion)",
    dueRemindersByScope(events as ElectionEvent[], "2027-03-01").length === 0
  );
}

/* ---- 3. source checks on the gated surfaces ---------------------------- */
{
  const banner = read("src/components/features/DeadlineBanner.tsx");
  check(
    "DeadlineBanner gates on the election mode",
    banner.includes("getElectionMode") && banner.includes("isElectionSeason") &&
      /if \(!isElectionSeason\(mode\.mode\)\) return null;/.test(banner)
  );
  check(
    "key-dates rail renders only inside the gated banner",
    read("src/components/features/KeyDatesRail.tsx").includes("export function KeyDatesRail") &&
      !read("src/app/(public)/page.tsx").includes("KeyDatesRail")
  );

  const home = read("src/app/(public)/page.tsx");
  check(
    "ReminderSignupCta is gated on the election season",
    /promoteReminders && electionSeason &&/.test(home)
  );

  const install = read("src/components/features/InstallCard.tsx");
  check(
    "InstallCard carries no election-reminder claim",
    !/remind|deadline reminder|email reminder/i.test(install),
    "generic install copy only outside the season"
  );

  const signup = read("src/app/api/voting-info/route.ts");
  check(
    "signup answers a stable out-of-season response",
    signup.includes('reason: "out-of-season"') && signup.includes("available: false")
  );
  /* Gate polarity (review F5): the 409 sits inside `if (!isElectionSeason(...))`
     — an inverted or dead gate fails this. */
  check(
    "signup gate is exactly 'not election season' (polarity)",
    /if \(!isElectionSeason\(season\.mode\)\)/.test(signup),
    "the 409 must be what the NOT-season branch returns"
  );
  check(
    "signup gate runs before any storage or send",
    signup.indexOf("out-of-season") < signup.indexOf("voting_info_subscription") &&
      signup.indexOf("out-of-season") < signup.indexOf("resend.emails.send") &&
      signup.indexOf("out-of-season") < signup.indexOf("markWelcomeSent(")
  );
  check(
    "signup gate is scoped to the resolved county (review F6)",
    /getElectionMode\(new Date\(\), \{\s*state: "FL",\s*countyFips: resolved\.countyFips \?\? null,\s*\}\)/.test(signup)
  );
  check(
    "subscribers are never deleted by the gate",
    !/DELETE|\.delete\(/.test(signup.replace(/\/\*[\s\S]*?\*\//g, " "))
  );
  check(
    "unsubscribe route is not season-gated",
    !read("src/app/api/voting-info/unsubscribe/route.ts").includes("isElectionSeason")
  );

  const calendar = read("src/app/api/calendar/[election]/route.ts");
  check(
    "historical cycles return a valid empty calendar",
    calendar.includes("hasUpcoming ? events : []") && calendar.includes("buildElectionCalendar")
  );
  check("unknown cycle still 404s", calendar.includes("Unknown election"));
  check("upstream failure is still 503", calendar.includes("status: 503"));

  const cron = read("src/app/api/cron/send-reminders/route.ts");
  const gate = cron.indexOf("NO-EVENT GATE");
  const rehearsal = cron.indexOf("rehearsalRequest(request)");
  check(
    "cron no-event gate runs before the rehearsal branch",
    gate !== -1 && rehearsal !== -1 && gate < rehearsal
  );
  /* Gate polarity (review F5): the zero-send is what `if (reason)` returns,
     with the reason coming from the pure seam. */
  check(
    "cron gate is exactly 'no upcoming reason' (polarity)",
    /const reason = noUpcomingReason\(events, today\);\s*if \(reason\)/.test(cron)
  );
  check(
    "zero-send carries a logged reason",
    cron.includes("send-reminders: zero-send") && /reason/.test(cron.slice(gate, gate + 900))
  );
  check(
    "cron authenticates before anything else",
    cron.indexOf("Unauthorized") < cron.indexOf("dueRemindersByScope(events")
  );

  /* The pure seams driven across their inputs — the behavioral truth
     behind the polarity greps above. */
  const future = [
    { ...ev("2026-12-01", "ev-future") } as ElectionEvent,
  ];
  check("isElectionSeason opens in pre-election", isElectionSeason("pre-election") === true);
  check("isElectionSeason opens in election-window", isElectionSeason("election-window") === true);
  check("isElectionSeason closes in post-election", isElectionSeason("post-election") === false);
  check("isElectionSeason closes in off-season", isElectionSeason("off-season") === false);
  check(
    "noUpcomingReason blocks when every date is past",
    noUpcomingReason([ev("2026-11-03", "ev-past")] as ElectionEvent[], "2027-03-01") !== null
  );
  check(
    "noUpcomingReason passes when a date is ahead",
    noUpcomingReason(future, "2026-11-06") === null
  );
  check(
    "noUpcomingReason passes on the event day itself",
    noUpcomingReason([ev("2026-11-03", "ev-today")] as ElectionEvent[], "2026-11-03") === null
  );
  check(
    "noUpcomingReason blocks on an empty calendar (fail-closed for sends)",
    noUpcomingReason([], "2026-11-06") !== null
  );
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
