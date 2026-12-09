/* City of Orlando permits adapter (week 1 item 5, dry-run): Socrata
   data.cityoforlando.net/resource/ryhf-m453.json.

   Privacy rules in force (founder 2026-11-12, orange-sources.md §3,
   spec §2.6): the request uses $select so only ten fields are ever
   fetched — permit_number, application_type, worktype, application_status,
   processed_date, issue_permit_date, estimated_cost, commissioner_district,
   neighborhood, plan_review_type (added by founder 2026-11-16 so
   'commercial' can match; it is a review category, not personal data). NO street address, parcel number, coordinates, owner,
   contractor or private-provider fields. Ingest drops every other field
   before any output, fixture or log, and verify-orlando-permits.ts
   asserts the drop.

   robots.txt on data.cityoforlando.net has Crawl-delay: 1; live fetches
   here are single bounded GETs and callers must space them by at least
   one second.

   Selection (decision 3: one fixed published rule): PERMIT_SELECTION_RULE
   below admits new build, demolition or commercial work at or above a
   fixed estimated-cost floor ($500,000, founder 2026-11-16). The rule id is stored on every record
   (spec §2.6 selection_rule).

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

export const PARSER_VERSION = "orlando-permits@1";
export const SOURCE_ENDPOINT_ID = "orl-socrata-permits";
export const JURISDICTION_ID = "fl-12095-orlando";
export const RESOURCE_URL = "https://data.cityoforlando.net/resource/ryhf-m453.json";

/* ---- the fixed published selection rule (decision 3) ------------------- */

export const PERMIT_SELECTION_RULE = {
  rule_id: "orlando-new-build-demo-commercial@2",
  description:
    "New build, demolition or commercial work with an estimated cost of $500,000 and up (founder decision, 2026-11-16).",
  /** Matched case-insensitively against application_type OR worktype OR
   *  plan_review_type (Orlando records commercial work in plan_review_type).
   *  Observed 2026-11-12 worktype vocabulary: "New", "Alteration". */
  categories: ["new", "demolition", "commercial"],
  /** estimated_cost must be at or above this floor (inclusive). */
  estimated_cost_floor: 500_000,
} as const;

/* ---- field policy: allowlist of ten, denylist named for tests --------- */

export const KEEP_FIELDS = [
  "permit_number",
  "application_type",
  "worktype",
  "application_status",
  "processed_date",
  "issue_permit_date",
  "estimated_cost",
  "commissioner_district",
  "neighborhood",
  "plan_review_type",
] as const;

export const DROPPED_FIELDS = [
  "permit_address",
  "location",
  "parcel_number",
  "geocoded_column",
  "property_owner_name",
  "parcel_owner_name",
  "contractor",
  "contractor_name",
  "contractor_address",
  "contractor_phone_number",
  "private_provider_qualifier_name",
] as const;

/** Any key that smells like personal or contact data is dropped even if
 *  it is not on the named list (spec §2.6 / ticket 07 acceptance). */
export const PERSONAL_KEY_PATTERN = /name|phone|email|contractor|owner|address|parcel|location|geo/i;

/* ---- typed output records (permit shape, spec §2.6 names) -------------- */

export interface PermitRecord {
  /** text PK: `{jurisdiction}:{permit_number}` (spec §2.6) */
  permit_id: string;
  jurisdiction_id: string;
  permit_number: string;
  application_type: string | null;
  worktype: string | null;
  application_status: string | null;
  /** YYYY-MM-DD from processed_date (spec §2.6 applied_on) */
  processed_date: string | null;
  /** YYYY-MM-DD from issue_permit_date (spec §2.6 issued_on) */
  issue_permit_date: string | null;
  estimated_cost: number | null;
  /** commissioner district (spec §2.6 district) */
  commissioner_district: string | null;
  neighborhood: string | null;
  /** review category as published (e.g. Commercial, Residential 1/2) */
  plan_review_type: string | null;
  /** id of the fixed published rule that admitted it */
  selection_rule: string;
  source_endpoint_id: string;
  verified_at: null;
  evidence: EvidenceBlock;
}

export interface PermitRun extends RunEnvelope<PermitRecord> {
  /** rows seen before the selection rule, for diagnostics */
  raw_row_count: number;
  rejected_by_rule: number;
}

/* ---- sanitation -------------------------------------------------------- */

/** Keep only the ten allowlisted fields. Everything else — every
 *  address, parcel, location, geocode, owner, contractor, phone or
 *  private-provider field — is dropped before any output, fixture or
 *  log. */
export function sanitizePermitRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of KEEP_FIELDS) {
    if (key in row) out[key] = row[key];
  }
  return out;
}

export function sanitizePermitRows(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return rows.map(sanitizePermitRow);
}

/* ---- parsing ------------------------------------------------------------ */

