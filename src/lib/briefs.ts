import { unstable_cache } from "next/cache";
import { createAnonServerClient } from "@/lib/supabase/server";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import type { NewsSource } from "@/lib/news-labels";
import { RECENT_WINDOW_DAYS } from "@/lib/neutrality";
import { isUnopposedContest, isDecidedInPrimary } from "@/lib/unopposed";
import { categorizeIssue, type PolicyAreaRef } from "@/lib/policy-areas";
import { orderCandidates } from "@/lib/ballot-order";
import type { CandidateContact, NewsItem } from "@/types/app";
import type {
  Candidate,
  CandidateSocialAccount,
  Claim,
  Issue,
  Position,
  Profile,
  ProfileAudit,
  Race,
  Source,
} from "@/types/schema";

/* Published-only read layer (FR-004/FR-005).

   Three guarantees, layered:
   1. RLS already hides every row tied to a race that is not published —
      unpublished races are unreachable at the database, not just here.
   2. This module re-checks that every candidate Profile in the race passed
      the Balance Audit (balance_check_passed) and refuses the whole race
      otherwise — belt and braces over the publication gate.
   3. Claims are fetched through an inner join on claim_source, so a claim
      with zero sources can never render ("no source -> dropped"). */

export interface SourcedClaim {
  claim: Claim;
  sources: Source[];
}

export interface IssueBlock {
  issue: Issue;
  coverage: "stated" | "no_stated_position_found";
  stanceSummary: string;
  say: SourcedClaim[];
  done: SourcedClaim[];
  factCheck: SourcedClaim[];
  /* Which policy areas this issue falls under, derived from its title by
     src/lib/policy-areas.ts. Empty for a race-specific issue the shared
     taxonomy has no home for, and empty is rendered as nothing rather than as
     a guess. Derived per issue, never per candidate, so the same issue carries
     the same areas for everyone in the race. */
  policyAreas: PolicyAreaRef[];
}

export interface CandidateBriefData {
  candidate: Candidate;
  socials: CandidateSocialAccount[];
  audit: ProfileAudit;
  issues: IssueBlock[];
}

export interface RaceBrief {
  race: Race;
  spineIssues: Issue[];
  candidates: CandidateBriefData[];
  /* D-B (founder 2026-09-07): nobody filed against the sole ballot line, so
     F.S. 101.151(7) keeps the contest off the printed ballot entirely. Carried
     from the DoE's `UNO` code, never derived — see src/lib/unopposed.ts.

     Optional because getRaceBrief is memoized with unstable_cache across
     deploys: an entry written before this field existed comes back without it,
     and `undefined` has to mean "printed", the weaker and safer claim. */
  notPrintedOnBallot?: boolean;
  /* Settled in the August primary rather than uncontested — see
     isDecidedInPrimary. Optional for the same cache reason as the field
     above, and `undefined` again has to mean the weaker claim: a race we
     cannot prove was decided is treated as a normal race. */
  decidedInPrimary?: boolean;
}

type ClaimRow = Claim & { claim_source: Array<{ source: Source }> };

function toSourced(rows: ClaimRow[]): SourcedClaim[] {
  return rows.map((row) => {
    const { claim_source, ...claim } = row;
    return {
      claim: claim as Claim,
      sources: claim_source.map((cs) => cs.source),
    };
  });
}

function buildIssueBlock(
  issue: Issue,
  position: Position | undefined,
  claims: ClaimRow[]
): IssueBlock {
  const forIssue = claims.filter((c) => c.issue_id === issue.issue_id);
  return {
    issue,
    policyAreas: categorizeIssue({
      title: issue.title,
      description: issue.description,
    }).areas,
    coverage: position?.coverage ?? "no_stated_position_found",
    stanceSummary: position?.stance_summary ?? "",
    say: toSourced(forIssue.filter((c) => c.bucket === "stated_position")),
    /* Done = the record (Record agent, not candidate-attributed);
       Fact-Check = adjudicated candidate claims (attributed, with verdict). */
    done: toSourced(
      forIssue.filter((c) => c.bucket === "verifiable_fact" && !c.attributed)
    ),
    factCheck: toSourced(
      forIssue.filter((c) => c.bucket === "verifiable_fact" && c.attributed)
    ),
  };
}

