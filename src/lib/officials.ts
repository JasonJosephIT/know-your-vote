/* Officials read layer (spec §5.2–5.3, §8 "Public loader contract", tickets
   P1-09 + P1-02 DTOs). The only module that reads the 0063 officials tables
   for public surfaces — E/F/G pages call these, never the service client.

   Guarantees, layered:
   1. RLS already hides every unverified or uncited row and every child of an
      unverified parent (0063). Public reads use the ANON client.
   2. These functions re-check verified_at/citations anyway — belt and braces
      for any future service-role path, which must filter public readiness
      itself because it bypasses RLS (§6).
   3. Surfacing is the pure rule in officials-surfacing.ts, applied
      server-side (H12): never "newest N", never party/importance, and a
      body without complete denominators hides votes for every member (H13).
      The DTO always carries window, coverage and reason.

   Errors are explicit states, never empty lies: a missing/unverified person
   is `not_found` (404), a database failure is `unavailable`, and an honest
   empty period says so only when its body checkpoint proves completeness.

   Caching (§8): keys include state, county, location-precision mapping
   version, person, source window and dataset/checkpoint version — a
   cookie-derived county response is never served to another county. */

import { createAnonServerClient } from "./supabase/server.ts";
import {
  bodyIsComplete,
  bySeatOrder,
  sponsorshipIsComplete,
  surfaceActions,
  votesWindowFor,
  BODY_FRESHNESS_HOURS,
  type ActionWindow,
  type BodyCompleteness,
} from "./officials-surfacing.ts";
import { positionOrder, POSITION_TYPES } from "./officials-positions.ts";
import type { NewsItem } from "../types/app.ts";
import type {
  CoverageState,
  OfficialAction,
  OfficialPersonCandidate,
  OfficialBodyCheckpoint,
  OfficialOffice,
  OfficialOfficeCounty,
  OfficialOfficeHolder,
  OfficialPerson,
  OfficialPersonNews,
  OfficialPortrait,
  OfficialTransitionAssertion,
  PositionType,
} from "../types/schema.ts";

/* ------------------------------------------------------------------ DTOs */

export type LocationPrecision =
  | "county_wide"
  | "partially_resolved"
  | "address_resolved"
  | "unavailable";

export type LoadState = "ok" | "not_found" | "unavailable";

export interface OfficialsScope {
  state: string;
  countyFips: string | null;
  /** Legacy kyv.district precision, if any — never a second source of truth. */
  district: string | null;
  precision: LocationPrecision;
}

export interface OfficialCard {
  person: OfficialPerson;
  office: OfficialOffice;
  tenure: OfficialOfficeHolder;
  /** From official_office_county: all | part | null when no verified mapping. */
  coverageRelation: "all" | "part" | null;
  /** null renders initials — never a missing-person placeholder (H07). */
  portrait: OfficialPortrait | null;
}

export interface RosterFreshness {
  /** Roster checkpoint `complete_through` when one exists. */
  completeThrough: string | null;
  lastReconciliation: string | null;
  stale: boolean;
}

export interface OfficialsLocationResult {
  state: LoadState;
  scope: OfficialsScope;
  officials: OfficialCard[];
  rosterFreshness: RosterFreshness;
  /** Reserved groups the directory labels "not yet covered"/"later". */
  uncoveredCategories: PositionType[];
  reason: string | null;
}

export interface SurfacedActionSet {
  votes: OfficialAction[];
  bills: OfficialAction[];
  window: ActionWindow;
  votesCoverage: BodyCompleteness;
  billCoverage: { complete: boolean; coverage: CoverageState; reason: string | null };
}

export interface OfficialProfileResult {
  state: LoadState;
  person: OfficialPerson | null;
  tenures: Array<{ tenure: OfficialOfficeHolder; office: OfficialOffice }>;
  actions: SurfacedActionSet | null;
  portrait: OfficialPortrait | null;
  /* Resolved public source URLs — source_id is an internal key, never a
     URL (C review: resolve, don't leak IDs into hrefs). */
  sources: Array<{ source_id: string; url: string; publisher: string }>;
  /* H18/H19 transition assertions for this person (P1-12/E): projected
     incoming names, certification state, scheduled countdown evidence. */
  transitions: OfficialTransitionAssertion[];
  reason: string | null;
}

/* P1-12 reader seams (E owns the reviewed association rows/UI): read-only
   accessors over official_person_candidate. NEVER name-only auto-link —
   only reviewed bridge rows move. */
export interface PersonCandidacy {
  candidate_id: string;
  legal_name: string;
  race_id: string | null;
  election: string | null;
  linkSourceId: string;
  linkVerifiedAt: string | null;
}

export interface PersonCandidaciesResult {
  state: LoadState;
  person: OfficialPerson | null;
  candidacies: PersonCandidacy[];
  reason: string | null;
}

export interface CandidatePersonResult {
  state: LoadState;
  candidate_id: string;
  person: OfficialPerson | null;
  linkVerified: boolean;
  reason: string | null;
}

