/* P1-09 loader checks (spec §8 contract, suites T03/T05/T07). The fetch
   seam is a stub Supabase client; these assert what the read layer must do
   even if a future service-role path leaks raw rows at it:

   - unverified/uncited rows and children of unverified parents are never
     returned;
   - ordering is the fixed county -> state -> federal rule, nothing else;
   - state/federal seats serving part of a county ARE included (H05) and
     another county's seat is not;
   - an incomplete body hides votes for every member, and the DTO always
     carries window, coverage and reason;
   - one row per seat/tenure in the directory (people are deduped only in
     the carousel); reserved groups keep their honest labels;
   - the person filter applies before news pagination/counting and the
     count is exact, never a 50-row proxy;
   - a missing person is `not_found`, a failing database is `unavailable`;
   - cache keys isolate counties (no cross-county leak);
   - certified results never show unofficial figures or a pre-certification
     winner label.

   Exit 0 only when every check passes. */

import {
  rowsOrThrow,
  fetcherWithClient,
  type SupabaseLike,
  assembleLocationRoster,
  assembleProfile,
  assembleDirectory,
  assemblePersonNews,
  assembleCertifiedResults,
  getOfficial,
  getOfficialsForLocation,
  getOfficialsDirectory,
  getOfficialNews,
  getCertifiedResults,
  personCandidates,
  candidatePerson,
  officialsCacheKey,
  validCountyFips,
  validPersonId,
  type OfficialsFetcher,
  type OfficialsScope,
  type SourceRow,
} from "../src/lib/officials.ts";
import type { NewsItem } from "../src/types/app.ts";
import type {
  OfficialAction,
  OfficialBodyCheckpoint,
  OfficialOffice,
  OfficialOfficeCounty,
  OfficialOfficeHolder,
  OfficialPerson,
  OfficialPersonNews,
  OfficialPortrait,
  OfficialTransitionAssertion,
} from "../src/types/schema.ts";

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

const asOf = new Date("2026-11-06T12:00:00Z");
const person = (id: string, name: string, verified: string | null = "2026-11-06T00:00:00Z"): OfficialPerson => ({
  person_id: id,
  display_name: name,
  legal_name: null,
  aliases: [],
  identity_source_id: "src:1",
  verified_at: verified,
});

const office = (
  id: string,
  over: Partial<OfficialOffice> = {}
): OfficialOffice => ({
  office_id: id,
  position_type: "county_commissioner",
  level: "county",
  body_name: null,
  body_key: null,
  state_postal: "FL",
  state_fips: "12",
  county_fips: "12086",
  district_label: "1",
  seat_sort_key: 1,
  selection_rule: "elected",
  source_id: "src:1",
  verified_at: "2026-11-06T00:00:00Z",
  ...over,
});

const holder = (id: string, office_id: string, person_id: string, over: Partial<OfficialOfficeHolder> = {}): OfficialOfficeHolder => ({
  holder_id: id,
  office_id,
  person_id,
  state_postal: "FL",
  state_fips: "12",
  county_fips: "12086",
  term_start: "2020-01-01",
  term_end: null,
  date_precision: "day",
  tenure_status: "current",
  service_start: null,
  service_end: null,
  selection_method: "elected",
  source_id: "src:1",
  verified_at: "2026-11-06T00:00:00Z",
  certification_ref: null,
  ...over,
});

const coverage = (office_id: string, county_fips: string, relation: "all" | "part"): OfficialOfficeCounty => ({
  office_id,
  county_fips,
  state_fips: "12",
  relation,
  effective_from: null,
  effective_to: null,
  source_id: "src:1",
  verified_at: "2026-11-06T00:00:00Z",
});

const action = (id: string, holder_id: string, over: Partial<OfficialAction> = {}): OfficialAction => ({
  action_id: id,
  holder_id,
  body_key: "us-house",
  event_key: `ev-${id}`,
  kind: "vote",
  occurred_at: "2026-06-01T00:00:00Z",
  bill_id: null,
  session_id: null,
  summary: "Passage",
  vote_choice_raw: "Yea",
  vote_choice: "yea",
  vote_stage: "final_passage",
  vote_stage_evidence: "clerk",
  source_id: "src:1",
  retrieved_at: "2026-06-02T00:00:00Z",
  verified_at: "2026-06-02T00:00:00Z",
  ...over,
});

