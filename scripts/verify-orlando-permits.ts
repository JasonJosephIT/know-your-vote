/* Week 1 item 5, adapter B (Orlando permits via Socrata) — offline checks
   from recorded fixtures only. No network.

   Pins the privacy rules (founder 2026-11-12, orange-sources.md §3,
   spec §2.6) and the selection rule:
   - permit_address, location, parcel_number, geocoded_column,
     property_owner_name, parcel_owner_name, contractor*, private-provider
     and any other personal or contact field never appear in fixtures or
     output — proven here on the committed fixtures, on a synthetic row
     stuffed with forbidden fields and sentinels, and on adapter output;
   - the request $select carries exactly the ten allowlisted fields
     (nine + plan_review_type, founder 2026-11-16);
   - the fixed published selection rule (new build / demolition /
     commercial, matched on application_type, worktype or plan_review_type,
     at or above the $500,000 floor, founder 2026-11-16) admits and rejects as named, and its
     rule id rides on every record;
   - every record carries the evidence block;
   - "fetched nothing" vs "nothing there" is distinguishable;
   - the write path is reached only by the explicit write flag and throws.

   Run: node scripts/verify-orlando-permits.ts
   (also run by scripts/verify-all.mjs; see docs/ci.md) */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  admitByRule,
  loadFixtureResponse,
  permitsUrl,
  runPermits,
  sanitizePermitRow,
  sanitizePermitRows,
  toPermitRecord,
  writePermitRecords,
  DROPPED_FIELDS,
  FIXTURE_DIR,
  KEEP_FIELDS,
  PERMIT_SELECTION_RULE,
  PERSONAL_KEY_PATTERN,
  PARSER_VERSION,
} from "./orlando-permits.ts";
import { makeEvidence, sha256Hex } from "./statewide-evidence.ts";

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

const SENTINEL = "SENTINEL-PII-DO-NOT-LEAK";

/** Build a raw row as a hostile upstream would: ten allowed fields plus
 *  every named forbidden field and a couple of unnamed contact fields. */
function hostileRow(): Record<string, unknown> {
  const row: Record<string, unknown> = {
    permit_number: "TEST-1",
    application_type: "Building Permit",
    worktype: "New",
    application_status: "Open",
    processed_date: "2026-01-02T00:00:00.000",
    issue_permit_date: "2026-02-03T00:00:00.000",
    estimated_cost: "750000",
    commissioner_district: "2",
    neighborhood: "Test Park",
    plan_review_type: "Commercial",
  };
  for (const f of DROPPED_FIELDS) row[f] = `${SENTINEL}-${f}`;
  row.contact_email = `${SENTINEL}-email`;
  row.owner_cell = `${SENTINEL}-cell`;
  row.secret_misc = `${SENTINEL}-misc`;
  return row;
}

await check("committed fixtures never contain forbidden fields or contact data", () => {
  const files = readdirSync(FIXTURE_DIR).filter((f) => f.endsWith(".json") && f !== "_capture.json");
  ok("fixtures exist", files.length >= 2, files.join(","));
  const emailOrPhone = /[\w.+-]+@[\w-]+\.[\w.]+|\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
  for (const f of files) {
    const text = readFileSync(join(FIXTURE_DIR, f), "utf8");
    const rows = JSON.parse(text) as Array<Record<string, unknown>>;
    for (const row of rows) {
      for (const key of Object.keys(row)) {
        ok(`fixture ${f}: no key matching personal pattern (${key})`, !PERSONAL_KEY_PATTERN.test(key));
        ok(`fixture ${f}: key ${key} not in DROPPED_FIELDS`, !(DROPPED_FIELDS as readonly string[]).includes(key));
        ok(`fixture ${f}: key ${key} is allowlisted`, (KEEP_FIELDS as readonly string[]).includes(key));
      }
    }
    ok(`fixture ${f}: no email/phone text`, !emailOrPhone.test(text));
    ok(`fixture ${f}: no sentinel`, !text.includes(SENTINEL));
  }
});