export interface DirectoryFilters {
  state: string | null;
  countyFips: string | null;
  positionType: PositionType | null;
}

export interface DirectoryRow {
  office: OfficialOffice;
  tenure: OfficialOfficeHolder | null;
  person: OfficialPerson | null;
  coverageRelation: "all" | "part" | null;
}

export interface DirectoryResult {
  state: LoadState;
  /** One row per seat/tenure, never deduped by person (§8). */
  rows: DirectoryRow[];
  /** All 26 vocabulary groups in fixed order, with a label for each. */
  groups: Array<{ positionType: PositionType; label: string; rowCount: number }>;
  nextCursor: string | null;
  reason: string | null;
}

export interface OfficialNewsResult {
  state: LoadState;
  items: Array<{ news: NewsItem; relation: "named" | "related" }>;
  /** Exact distinct articles in the declared window, or null = unavailable. */
  exactCount: number | null;
  window: { start: string; end: string };
  sourceCheckStatus: "pending_audit" | "checked";
  nextCursor: string | null;
  reason: string | null;
}

export interface CertifiedResultsResult {
  state: LoadState;
  cycle: string;
  contests: Array<{
    contest_id: string;
    phase: OfficialTransitionAssertion["phase"];
    projection_status: OfficialTransitionAssertion["projection_status"];
    outcome_kind: OfficialTransitionAssertion["outcome_kind"];
    /* A2: `projectedName` now RESOLVES the person's display name (H18
       "names only"); `projectedPersonId` carries the stable ID additively
       for consumers that need identity. */
    /* The assertion's stable person (worker8 P1-12/projectionForPerson). */
    personId: string;
    projectedName: string | null;
    projectedPersonId: string | null;
    projectionAsOf: string | null;
    /* Evidence text: the certification instrument ref when the contest is
       certified, otherwise the projection basis (statute/canvass
       provenance). Text is never a certification claim — `phase` is. */
    certificationEvidence: string | null;
    /* Figures only ever come from certificate-backed fixtures (H16).
       `no_figures` is the decided-without-numbers case (unopposed under
       F.S. 101.151(7), elected_in_primary): never show totals for those
       (§9) — names and outcome kind only. */
    figures: "no_figures" | "certificate_backed_only" | "pending";
  }>;
  reason: string | null;
}

/* ------------------------------------------------- fetch seam (mockable) */

/* Narrow row-fetch contract. Production binds the Supabase anon client
   (parameterized .eq() filters only — no interpolated IDs); tests inject a
   stub. This is the "mocked Supabase client" seam. */
export interface OfficialsFetcher {
  getPerson(personId: string): Promise<OfficialPerson[]>;
  personTenures(personId: string): Promise<OfficialOfficeHolder[]>;
  countyTenures(countyFips: string): Promise<OfficialOfficeHolder[]>;
  allTenures(): Promise<OfficialOfficeHolder[]>;
  getOffices(ids: string[]): Promise<OfficialOffice[]>;
  getCoverage(officeIds: string[]): Promise<OfficialOfficeCounty[]>;
  personActions(holderIds: string[]): Promise<OfficialAction[]>;
  checkpoints(): Promise<OfficialBodyCheckpoint[]>;
  portraitsFor(personIds: string[]): Promise<OfficialPortrait[]>;
  personNews(personId: string): Promise<OfficialPersonNews[]>;
  getNews(ids: string[]): Promise<NewsItem[]>;
  transitionsForCycle(cycle: string): Promise<OfficialTransitionAssertion[]>;
  transitionsForPerson(personId: string): Promise<OfficialTransitionAssertion[]>;
  getSources(ids: string[]): Promise<SourceRow[]>;
  personCandidacies(personId: string): Promise<OfficialPersonCandidate[]>;
  personForCandidate(candidateId: string): Promise<OfficialPersonCandidate[]>;
  getCandidates(ids: string[]): Promise<CandidateRow[]>;
}

/* The source fields the public DTOs expose (source rows stay behind the
   fetcher). */
export interface SourceRow {
  source_id: string;
  url: string;
  publisher: string;
}

export interface CandidateRow {
  candidate_id: string;
  legal_name: string;
  race_id: string | null;
  election: string | null;
}

/* ------------------------------------------------------ input validation */

const STATE_RE = /^[A-Z]{2}$/;
const FIPS_RE = /^\d{5}$/;
const PERSON_ID_RE = /^per:[a-z0-9][a-z0-9-]{0,80}$/;

export function validState(s: string): boolean {
  return STATE_RE.test(s);
}
/* Format only — H10: geographic keys accept a second state without seeding
   one, so this never pins the FIPS to Florida. */
export function validCountyFips(f: string): boolean {
  return FIPS_RE.test(f);
}
export function validPersonId(id: string): boolean {
  return PERSON_ID_RE.test(id);
}

/* ------------------------------------------------------- pure assemblers */

/* A row is publishable when it is verified AND cited. official_person cites
   through identity_source_id; every other record through source_id. */