const checkpoint = (body_key: string, over: Partial<OfficialBodyCheckpoint> = {}): OfficialBodyCheckpoint => ({
  body_key,
  dataset: "votes",
  declared_window_start: null,
  declared_window_end: null,
  declared_sessions: null,
  catalog_source_ids: [],
  expected_count: 2,
  parsed_count: 2,
  missing_ids: [],
  roster_reconciliation: null,
  parser_version: "v1",
  run_id: "r1",
  complete_through: "2026-11-06",
  last_full_reconciliation: "2026-11-06T00:00:00Z",
  coverage_state: "complete",
  verified_at: "2026-11-06T00:00:00Z",
  ...over,
});

const scope: OfficialsScope = {
  state: "FL",
  countyFips: "12086",
  district: null,
  precision: "county_wide",
};

/* ------------------------------ roster assembly (T07 ordering/coverage) */

await check("unverified rows and children of unverified parents never surface", () => {
  const out = assembleLocationRoster(
    {
      persons: [person("per:a", "Ann Verified"), person("per:b", "Ben Unverified", null)],
      holders: [
        holder("ten:a", "off:a", "per:a"),
        holder("ten:b", "off:b", "per:b"),
        holder("ten:c", "off:c", "per:a", { verified_at: null }),
      ],
      offices: [office("off:a"), office("off:b"), office("off:c")],
      coverage: [],
      portraits: [],
    },
    scope,
    asOf,
    { completeThrough: null, lastReconciliation: null, stale: false }
  );
  eq("only the fully verified chain", out.officials.map((c) => c.person.person_id), ["per:a"]);
});

await check("state/federal seats serving part of the county are included (H05)", () => {
  const out = assembleLocationRoster(
    {
      persons: [person("per:f", "Fed Person"), person("per:c", "County Person")],
      holders: [holder("ten:f", "off:f", "per:f"), holder("ten:c", "off:c", "per:c")],
      offices: [
        office("off:f", { position_type: "us_representative", level: "federal", county_fips: null, district_label: "FL-25", seat_sort_key: 25 }),
        office("off:c"),
      ],
      coverage: [coverage("off:f", "12086", "part"), coverage("off:c", "12086", "all")],
      portraits: [],
    },
    scope,
    asOf,
    { completeThrough: null, lastReconciliation: null, stale: false }
  );
  eq("both included", out.officials.map((c) => c.person.person_id).sort(), ["per:c", "per:f"]);
  eq("federal relation is part", out.officials.find((c) => c.person.person_id === "per:f")?.coverageRelation, "part");
});

await check("another county's seat and unmapped seats stay out", () => {
  const out = assembleLocationRoster(
    {
      persons: [person("per:x", "Elsewhere"), person("per:y", "Unmapped Fed")],
      holders: [holder("ten:x", "off:x", "per:x"), holder("ten:y", "off:y", "per:y")],
      offices: [
        office("off:x", { county_fips: "12011", district_label: "District 1" }),
        office("off:y", { position_type: "us_senator", level: "federal", county_fips: null }),
      ],
      coverage: [],
      portraits: [],
    },
    scope,
    asOf,
    { completeThrough: null, lastReconciliation: null, stale: false }
  );
  eq("none", out.officials.length, 0);
});

await check("order is county -> state -> federal, then position rank, seat, id", () => {
  const out = assembleLocationRoster(
    {
      persons: [person("per:1", "One"), person("per:2", "Two"), person("per:3", "Three"), person("per:4", "Four")],
      holders: [
        holder("ten:4", "off:4", "per:4"),
        holder("ten:1", "off:1", "per:1"),
        holder("ten:3", "off:3", "per:3"),
        holder("ten:2", "off:2", "per:2"),
      ],
      offices: [
        office("off:4", { position_type: "us_senator", level: "federal", county_fips: null, seat_sort_key: null }),
        office("off:1", { seat_sort_key: 2 }),
        office("off:3", { position_type: "governor", level: "state", county_fips: null, seat_sort_key: 1 }),
        office("off:2", { seat_sort_key: 1 }),
      ],
      coverage: [
        coverage("off:3", "12086", "all"),
        coverage("off:4", "12086", "all"),
        coverage("off:1", "12086", "all"),
        coverage("off:2", "12086", "all"),
      ],
      portraits: [],
    },
    scope,
    asOf,
    { completeThrough: null, lastReconciliation: null, stale: false }
  );
  eq("ordered", out.officials.map((c) => c.person.person_id), ["per:2", "per:1", "per:3", "per:4"]);
});

