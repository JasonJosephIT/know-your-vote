/* Orange County meetings adapter (week 1 item 5, dry-run): Legistar
   webapi.legistar.com/v1/occompt.

   Endpoints used: /bodies, /events (OData $filter on EventDate),
   /events/{id}/eventitems, /eventitems/{id}/votes. /persons is NOT used —
   it mixes staff, test and system accounts with members
   (docs/post-election/orange-sources.md §5) and is not a roster.

   Events map to the civic_event shape (spec §2.4): kind is
   public_meeting or hearing, plus jurisdiction_id, host_body,
   official_url, status, source_endpoint_id and the evidence block.
   Government-hosted only is an adapter rule: every event here comes from
   the Comptroller's own Legistar API.

   Votes caveat (orange-sources.md §1, observed 2026-11-12): GET
   /eventitems/49152/votes returned rows tagged VoteEventItemId 49277,
   and /eventitems/49152 itself 404s. Vote rolls are therefore keyed on
   the VoteEventItemId INSIDE each returned row, never on the URL id.
   The fixture test in verify-legistar-occompt.ts pins that exact case.

   Dry-run: this module writes nothing. The explicit write flag reaches
   the stub in writeNotImplemented() and throws. */

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  classifyRun,
  fetchJson,
  makeEvidence,
  writeNotImplemented,
  type EvidenceBlock,
  type RawResponse,
  type RunEnvelope,
} from "./statewide-evidence.ts";

export const PARSER_VERSION = "legistar-occompt@1";
export const SOURCE_ENDPOINT_ID = "ora-legistar-events";
export const JURISDICTION_ID = "fl-12095"; // Orange County (county FIPS 12095)

const API_BASE = "https://webapi.legistar.com/v1/occompt";

/* ---- request URLs ------------------------------------------------------ */

export function bodiesUrl(): string {
  return `${API_BASE}/bodies`;
}

export function eventsUrl(fromDate: string, toDate: string, top = 8): string {
  const filter = `EventDate ge datetime'${fromDate}' and EventDate lt datetime'${toDate}'`;
  return `${API_BASE}/events?$filter=${encodeURIComponent(filter)}&$orderby=EventDate&$top=${top}`;
}

export function eventItemsUrl(eventId: number): string {
  return `${API_BASE}/events/${eventId}/eventitems`;
}

/** The id here is the URL id only. Returned rows carry their own
 *  VoteEventItemId, which is what the roll call is keyed on. */
export function votesUrl(eventItemId: number): string {
  return `${API_BASE}/eventitems/${eventItemId}/votes`;
}

/* ---- typed output records (civic_event, spec §2.4) --------------------- */

export type CivicEventKind = "public_meeting" | "hearing";
export type CivicEventStatus = "scheduled" | "cancelled_per_source" | "changed_per_source";

export interface CivicEventRecord {
  /** text PK, assigned once: `ora-legistar:{EventId}` (spec §1 rule 1) */
  id: string;
  kind: CivicEventKind;
  jurisdiction_id: string;
  host_body: string;
  title: string;
  /** local wall-clock ISO from EventDate + EventTime; the source publishes
   *  America/New_York local time with no offset. */
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  agenda_url: string | null;
  /** the host's own page (EventInSiteURL) */
  official_url: string | null;
  status: CivicEventStatus;
  /** the API URL the event row was retrieved from */
  source: string;
  source_endpoint_id: string;
  official_office_id: string | null;
  verified_at: null;
  last_rechecked_at: null;
  evidence: EvidenceBlock;
}

export interface EventItemRecord {
  event_item_id: number;
  event_id: number;
  agenda_number: string | null;
  title: string | null;
  matter_file: string | null;
  action_name: string | null;
  passed: boolean | null;
  roll_call: boolean | null;
}

export interface VoteLine {
  person_id: number;
  person_name: string | null;
  value: string | null;
}

export interface VoteGroup {
  /** VoteEventItemId from the returned rows — the key. 49277 in the
   *  observed mismatch case, never the URL id. */
  event_item_id: number;
  /** the id the request URL named (49152 in that case), kept only so the
   *  mismatch stays visible in diagnostics */
  requested_event_item_id: number;
  votes: VoteLine[];
}

export interface VoteRollCallRecord extends VoteGroup {
  evidence: EvidenceBlock;
}

/* ---- parsing (raw Legistar JSON) --------------------------------------- */

interface LegistarEventRow {
  EventId: number;
  EventBodyId: number;
  EventBodyName: string | null;
  EventDate: string;
  EventTime: string | null;
  EventLocation: string | null;
  EventAgendaFile: string | null;
  EventInSiteURL: string | null;
  EventComment: string | null;
  EventAgendaStatusName: string | null;
}

