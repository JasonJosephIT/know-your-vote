/* The news intake run, shared by the scripts (scripts/news-sweep.ts,
   scripts/news-enqueue.ts) and the daily cron
   (src/app/api/cron/news-sweep/route.ts; founder 2026-10-06).

   Two halves, the same two the scripts always had:
     runSweep      fetch every usable outlet's feed or sitemap days and turn
                   them into articles (the network half; writes nothing)
     enqueueIntake match the articles to the roster and queue what matched,
                   plus the election stories that named no one, as PENDING
                   review items. Nothing here publishes: a row reaches a voter
                   only once an operator approves it in the console.

   The decidable rules stay in the pure modules they were always in
   (news-sweep.ts, news-match.ts, news-enqueue.ts) and their guardrails. This
   module is the I/O around them, moved out of the scripts so the cron and a
   hand run can't drift apart. Relative imports with the extension, so the
   scripts can still import it under plain Node. */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  OUTLETS,
  outletForUrl,
  sitemapUrlFor,
  urlBelongsTo,
  usableOutlets,
  type Outlet,
} from "./news-sources.ts";
import {
  depthLine,
  feedDepthHours,
  parseFeed,
  parseNewsSitemap,
  shallowFeeds,
  sweep,
  type FeedDepth,
  type SweptArticle,
} from "./news-sweep.ts";
import { matchArticle, type RosterCandidate } from "./news-match.ts";
import { countyForRaceDistrict } from "./counties.ts";
import { SERVED_ARCHIVE_CYCLE } from "./election-registry.ts";
import {
  dedupeKey,
  domainFromSourceId,
  electionPayloadFor,
  outletSourceRow,
  planAttachments,
  reviewPayloadFor,
} from "./news-enqueue.ts";

export const USER_AGENT =
  "KnowYourVote/1.0 (+https://github.com/JasonJosephIT/know-your-vote)";

type Log = (line: string) => void;

/** One GET, or null with the failure logged. Never throws: a failed outlet
    is named and skipped, never a silent empty result. */