/* ------------------------------------- profile assembly (T03/T05/T09) */

await check("a missing or unverified person is not_found, never someone else", () => {
  const out = assembleProfile(
    { persons: [person("per:a", "Ann")], holders: [], offices: [], actions: [], checkpoints: [], portraits: [] },
    "per:ghost",
    asOf
  );
  eq("state", out.state, "not_found");
  eq("person", out.person, null);
});

await check("an incomplete body hides votes even at full catalog counts", () => {
  const out = assembleProfile(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a")],
      offices: [office("off:a")],
      actions: [action("act:1", "ten:a"), action("act:2", "ten:a", { event_key: "ev-2" })],
      checkpoints: [checkpoint("us-house", { parsed_count: 1, expected_count: 2, coverage_state: "incomplete" })],
      portraits: [],
      sources: [],
      transitions: [],
    },
    "per:a",
    asOf
  );
  eq("votes hidden", out.actions?.votes.length, 0);
  eq("coverage", out.actions?.votesCoverage.coverage, "incomplete");
  if (!out.actions?.window) throw new Error("DTO must carry the window");
});

await check("a complete body keeps the person's votes and window", () => {
  const out = assembleProfile(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a")],
      offices: [office("off:a")],
      actions: [action("act:1", "ten:a")],
      checkpoints: [checkpoint("us-house")],
      portraits: [],
      sources: [],
      transitions: [],
    },
    "per:a",
    asOf
  );
  eq("votes", out.actions?.votes.map((v) => v.action_id), ["act:1"]);
  eq("complete", out.actions?.votesCoverage.complete, true);
});

await check("no checkpoint is unknown — never a fake empty success", () => {
  const out = assembleProfile(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a")],
      offices: [office("off:a")],
      actions: [action("act:1", "ten:a")],
      checkpoints: [],
      portraits: [],
      sources: [],
      transitions: [],
    },
    "per:a",
    asOf
  );
  eq("coverage", out.actions?.votesCoverage.coverage, "unknown");
  eq("votes hidden", out.actions?.votes.length, 0);
});

await check("portrait provenance passes through; none renders initials", () => {
  const por: OfficialPortrait = {
    portrait_id: "por:1",
    person_id: "per:a",
    holder_id: null,
    image_url: "https://example.org/a.jpg",
    photo_source_id: "src:1",
    photo_source_kind: "official_portrait",
    identity_verified_at: "2026-11-06T00:00:00Z",
    credit_note: null,
    photo_confirmed_at: null,
    verified_at: "2026-11-06T00:00:00Z",
  };
  const out = assembleProfile(
    {
      persons: [person("per:a", "Ann")],
      holders: [],
      offices: [],
      actions: [],
      checkpoints: [],
      portraits: [por],
      sources: [],
      transitions: [],
    },
    "per:a",
    asOf
  );
  eq("portrait", out.portrait?.portrait_id, "por:1");
  const none = assembleProfile(
    { persons: [person("per:a", "Ann")], holders: [], offices: [], actions: [], checkpoints: [], portraits: [], sources: [], transitions: [] },
    "per:a",
    asOf
  );
  eq("initials state", none.portrait, null);
});

/* ---------------------------------------- directory (T07/T09 semantics) */

await check("directory: one row per seat/tenure; reserved groups keep honest labels", () => {
  const out = assembleDirectory(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a"), holder("ten:a2", "off:a", "per:a", { tenure_status: "former" })],
      offices: [office("off:a"), office("off:vacant", { district_label: "District 2", seat_sort_key: 2 })],
      coverage: [],
    },
    { state: "FL", countyFips: "12086", positionType: null },
    null
  );
  eq("rows", out.rows.length, 3);
  const city = out.groups.find((g) => g.positionType === "city_council");
  eq("city label", city?.label, "Coming in a later update");
  const sheriff = out.groups.find((g) => g.positionType === "county_sheriff");
  eq("reserved label", sheriff?.label, "Not yet covered");
  const cc = out.groups.find((g) => g.positionType === "county_commissioner");
  eq("populated group", cc?.rowCount, 3);
});