async function fetchRaceBrief(raceId: string): Promise<RaceBrief | null> {
  const supabase = await createAnonServerClient();

  const { data: race } = await supabase
    .from("race")
    .select("*")
    .eq("race_id", raceId)
    .eq("election", SERVED_ARCHIVE_CYCLE.electionKind)
      .in("race_id", SERVED_ARCHIVE_CYCLE.raceIds)
    .maybeSingle<Race>();
  if (!race) return null;

  const [profilesRes, issuesRes, positionsRes, claimsRes] = await Promise.all([
    /* The embed carries the candidate's ballot tier so the filter below can
       run before the audit check (A3's handoff). */
    supabase
      .from("profile")
      .select("*, candidate(ballot_status)")
      .eq("race_id", raceId),
    supabase
      .from("issue")
      .select("*")
      .eq("race_id", raceId)
      .order("display_order"),
    supabase.from("position").select("*").eq("race_id", raceId),
    supabase
      .from("claim")
      .select("*, claim_source!inner(source(*))")
      .eq("race_id", raceId),
  ]);

  /* Only printed ballot lines are briefed (data-architecture.md D1). This is
     the third and last layer of the same rule: B2 keeps non-ballot filers out
     of race.candidate_ids, A3 keeps them out of the Balance Audit, and this
     keeps them out of the read.

     Without it the audit fix is undone here: A3 deliberately does NOT write
     balance_check_passed onto an excluded candidate (they passed no audit),
     so a stale profile for one would fail the .every() below and make the
     whole race permanently unpublishable — the same symptom, reached by a
     different path.

     PostgREST returns a to-one embed as an object, but some relationship
     shapes return a one-element array; normalize both rather than trusting
     one. A profile with no candidate row resolves to null and is dropped —
     fail closed. */
  type ProfileWithTier = Profile & {
    candidate?: { ballot_status?: string } | Array<{ ballot_status?: string }> | null;
  };
  const tierOf = (p: ProfileWithTier) =>
    (Array.isArray(p.candidate) ? p.candidate[0] : p.candidate)?.ballot_status;

  const allProfiles = (profilesRes.data ?? []) as ProfileWithTier[];
  const profiles = allProfiles.filter((p) => tierOf(p) === "ballot");
  if (profiles.length === 0) return null;
  /* FR-005: all profiles must pass the Balance Audit, not just be present. */
  if (
    !profiles.every(
      (p) => (p.audit as ProfileAudit)?.balance_check_passed === true
    )
  ) {
    return null;
  }

  const candidateIds = profiles.map((p) => p.candidate_id);
  const [candidatesRes, socialsRes] = await Promise.all([
    supabase.from("candidate").select("*").in("candidate_id", candidateIds),
    supabase
      .from("candidate_social_account")
      .select("*")
      .in("candidate_id", candidateIds)
      .eq("status", "verified"),
  ]);

  const candidates = orderCandidates(
    (candidatesRes.data ?? []) as Candidate[],
    race.candidate_ids ?? []
  );
  const issues = (issuesRes.data ?? []) as Issue[];
  const positions = (positionsRes.data ?? []) as Position[];
  const claims = (claimsRes.data ?? []) as ClaimRow[];
  const socials = (socialsRes.data ?? []) as CandidateSocialAccount[];

  const spineIssues = issues.filter((i) => i.tier === "spine");

  const briefFor = (candidate: Candidate): CandidateBriefData => {
    const own = claims.filter((c) => c.candidate_id === candidate.candidate_id);
    const ownPositions = positions.filter(
      (p) => p.candidate_id === candidate.candidate_id
    );
    const extras = issues.filter(
      (i) => i.tier === "candidate" && i.candidate_id === candidate.candidate_id
    );
    const audit =
      (profiles.find((p) => p.candidate_id === candidate.candidate_id)
        ?.audit as ProfileAudit) ?? {};
    return {
      candidate,
      socials: socials.filter((s) => s.candidate_id === candidate.candidate_id),
      audit,
      issues: [...spineIssues, ...extras].map((issue) =>
        buildIssueBlock(
          issue,
          ownPositions.find((p) => p.issue_id === issue.issue_id),
          own
        )
      ),
    };
  };

  /* The one thing that reads `write_in` as more than "not ballot"
     (data-architecture.md D1). A qualified write-in is opposition, so the
     office IS printed — the candidate's name with a blank line under it — and
     the claim below must not be made. `profile` is the only race-to-candidate
     link a non-ballot filer has, since D1 keeps them out of
     race.candidate_ids — so this conjunct depends on the pipeline (A3)
     writing them a profile row; this repo has no such write outside demo
     seeds and the migration harness, so that guarantee lives upstream and
     cannot be checked here. Readable if written (0002_rls.sql gates anon
     reads on publication status, not ballot_status). If the row is ever
     absent, this conjunct is silently inert and the claim rests on the
     carried `UNO` code alone — acceptable, since a DoE `UNO` already implies
     no qualified write-in; this conjunct is belt-and-braces. */
  const hasWriteIn = allProfiles.some((p) => tierOf(p) === "write_in");

  return {
    race,
    spineIssues,
    candidates: candidates.map(briefFor),
    notPrintedOnBallot: isUnopposedContest(candidates, hasWriteIn),
    decidedInPrimary: isDecidedInPrimary(candidates, hasWriteIn),
  };
}

