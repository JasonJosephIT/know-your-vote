import { unstable_cache } from "next/cache";
import { createAnonServerClient } from "@/lib/supabase/server";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import type { ResolveRaceSummary } from "@/types/app";
import { LISTED_RACE_LABEL } from "@/lib/listing-copy";
import { orderCandidates, orderRaces } from "@/lib/ballot-order";
import type { Party } from "@/types/schema";

/* Location-free read of the races every Florida voter shares (TASK-067).

   This is deliberately NOT in resolve.ts, for the same reason BallotQuestions
   is not in ResolveResult (TASK-063): resolve.ts answers "what does this ZIP
   get", and a statewide race is the answer to a question nobody asked with a
   ZIP. Threading it through a location lookup would couple location-free data
   to a location query — and the landing page has no location to give.

   Statewide is `district IS NULL`. In the 2026 general that is Governor,
   U.S. Senate, Attorney General, CFO, and Commissioner of Agriculture: five
   of the ballot's six candidate races. Only the U.S. House race needs a ZIP.

   Cached like measures.ts: the race set changes when the pipeline publishes,
   not per visit, so the landing page stays prerendered rather than hitting
   the database on every request.

   Visible is no longer the same as published (0033). RLS now returns a race
   at either `listed` (the roster: who is on the ballot) or `published` (the
   audited brief), and the card has to say which — a listed race presented as
   a brief would promise a comparison that does not exist yet. So the status
   is read, not assumed: see raceStatusOf. */

/* The status a visible race row carries, from its `race_publication(status)`
   embed. Shared with resolve.ts so every race list derives it one way.

   PostgREST returns this to-one embed as an object, but some relationship
   shapes return a one-element array (same caveat as briefs.ts
   fetchCandidateNews); both are normalized. Anything that is not exactly
   'published' — a missing embed, a null, a cached row from before 0033 —
   is `listed`, the weaker claim: the worst this can do is undersell an
   audited brief, never oversell an unaudited one. */
export function raceStatusOf(
  embed: unknown
): NonNullable<ResolveRaceSummary["status"]> {
  const row = (Array.isArray(embed) ? embed[0] : embed) as
    { status?: unknown } | null | undefined;
  return row?.status === "published" ? "published" : "listed";
}

/* The one line every race card carries to say what is behind the link: an
   audited brief, or (at `listed`) the roster alone. Kept here so the landing
   page, Your races and the county list word it identically. Never
   "published" for a listed race (listed-tier brief). */
/* The listed caption comes from listing-copy.ts so it follows the same
   LISTED_IS_FINAL switch as the roster cards (founder decision 4). */
export function raceStatusLabel(status: ResolveRaceSummary["status"]): string {
  return status === "published" ? "Full brief" : LISTED_RACE_LABEL;
}

/* Who is on the ballot, for the landing page's race rows (inspiration pass
   2026-10-05): enough to recognise a race without opening it. Ballot tier
   only and in Florida ballot order (ballot-order.ts), the same two rules as the race page
   (listing.ts), so the row and the page it links to can't disagree about
   who is running or in what order. Name and party code only; the row
   prints the party through partyLabel, so it follows the same neutrality
   rules as every chip. */
export interface StatewideRaceCandidate {
  candidateId: string;
  name: string;
  party: Party | null;
}

export type StatewideRace = ResolveRaceSummary & {
  /* From race.key_dates, so the card can name the election day without a
     second query per race (which is what YourRaces still does for the
     district path). */
  generalDate: string | null;
  candidates: StatewideRaceCandidate[];
};

type RaceRow = {
  race_id: string;
  office: string;
  level: string;
  district: string | null;
  key_dates: unknown;
  candidate_ids: string[] | null;
  race_publication: unknown;
};

const RACE_COLUMNS =
  "race_id, office, level, district, key_dates, candidate_ids, race_publication(status)";