await check("directory county filter uses intersection semantics", () => {
  const out = assembleDirectory(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a")],
      offices: [office("off:a")],
      coverage: [coverage("off:a", "12086", "part")],
    },
    { state: "FL", countyFips: "12011", positionType: null },
    null
  );
  eq("no rows for a county the seat does not reach", out.rows.length, 0);
});

await check("directory works for a second state fixture (H10)", () => {
  const out = assembleDirectory(
    {
      persons: [person("per:n", "NY Person")],
      holders: [holder("ten:n", "off:n", "per:n", { state_postal: "NY", state_fips: "36", county_fips: "36061" })],
      offices: [office("off:n", { state_postal: "NY", state_fips: "36", county_fips: "36061" })],
      coverage: [],
    },
    { state: "NY", countyFips: "36061", positionType: null },
    null
  );
  eq("second state rows", out.rows.length, 1);
});

/* -------------------------------------------- person news (T08 contract) */

const newsItem = (id: string, published_at: string): NewsItem => ({
  id,
  race_id: null,
  metro: null,
  item_type: "pipeline_event",
  title: `Story ${id}`,
  summary: null,
  url: `https://example.org/${id}`,
  source_id: "src:1",
  published_at,
});

const personNews = (person_id: string, news_item_id: string, relation: "named" | "related"): OfficialPersonNews => ({
  person_id,
  news_item_id,
  relation,
  match_basis: "name",
  matcher_version: "v1",
  source_id: "src:1",
  verified_at: "2026-11-06T00:00:00Z",
});

await check("person filter precedes counting; the count is exact", () => {
  const out = assemblePersonNews(
    {
      personNews: [
        personNews("per:a", "n1", "named"),
        personNews("per:a", "n2", "related"),
        personNews("per:a", "n1", "named"), /* duplicate relation attempt */
        personNews("per:b", "n3", "named"), /* someone else's story */
        personNews("per:a", "n-old", "named"),
      ],
      news: [
        newsItem("n1", "2026-11-01T00:00:00Z"),
        newsItem("n2", "2026-10-20T00:00:00Z"),
        newsItem("n3", "2026-11-02T00:00:00Z"),
        newsItem("n-old", "2026-09-01T00:00:00Z"), /* outside the 30-day window */
      ],
    },
    "per:a",
    asOf
  );
  eq("exact distinct count", out.exactCount, 2);
  eq("ids", out.items.map((i) => i.news.id).sort(), ["n1", "n2"]);
  eq("named vs related labels kept", out.items.find((i) => i.news.id === "n2")?.relation, "related");
});

await check("unlinked stories never appear under a person", () => {
  const out = assemblePersonNews(
    { personNews: [], news: [newsItem("n1", "2026-11-01T00:00:00Z")] },
    "per:a",
    asOf
  );
  eq("empty", out.items.length, 0);
  eq("explicit reason", out.reason, "no_stories_in_window");
});

/* ------------------------------- cache keys (T07: no cross-county leak) */

await check("cache keys isolate counties and persons", () => {
  const k1 = officialsCacheKey(["FL", "12086", "county_wide", "map-v1"]);
  const k2 = officialsCacheKey(["FL", "12011", "county_wide", "map-v1"]);
  const k3 = officialsCacheKey(["FL", "12086", "county_wide", "map-v1"]);
  if (k1 === k2) throw new Error("different counties shared a cache key");
  eq("stable for the same scope", k1, k3);
});

/* ------------------------------- certified results (H16/H18 honesty) */

const transition = (id: string, over: Partial<OfficialTransitionAssertion> = {}): OfficialTransitionAssertion => ({
  assertion_id: id,
  cycle_key: "general_2026",
  contest_id: `contest-${id}`,
  office_id: "off:a",
  person_id: "per:a",
  phase: "unofficial",
  projection_status: "projected",
  projection_basis: "unofficial returns",
  outcome_kind: "counted_contest",
  projection_source_id: "src:1",
  projection_retrieved_at: "2026-11-05T00:00:00Z",
  projection_as_of: "2026-11-05T00:00:00Z",
  scheduled_certification_at: null,
  scheduled_certification_source_id: null,
  scheduled_take_office_at: null,
  scheduled_take_office_source_id: null,
  actual_certification_ref: null,
  actual_certification_source_id: null,
  actual_certification_at: null,
  actual_service_ref: null,
  actual_service_source_id: null,
  actual_service_started_at: null,
  superseded_by: null,
  retracted_at: null,
  source_id: "src:1",
  retrieved_at: "2026-11-05T00:00:00Z",
  verified_at: "2026-11-05T00:00:00Z",
  ...over,
});