function cited<T extends { verified_at: string | null }>(r: T): boolean {
  const rec = r as Record<string, unknown>;
  const src = (rec["source_id"] ?? rec["identity_source_id"]) as string | null | undefined;
  return r.verified_at !== null && typeof src === "string" && src !== "";
}

function BY_ID<T>(rows: T[], key: keyof T & string): Map<string, T> {
  return new Map(rows.map((r) => [String(r[key]), r]));
}

function pickPortrait(rows: OfficialPortrait[], personId: string): OfficialPortrait | null {
  const mine = rows.filter((r) => r.person_id === personId && r.identity_verified_at && r.photo_source_id);
  /* Official portrait first; an `other` image only ever has founder
     confirmation (0063 CHECK), and initials win over anything unproven. */
  mine.sort((a, b) =>
    a.photo_source_kind === b.photo_source_kind
      ? a.portrait_id.localeCompare(b.portrait_id)
      : a.photo_source_kind === "official_portrait"
        ? -1
        : 1
  );
  return mine[0] ?? null;
}

export function assembleLocationRoster(
  rows: {
    persons: OfficialPerson[];
    holders: OfficialOfficeHolder[];
    offices: OfficialOffice[];
    coverage: OfficialOfficeCounty[];
    portraits: OfficialPortrait[];
  },
  scope: OfficialsScope,
  asOf: Date,
  roster: RosterFreshness
): OfficialsLocationResult {
  const offices = BY_ID(rows.offices.filter(cited), "office_id");
  const persons = BY_ID(rows.persons.filter(cited), "person_id");

  const cards: OfficialCard[] = [];
  for (const h of rows.holders) {
    if (!cited(h)) continue;
    const office = offices.get(h.office_id);
    const person = persons.get(h.person_id);
    if (!office || !person) continue; /* unverified/missing parent — never shown */
    if (h.tenure_status === "winner_elect" || h.tenure_status === "former") continue;
    /* County scope: a county-level seat belongs to its county; other seats
       reach the county through verified coverage rows (all or part). */
    let relation: "all" | "part" | null = null;
    if (scope.countyFips) {
      if (office.level === "county" && office.county_fips === scope.countyFips) {
        relation = "all";
      } else {
        const cov = rows.coverage.find(
          (c) => cited(c) && c.office_id === office.office_id && c.county_fips === scope.countyFips
        );
        relation = cov ? cov.relation : null;
        if (!cov && office.level === "county") continue; /* another county's seat */
        if (!cov && office.level !== "county") continue; /* no verified mapping */
      }
    }
    cards.push({
      person,
      office,
      tenure: h,
      coverageRelation: relation,
      portrait: pickPortrait(rows.portraits, person.person_id),
    });
  }

  cards.sort((a, b) =>
    bySeatOrder(
      {
        level: a.office.level,
        positionOrder: positionOrder(a.office.position_type),
        seat_sort_key: a.office.seat_sort_key,
        office_id: a.office.office_id,
      },
      {
        level: b.office.level,
        positionOrder: positionOrder(b.office.position_type),
        seat_sort_key: b.office.seat_sort_key,
        office_id: b.office.office_id,
      }
    )
  );

  return {
    state: "ok",
    scope,
    officials: cards,
    rosterFreshness: {
      completeThrough: roster.completeThrough,
      lastReconciliation: roster.lastReconciliation,
      stale: roster.stale,
    },
    uncoveredCategories: [],
    reason: cards.length === 0 ? "roster_empty_or_coverage_missing" : null,
  };
}