interface LegistarEventItemRow {
  EventItemId: number;
  EventItemEventId: number;
  EventItemAgendaNumber: string | number | null;
  EventItemTitle: string | null;
  EventItemMatterFile: string | null;
  EventItemActionName: string | null;
  EventItemPassedFlag: boolean | null;
  EventItemRollCallFlag: boolean | null;
}

interface LegistarVoteRow {
  VoteId: number;
  VoteEventItemId: number;
  VotePersonId: number;
  VotePersonName: string | null;
  VoteValueName: string | null;
}

export function parseBodies(text: string): Array<{ BodyId: number; BodyName: string | null }> {
  const rows = JSON.parse(text) as Array<{ BodyId: number; BodyName: string | null }>;
  return rows.map((r) => ({ BodyId: r.BodyId, BodyName: r.BodyName ?? null }));
}

export function parseEvents(text: string): LegistarEventRow[] {
  return JSON.parse(text) as LegistarEventRow[];
}

export function parseEventItems(text: string): EventItemRecord[] {
  const rows = JSON.parse(text) as LegistarEventItemRow[];
  return rows.map((r) => ({
    event_item_id: r.EventItemId,
    event_id: r.EventItemEventId,
    agenda_number:
      r.EventItemAgendaNumber === null || r.EventItemAgendaNumber === undefined
        ? null
        : String(r.EventItemAgendaNumber),
    title: r.EventItemTitle ?? null,
    matter_file: r.EventItemMatterFile ?? null,
    action_name: r.EventItemActionName ?? null,
    passed: r.EventItemPassedFlag ?? null,
    roll_call: r.EventItemRollCallFlag ?? null,
  }));
}

/** Group vote rows by the VoteEventItemId carried INSIDE each row. The
 *  requested URL id is recorded beside it and never used as the key. */
export function parseVoteGroups(text: string, requestedEventItemId: number): VoteGroup[] {
  const rows = JSON.parse(text) as LegistarVoteRow[];
  const groups = new Map<number, VoteLine[]>();
  for (const r of rows) {
    const key = r.VoteEventItemId;
    const line: VoteLine = {
      person_id: r.VotePersonId,
      person_name: r.VotePersonName ?? null,
      value: r.VoteValueName ?? null,
    };
    const list = groups.get(key);
    if (list) list.push(line);
    else groups.set(key, [line]);
  }
  return [...groups.entries()].map(([eventItemId, votes]) => ({
    event_item_id: eventItemId,
    requested_event_item_id: requestedEventItemId,
    votes,
  }));
}

export function parseVotesWithEvidence(
  response: RawResponse,
  requestedEventItemId: number,
  runId: string
): VoteRollCallRecord[] {
  const evidence = makeEvidence({
    retrievedAt: response.retrievedAt,
    httpStatus: response.status,
    body: response.body,
    parserVersion: PARSER_VERSION,
    runId,
  });
  return parseVoteGroups(response.body, requestedEventItemId).map((g) => ({ ...g, evidence }));
}

/* ---- mapping to civic_event (spec §2.4) -------------------------------- */

export function eventKind(bodyName: string | null): CivicEventKind {
  return /public hearing/i.test(bodyName ?? "") ? "hearing" : "public_meeting";
}

export function eventStatus(row: {
  EventAgendaStatusName: string | null;
  EventComment: string | null;
}): CivicEventStatus {
  return /cancel/i.test(`${row.EventAgendaStatusName ?? ""} ${row.EventComment ?? ""}`)
    ? "cancelled_per_source"
    : "scheduled";
}

/** EventDate is a date ("2026-11-10T00:00:00") and EventTime a 12-hour
 *  clock string ("9:00 AM"). The source publishes local wall-clock time
 *  with no offset, so starts_at is naive local ISO. Unparseable or missing
 *  times fall back to midnight. */
export function startsAt(date: string, time: string | null): string {
  const day = date.slice(0, 10);
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((time ?? "").trim());
  if (!m) return `${day}T00:00:00`;
  let hours = Number(m[1]) % 12;
  if (/pm/i.test(m[3])) hours += 12;
  return `${day}T${String(hours).padStart(2, "0")}:${m[2]}:00`;
}

export function toCivicEvent(
  row: LegistarEventRow,
  sourceUrl: string,
  evidence: EvidenceBlock
): CivicEventRecord {
  return {
    id: `ora-legistar:${row.EventId}`,
    kind: eventKind(row.EventBodyName),
    jurisdiction_id: JURISDICTION_ID,
    host_body: row.EventBodyName ?? "",
    title: row.EventBodyName ?? `Event ${row.EventId}`,
    starts_at: startsAt(row.EventDate, row.EventTime),
    ends_at: null,
    location: row.EventLocation ?? null,
    agenda_url: row.EventAgendaFile ?? null,
    official_url: row.EventInSiteURL ?? null,
    status: eventStatus(row),
    source: sourceUrl,
    source_endpoint_id: SOURCE_ENDPOINT_ID,
    official_office_id: null,
    verified_at: null,
    last_rechecked_at: null,
    evidence,
  };
}

