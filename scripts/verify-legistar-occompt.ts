/* Week 1 item 5, adapter A (Orange meetings via Legistar) — offline checks
   from recorded fixtures only. No network.

   Pins the behaviors that would quietly corrupt the meetings pipeline:
   - vote rolls are keyed on the VoteEventItemId INSIDE each returned row,
     never the URL id (observed 2026-11-12: /eventitems/49152/votes
     returned rows tagged 49277) — the exact mismatch case is fixture-
     tested here;
   - events map to the civic_event shape (spec §2.4) with kind
     public_meeting / hearing;
   - /persons is never requested (it is not a roster, orange-sources.md §5);
   - every record carries the evidence block (retrieved_at, http_status,
     content_sha256, parser_version, run_id);
   - "fetched nothing" (failed fetch, or zero against a non-zero baseline)
     is distinguishable from "nothing there";
   - fixtures and output carry no personal contact data;
   - the write path is reached only by the explicit write flag and throws.

   Run: node scripts/verify-legistar-occompt.ts
   (also run by scripts/verify-all.mjs; see docs/ci.md) */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  bodiesUrl,
  eventItemsUrl,
  eventsUrl,
  loadFixtureRun,
  mapEvents,
  parseBodies,
  parseEventItems,
  parseVoteGroups,
  parseVotesWithEvidence,
  readFixture,
  runLegistar,
  startsAt,
  toCivicEvent,
  votesUrl,
  writeLegistarRecords,
  FIXTURE_DIR,
  PARSER_VERSION,
} from "./legistar-occompt.ts";
import { classifyRun, makeEvidence, sha256Hex } from "./statewide-evidence.ts";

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
function ok(name: string, cond: boolean, detail = ""): void {
  if (!cond) throw new Error(`${name}${detail ? `: ${detail}` : ""}`);
}

const CAPTURE = JSON.parse(readFileSync(join(FIXTURE_DIR, "_capture.json"), "utf8")) as {
  entries: Array<{ file: string; url: string; http_status: number; retrieved_at: string }>;
};
function captureOf(file: string) {
  const e = CAPTURE.entries.find((c) => c.file === file);
  if (!e) throw new Error(`no capture entry for ${file}`);
  return e;
}

const VOTES_FIXTURE = "votes-49152.json";
const MISMATCH_URL_ID = 49152;
const MISMATCH_ROW_ID = 49277;

await check("votes key on VoteEventItemId in the rows, never the URL id (49152 -> 49277)", () => {
  const text = readFileSync(join(FIXTURE_DIR, VOTES_FIXTURE), "utf8");
  const groups = parseVoteGroups(text, MISMATCH_URL_ID);
  eq("group count", groups.length, 1);
  eq("key is the row's VoteEventItemId", groups[0].event_item_id, MISMATCH_ROW_ID);
  ok("key differs from the URL id", groups[0].event_item_id !== MISMATCH_URL_ID);
  eq("URL id kept only as diagnostics", groups[0].requested_event_item_id, MISMATCH_URL_ID);
  eq("seven vote rows on the roll", groups[0].votes.length, 7);
  ok("no group is keyed on the URL id", groups.every((g) => g.event_item_id !== MISMATCH_URL_ID));
});

await check("parseVotesWithEvidence keeps the mismatch key and attaches evidence", () => {
  const response = readFixture(VOTES_FIXTURE);
  const records = parseVotesWithEvidence(response, MISMATCH_URL_ID, "test-run");
  eq("one roll", records.length, 1);
  eq("event_item_id", records[0].event_item_id, MISMATCH_ROW_ID);
  eq("run_id", records[0].evidence.run_id, "test-run");
  eq("http_status", records[0].evidence.http_status, 200);
  eq("content_sha256 is the fixture body hash", records[0].evidence.content_sha256, sha256Hex(response.body));
});

await check("events map to civic_event (spec 2.4)", () => {
  const response = readFixture("events.json");
  const { events } = mapEvents(response, "test-run");
  eq("two events in the window", events.length, 2);
  const bcc = events.find((e) => e.id === "ora-legistar:1804");
  if (!bcc) throw new Error("missing ora-legistar:1804");
  eq("kind public_meeting", bcc.kind, "public_meeting");
  eq("jurisdiction Orange County FIPS", bcc.jurisdiction_id, "fl-12095");
  eq("host_body", bcc.host_body, "Board of County Commissioners");
  eq("starts_at from EventDate + EventTime", bcc.starts_at, "2026-11-10T09:00:00");
  eq("status", bcc.status, "scheduled");
  eq("location", bcc.location, "County Commission Chambers");
  ok("agenda_url present", Boolean(bcc.agenda_url), "agenda_url");
  ok("official_url is the host's own page", /occompt\.legistar\.com\/MeetingDetail/.test(bcc.official_url ?? ""), bcc.official_url ?? "");
  eq("source_endpoint_id", bcc.source_endpoint_id, "ora-legistar-events");
  eq("official_office_id null for body-hosted events", bcc.official_office_id, null);
  eq("verified_at null in dry-run", bcc.verified_at, null);
  const tmac = events.find((e) => e.id === "ora-legistar:1806");
  if (!tmac) throw new Error("missing ora-legistar:1806");
  eq("evening time", tmac.starts_at, "2026-11-12T18:00:00");
});