export function assembleProfile(
  rows: {
    persons: OfficialPerson[];
    holders: OfficialOfficeHolder[];
    offices: OfficialOffice[];
    actions: OfficialAction[];
    checkpoints: OfficialBodyCheckpoint[];
    portraits: OfficialPortrait[];
    sources: SourceRow[];
    transitions: OfficialTransitionAssertion[];
  },
  personId: string,
  asOf: Date
): OfficialProfileResult {
  const person = rows.persons.find((p) => p.person_id === personId && cited(p));
  if (!person) return { state: "not_found", person: null, tenures: [], actions: null, portrait: null, sources: [], transitions: [], reason: "unknown_or_unverified_person" };

  const offices = BY_ID(rows.offices.filter(cited), "office_id");
  const tenures = rows.holders
    .filter((h) => cited(h) && h.person_id === personId)
    .map((h) => ({ tenure: h, office: offices.get(h.office_id)! }))
    .filter((t) => !!t.office);

  const holderIds = tenures.map((t) => t.tenure.holder_id);
  const actions = rows.actions.filter((a) => cited(a) && holderIds.includes(a.holder_id));

  /* Vote completeness is judged PER BODY, against the whole body (§7). */
  const windows = votesWindowFor(asOf);
  const surfaced = surfaceActions(person, actions, windows, asOf);
  const bodies = [...new Set(actions.filter((a) => a.kind === "vote").map((a) => a.body_key))];
  let votesCoverage: BodyCompleteness | null = null;
  for (const body of bodies) {
    const cp = rows.checkpoints.find((c) => c.body_key === body && c.dataset === "votes") ?? null;
    /* No checkpoint or unverified checkpoint -> never complete (H13). */
    const catalog = {
      eligibleEventsInCatalog: cp?.expected_count ?? null,
      eligibleEventsParsed: cp?.parsed_count ?? null,
      paginationComplete: cp !== null && cp.coverage_state === "complete",
    };
    const rosterHist = {
      memberCellsExpected: cp?.expected_count ?? null,
      memberCellsReconciled: cp?.parsed_count ?? null,
      coveredTenuresApplicable: cp?.expected_count ?? null,
      coveredTenuresResolved: cp?.parsed_count ?? null,
      unexplainedGaps: cp ? cp.missing_ids.length : 1,
    };
    const verdict = bodyIsComplete(cp, catalog, rosterHist, asOf);
    votesCoverage = votesCoverage === null ? verdict : votesCoverage;
    if (!verdict.complete) votesCoverage = verdict;
  }
  if (votesCoverage === null) {
    votesCoverage = {
      complete: false,
      coverage: "unknown",
      reason: "zero_without_catalog",
      denominators: { events: "?/?", cells: "?/?", tenures: "?/?" },
    };
  }
  /* All-or-none: any incomplete body hides votes entirely (H13). */
  const votes = votesCoverage.complete ? surfaced.votes : [];

  const sponsorCp = rows.checkpoints.find((c) => c.dataset === "sponsorship") ?? null;
  const billCoverage = sponsorshipIsComplete(sponsorCp, asOf);
  /* Sponsorship is its own section (D04): incomplete sponsorship still
     lists the bills but flags "Bill records incomplete" — never a
     comprehensive/all-bills claim, never hidden by vote completeness. */
  const bills = surfaced.bills;

  /* Resolve real source URLs: source_id is a key, never a URL. */
  const sourceById = new Map(rows.sources.map((sr) => [sr.source_id, sr]));
  const sourceMap = new Map<string, { source_id: string; url: string; publisher: string }>();
  for (const a of actions) {
    const sr = sourceById.get(a.source_id);
    sourceMap.set(a.source_id, {
      source_id: a.source_id,
      url: sr?.url ?? "",
      publisher: sr?.publisher ?? "",
    });
  }

  return {
    state: "ok",
    person,
    tenures,
    actions: {
      votes,
      bills,
      window: windows,
      votesCoverage,
      billCoverage,
    },
    portrait: pickPortrait(rows.portraits, personId),
    sources: [...sourceMap.values()],
    transitions: rows.transitions.filter((t) => t.person_id === personId),
    reason: null,
  };
}

const DIRECTORY_GROUP_LABELS: Record<PositionType, string> = {
  president: "President",
  vice_president: "Vice President",
  us_senator: "U.S. Senator",
  us_representative: "U.S. Representative",
  governor: "Governor",
  lieutenant_governor: "Lieutenant Governor",
  attorney_general: "Attorney General",
  chief_financial_officer: "Chief Financial Officer",
  agriculture_commissioner: "Commissioner of Agriculture",
  state_senator: "State Senator",
  state_representative: "State Representative",
  county_commissioner: "County Commissioner",
  county_mayor: "County Mayor",
  county_executive: "County Executive",
  county_sheriff: "Not yet covered",
  county_clerk: "Not yet covered",
  county_comptroller: "Not yet covered",
  county_tax_collector: "Not yet covered",
  county_property_appraiser: "Not yet covered",
  county_supervisor_of_elections: "Not yet covered",
  school_board: "Not yet covered",
  school_superintendent: "Not yet covered",
  judicial: "Not yet covered",
  mayor: "Coming in a later update",
  city_council: "Coming in a later update",
  special_district: "Coming in a later update",
};

export function assembleDirectory(
  rows: {
    persons: OfficialPerson[];
    holders: OfficialOfficeHolder[];
    offices: OfficialOffice[];
    coverage: OfficialOfficeCounty[];
  },
  filters: DirectoryFilters,
  cursor: string | null
): DirectoryResult {
  void cursor;
  const offices = rows.offices.filter(cited);
  const persons = BY_ID(rows.persons.filter(cited), "person_id");
  const holdersByOffice = new Map<string, OfficialOfficeHolder[]>();
  for (const h of rows.holders) {
    if (!cited(h)) continue;
    const list = holdersByOffice.get(h.office_id) ?? [];
    list.push(h);
    holdersByOffice.set(h.office_id, list);
  }

  const rowsOut: DirectoryRow[] = [];
  for (const office of offices) {
    if (filters.state && office.state_postal !== filters.state) continue;
    if (filters.positionType && office.position_type !== filters.positionType) continue;
    let relation: "all" | "part" | null = null;
    if (filters.countyFips) {
      if (office.level === "county" && office.county_fips === filters.countyFips) relation = "all";
      else {
        const cov = rows.coverage.find(
          (c) => cited(c) && c.office_id === office.office_id && c.county_fips === filters.countyFips
        );
        if (!cov) continue; /* county filter = intersection semantics (§5.3) */
        relation = cov.relation;
      }
    }
    const holders = (holdersByOffice.get(office.office_id) ?? []).sort((a, b) =>
      a.holder_id.localeCompare(b.holder_id)
    );
    if (holders.length === 0) {
      rowsOut.push({ office, tenure: null, person: null, coverageRelation: relation });
    }
    for (const h of holders) {
      rowsOut.push({
        office,
        tenure: h,
        person: persons.get(h.person_id) ?? null,
        coverageRelation: relation,
      });
    }
  }

  rowsOut.sort((a, b) =>
    bySeatOrder(
      {
        level: a.office.level,
        positionOrder: positionOrder(a.office.position_type),
        seat_sort_key: a.office.seat_sort_key,
        office_id: a.office.office_id,
      },
      {
        level: b.office.level,
        positionOrder: positionOrder(b.office.position_type),
        seat_sort_key: b.office.seat_sort_key,
        office_id: b.office.office_id,
      }
    )
  );

  const groups = POSITION_TYPES.map((positionType) => ({
    positionType,
    label: DIRECTORY_GROUP_LABELS[positionType],
    rowCount: rowsOut.filter((r) => r.office.position_type === positionType).length,
  }));

  return {
    state: "ok",
    rows: rowsOut,
    groups,
    nextCursor: null,
    reason: null,
  };
}