/* Race/brief pages change at most daily; cache with tags so the news cron
   and publication changes can revalidate on demand (TASK-024).

   v2: candidates are in Florida's ballot order (ballot-order.ts) rather than
   candidate_ids order. Same shape, different content, so a new key: an entry
   cached by an older deploy would otherwise keep the old order for up to an
   hour after this one ships.

   v3: candidate rows carry 0049's five columns (incumbency and running
   mate, roster-completeness spec §3.9). An entry cached before 0049 was
   applied lacks them, and the running-mate line would stay hidden for up
   to an hour after this deploy. Missing fields read as "not set", so the
   worst case was a line hidden, never a wrong one. */
export function getRaceBrief(raceId: string) {
  return unstable_cache(
    () => fetchRaceBrief(raceId),
    ["race-brief", "v3", raceId],
    { revalidate: 3600, tags: ["races", `race:${raceId}`] }
  )();
}

export interface CandidateDetail {
  candidate: Candidate;
  socials: CandidateSocialAccount[];
  raceId: string;
  office: string;
  brief: CandidateBriefData | null;
}

async function fetchCandidateDetail(
  candidateId: string
): Promise<CandidateDetail | null> {
  const supabase = await createAnonServerClient();
  const { data: candidate } = await supabase
    .from("candidate")
    .select("*")
    .eq("candidate_id", candidateId)
    .maybeSingle<Candidate>();
  if (!candidate) return null;

  const { data: profile } = await supabase
    .from("profile")
    .select("race_id")
    .eq("candidate_id", candidateId)
    .limit(1)
    .maybeSingle<{ race_id: string }>();
  if (!profile) return null;

  const raceBrief = await fetchRaceBrief(profile.race_id);
  if (!raceBrief) return null;
  const brief =
    raceBrief.candidates.find(
      (c) => c.candidate.candidate_id === candidateId
    ) ?? null;

  return {
    candidate,
    socials: brief?.socials ?? [],
    raceId: raceBrief.race.race_id,
    office: raceBrief.race.office,
    brief,
  };
}