function asString(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function asDate(v: unknown): string | null {
  const s = asString(v);
  if (!s) return null;
  return s.slice(0, 10);
}

function asNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** The fixed rule: a category in application_type, worktype or
 *  plan_review_type, and estimated_cost at or above the floor. */
export function admitByRule(row: {
  application_type: string | null;
  worktype: string | null;
  plan_review_type?: string | null;
  estimated_cost: number | null;
}): boolean {
  const haystack = `${row.application_type ?? ""} ${row.worktype ?? ""} ${row.plan_review_type ?? ""}`.toLowerCase();
  const inCategory = PERMIT_SELECTION_RULE.categories.some((c) =>
    new RegExp(`(^|\\W)${c}(\\W|$)`, "i").test(haystack)
  );
  return inCategory && (row.estimated_cost ?? -Infinity) >= PERMIT_SELECTION_RULE.estimated_cost_floor;
}

export function toPermitRecord(
  row: Record<string, unknown>,
  evidence: EvidenceBlock
): PermitRecord | null {
  const clean = sanitizePermitRow(row);
  const permitNumber = asString(clean.permit_number);
  if (!permitNumber) return null;
  const parsed = {
    application_type: asString(clean.application_type),
    worktype: asString(clean.worktype),
    plan_review_type: asString(clean.plan_review_type),
    estimated_cost: asNumber(clean.estimated_cost),
  };
  if (!admitByRule(parsed)) return null;
  return {
    permit_id: `${JURISDICTION_ID}:${permitNumber}`,
    jurisdiction_id: JURISDICTION_ID,
    permit_number: permitNumber,
    application_type: parsed.application_type,
    worktype: parsed.worktype,
    application_status: asString(clean.application_status),
    processed_date: asDate(clean.processed_date),
    issue_permit_date: asDate(clean.issue_permit_date),
    estimated_cost: parsed.estimated_cost,
    commissioner_district: asString(clean.commissioner_district),
    neighborhood: asString(clean.neighborhood),
    plan_review_type: parsed.plan_review_type,
    selection_rule: PERMIT_SELECTION_RULE.rule_id,
    source_endpoint_id: SOURCE_ENDPOINT_ID,
    verified_at: null,
    evidence,
  };
}

/* ---- request URL (ten fields only) ------------------------------------ */

export function permitsUrl(limit = 5, minCost: number | null = null): string {
  const select = KEEP_FIELDS.join(",");
  const params = new URLSearchParams({ $select: select, $limit: String(limit) });
  params.set("$order", "processed_date DESC");
  if (minCost !== null) params.set("$where", `estimated_cost>=${minCost}`);
  return `${RESOURCE_URL}?${params.toString()}`;
}

/* ---- dry-run entry points ---------------------------------------------- */

export function runPermits(args: {
  response: RawResponse;
  runId: string;
  baselineMedian?: number | null;
  write?: boolean;
}): PermitRun {
  if (args.write) writeNotImplemented(PARSER_VERSION);
  const fetchOk = args.response.status >= 200 && args.response.status < 300;
  const evidence = makeEvidence({
    retrievedAt: args.response.retrievedAt,
    httpStatus: args.response.status,
    body: args.response.body,
    parserVersion: PARSER_VERSION,
    runId: args.runId,
  });
  const rawRows: Array<Record<string, unknown>> = fetchOk
    ? (JSON.parse(args.response.body) as Array<Record<string, unknown>>)
    : [];
  const records: PermitRecord[] = [];
  for (const row of rawRows) {
    const record = toPermitRecord(row, evidence);
    if (record) records.push(record);
  }
  return {
    parser_version: PARSER_VERSION,
    run_id: args.runId,
    item_count: records.length,
    /* "Fetched nothing" is about what the fetch returned, not about what
     *  the selection rule admitted (spec §2.3 criterion 7). */
    empty: classifyRun({
      fetchOk,
      itemCount: rawRows.length,
      baselineMedian: args.baselineMedian ?? null,
    }),
    records,
    raw_row_count: rawRows.length,
    rejected_by_rule: rawRows.length - records.length,
  };
}

export function writePermitRecords(): never {
  return writeNotImplemented(PARSER_VERSION);
}

/* ---- CLI: dry-run from recorded fixtures, nothing written -------------- */

export const FIXTURE_DIR = join(import.meta.dirname, "fixtures", "orlando-permits");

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

export function loadFixtureResponse(file = "permits-high-cost.json"): RawResponse {
  const files = readdirSync(FIXTURE_DIR).filter(
    (f) => f.endsWith(".json") && f !== "_capture.json"
  );
  const chosen = files.includes(file) ? file : files[0];
  if (!chosen) throw new Error(`no permit fixture in ${FIXTURE_DIR}`);
  return readFixture(chosen);
}

export async function loadLiveResponse(): Promise<RawResponse> {
  // Crawl-delay: 1 on robots.txt — single GET, callers space requests.
  return fetchJson(permitsUrl(5, PERMIT_SELECTION_RULE.estimated_cost_floor));
}

function main(): void {
  const argv = process.argv.slice(2);
  const write = argv.includes("--write");
  const runId = `orlando-permits-${new Date().toISOString()}`;
  const finish = (run: PermitRun) => console.log(JSON.stringify(run, null, 2));
  if (argv.includes("--live")) {
    void loadLiveResponse().then((response) => finish(runPermits({ response, runId, write })));
    return;
  }
  finish(runPermits({ response: loadFixtureResponse(), runId, write }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