await check("sanitizer drops every forbidden field before any output", () => {
  const clean = sanitizePermitRow(hostileRow());
  const keys = Object.keys(clean);
  eq("only allowlisted keys survive", keys, [...KEEP_FIELDS].filter((k) => k in hostileRow()));
  const text = JSON.stringify(clean);
  ok("no sentinel value survives", !text.includes(SENTINEL), text);
  for (const f of DROPPED_FIELDS) {
    ok(`dropped field name ${f} not in output`, !text.includes(f), text);
    ok(`dropped field ${f} not a key`, !(f in clean));
  }
  ok("unknown contact field dropped", !("contact_email" in clean));
  ok("unknown owner field dropped", !("owner_cell" in clean));
  ok("unknown misc field dropped", !("secret_misc" in clean));
});

await check("records built from a hostile row carry no forbidden fields", () => {
  const evidence = makeEvidence({
    retrievedAt: "2026-01-01T00:00:00Z", httpStatus: 200,
    body: "[]", parserVersion: PARSER_VERSION, runId: "test",
  });
  const record = toPermitRecord(hostileRow(), evidence);
  if (!record) throw new Error("hostile row should admit under the rule");
  const text = JSON.stringify(record);
  ok("no sentinel in record", !text.includes(SENTINEL), text);
  for (const f of DROPPED_FIELDS) ok(`no ${f} in record`, !text.includes(f), text);
  const allowed = new Set([
    ...KEEP_FIELDS, "permit_id", "jurisdiction_id", "selection_rule",
    "source_endpoint_id", "verified_at", "evidence",
  ]);
  for (const key of Object.keys(record)) ok(`record key ${key} is expected`, allowed.has(key), key);
});

await check("adapter output over the fixtures has only allowed fields", () => {
  const run = runPermits({ response: loadFixtureResponse("permits-high-cost.json"), runId: "scan" });
  ok("records produced", run.records.length > 0, "records");
  const text = JSON.stringify(run.records);
  ok("no sentinel in output", !text.includes(SENTINEL));
  for (const f of DROPPED_FIELDS) ok(`no ${f} in output`, !text.includes(f));
  for (const record of run.records) {
    for (const key of Object.keys(record)) {
      ok(`output key ${key} not personal`, !PERSONAL_KEY_PATTERN.test(key), key);
    }
  }
});

await check("request $select fetches exactly the ten allowlisted fields", () => {
  const url = permitsUrl(5);
  ok("socrata resource", url.startsWith("https://data.cityoforlando.net/resource/ryhf-m453.json"), url);
  const select = new URL(url).searchParams.get("$select") ?? "";
  eq("select list", select, KEEP_FIELDS.join(","));
  for (const f of DROPPED_FIELDS) ok(`no ${f} in $select`, !select.includes(f), select);
});

await check("selection rule admits new build / demolition / commercial at or above the floor", () => {
  const base = { application_type: "Building Permit", worktype: "New", plan_review_type: "Residential 1/2", estimated_cost: 600_000 };
  eq("rule id is v2", PERMIT_SELECTION_RULE.rule_id, "orlando-new-build-demo-commercial@2");
  eq("floor is $500,000", PERMIT_SELECTION_RULE.estimated_cost_floor, 500_000);
  ok("new above floor", admitByRule(base));
  ok("demolition", admitByRule({ ...base, worktype: "Demolition" }));
  ok("commercial in worktype", admitByRule({ ...base, worktype: "Commercial" }));
  ok("commercial in application_type", admitByRule({ ...base, application_type: "Commercial Permit", worktype: "Fit-out" }));
  ok("commercial in plan_review_type", admitByRule({ ...base, worktype: "Alteration", plan_review_type: "Commercial" }));
  ok("residential alteration rejected", !admitByRule({ ...base, worktype: "Alteration" }));
  ok("engineering rejected", !admitByRule({ ...base, application_type: "Engineering", worktype: " " }));
  ok("exactly $500,000 is admitted (inclusive)", admitByRule({ ...base, estimated_cost: 500_000 }));
  ok("$499,999 rejected", !admitByRule({ ...base, estimated_cost: 499_999 }));
  ok("old $100,000+ band rejected", !admitByRule({ ...base, estimated_cost: 200_000 }));
  ok("renewal does not match new", !admitByRule({ ...base, worktype: "Renewal" }));

  const run = runPermits({ response: loadFixtureResponse("permits-high-cost.json"), runId: "rule" });
  eq("all five high-cost rows admitted (all plan_review_type Commercial)", run.item_count, 5);
  eq("none rejected by rule", run.rejected_by_rule, 0);
  for (const record of run.records) {
    eq("rule id on every record", record.selection_rule, PERMIT_SELECTION_RULE.rule_id);
  }
  const altered = run.records.find((r) => r.permit_number === "BLD2025-14133");
  ok("the $500M commercial Alteration is admitted via plan_review_type", altered?.plan_review_type === "Commercial");
});