await check("kind: Public Hearings body maps to hearing", () => {
  eq("hearing", toCivicEvent(
    {
      EventId: 1, EventBodyId: 293, EventBodyName: "Public Hearings",
      EventDate: "2026-11-05T00:00:00", EventTime: "2:00 PM",
      EventLocation: null, EventAgendaFile: null, EventInSiteURL: null,
      EventComment: null, EventAgendaStatusName: null,
    },
    "test",
    makeEvidence({ retrievedAt: "", httpStatus: 200, body: "", parserVersion: PARSER_VERSION, runId: "" })
  ).kind, "hearing");
  eq("startsAt parses PM", startsAt("2026-11-05T00:00:00", "2:00 PM"), "2026-11-05T14:00:00");
  eq("startsAt falls back on missing time", startsAt("2026-11-05T00:00:00", null), "2026-11-05T00:00:00");
});

await check("every record carries the evidence block", () => {
  const response = readFixture("events.json");
  const { events } = mapEvents(response, "evidence-run");
  const entry = captureOf("events.json");
  for (const e of events) {
    eq("retrieved_at", e.evidence.retrieved_at, entry.retrieved_at);
    eq("http_status", e.evidence.http_status, entry.http_status);
    eq("content_sha256", e.evidence.content_sha256, sha256Hex(response.body));
    eq("parser_version", e.evidence.parser_version, PARSER_VERSION);
    eq("run_id", e.evidence.run_id, "evidence-run");
  }
});

await check("event items parse to the typed record", () => {
  const items = parseEventItems(readFileSync(join(FIXTURE_DIR, "eventitems-1806.json"), "utf8"));
  eq("fifteen items on the 1806 agenda", items.length, 15);
  eq("first item id", items[0].event_item_id, 49119);
  eq("event id", items[0].event_id, 1806);
  eq("title", items[0].title, "Call to Order");
  eq("null matter_file stays null", items[0].matter_file, null);
});

await check("bodies parse; /persons is never part of any request URL", () => {
  const bodies = parseBodies(readFileSync(join(FIXTURE_DIR, "bodies.json"), "utf8"));
  eq("five bodies", bodies.length, 5);
  eq("BCC body 138", bodies[0].BodyId, 138);
  const urls = [
    bodiesUrl(),
    eventsUrl("2026-11-01", "2026-11-20"),
    eventItemsUrl(1804),
    votesUrl(MISMATCH_URL_ID),
  ];
  for (const u of urls) {
    ok("no /persons in URL", !u.includes("/persons"), u);
    ok("occompt API only", u.startsWith("https://webapi.legistar.com/v1/occompt"), u);
  }
  ok("events URL filters on EventDate", eventsUrl("2026-11-01", "2026-11-20").includes("EventDate"), "no EventDate filter");
});

await check("fetched nothing vs nothing there", () => {
  const emptyBody = "[]";
  const zeroNoBaseline = runLegistar({
    events: { url: "t", status: 200, body: emptyBody, retrievedAt: "" },
    eventItems: [], votes: [], runId: "r", baselineMedian: null,
  });
  eq("zero items, no non-zero baseline = nothing there", zeroNoBaseline.empty, "nothing_there");

  const zeroWithBaseline = runLegistar({
    events: { url: "t", status: 200, body: emptyBody, retrievedAt: "" },
    eventItems: [], votes: [], runId: "r", baselineMedian: 12,
  });
  eq("zero items vs non-zero baseline = fetched nothing", zeroWithBaseline.empty, "fetched_nothing");

  const failed = runLegistar({
    events: { url: "t", status: 500, body: "", retrievedAt: "" },
    eventItems: [], votes: [], runId: "r",
  });
  eq("failed fetch = fetched nothing", failed.empty, "fetched_nothing");
  eq("failed fetch yields no records", failed.item_count, 0);

  eq("classifyRun agrees", classifyRun({ fetchOk: true, itemCount: 0, baselineMedian: 3 }), "fetched_nothing");
  eq("non-empty is not_empty", classifyRun({ fetchOk: true, itemCount: 2, baselineMedian: 0 }), "not_empty");
});

await check("write path is unimplemented and only the write flag reaches it", () => {
  const args = loadFixtureRun("write-test");
  const dry = runLegistar(args);
  ok("dry-run produced records", dry.records.length > 0, "records");
  let threw = false;
  try {
    runLegistar({ ...args, write: true });
  } catch (e) {
    threw = true;
    ok("message names the unimplemented write path", /write path not implemented/.test((e as Error).message), (e as Error).message);
  }
  ok("write flag throws", threw);
  let stubThrew = false;
  try {
    writeLegistarRecords();
  } catch (e) {
    stubThrew = true;
    ok("stub message", /write path not implemented/.test((e as Error).message), (e as Error).message);
  }
  ok("writeLegistarRecords throws", stubThrew);
});

await check("fixtures and output carry no personal contact data", () => {
  const emailOrPhone = /[\w.+-]+@[\w-]+\.[\w.]+|\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
  const files = readdirSync(FIXTURE_DIR).filter((f) => f.endsWith(".json") && f !== "_capture.json");
  ok("fixtures exist", files.length >= 4, files.join(","));
  for (const f of files) {
    const text = readFileSync(join(FIXTURE_DIR, f), "utf8");
    ok(`no email/phone in fixture ${f}`, !emailOrPhone.test(text));
  }
  const run = runLegistar(loadFixtureRun("scan-run"));
  const out = JSON.stringify({ records: run.records, event_items: run.event_items });
  ok("no email/phone in event output", !emailOrPhone.test(out));
});

if (failures > 0) {
  console.error(`FAIL  legistar-occompt: ${failures} check(s) failed`);
  process.exit(1);
}
console.log("PASS  legistar-occompt: all checks passed");