export function assemblePersonNews(
  rows: {
    personNews: OfficialPersonNews[];
    news: NewsItem[];
  },
  personId: string,
  asOf: Date,
  windowDays = 30
): OfficialNewsResult {
  const start = new Date(asOf.getTime() - windowDays * 864e5);
  const newsById = BY_ID(rows.news, "id");
  const items: Array<{ news: NewsItem; relation: "named" | "related" }> = [];
  const seen = new Set<string>();
  for (const link of rows.personNews) {
    if (!cited(link) || link.person_id !== personId) continue;
    const n = newsById.get(link.news_item_id);
    if (!n) continue;
    const t = new Date(n.published_at).getTime();
    if (t < start.getTime() || t > asOf.getTime()) continue;
    /* Person relation applied BEFORE pagination and distinct counting (§8):
       one article per row set, several people may attach, no "main" person. */
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    items.push({ news: n, relation: link.relation });
  }
  items.sort((a, b) => new Date(b.news.published_at).getTime() - new Date(a.news.published_at).getTime());
  return {
    state: "ok",
    items,
    exactCount: items.length,
    window: { start: start.toISOString(), end: asOf.toISOString() },
    sourceCheckStatus: "pending_audit",
    nextCursor: null,
    reason: items.length === 0 ? "no_stories_in_window" : null,
  };
}

export function assembleCertifiedResults(
  transitions: OfficialTransitionAssertion[],
  cycle: string,
  persons: OfficialPerson[] = []
): CertifiedResultsResult {
  const byContest = new Map<string, OfficialTransitionAssertion>();
  for (const t of transitions) {
    if (!cited(t)) continue;
    if (t.retracted_at) continue;
    byContest.set(t.contest_id, t); /* latest reviewed assertion wins; history stays in the table */
  }
  const nameOf = (personId: string): string | null =>
    persons.find((p) => p.person_id === personId)?.display_name ?? null;
  return {
    state: "ok",
    cycle,
    contests: [...byContest.values()].map((t) => {
      /* A1 public-seam gate: a certified phase needs a REAL instrument ref.
         Missing or "pending attachment" evidence demotes to unofficial —
         pending certification can never pass this seam. */
      const claimsCertification =
        t.phase === "certified_winner_elect" || t.phase === "took_office";
      const refPendingOrMissing =
        t.actual_certification_ref === null || /pending/i.test(t.actual_certification_ref);
      const phase =
        claimsCertification && refPendingOrMissing ? "unofficial" : t.phase;
      const projected = t.projection_status === "projected";
      return {
        contest_id: t.contest_id,
        phase,
        projection_status: t.projection_status,
        outcome_kind: t.outcome_kind,
        personId: t.person_id,
        projectedPersonId: projected ? t.person_id : null,
        projectedName: projected ? nameOf(t.person_id) : null,
        projectionAsOf: t.projection_as_of,
        certificationEvidence: t.actual_certification_ref ?? t.projection_basis,
        figures:
          t.outcome_kind === "unopposed" || t.outcome_kind === "elected_in_primary"
            ? "no_figures"
            : phase === "certified_winner_elect" || phase === "took_office"
              ? "certificate_backed_only"
              : "pending",
      };
    }),
    reason: null,
  };
}

/* ---------------------------------------------------- cache key contract */

/* §8: keys include state, county, precision/district mapping version,
   person, source-window and dataset/checkpoint version. A cookie-derived
   county response can never be served to another county — the county is in
   the key. */
export function officialsCacheKey(
  parts: Array<string | number | null | undefined>
): string {
  return ["officials", ...parts.map((p) => (p === null || p === undefined ? "-" : String(p)))].join(":");
}

export const LOADER_REVALIDATE_SECONDS = 15 * 60; /* D09: at most 15 minutes */