async function fetchStatewideRaces(): Promise<StatewideRace[]> {
  let supabase;
  try {
    supabase = await createAnonServerClient();
  } catch {
    /* createAnonServerClient throws outright when NEXT_PUBLIC_SUPABASE_URL or
       the anon key is missing. That is a build-time concern now that this
       read feeds a prerendered page: without this catch, a checkout with no
       .env cannot `next build` at all, and a misconfigured deploy fails the
       build rather than the request. Same shape as election-dates.ts around
       createServiceClient, and as sitemap.ts around this same client. */
    return [];
  }
  const { data, error } = await supabase
    .from("race")
    .select(RACE_COLUMNS)
    .eq("election", SERVED_ARCHIVE_CYCLE.electionKind)
    .in("race_id", SERVED_ARCHIVE_CYCLE.raceIds)
    .is("district", null)
    /* race_id only to make the read deterministic; the rows are put in
       ballot order of their offices below (orderRaces), the same as the
       district path in resolve.ts, so the landing page and
       /candidates?view=races never disagree about what comes first. */
    .order("race_id");
  /* Degrades rather than throws (§0.7). This read sits on the landing page,
     which is the one surface that must never show an error: an unreachable
     database costs a voter the shared ballot, and throwing would cost them
     the page. The empty result renders SharedBallot's "couldn't load" copy
     (BALLOT_NOT_LOADED, coverage.ts): with the whole roster listed, nothing
     at all can only be an outage. */
  if (error) return [];

  return orderRaces(await withCandidates(supabase, (data ?? []) as RaceRow[]));
}

/* Each race with who is on its ballot, in Florida ballot order, rows kept in
   the order given. One query for every race's candidates rather than one per
   race. A failure here costs the rows their names, not the ballot: the races
   still render, as they did before this field existed. */
async function withCandidates(
  supabase: Awaited<ReturnType<typeof createAnonServerClient>>,
  rows: RaceRow[]
): Promise<StatewideRace[]> {
  const ids = [...new Set(rows.flatMap((r) => r.candidate_ids ?? []))];
  const { data: people } =
    ids.length > 0
      ? await supabase
          .from("candidate")
          .select("candidate_id, legal_name, party")
          .in("candidate_id", ids)
          .eq("ballot_status", "ballot")
      : { data: [] };
  const byId = new Map(
    ((people ?? []) as { candidate_id: string; legal_name: string; party: Party | null }[]).map(
      (p) => [p.candidate_id, p]
    )
  );

  return rows.map((r) => {
    const status = raceStatusOf(r.race_publication);
    const ballotOrder: string[] = r.candidate_ids ?? [];
    const candidates = orderCandidates(
      ballotOrder.flatMap((id) => {
        const p = byId.get(id);
        return p ? [p] : [];
      }),
      ballotOrder
    ).map((p) => ({ candidateId: p.candidate_id, name: p.legal_name, party: p.party }));
    return {
      raceId: r.race_id,
      office: r.office,
      level: r.level,
      district: r.district,
      /* Kept for callers that predate `status`; derived from it so the two
         can never disagree. */
      published: status === "published",
      status,
      generalDate:
        (r.key_dates as Record<string, string> | null)?.general_date ?? null,
      candidates,
    };
  });
}

export function getStatewideRaces() {
  return unstable_cache(
    fetchStatewideRaces,
    /* v2: the shape gained `status` (0033). A new key rather than trusting
       old entries to age out, although an old entry would still be read
       safely — a missing status is `listed`. v3: `candidates`. v4: office order. */
    ["statewide-races", "v5", SERVED_ARCHIVE_CYCLE.cycleKey],
    { revalidate: 3600, tags: ["races"] }
  )();
}

/* The same rows for any races, by id, in the order given: "Mark your
   ballot" needs the candidates of the voter's House and county races as
   well as the statewide ones. [] when the read fails, like the statewide
   read; the page then says it couldn't load the races. */
async function fetchRacesById(raceIds: string[]): Promise<StatewideRace[]> {
  if (raceIds.length === 0) return [];
  let supabase;
  try {
    supabase = await createAnonServerClient();
  } catch {
    return [];
  }
  const { data, error } = await supabase
    .from("race")
    .select(RACE_COLUMNS)
    .eq("election", SERVED_ARCHIVE_CYCLE.electionKind)
    .in("race_id", raceIds);
  if (error) return [];
  const byId = new Map(((data ?? []) as RaceRow[]).map((r) => [r.race_id, r]));
  return withCandidates(
    supabase,
    raceIds.flatMap((id) => byId.get(id) ?? [])
  );
}

export function getRacesById(raceIds: string[]) {
  return unstable_cache(
    () => fetchRacesById(raceIds),
    ["races-by-id", "v2", SERVED_ARCHIVE_CYCLE.cycleKey, ...raceIds],
    { revalidate: 3600, tags: ["races"] }
  )();
}