await check("field mapping and normalization", () => {
  const run = runPermits({ response: loadFixtureResponse("permits-high-cost.json"), runId: "map" });
  const record = run.records.find((r) => r.permit_number === "BLD2017-12565");
  if (!record) throw new Error("missing BLD2017-12565");
  eq("permit_id", record.permit_id, "fl-12095-orlando:BLD2017-12565");
  eq("jurisdiction_id", record.jurisdiction_id, "fl-12095-orlando");
  eq("worktype kept as published", record.worktype, "New");
  eq("status from application_status", record.application_status, "Finaled");
  eq("processed_date normalized to a date", record.processed_date, "2017-12-15");
  eq("issue_permit_date normalized to a date", record.issue_permit_date, "2019-03-14");
  eq("estimated_cost is a number", record.estimated_cost, 365577083);
  eq("commissioner_district kept", record.commissioner_district, "1");
  eq("neighborhood kept", record.neighborhood, "ORLANDO INTERNATIONAL AIRPORT");
  eq("plan_review_type kept", record.plan_review_type, "Commercial");
  eq("verified_at null in dry-run", record.verified_at, null);

  const sparse = run.records.find((r) => r.permit_number === "BLD2005-13372");
  if (!sparse) throw new Error("missing BLD2005-13372");
  eq("missing issue_permit_date is null", sparse.issue_permit_date, null);
  eq("missing district is null", sparse.commissioner_district, null);
  eq("missing neighborhood is null", sparse.neighborhood, null);
});

await check("every record carries the evidence block", () => {
  const response = loadFixtureResponse("permits-high-cost.json");
  const run = runPermits({ response, runId: "evidence-run" });
  for (const record of run.records) {
    eq("retrieved_at", record.evidence.retrieved_at, response.retrievedAt);
    eq("http_status", record.evidence.http_status, 200);
    eq("content_sha256", record.evidence.content_sha256, sha256Hex(response.body));
    eq("parser_version", record.evidence.parser_version, PARSER_VERSION);
    eq("run_id", record.evidence.run_id, "evidence-run");
  }
});

await check("fetched nothing vs nothing there", () => {
  const zero = runPermits({
    response: { url: "t", status: 200, body: "[]", retrievedAt: "" },
    runId: "r", baselineMedian: null,
  });
  eq("zero rows, no non-zero baseline = nothing there", zero.empty, "nothing_there");

  const collapse = runPermits({
    response: { url: "t", status: 200, body: "[]", retrievedAt: "" },
    runId: "r", baselineMedian: 400,
  });
  eq("zero rows vs non-zero baseline = fetched nothing", collapse.empty, "fetched_nothing");

  const failed = runPermits({
    response: { url: "t", status: 500, body: "", retrievedAt: "" },
    runId: "r",
  });
  eq("failed fetch = fetched nothing", failed.empty, "fetched_nothing");
  eq("failed fetch yields no records", failed.item_count, 0);
});

await check("write path is unimplemented and only the write flag reaches it", () => {
  const response = loadFixtureResponse("permits-high-cost.json");
  const dry = runPermits({ response, runId: "write-test" });
  ok("dry-run produced records", dry.records.length > 0);
  let threw = false;
  try {
    runPermits({ response, runId: "write-test", write: true });
  } catch (e) {
    threw = true;
    ok("message names the unimplemented write path", /write path not implemented/.test((e as Error).message), (e as Error).message);
  }
  ok("write flag throws", threw);
  let stubThrew = false;
  try {
    writePermitRecords();
  } catch {
    stubThrew = true;
  }
  ok("writePermitRecords throws", stubThrew);
});

await check("sanitizePermitRows maps a list", () => {
  const cleaned = sanitizePermitRows([hostileRow(), hostileRow()]);
  eq("two rows", cleaned.length, 2);
  ok("no sentinel", !JSON.stringify(cleaned).includes(SENTINEL));
});

if (failures > 0) {
  console.error(`FAIL  orlando-permits: ${failures} check(s) failed`);
  process.exit(1);
}
console.log("PASS  orlando-permits: all checks passed");
