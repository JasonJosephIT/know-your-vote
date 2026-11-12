/* Shared evidence and run-outcome types for the statewide ingest adapters
   (week 1 item 5: Orange meetings via Legistar, Orlando permits via Socrata).

   Spec: docs/post-election/statewide-schema/spec.md §1 rule 3 — every
   publishable row carries an evidence block: retrieved_at, http_status,
   content_sha256, parser_version, run_id. Diagnostics (parser_version,
   run_id, raw counts) stay out of anon grants; that filtering happens at
   the migration layer, not here.

   Dry-run by default (rule 4): nothing in this directory writes to a
   database. The write path exists as a named entry point only so the
   explicit write flag has somewhere to go, and it throws.

   Fetches are read-only, bounded and carry an honest descriptive user
   agent with no personal details in it. */

import { createHash } from "node:crypto";

/** Honest, descriptive, no personal details. Fixture recording used the
 *  same string (see scripts/fixtures/.../_capture.json). */
export const STATEWIDE_UA = "KnowYourVote-statewide-fixtures/1.0 (+https://knowyour.vote)";

export interface EvidenceBlock {
  retrieved_at: string;
  http_status: number;
  content_sha256: string;
  parser_version: string;
  run_id: string;
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function makeEvidence(args: {
  retrievedAt: string;
  httpStatus: number;
  body: string;
  parserVersion: string;
  runId: string;
}): EvidenceBlock {
  return {
    retrieved_at: args.retrievedAt,
    http_status: args.httpStatus,
    content_sha256: sha256Hex(args.body),
    parser_version: args.parserVersion,
    run_id: args.runId,
  };
}

/** A run that fetched nothing (failed fetch, or zero items against a source
 *  that normally returns a non-zero median) is "fetched_nothing" — degraded,
 *  per spec §2.3 criterion 7 — never "nothing there". "nothing_there" is
 *  reserved for a successful fetch of a genuinely empty window. */
export type EmptyDisposition = "not_empty" | "nothing_there" | "fetched_nothing";

export function classifyRun(args: {
  fetchOk: boolean;
  itemCount: number;
  /** item_count_median_28d from source_endpoint, when known. */
  baselineMedian: number | null;
}): EmptyDisposition {
  if (!args.fetchOk) return "fetched_nothing";
  if (args.itemCount > 0) return "not_empty";
  return args.baselineMedian !== null && args.baselineMedian > 0
    ? "fetched_nothing"
    : "nothing_there";
}

/** The write path. Ingest writes nothing unless an explicit write flag is
 *  passed on the server-only service path (spec §1 rule 4); that path is
 *  deliberately unimplemented in week 1 item 5. */
export function writeNotImplemented(adapter: string): never {
  throw new Error(
    `write path not implemented (${adapter}): dry-run only. ` +
      "Passing the write flag is intentional and reaches this stub; " +
      "no rows are written to any database."
  );
}

/** One raw HTTP response as the adapters see it. */
export interface RawResponse {
  url: string;
  status: number;
  body: string;
  retrievedAt: string;
}

export type FetchJson = (url: string) => Promise<RawResponse>;

/** Read-only GET with the honest UA and a timeout. No retries, no writes. */
export const FETCH_TIMEOUT_MS = 20_000;

export async function fetchJson(url: string): Promise<RawResponse> {
  const retrievedAt = new Date().toISOString();
  const res = await fetch(url, {
    headers: { "user-agent": STATEWIDE_UA, accept: "application/json" },
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const body = await res.text();
  return { url, status: res.status, body, retrievedAt };
}

/** Run envelope shared by both adapters. */
export interface RunEnvelope<T> {
  parser_version: string;
  run_id: string;
  item_count: number;
  empty: EmptyDisposition;
  records: T[];
}
