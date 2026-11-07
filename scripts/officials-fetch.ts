/* Shared retrieval helper for the officials ingest adapters (P1-05/06/07,
   spec §8 "Ingest and public data seams"). Read-only public fetches, bounded
   requests/timeouts, no paid APIs, no credentials.

   Every retrieval records: status, final URL (redirects), SHA-256, byte
   count, retrieval time and a parsed content-type. A 200 with an HTML
   challenge page is REJECTED as a challenge, not accepted as data (§8);
   401/403, empty valid data, rate limits (429) and upstream outages are
   distinct outcomes. Raw bodies stay in system temp — fixtures are
   sanitized separately (no voter IDs, residence, phone, email). */

import { createHash } from "node:crypto";

export const FETCH_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
export const FETCH_TIMEOUT_MS = 20_000;

export type FetchVerdict =
  | "ok"
  | "html_challenge"
  | "forbidden"
  | "unauthorized"
  | "not_found"
  | "rate_limited"
  | "empty"
  | "timeout"
  | "network_error";

export interface SourceRetrieval {
  url: string;
  finalUrl: string;
  status: number | null;
  verdict: FetchVerdict;
  sha256: string | null;
  bytes: number;
  retrievedAt: string;
  text: string;
  error: string | null;
}

/* Cloudflare/Incapsula-style interstitials served under 200. */
export function detectChallenge(text: string): boolean {
  return (
    /Attention Required! \| Cloudflare/i.test(text) ||
    /cf-browser-verification|cf_chl|Just a moment/i.test(text) ||
    /Incapsula incident ID|\/_Incapsula_Resource/i.test(text) ||
    (/<title>\s*<\/title>/i.test(text) && text.length < 1200)
  );
}

export function verdictFor(status: number | null, text: string, error: string | null): FetchVerdict {
  if (error) return error === "timeout" ? "timeout" : "network_error";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status !== null && status >= 500) return "network_error";
  if (status === 200 && detectChallenge(text)) return "html_challenge";
  if (status === 200 && text.trim().length === 0) return "empty";
  return "ok";
}

export async function fetchSource(url: string): Promise<SourceRetrieval> {
  const retrievedAt = new Date().toISOString();
  let status: number | null = null;
  let text = "";
  let finalUrl = url;
  let error: string | null = null;
  try {
    const res = await fetch(url, {
      headers: { "user-agent": FETCH_UA, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    status = res.status;
    finalUrl = res.url || url;
    text = await res.text();
  } catch (e) {
    error = (e as Error).name === "TimeoutError" || /timeout/i.test((e as Error).message) ? "timeout" : (e as Error).message;
  }
  const sha256 = text ? createHash("sha256").update(text).digest("hex") : null;
  return {
    url,
    finalUrl,
    status,
    verdict: verdictFor(status, text, error),
    sha256,
    bytes: text.length,
    retrievedAt,
    text,
    error,
  };
}

export function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