export async function fetchText(url: string, log: Log): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "user-agent": USER_AGENT,
        accept: "application/rss+xml, application/atom+xml, text/html",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      log(`  HTTP ${res.status} ${url}`);
      return null;
    }
    return await res.text();
  } catch (err) {
    log(`  ${(err as Error).name}: ${url}`);
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface SweepResult {
  articles: SweptArticle[];
  usable: number;
  feedsOk: number;
  feedOutlets: number;
  sitemapDays: number;
  sitemapDaysOk: number;
  summary: string;
  /** One row per RSS/Atom feed fetched: its dated items and the age of its
      oldest (news-sweep.ts feedDepthHours). Sitemap outlets have no row:
      each day of their window is its own request, so they have no depth. */
  depth: FeedDepth[];
  /** The rows of `depth` younger than CADENCE_HOURS, shallowest first. */
  shallowFeeds: FeedDepth[];
  /** `news-sweep depth: <n> feeds, <k> failed; shallow (<24h): …`, for the
      logs; `<k>` is the RSS feeds whose fetch failed (no depth row). */
  depthLine: string;
}

/** Sweep every usable outlet for the last `days` days. Throws when no outlet
    is usable, because an empty sweep must never read as "no news". */
export async function runSweep({
  days = 14,
  log = () => {},
  now = new Date(),
}: { days?: number; log?: Log; now?: Date } = {}): Promise<SweepResult> {
  const usable = usableOutlets();
  if (usable.length === 0) {
    throw new Error(
      `No usable outlets: ${OUTLETS.length} listed, 0 with both a signed-off leanTag and a retrieval path.`
    );
  }

  const feeds: { outlet: Outlet; xml: string; format?: "feed" | "news-sitemap" }[] = [];
  const depth: FeedDepth[] = [];
  let feedsOk = 0;
  let sitemapDays = 0;
  let sitemapDaysOk = 0;

  for (const outlet of usable) {
    let feedEntries: ReturnType<typeof parseFeed> | null = null;
    if (outlet.feed !== null) {
      const xml = await fetchText(outlet.feed, log);
      if (xml) {
        feeds.push({ outlet, xml });
        feedEntries = parseFeed(xml);
        feedsOk++;
      }
    }
    /* Retrieval mode 2: one request per distinct URL in the window, oldest
       first, with a polite gap. A daily template gives one URL per UTC day; a
       rolling one (no placeholders) gives one URL, fetched once. A failed
       request is logged and skipped, never retried. */
    let rolling: ReturnType<typeof parseNewsSitemap> = [];
    if (outlet.sitemap) {
      const urls = new Set<string>();
      for (let back = days; back >= 0; back--) {
        urls.add(sitemapUrlFor(outlet.sitemap.daily, new Date(now.getTime() - back * 86_400_000)));
      }
      for (const url of urls) {
        sitemapDays++;
        const xml = await fetchText(url, log);
        if (xml) {
          const entries = parseNewsSitemap(xml);
          if (entries.length === 0) log(`  0 entries: ${url}`);
          if (urls.size === 1) {
            const include = outlet.sitemap.include;
            rolling = entries.filter((e) => include.test(e.link.replace(/^https?:\/\/[^/]+/, "")));
          }
          feeds.push({ outlet, xml, format: "news-sitemap" });
          sitemapDaysOk++;
        }
        await sleep(1000);
      }
    }
    /* A feed's depth row covers what a run can see from that outlet, so a
       rolling backstop sitemap counts too. Its fetch failing leaves the
       feed's own (shallow) depth, which is the honest reading. */
    if (feedEntries) {
      depth.push({ domain: outlet.domain, ...feedDepthHours([...feedEntries, ...rolling], now) });
    }
  }

  const articles = sweep({ feeds, now, windowDays: days, belongsTo: urlBelongsTo });
  const sitemapOutlets = usable.filter((o) => o.sitemap).length;
  const feedOutlets = usable.filter((o) => o.feed !== null).length;
  const summary =
    `swept ${feedsOk}/${feedOutlets} feeds + ${sitemapDaysOk}/${sitemapDays} sitemap days ` +
    `(${sitemapOutlets} outlet${sitemapOutlets === 1 ? "" : "s"}) -> ${articles.length} articles in the last ${days} days`;
  return {
    articles,
    usable: usable.length,
    feedsOk,
    feedOutlets,
    sitemapDays,
    sitemapDaysOk,
    summary,
    depth,
    shallowFeeds: shallowFeeds(depth),
    depthLine: depthLine(depth, { failed: feedOutlets - feedsOk }),
  };
}

export interface EnqueueResult {
  articles: number;
  attachments: number;
  named: number;
  related: number;
  elections: number;
  unmatched: number;
  offList: number;
  roster: number;
  queued: number;
  skipped: number;
  dryRun: boolean;
  /** The exact payloads a dry run would have queued. Empty on a real run. */
  payloads: unknown[];
  summary: string;
}

/** Load the ballot-tier roster: `profile` links a candidate to a race. */
export async function loadRoster(db: SupabaseClient): Promise<RosterCandidate[]> {
  const { data, error } = await db
    .from("profile")
    .select("candidate_id, race_id, candidate!inner(legal_name, ballot_status)");
  if (error) throw new Error(`could not read the roster: ${error.message}`);
  type ProfileRow = {
    candidate_id: string;
    race_id: string;
    candidate:
      | { legal_name: string; ballot_status: string }
      | { legal_name: string; ballot_status: string }[]
      | null;
  };
  return ((data ?? []) as unknown as ProfileRow[])
    .map((p) => {
      const c = Array.isArray(p.candidate) ? p.candidate[0] : p.candidate;
      return c && c.ballot_status === "ballot"
        ? { candidateId: p.candidate_id, legalName: c.legal_name, raceId: p.race_id }
        : null;
    })
    .filter((r): r is RosterCandidate => r !== null);
}

/** The most URLs one `.in()` dedupe read carries (news-source-integrity
    §3.7). */
export const DEDUPE_CHUNK = 200;

/** The most form-encoded URL characters one `.in()` read carries. The filter
    travels in the GET query string, and 200 real article URLs (median 109
    characters, longest 170, in the 2026-09-18 gold set) build a request URL
    of about 25.6 KB with supabase-js 2.110. Cloudflare documents a 16 KB URL
    limit, and nginx's default request-line buffer is 8 KB. 6,000 keeps a
    request under 8 KB with room for the path and the other filters, so a
    chunk is about 40 typical URLs. The live gateway's limit was not probed. */
export const DEDUPE_CHUNK_CHARS = 6_000;

/** What one URL adds to an `.in()` filter's query string. postgrest-js
    appends the list with URLSearchParams (form encoding), wraps a value that
    holds , ( or ) in double quotes, and joins values with commas; the 9
    covers an encoded comma and two encoded quotes. */
function inFilterChars(url: string): number {
  return new URLSearchParams([["", url]]).toString().length - 1 + 9;
}

/** Split URLs into the chunks the dedupe reads send: at most `max` URLs and
    `maxChars` encoded characters each, order kept. A URL too long for any
    chunk still gets one of its own; it is never dropped. If that one URL is
    still longer than the gateway allows (a 414), its read fails and
    readHandled throws, naming the URL: the cron answers 502 and queues
    nothing until the story leaves the window. That fails closed, and
    normalizeUrl strips only tracking parameters, so it is unlikely. Pure. */
export function chunkUrls(
  urls: readonly string[],
  { max = DEDUPE_CHUNK, maxChars = DEDUPE_CHUNK_CHARS }: { max?: number; maxChars?: number } = {}
): string[][] {
  const chunks: string[][] = [];
  let chunk: string[] = [];
  let chars = 0;
  for (const url of urls) {
    const n = inFilterChars(url);
    if (chunk.length > 0 && (chunk.length >= max || chars + n > maxChars)) {
      chunks.push(chunk);
      chunk = [];
      chars = 0;
    }
    chunk.push(url);
    chars += n;
  }
  if (chunk.length > 0) chunks.push(chunk);
  return chunks;
}

export interface Handled {
  /** `dedupeKey(url, candidate)` of every `news_item` row, and of every
      `manual_news` review item in any status, at the URLs asked about. */
  keys: Set<string>;
  /** The same URLs, under any candidate or none. */
  urls: Set<string>;
}

/** What is already queued, decided or published at these URLs. Both reads
    are filtered by URL, in the same chunks, so each response is bounded by
    its chunk and never by the size of the table: Supabase caps a response at
    its "Max rows" setting (1000 by default) and drops the rest without an
    error, and past that cap a story an operator already decided would be
    queued again. Any status counts (pending, approved, rejected: 0006's
    CHECK). Either read failing throws, so the cron answers 502 instead of
    queueing on a partial read. */
export async function readHandled(
  db: SupabaseClient,
  urls: readonly string[]
): Promise<Handled> {
  const keys = new Set<string>();
  const seenUrls = new Set<string>();
  for (const chunk of chunkUrls([...new Set(urls)])) {
    /* Named in a read error, so a request the gateway refused is quick to find. */
    const longest = chunk.reduce((a, b) => (b.length > a.length ? b : a));
    const where = `${chunk.length} URL${chunk.length === 1 ? "" : "s"}, longest ${longest.length} chars: ${longest}`;
    const published = await db.from("news_item").select("url, candidate_id").in("url", chunk);
    if (published.error) {
      throw new Error(`could not read news_item to dedupe (${where}): ${published.error.message}`);
    }
    for (const r of (published.data ?? []) as { url: string; candidate_id: string | null }[]) {
      keys.add(dedupeKey(r.url, r.candidate_id));
      seenUrls.add(r.url);
    }
    const queued = await db
      .from("review_item")
      .select("payload")
      .eq("kind", "manual_news")
      .in("payload->>url", chunk);
    if (queued.error) {
      throw new Error(`could not read review_item to dedupe (${where}): ${queued.error.message}`);
    }
    for (const r of (queued.data ?? []) as {
      payload: { url?: string; candidate_id?: string | null } | null;
    }[]) {
      if (!r.payload?.url) continue;
      keys.add(dedupeKey(r.payload.url, r.payload.candidate_id ?? null));
      seenUrls.add(r.payload.url);
    }
  }
  return { keys, urls: seenUrls };
}

/** A ballot-tier candidate in a published or listed race, with the fields
    R2's logistics checks read (agent-retrofit spec §3.5, §3.6, D8). A
    RosterCandidate, so R3's name filter can pass it to matchArticle as is.
    No party: no rule that reads this list may read it. */
export interface BallotRosterCandidate extends RosterCandidate {
  /** `race.office`. */
  office: string;
  /** `race.level`: federal, state or county. */
  level: string;
  /** `race.district`: 'FL-10', 'ORA-CC-2', or null for a statewide race. */
  district: string | null;
  /** The covered county of a county race (countyForRaceDistrict), else null. */
  countyFips: string | null;
  publication: "published" | "listed";
  qualifyingStatus: string;
  officialSite: string | null;
}

export interface BallotPublicationRow {
  race_id: string;
  status: string;
}
export interface BallotRaceRow {
  race_id: string;
  office: string;
  level: string;
  district: string | null;
  candidate_ids: string[] | null;
}
export interface BallotCandidateRow {
  candidate_id: string;
  legal_name: string;
  qualifying_status: string;
  official_site: string | null;
  ballot_status: string;
}

/** Pure: the ballot-tier candidates of every published or listed race, races
    by race_id and each race's candidates in its stored candidate_ids order.
    A listed race's names are on the site too (agent-retrofit D8), which is
    why this reads race.candidate_ids and not `profile` (profiles exist only
    for published races). */
export function buildBallotRoster(
  publication: readonly BallotPublicationRow[],
  races: readonly BallotRaceRow[],
  candidates: readonly BallotCandidateRow[],
): BallotRosterCandidate[] {
  const status = new Map(publication.map((p) => [p.race_id, p.status]));
  const byId = new Map(candidates.map((c) => [c.candidate_id, c]));
  const out: BallotRosterCandidate[] = [];
  for (const race of [...races].sort((a, b) => a.race_id.localeCompare(b.race_id))) {
    const pub = status.get(race.race_id);
    if (pub !== "published" && pub !== "listed") continue;
    for (const id of race.candidate_ids ?? []) {
      const c = byId.get(id);
      if (!c || c.ballot_status !== "ballot") continue;
      out.push({
        candidateId: c.candidate_id,
        legalName: c.legal_name,
        raceId: race.race_id,
        office: race.office,
        level: race.level,
        district: race.district,
        countyFips: countyForRaceDistrict(race.district)?.fips ?? null,
        publication: pub,
        qualifyingStatus: c.qualifying_status,
        officialSite: c.official_site,
      });
    }
  }
  return out;
}

/** The ballot roster R2 checks and R3 filters names against: the races of
    ACTIVE_ELECTION_KIND whose race_publication.status is published or
    listed, and their candidates with ballot_status 'ballot' (106 on
    2026-10-08: 82 in published races, 24 in listed). Three plain reads, so a
    service-role client gets exactly what RLS gives the site. `loadRoster`
    stays as it is for the sweep and R5. Throws on a failed read. */
export async function loadBallotRoster(db: SupabaseClient): Promise<BallotRosterCandidate[]> {
  const pubs = await db.from("race_publication").select("race_id, status").in("status", ["published", "listed"]);
  if (pubs.error) throw new Error(`could not read race_publication: ${pubs.error.message}`);
  const publication = (pubs.data ?? []) as BallotPublicationRow[];
  if (publication.length === 0) return [];
  const raceRead = await db
    .from("race")
    .select("race_id, office, level, district, candidate_ids")
    .eq("election", SERVED_ARCHIVE_CYCLE.electionKind)
    .in("race_id", SERVED_ARCHIVE_CYCLE.raceIds)
    .in("race_id", publication.map((p) => p.race_id));
  if (raceRead.error) throw new Error(`could not read race: ${raceRead.error.message}`);
  const races = (raceRead.data ?? []) as BallotRaceRow[];
  const ids = [...new Set(races.flatMap((r) => r.candidate_ids ?? []))];
  if (ids.length === 0) return [];
  const candRead = await db
    .from("candidate")
    .select("candidate_id, legal_name, qualifying_status, official_site, ballot_status")
    .in("candidate_id", ids);
  if (candRead.error) throw new Error(`could not read candidate: ${candRead.error.message}`);
  return buildBallotRoster(publication, races, (candRead.data ?? []) as BallotCandidateRow[]);
}

/** Match, then queue the candidate matches and the unmatched election stories
    as pending review items, skipping anything already queued or published.
    Throws on an empty roster or a failed write: a silent empty success would
    look exactly like "the press wrote nothing". */
export async function enqueueIntake(
  db: SupabaseClient,
  articles: readonly SweptArticle[],
  {
    dryRun = false,
    limit = Infinity,
    elections = true,
  }: {
    dryRun?: boolean;
    limit?: number;
    /** False queues candidate matches only. The archive backfill passes false:
        its URL-only archives are pre-filtered on roster surnames, so the
        election stories naming no one that it finds are a biased sample,
        and the daily intake already queues them from the feeds. */
    elections?: boolean;
  } = {}
): Promise<EnqueueResult> {
  const roster = await loadRoster(db);
  if (roster.length === 0) {
    throw new Error(
      "the roster is empty — no ballot-tier candidate has a profile row. Matching against nobody would report 'no coverage' for every candidate."
    );
  }

  const { attachments, elections: plannedElections, counts } = planAttachments(
    articles,
    roster,
    matchArticle,
    (u) => outletForUrl(u, OUTLETS)
  );
  const capped = Number.isFinite(limit) ? attachments.slice(0, limit) : attachments;
  const electionPool = elections ? plannedElections : [];
  const electionsCapped = Number.isFinite(limit) ? electionPool.slice(0, limit) : electionPool;

  const candidateRows = capped.map((a) => ({
    key: dedupeKey(a.article.url, a.candidateId),
    url: a.article.url,
    sourceId: a.sourceId,
    election: false,
    payload: reviewPayloadFor(a) as Record<string, unknown>,
  }));
  const electionRows = electionsCapped.map((e) => ({
    key: dedupeKey(e.article.url, null),
    url: e.article.url,
    sourceId: e.sourceId,
    election: true,
    payload: electionPayloadFor(e.article, e.sourceId) as Record<string, unknown>,
  }));
  const all = [...candidateRows, ...electionRows];

  const base = {
    articles: articles.length,
    attachments: capped.length,
    named: capped.filter((a) => a.relation === "named").length,
    related: capped.filter((a) => a.relation === "related").length,
    elections: electionsCapped.length,
    unmatched: counts.unmatched,
    offList: counts.offList,
    roster: roster.length,
    dryRun,
  };
  const head =
    `${articles.length} article(s) in -> ${base.attachments} candidate attachment(s) ` +
    `(${base.named} named, ${base.related} related), ${base.elections} election stor${base.elections === 1 ? "y" : "ies"} naming no candidate, ` +
    `${counts.unmatched - base.elections} other unmatched dropped, ${counts.offList} from no listed outlet, roster ${roster.length}`;

  if (dryRun) {
    return { ...base, queued: 0, skipped: 0, payloads: all.map((r) => r.payload), summary: `${head}; dry run, wrote nothing` };
  }
  if (all.length === 0) {
    return { ...base, queued: 0, skipped: 0, payloads: [], summary: `${head}; nothing to queue` };
  }

  /* One `source` row per outlet, shared with the admin approve path
     (outletSourceRow), so an outlet's row has one shape whichever writes it. */
  for (const sourceId of [...new Set(all.map((r) => r.sourceId))]) {
    const domain = domainFromSourceId(sourceId);
    const outlet = OUTLETS.find((o) => o.domain === domain);
    if (!outlet) throw new Error(`internal: no outlet for ${sourceId}`);
    const row = outletSourceRow(outlet);
    if (row === null) {
      throw new Error(`${domain} has no signed-off leanTag, so its source row cannot be written.`);
    }
    const { error } = await db.from("source").upsert(row, { onConflict: "url_norm" });
    if (error) throw new Error(`could not upsert source ${sourceId}: ${error.message}`);
  }

  /* Skip anything already queued or published for this (url, candidate), the
     shape of 0005's uq_news_item_url_candidate, so a duplicate never surfaces
     as a failed approval. Election stories key on (url, "").

     An election story is also skipped when its URL is already queued,
     decided or published under ANY candidate. Matching reads the title and
     the dek only (news-sweep.ts DEK_MAX), so an article first matched on a
     name deep in an uncapped description, or one whose feed text changed,
     could otherwise come back as a second, county or statewide copy of a story
     an operator already handled. That includes a REJECTED pairing: the
     operator has seen the article, and most rejections (digests, opinion,
     duplicates) would be just as wrong as election news. Candidate rows are
     never skipped on the URL alone; a new (url, candidate) pair is queued. */
  const handled = await readHandled(
    db,
    all.map((r) => r.url)
  );
  const rows = all
    .filter((r) => !handled.keys.has(r.key) && !(r.election && handled.urls.has(r.url)))
    .map((r) => ({
      kind: "manual_news",
      /* WHO proposed it; the payload shape is the operator form's. */
      source: "agent:R1",
      status: "pending",
      payload: r.payload,
    }));
  const skipped = all.length - rows.length;
  if (rows.length > 0) {
    const { error } = await db.from("review_item").insert(rows);
    if (error) throw new Error(`could not enqueue: ${error.message}`);
  }
  return {
    ...base,
    queued: rows.length,
    skipped,
    payloads: [],
    summary:
      `${head}; queued ${rows.length} as pending` +
      (skipped > 0 ? `, skipped ${skipped} already queued, decided or published` : "") +
      ". Nothing is voter-facing until approved in the console.",
  };
}