/* ------------------------------------------ public loaders (anon + cache) */

/* Supabase returns errors as VALUES (data null + error set). Swallowing
   `error` turns a DB outage into an empty result — which downstream reads
   as "no person" (404) or "verified empty coverage". §8 requires the
   opposite: missing/unverified person -> not_found, DB outage ->
   unavailable. Every fetcher method goes through here, so a failed read
   THROWS and withFetcher maps it to `unavailable`; a genuinely empty
   result (no error, zero rows) stays an empty array. */
export function rowsOrThrow<T>(res: { data: T[] | null; error: { message?: string } | null }): T[] {
  if (res.error) {
    throw new Error(`officials read failure: ${res.error.message ?? "unknown error"}`);
  }
  return res.data ?? [];
}

/* Minimal supabase-client shape the fetcher needs (tests inject a mock
   that returns error-as-value the way the real client does). */
type QueryResult = { data: unknown[] | null; error: { message?: string } | null };

export interface SupabaseLike {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: string): PromiseLike<QueryResult>;
      in(col: string, vals: string[]): PromiseLike<QueryResult>;
    } & PromiseLike<QueryResult>;
  };
}

export function fetcherWithClient(getClient: () => Promise<SupabaseLike>): OfficialsFetcher {
  return {
    async getPerson(personId) {
      return rowsOrThrow(await (await getClient()).from("official_person").select("*").eq("person_id", personId)) as OfficialPerson[];
    },
    async personTenures(personId) {
      return rowsOrThrow(await (await getClient()).from("official_office_holder").select("*").eq("person_id", personId)) as OfficialOfficeHolder[];
    },
    async countyTenures(countyFips) {
      return rowsOrThrow(await (await getClient()).from("official_office_holder").select("*").eq("county_fips", countyFips)) as OfficialOfficeHolder[];
    },
    async allTenures() {
      return rowsOrThrow(await (await getClient()).from("official_office_holder").select("*")) as OfficialOfficeHolder[];
    },
    async getOffices(ids) {
      return rowsOrThrow(await (await getClient()).from("official_office").select("*").in("office_id", ids)) as OfficialOffice[];
    },
    async getCoverage(officeIds) {
      return rowsOrThrow(await (await getClient()).from("official_office_county").select("*").in("office_id", officeIds)) as OfficialOfficeCounty[];
    },
    async personActions(holderIds) {
      return rowsOrThrow(await (await getClient()).from("official_action").select("*").in("holder_id", holderIds)) as OfficialAction[];
    },
    async checkpoints() {
      return rowsOrThrow(await (await getClient()).from("official_body_checkpoint").select("*")) as OfficialBodyCheckpoint[];
    },
    async portraitsFor(personIds) {
      return rowsOrThrow(await (await getClient()).from("official_portrait").select("*").in("person_id", personIds)) as OfficialPortrait[];
    },
    async personNews(personId) {
      return rowsOrThrow(await (await getClient()).from("official_person_news").select("*").eq("person_id", personId)) as OfficialPersonNews[];
    },
    async getNews(ids) {
      return rowsOrThrow(await (await getClient()).from("news_item").select("*").in("id", ids)) as NewsItem[];
    },
    async transitionsForCycle(cycle) {
      return rowsOrThrow(await (await getClient()).from("official_transition_assertion").select("*").eq("cycle_key", cycle)) as OfficialTransitionAssertion[];
    },
    async transitionsForPerson(personId) {
      return rowsOrThrow(await (await getClient()).from("official_transition_assertion").select("*").eq("person_id", personId)) as OfficialTransitionAssertion[];
    },
    async getSources(ids) {
      return rowsOrThrow(
        await (await getClient()).from("source").select("source_id, url, publisher").in("source_id", ids)
      ) as SourceRow[];
    },
    async personCandidacies(personId) {
      return rowsOrThrow(await (await getClient()).from("official_person_candidate").select("*").eq("person_id", personId)) as OfficialPersonCandidate[];
    },
    async personForCandidate(candidateId) {
      return rowsOrThrow(await (await getClient()).from("official_person_candidate").select("*").eq("candidate_id", candidateId)) as OfficialPersonCandidate[];
    },
    async getCandidates(ids) {
      return rowsOrThrow(
        await (await getClient()).from("candidate").select("candidate_id, legal_name, race_id, election").in("candidate_id", ids)
      ) as CandidateRow[];
    },
  };
}

function anonFetcher(): OfficialsFetcher {
  /* Parameterized filters only (§8): callers validated state/FIPS/person
     IDs above; nothing is interpolated into .or() or raw SQL. */
  return fetcherWithClient(async () => (await createAnonServerClient()) as unknown as SupabaseLike);
}

/* P1-12 reader seams (names as consumed by worker8's transition-view
   work): reviewed official_person_candidate rows only — never name-only
   auto-link. E owns writing the reviewed rows; this side only reads. */