/* v2 for the same reason as getRaceBrief's v3 (0049's columns, spec §3.9). */
export function getCandidateDetail(candidateId: string) {
  return unstable_cache(
    () => fetchCandidateDetail(candidateId),
    ["candidate-detail", "v2", candidateId],
    { revalidate: 3600, tags: ["races", `candidate:${candidateId}`] }
  )();
}

/* A candidate_news row with the source it is attributed to. The embed carries
   the two fairness axes (news-fairness.md §0): `type` drives Reporting /
   Opinion, `lean_tag` drives the lean spread in src/lib/news-slots.ts. */
export type CandidateNewsItem = NewsItem & { source: NewsSource | null };

/* Candidate-scoped feed items written by the R1 curator (CAP_Refresh_Agents
   _Plan §6). The page this renders on is already publication-gated by
   getCandidateDetail, and R1 only covers published races; the item_type
   filter keeps pipeline/official rows (race-scoped, not candidate-scoped)
   out by construction.

   Deliberately UNCOUNTED. This used to take the 10 newest rows; the 10 newest
   can all share one lean, which would hand the selector a pool it cannot
   spread and quietly defeat news-fairness.md §2. selectNewsSlots is the only
   cap on how many cards appear.

   Bounded by DATE instead, and really bounded: the query asks only for rows
   published within RECENT_WINDOW_DAYS. That window is imported from
   src/lib/neutrality.ts so the page, the copy ("in the last 30 days") and the
   neutrality lint cannot drift apart, and it is what keeps an uncounted query
   for one candidate small.

   Ordering — `named` before `related`, then lean spread — lives in
   news-slots.ts and nowhere else. The published_at sort here only feeds that
   rule's recency tiebreak. */
async function fetchCandidateNews(
  candidateId: string,
): Promise<CandidateNewsItem[]> {
  const supabase = await createAnonServerClient();
  const sinceIso = new Date(
    Date.now() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { data } = await supabase
    .from("news_item")
    .select("*, source(publisher, type, lean_tag)")
    .eq("candidate_id", candidateId)
    .eq("item_type", "candidate_news")
    .gte("published_at", sinceIso)
    .order("published_at", { ascending: false });
  /* PostgREST returns a to-one embed as an object, but some relationship
     shapes return a one-element array. Normalize both rather than trusting
     one — the same guard /api/news/route.ts uses. */
  type Row = NewsItem & { source: NewsSource | NewsSource[] | null };
  return ((data ?? []) as unknown as Row[]).map((row) => {
    const raw = row.source;
    return {
      ...row,
      source: Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null),
    };
  });
}

export function getCandidateNews(candidateId: string) {
  return unstable_cache(
    () => fetchCandidateNews(candidateId),
    ["candidate-news", candidateId],
    { revalidate: 3600, tags: ["races", `candidate:${candidateId}`] }
  )();
}

/* Contact & logistics row kept fresh by the R2 refresher (weekly upsert
   with last_verified_at). Missing row is the normal state until R2 has
   covered the candidate. */
async function fetchCandidateContact(
  candidateId: string
): Promise<CandidateContact | null> {
  const supabase = await createAnonServerClient();
  const { data } = await supabase
    .from("candidate_contact")
    .select("*")
    .eq("candidate_id", candidateId)
    .maybeSingle<CandidateContact>();
  return data ?? null;
}

export function getCandidateContact(candidateId: string) {
  return unstable_cache(
    () => fetchCandidateContact(candidateId),
    ["candidate-contact", candidateId],
    { revalidate: 3600, tags: ["races", `candidate:${candidateId}`] }
  )();
}

/* Summaries for saved-candidates lookups (Phase 2). */
export async function getCandidateSummaries(candidateIds: string[]) {
  if (candidateIds.length === 0) return [];
  const supabase = await createAnonServerClient();
  const { data } = await supabase
    .from("candidate")
    .select("candidate_id, legal_name, party, office_sought, official_site")
    .in("candidate_id", candidateIds);
  return data ?? [];
}