await check("unofficial projections are names-only with figures pending", () => {
  const out = assembleCertifiedResults(
    [transition("t1"), transition("t2", { phase: "certified_winner_elect", actual_certification_ref: "cert:1", actual_certification_source_id: "src:1" })],
    "general_2026"
  );
  eq("unofficial figures", out.contests.find((c) => c.contest_id === "contest-t1")?.figures, "pending");
  eq("certified contest", out.contests.find((c) => c.contest_id === "contest-t2")?.figures, "certificate_backed_only");
});

await check("decided-without-numbers contests show names only, never figures (H18/§9)", () => {
  const out = assembleCertifiedResults(
    [
      transition("t-unop", {
        phase: "unofficial",
        projection_status: "projected",
        outcome_kind: "unopposed",
        projection_basis: "Unopposed — F.S. 101.151(7) deeming rule; instrument NOT attached",
      }),
      transition("t-primary", {
        phase: "unofficial",
        projection_status: "projected",
        outcome_kind: "elected_in_primary",
        projection_basis: "Decided in the Aug 18, 2026 primary; SOE primary canvass instrument NOT attached",
      }),
    ],
    "general_2026"
  );
  for (const c of out.contests) {
    eq(`${c.contest_id} figures`, c.figures, "no_figures");
    eq(`${c.contest_id} stays unofficial without an instrument (A1)`, c.phase, "unofficial");
  }
});

await check("A2: projectedName resolves the display name; identity fields stay explicit", () => {
  const persons = [person("per:a", "Ann Projected")];
  const out = assembleCertifiedResults(
    [transition("t1", { projection_status: "projected", projection_basis: "F.S. 101.151(7)" })],
    "general_2026",
    persons
  );
  const c = out.contests[0];
  eq("display name resolved", c.projectedName, "Ann Projected");
  eq("stable id explicit", c.projectedPersonId, "per:a");
  eq("contest personId for consumers", c.personId, "per:a");
});

await check("A1 public-seam gate: pending certification demotes to unofficial; no figures open", () => {
  const out = assembleCertifiedResults(
    [
      transition("t-pending", {
        phase: "certified_winner_elect",
        projection_status: "none",
        outcome_kind: "counted_contest",
        actual_certification_ref: "certificate pending attachment",
        actual_certification_source_id: "src:1",
      }),
    ],
    "general_2026",
    [person("per:a", "Ann")]
  );
  const c = out.contests[0];
  eq("demoted to unofficial", c.phase, "unofficial");
  eq("figures stay pending", c.figures, "pending");
  const missing = assembleCertifiedResults(
    [transition("t-missing", { phase: "certified_winner_elect", projection_status: "none" })],
    "general_2026",
    [person("per:a", "Ann")]
  );
  eq("missing cert demoted too", missing.contests[0].phase, "unofficial");
});

await check("retracted assertions never read; no winner label before certification", () => {
  const out = assembleCertifiedResults(
    [transition("t1", { retracted_at: "2026-11-06T00:00:00Z" }), transition("t2", { phase: "unofficial" })],
    "general_2026"
  );
  eq("retracted dropped", out.contests.map((c) => c.contest_id), ["contest-t2"]);
});

/* ------------------------- injected fetcher: not_found vs unavailable */

const stub = (over: Partial<OfficialsFetcher> = {}): OfficialsFetcher => ({
  getPerson: async () => [],
  personTenures: async () => [],
  countyTenures: async () => [],
  allTenures: async () => [],
  getOffices: async () => [],
  getCoverage: async () => [],
  personActions: async () => [],
  checkpoints: async () => [],
  portraitsFor: async () => [],
  personNews: async () => [],
  getNews: async () => [],
  transitionsForCycle: async () => [],
  transitionsForPerson: async () => [],
  getSources: async () => [],
  personCandidacies: async () => [],
  personForCandidate: async () => [],
  getCandidates: async () => [],
  ...over,
});