export function mapEvents(
  response: RawResponse,
  runId: string
): { events: CivicEventRecord[]; evidence: EvidenceBlock } {
  const evidence = makeEvidence({
    retrievedAt: response.retrievedAt,
    httpStatus: response.status,
    body: response.body,
    parserVersion: PARSER_VERSION,
    runId,
  });
  const rows = parseEvents(response.body);
  return { events: rows.map((r) => toCivicEvent(r, response.url, evidence)), evidence };
}

/* ---- dry-run entry points ---------------------------------------------- */

export interface LegistarRun extends RunEnvelope<CivicEventRecord> {
  event_items: EventItemRecord[];
  vote_rolls: VoteRollCallRecord[];
}

/** Dry-run over responses supplied by the caller (injectable for tests).
 *  Reads only. write=true reaches the unimplemented write stub — it
 *  throws, and nothing is ever written. */
export function runLegistar(args: {
  events: RawResponse;
  eventItems: RawResponse[];
  votes: Array<{ requestedEventItemId: number; response: RawResponse }>;
  runId: string;
  baselineMedian?: number | null;
  write?: boolean;
}): LegistarRun {
  if (args.write) writeNotImplemented(PARSER_VERSION);
  const fetchOk = args.events.status >= 200 && args.events.status < 300;
  const mapped = fetchOk ? mapEvents(args.events, args.runId) : { events: [] };
  return {
    parser_version: PARSER_VERSION,
    run_id: args.runId,
    item_count: mapped.events.length,
    empty: classifyRun({
      fetchOk,
      itemCount: mapped.events.length,
      baselineMedian: args.baselineMedian ?? null,
    }),
    records: mapped.events,
    event_items: args.eventItems.flatMap((r) => parseEventItems(r.body)),
    vote_rolls: args.votes.flatMap((v) =>
      parseVotesWithEvidence(v.response, v.requestedEventItemId, args.runId)
    ),
  };
}

export function writeLegistarRecords(): never {
  return writeNotImplemented(PARSER_VERSION);
}

/* ---- CLI: dry-run from recorded fixtures, nothing written -------------- */

export const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "legistar-occompt");

interface CaptureEntry {
  file: string;
  url: string;
  http_status: number;
  retrieved_at: string;
}

export function readFixture(name: string): RawResponse {
  let capture: CaptureEntry[] = [];
  try {
    const parsed = JSON.parse(readFileSync(join(FIXTURE_DIR, "_capture.json"), "utf8")) as
      | { entries: CaptureEntry[] }
      | CaptureEntry[];
    capture = Array.isArray(parsed) ? parsed : parsed.entries;
  } catch {
    capture = [];
  }
  const entry = capture.find((c) => c.file === name);
  const body = readFileSync(join(FIXTURE_DIR, name), "utf8");
  return {
    url: entry?.url ?? `fixture:${name}`,
    status: entry?.http_status ?? 200,
    body,
    retrievedAt: entry?.retrieved_at ?? "",
  };
}

export function loadFixtureRun(runId: string): Parameters<typeof runLegistar>[0] {
  const files = readdirSync(FIXTURE_DIR).filter(
    (f) => f.endsWith(".json") && f !== "_capture.json"
  );
  const eventsFile = files.find((f) => f.startsWith("events"));
  if (!eventsFile) throw new Error(`no events fixture in ${FIXTURE_DIR}`);
  return {
    events: readFixture(eventsFile),
    eventItems: files.filter((f) => f.startsWith("eventitems")).map(readFixture),
    votes: files
      .filter((f) => f.startsWith("votes"))
      .map((f) => ({
        requestedEventItemId: Number(/votes-(\d+)/.exec(f)?.[1] ?? 0),
        response: readFixture(f),
      })),
    runId,
  };
}

export async function loadLiveRun(runId: string): Promise<Parameters<typeof runLegistar>[0]> {
  const events = await fetchJson(eventsUrl("2026-11-01", "2026-11-20", 8));
  return { events, eventItems: [], votes: [], runId };
}

function main(): void {
  const argv = process.argv.slice(2);
  const write = argv.includes("--write");
  const runId = `legistar-${new Date().toISOString()}`;
  const args = argv.includes("--live") ? null : loadFixtureRun(runId);
  const finish = (run: LegistarRun) => {
    console.log(JSON.stringify(run, null, 2));
  };
  if (args) {
    finish(runLegistar({ ...args, write }));
    return;
  }
  void loadLiveRun(runId).then((live) => finish(runLegistar({ ...live, write })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