export async function personCandidates(
  personId: string,
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<PersonCandidaciesResult> {
  if (!validPersonId(personId)) {
    return { state: "not_found", person: null, candidacies: [], reason: "invalid_person_id" };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const persons = await f.getPerson(personId);
    const links = await f.personCandidacies(personId);
    const candidates = await f.getCandidates([...new Set(links.map((l) => l.candidate_id))]);
    const byId = new Map(candidates.map((c) => [c.candidate_id, c]));
    return {
      person: persons.find((p) => p.person_id === personId && cited(p)) ?? null,
      candidacies: links
        .filter(cited)
        .map((l) => {
          const c = byId.get(l.candidate_id);
          return c
            ? {
                candidate_id: c.candidate_id,
                legal_name: c.legal_name,
                race_id: c.race_id,
                election: c.election,
                linkSourceId: l.source_id,
                linkVerifiedAt: l.verified_at,
              }
            : null;
        })
        .filter((x): x is PersonCandidacy => x !== null),
    };
  });
  if (!fetched.result) {
    return { state: "unavailable", person: null, candidacies: [], reason: fetched.error };
  }
  return {
    state: fetched.result.person ? "ok" : "not_found",
    person: fetched.result.person,
    candidacies: fetched.result.candidacies,
    reason: fetched.result.person ? null : "unknown_or_unverified_person",
  };
}

export async function candidatePerson(
  candidateId: string,
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<CandidatePersonResult> {
  if (!/^[A-Za-z0-9._:-]{1,80}$/.test(candidateId)) {
    return { state: "not_found", candidate_id: candidateId, person: null, linkVerified: false, reason: "invalid_candidate_id" };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const links = await f.personForCandidate(candidateId);
    const reviewed = links.filter(cited);
    if (reviewed.length === 0) return { person: null, linkVerified: false };
    /* One candidate links to at most one VERIFIED person (0063 partial
       unique) — if data ever disagrees, resolve nothing. */
    const personIds = [...new Set(reviewed.map((l) => l.person_id))];
    if (personIds.length > 1) return { person: null, linkVerified: false };
    const persons = await f.getPerson(personIds[0]);
    return {
      person: persons.find((p) => p.person_id === personIds[0] && cited(p)) ?? null,
      linkVerified: true,
    };
  });
  if (!fetched.result) {
    return { state: "unavailable", candidate_id: candidateId, person: null, linkVerified: false, reason: fetched.error };
  }
  return {
    state: fetched.result.person ? "ok" : "not_found",
    candidate_id: candidateId,
    person: fetched.result.person,
    linkVerified: fetched.result.linkVerified,
    reason: fetched.result.person ? null : "no_reviewed_person_link",
  };
}

async function withFetcher<T>(
  fetcher: OfficialsFetcher,
  run: (f: OfficialsFetcher) => Promise<T>
): Promise<{ result: T | null; error: string | null }> {
  try {
    return { result: await run(fetcher), error: null };
  } catch {
    return { result: null, error: "db_unavailable" };
  }
}

export async function getOfficialsForLocation(
  scope: OfficialsScope,
  asOf: Date = new Date(),
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<OfficialsLocationResult> {
  if (!validState(scope.state) || (scope.countyFips && !validCountyFips(scope.countyFips))) {
    return {
      state: "unavailable",
      scope,
      officials: [],
      rosterFreshness: { completeThrough: null, lastReconciliation: null, stale: true },
      uncoveredCategories: [],
      reason: "invalid_scope",
    };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const holders = scope.countyFips ? await f.countyTenures(scope.countyFips) : await f.allTenures();
    const officeIds = [...new Set(holders.map((h) => h.office_id))];
    const personIds = [...new Set(holders.map((h) => h.person_id))];
    const [offices, coverage, persons, portraits] = await Promise.all([
      f.getOffices(officeIds),
      f.getCoverage(officeIds),
      Promise.all(personIds.map((p) => f.getPerson(p))).then((rs) => rs.flat()),
      f.portraitsFor(personIds),
    ]);
    return assembleLocationRoster(
      { persons, holders, offices, coverage, portraits },
      scope,
      asOf,
      { completeThrough: null, lastReconciliation: null, stale: false }
    );
  });
  if (!fetched.result) {
    return {
      state: "unavailable",
      scope,
      officials: [],
      rosterFreshness: { completeThrough: null, lastReconciliation: null, stale: true },
      uncoveredCategories: [],
      reason: fetched.error,
    };
  }
  return fetched.result;
}

export async function getOfficial(
  personId: string,
  asOf: Date = new Date(),
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<OfficialProfileResult> {
  if (!validPersonId(personId)) {
    return { state: "not_found", person: null, tenures: [], actions: null, portrait: null, sources: [], transitions: [], reason: "invalid_person_id" };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const persons = await f.getPerson(personId);
    const holders = await f.personTenures(personId);
    const offices = await f.getOffices([...new Set(holders.map((h) => h.office_id))]);
    const actions = await f.personActions([...new Set(holders.map((h) => h.holder_id))]);
    const checkpoints = await f.checkpoints();
    const portraits = await f.portraitsFor([personId]);
    const transitions = await f.transitionsForPerson(personId);
    const sources = await f.getSources([...new Set(actions.map((a) => a.source_id))]);
    return assembleProfile(
      { persons, holders, offices, actions, checkpoints, portraits, sources, transitions },
      personId,
      asOf
    );
  });
  return (
    fetched.result ?? {
      state: "unavailable",
      person: null,
      tenures: [],
      actions: null,
      portrait: null,
      sources: [],
      transitions: [],
      reason: fetched.error,
    }
  );
}