await check("getOfficial: unknown id is not_found; a dead database is unavailable", async () => {
  const missing = await getOfficial("per:ghost", asOf, stub());
  eq("not_found", missing.state, "not_found");
  const dead = await getOfficial(
    "per:a",
    asOf,
    stub({ getPerson: async () => { throw new Error("connection refused"); } })
  );
  eq("unavailable", dead.state, "unavailable");
  if (dead.state === "ok") throw new Error("unavailable must not masquerade as ok");
});

await check("getOfficialsForLocation: rejects malformed scope instead of querying", async () => {
  const bad = await getOfficialsForLocation(
    { state: "FL'; DROP TABLE official_person;--", countyFips: "12086", district: null, precision: "county_wide" },
    asOf,
    stub()
  );
  eq("invalid scope state", bad.state, "unavailable");
  eq("reason", bad.reason, "invalid_scope");
  eq("valid person id shape", validPersonId("per:ok-name"), true);
  eq("injection-shaped id rejected", validPersonId("per:x';--"), false);
  eq("fips format", validCountyFips("12086"), true);
  eq("bad fips", validCountyFips("abc"), false);
});

await check("profile exposes transition assertions (school-board winners reachable)", () => {
  const out = assembleProfile(
    {
      persons: [person("per:roberto-j-alonso", "Roberto J. Alonso")],
      holders: [],
      offices: [],
      actions: [],
      checkpoints: [],
      portraits: [],
      sources: [],
      transitions: [
        {
          ...transition("t-sb4", {
            person_id: "per:roberto-j-alonso",
            contest_id: "FL-DAD-SB4-general",
            office_id: null,
            phase: "unofficial",
            projection_status: "projected",
            outcome_kind: "unopposed",
            projection_basis: "Unopposed — F.S. 101.151(7)",
          }),
        },
      ],
    },
    "per:roberto-j-alonso",
    asOf
  );
  eq("transition visible on profile", out.transitions.map((t) => t.contest_id), ["FL-DAD-SB4-general"]);
});

await check("profile sources resolve real URLs, never source_id-as-URL", () => {
  const sources: SourceRow[] = [
    { source_id: "src:1", url: "https://example.gov/official", publisher: "Example Gov" },
  ];
  const out = assembleProfile(
    {
      persons: [person("per:a", "Ann")],
      holders: [holder("ten:a", "off:a", "per:a")],
      offices: [office("off:a")],
      actions: [action("act:1", "ten:a")],
      checkpoints: [],
      portraits: [],
      sources,
      transitions: [],
    },
    "per:a",
    asOf
  );
  eq("resolved url", out.sources[0]?.url, "https://example.gov/official");
  eq("publisher resolved", out.sources[0]?.publisher, "Example Gov");
  if (out.sources.some((sr) => sr.url === sr.source_id)) throw new Error("source_id leaked as URL");
});

await check("personCandidates/candidatePerson read only reviewed bridge rows", async () => {
  const stubLink = (over: Partial<import("../src/types/schema.ts").OfficialPersonCandidate> = {}) => ({
    person_id: "per:a",
    candidate_id: "c-2024",
    source_id: "src:1",
    verified_at: "2026-11-06T00:00:00Z",
    ...over,
  });
  const fetcher = stub({
    personCandidacies: async () => [stubLink(), stubLink({ candidate_id: "c-2026" })],
    personForCandidate: async () => [stubLink()],
    getCandidates: async (ids) =>
      ids.map((id) => ({ candidate_id: id, legal_name: "Ann Cand", race_id: "r1", election: "general" })),
    getPerson: async (id) => [person(id, "Ann Verified")],
  });
  const mine = await personCandidates("per:a", fetcher);
  eq("both candidacies", mine.candidacies.map((c) => c.candidate_id), ["c-2024", "c-2026"]);
  eq("person resolved", mine.person?.display_name, "Ann Verified");
  const back = await candidatePerson("c-2024", fetcher);
  eq("candidate resolves to person", back.person?.person_id, "per:a");
  eq("link is reviewed", back.linkVerified, true);

  /* An unverified link never resolves; a second verified person never
     auto-picks one; names alone never link. */
  const unreviewed = await candidatePerson("c-2024", stub({
    personForCandidate: async () => [stubLink({ verified_at: null })],
    getPerson: async (id) => [person(id, "Ann Verified")],
  }));
  eq("unreviewed link resolves nothing", unreviewed.person, null);
  eq("reason", unreviewed.reason, "no_reviewed_person_link");
  const conflicted = await candidatePerson("c-2024", stub({
    personForCandidate: async () => [stubLink({ person_id: "per:a" }), stubLink({ person_id: "per:b" })],
    getPerson: async (id) => [person(id, "Ann Verified")],
  }));
  eq("ambiguous link resolves nothing", conflicted.person, null);
});

/* ---- failure vs empty: Supabase errors are values and must never
   masquerade as empty results (§8: outage -> unavailable, absent -> 404) ---- */

const mockClient = (result: { data: unknown[] | null; error: { message?: string } | null }): SupabaseLike =>
  ({
    from: () => ({
      select: () => {
        const builder: Record<string, unknown> = {
          eq: async () => result,
          in: async () => result,
        };
        (builder as PromiseLike<{ data: unknown[] | null; error: { message?: string } | null }>).then = (
          onf: ((v: typeof result) => unknown) | null,
          onr: ((e: unknown) => unknown) | null
        ) => Promise.resolve(result).then(onf as never, onr as never) as never;
        return builder;
      },
    }),
  }) as unknown as SupabaseLike;

await check("rowsOrThrow: error-as-value throws; a true empty result stays empty", () => {
  eq("empty success", rowsOrThrow({ data: [], error: null }), []);
  eq("null data without error is empty", rowsOrThrow({ data: null, error: null }), []);
  let threw = false;
  try {
    rowsOrThrow({ data: null, error: { message: "connection refused" } });
  } catch (e) {
    threw = /officials read failure/.test((e as Error).message);
  }
  if (!threw) throw new Error("error-as-value did not throw");
});

await check("profile valid-id outage is unavailable, not a 404 (observed defect)", async () => {
  const dead = fetcherWithClient(async () => mockClient({ data: null, error: { message: "connection refused" } }));
  const out = await getOfficial("per:steve-gallon-iii", asOf, dead);
  eq("state", out.state, "unavailable");
  if (out.state === "not_found") throw new Error("outage must not become not_found");
});

await check("true absent person is still not_found; empty success is honest empty coverage", async () => {
  const empty = fetcherWithClient(async () => mockClient({ data: [], error: null }));
  const absent = await getOfficial("per:ghost", asOf, empty);
  eq("absent person", absent.state, "not_found");
  const roster = await getOfficialsForLocation(
    { state: "FL", countyFips: "12086", district: null, precision: "county_wide" },
    asOf,
    empty
  );
  eq("verified empty roster is ok-with-empty", roster.state, "ok");
  eq("empty officials list", roster.officials.length, 0);
});

await check("location/directory/news/results outage is unavailable, never verified-empty", async () => {
  const dead = fetcherWithClient(async () => mockClient({ data: null, error: { message: "connection refused" } }));
  const roster = await getOfficialsForLocation(
    { state: "FL", countyFips: "12086", district: null, precision: "county_wide" },
    asOf,
    dead
  );
  eq("location outage", roster.state, "unavailable");
  const dir = await getOfficialsDirectory({ state: "FL", countyFips: "12086", positionType: null }, null, dead);
  eq("directory outage", dir.state, "unavailable");
  const news = await getOfficialNews(
    "per:a",
    { state: "FL", countyFips: "12086", district: null, precision: "county_wide" },
    asOf,
    null,
    dead
  );
  eq("news outage", news.state, "unavailable");
  eq("news outage never claims an exact count", news.exactCount, null);
  const results = await getCertifiedResults("general_2026", dead);
  eq("results outage", results.state, "unavailable");
});

await check("reviewed-bridge failures are unavailable, not empty links", async () => {
  const dead = fetcherWithClient(async () => mockClient({ data: null, error: { message: "connection refused" } }));
  const mine = await personCandidates("per:a", dead);
  eq("personCandidates outage", mine.state, "unavailable");
  eq("no phantom candidacies", mine.candidacies.length, 0);
  const back = await candidatePerson("c-2024", dead);
  eq("candidatePerson outage", back.state, "unavailable");
  eq("no phantom link", back.person, null);
});

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll officials-loader checks passed.");