export async function getOfficialsDirectory(
  filters: DirectoryFilters,
  _cursor: string | null = null,
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<DirectoryResult> {
  /* Cursor pagination lands with action volume; the ordering is already
     deterministic (§8), so the first page is the whole set for now. */
  void _cursor;
  if ((filters.state && !validState(filters.state)) || (filters.countyFips && !validCountyFips(filters.countyFips))) {
    return { state: "unavailable", rows: [], groups: [], nextCursor: null, reason: "invalid_filters" };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const holders = await f.allTenures();
    const officeIds = [...new Set(holders.map((h) => h.office_id))];
    const [offices, coverage, persons] = await Promise.all([
      f.getOffices(officeIds),
      f.getCoverage(officeIds),
      Promise.all([...new Set(holders.map((h) => h.person_id))].map((p) => f.getPerson(p))).then((rs) => rs.flat()),
    ]);
    return assembleDirectory({ persons, holders, offices, coverage }, filters, null);
  });
  return fetched.result ?? { state: "unavailable", rows: [], groups: [], nextCursor: null, reason: fetched.error };
}

export async function getOfficialNews(
  personId: string,
  scope: OfficialsScope,
  asOf: Date = new Date(),
  _cursor: string | null = null,
  fetcher: OfficialsFetcher = anonFetcher()
): Promise<OfficialNewsResult> {
  void _cursor;
  if (!validPersonId(personId)) {
    return { state: "not_found", items: [], exactCount: null, window: { start: "", end: "" }, sourceCheckStatus: "pending_audit", nextCursor: null, reason: "invalid_person_id" };
  }
  const fetched = await withFetcher(fetcher, async (f) => {
    const personNews = await f.personNews(personId);
    const news = await f.getNews([...new Set(personNews.map((l) => l.news_item_id))]);
    return assemblePersonNews({ personNews, news }, personId, asOf);
  });
  return (
    fetched.result ?? {
      state: "unavailable",
      items: [],
      exactCount: null,
      window: { start: "", end: "" },
      sourceCheckStatus: "pending_audit",
      nextCursor: null,
      reason: fetched.error,
    }
  );
}

/* §8 seam `getCertifiedResults(cycle)`. P1-02 persists the transition
   assertions (0063) and this reader returns per-contest evidence STATUS and
   names-only projections (H18). P1-15 (packet H) owns the reviewed
   snapshot/import behind the rows; this function never falls back to
   unofficial figures and never labels anyone a winner before certification. */
export async function getCertifiedResults(cycle: string, fetcher: OfficialsFetcher = anonFetcher()): Promise<CertifiedResultsResult> {
  const fetched = await withFetcher(fetcher, async (f) => {
    const transitions = await f.transitionsForCycle(cycle);
    const persons = (
      await Promise.all([...new Set(transitions.map((t) => t.person_id))].map((p) => f.getPerson(p)))
    ).flat();
    return assembleCertifiedResults(transitions, cycle, persons);
  });
  return fetched.result ?? { state: "unavailable", cycle, contests: [], reason: fetched.error };
}

/* Cache wrappers for route/server use. The cache key embeds every §8
   dimension so a cookie-derived county response can never leak across
   counties or precision states. */
/* next/cache is imported lazily so this module loads under plain Node
   (the verify scripts) as well as inside Next server rendering. */
export const cachedOfficialsForLocation = async (scope: OfficialsScope, asOf: Date) => {
  const { unstable_cache } = await import("next/cache");
  return unstable_cache(
    async () => getOfficialsForLocation(scope, asOf),
    [officialsCacheKey([scope.state, scope.countyFips, scope.precision, "map-v1", "roster", "cp-v1"])],
    { revalidate: LOADER_REVALIDATE_SECONDS }
  )();
};

export const cachedOfficial = async (personId: string, asOf: Date) => {
  const { unstable_cache } = await import("next/cache");
  return unstable_cache(
    async () => getOfficial(personId, asOf),
    [officialsCacheKey([personId, votesWindowFor(asOf).start.toISOString(), "actions", "cp-v1"])],
    { revalidate: LOADER_REVALIDATE_SECONDS }
  )();
};

export const cachedOfficialNews = async (personId: string, scope: OfficialsScope, asOf: Date) => {
  const { unstable_cache } = await import("next/cache");
  return unstable_cache(
    async () => getOfficialNews(personId, scope, asOf),
    [officialsCacheKey([personId, scope.state, scope.countyFips, "news-30d", "cp-v1"])],
    { revalidate: LOADER_REVALIDATE_SECONDS }
  )();
};

export { BODY_FRESHNESS_HOURS };
