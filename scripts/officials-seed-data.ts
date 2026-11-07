/* Reviewed seed data for the Phase 1 officials roster (spec §6, ticket
   P1-03, roster scope D01). Every person/seat row cites an official page
   retrieved 2026-11-06 (see RETRIEVED_AT and each group's source). This
   file is the review artifact: names, seats and sources were transcribed
   from the official pages listed here, nothing else.

   Honest limits of THIS seed (reported by scripts/officials-seed.ts, never
   papered over):
   - Term dates: none of the roster pages state term start/end dates, so
     every roster tenure is `pending_term_dates` — a roster assertion, never
     an invented January date (spec §6 "Current vs winner-elect"). NO
     winner_elect tenure rows are seeded at all: counted 2026 contests have
     no verified certification evidence (spec §9), and the 8 decided-seat
     membership exceptions are carried as unofficial/projected transitions
     only (A1 — statute is not a certificate) — see the H18/H19 section
     below.
   - FL legislators (state senate/house seats intersecting the four covered
     counties): UNRESOLVED here — the county legislative-delegation pages
     did not yield a roster in this pass and no verified district->county
     crosswalk exists yet (P1-01/P1-07 own that). No fake crosswalk.
   - US House district -> county coverage rows: UNRESOLVED for the same
     reason. The seats and holders are seeded; the coverage relation waits
     for a verified crosswalk (H05 allows county pages to show them as
     pending).
   - Broward's "Mayor" is the commission-elected presiding officer (their
     own page says one-year terms) — recorded as county_commissioner, NOT
     county_mayor (H09: county_mayor must not collapse; here the reverse
     trap: a chair title must not become an executive office).
   - District 20 (Cherfilus-McCormick): house.gov's roster cell carries a
     "Vacancy" annotation beside the name at retrieval time. Seeded as the
     listed occupant with this note in the report; revisit before treating
     the tenure as settled.
   - No city, municipal or special-district row is present or permitted
     (H09): scripts/officials-seed.ts refuses them.

   Person IDs are reviewed stable identities assigned here, independent of
   candidate IDs, and never renamed (§6). Names alone never merged anyone. */

export const RETRIEVED_AT = "2026-11-06T00:00:00Z";

export interface SeedSource {
  source_id: string;
  url: string;
  publisher: string;
  note: string;
}

export interface SeedPerson {
  person_id: string;
  display_name: string;
  source_id: string;
}

export interface SeedOffice {
  office_id: string;
  position_type: string;
  level: "federal" | "state" | "county";
  body_name: string | null;
  body_key: string | null;
  county_fips: string | null;
  district_label: string | null;
  seat_sort_key: number | null;
  selection_rule: "elected" | "appointed" | "retention" | "mixed" | "unknown";
  source_id: string;
}

export interface SeedCoverage {
  office_id: string;
  county_fips: string;
  relation: "all" | "part";
  source_id: string;
}

export interface SeedTenure {
  holder_id: string;
  office_id: string;
  person_id: string;
  county_fips: string | null;
  source_id: string;
}

export interface SeedData {
  sources: SeedSource[];
  persons: SeedPerson[];
  offices: SeedOffice[];
  coverage: SeedCoverage[];
  tenures: SeedTenure[];
  winnerTenures: SeedWinnerTenure[];
  transitions: SeedTransition[];
  unresolved: string[];
}

export interface SeedTransition {
  assertion_id: string;
  contest_id: string;
  office_id: string | null;
  person_id: string;
  phase: "pending" | "unofficial" | "certified_winner_elect" | "took_office";
  outcome_kind: "counted_contest" | "unopposed" | "elected_in_primary" | "appointed" | "unknown";
  projection_status: "none" | "projected" | "corrected" | "retracted";
  projection_basis: string | null;
  projection_source_id: string | null;
  /* NULL unless a REAL certification instrument is attached (A1): a ref
     containing "pending attachment" must never satisfy a certified phase. */
  certification_ref: string | null;
  certification_source_id: string | null;
  source_id: string;
}

export interface SeedWinnerTenure {
  holder_id: string;
  office_id: string;
  person_id: string;
  county_fips: string | null;
  certification_ref: string;
  source_id: string;
}

/* The four covered counties (H01). */
export const COVERED = [
  { fips: "12086", name: "Miami-Dade" },
  { fips: "12011", name: "Broward" },
  { fips: "12057", name: "Hillsborough" },
  { fips: "12095", name: "Orange" },
] as const;

const SRC = {
  wh: {
    source_id: "src:wh-administration",
    url: "https://www.whitehouse.gov/administration/",
    publisher: "The White House",
    note: "names President and Vice President",
  },
  senate: {
    source_id: "src:senate-senators-cfm-xml",
    url: "https://www.senate.gov/general/contact_information/senators_cfm.xml",
    publisher: "United States Senate",
    note: "official senator XML roster, FL members",
  },
  house: {
    source_id: "src:house-representatives",
    url: "https://www.house.gov/representatives",
    publisher: "United States House of Representatives",
    note: "official House roster table, Florida caption; cell for FL-20 carried a 'Vacancy' annotation at retrieval",
  },
  flgov: {
    source_id: "src:flgov-eog-leadership",
    url: "https://www.flgov.com/eog/leadership",
    publisher: "Executive Office of the Governor of Florida",
    note: "leadership roster: Governor Ron DeSantis; Lieutenant Governor Jay Collins (people/jay-collins)",
  },
  ag: {
    source_id: "src:myfloridalegal",
    url: "https://www.myfloridalegal.com/",
    publisher: "Florida Office of the Attorney General",
    note: "'Attorney General James Uthmeier'",
  },
  cfo: {
    source_id: "src:myfloridacfo",
    url: "https://www.myfloridacfo.com/",
    publisher: "Florida Department of Financial Services",
    note: "'Meet Your Chief Financial Officer — Blaise Ingoglia'",
  },
  agri: {
    source_id: "src:fdacs",
    url: "https://www.fdacs.gov/",
    publisher: "Florida Department of Agriculture and Consumer Services",
    note: "'Commissioner Wilton Simpson'",
  },
  mdcc: {
    source_id: "src:md-commission",
    url: "https://www.miamidade.gov/global/government/commission/home.page",
    publisher: "Miami-Dade County",
    note: "Meet Your Commissioners, districts 1-13",
  },
  mdmayor: {
    source_id: "src:md-mayor",
    url: "https://www.miamidade.gov/global/government/mayor/home.page",
    publisher: "Miami-Dade County",
    note: "'Mayor Daniella Levine Cava'",
  },
  brocc: {
    source_id: "src:bro-commission",
    url: "https://www.broward.org/commission",
    publisher: "Broward County",
    note: "County Commission: nine members elected from single-member districts; Mayor/Vice Mayor are one-year commission titles",
  },
  bro1: { source_id: "src:bro-district1", url: "https://www.broward.org/district1", publisher: "Broward County", note: "'Commissioner Nan H. Rich'" },
  bro2: { source_id: "src:bro-district2", url: "https://www.broward.org/district2", publisher: "Broward County", note: "'Mayor Mark D. Bogen' — commission title, district 2 commissioner" },
  bro3: { source_id: "src:bro-district3", url: "https://www.broward.org/district3", publisher: "Broward County", note: "'Michael Udine'" },
  bro4: { source_id: "src:bro-district4", url: "https://www.broward.org/district4", publisher: "Broward County", note: "'Lamar P. Fisher'" },
  bro5: { source_id: "src:bro-district5", url: "https://www.broward.org/district5", publisher: "Broward County", note: "'Steve Geller'" },
  bro6: { source_id: "src:bro-district6", url: "https://www.broward.org/district6", publisher: "Broward County", note: "'Beam Furr'" },
  bro7: { source_id: "src:bro-district7", url: "https://www.broward.org/district7", publisher: "Broward County", note: "'Alexandra P. Davis'" },
  bro8: { source_id: "src:bro-district8", url: "https://www.broward.org/district8", publisher: "Broward County", note: "'Vice Mayor Robert McKinzie' — commission title" },
  bro9: { source_id: "src:bro-district9", url: "https://www.broward.org/district9", publisher: "Broward County", note: "'Hazelle P. Rogers'" },
  hil: {
    source_id: "src:hil-bocc",
    url: "https://www.hillsboroughcounty.org/en/government/board-of-county-commissioners",
    publisher: "Hillsborough County",
    note: "Board of County Commissioners member pages; seat labels from the county's own district mapping on the board page",
  },
  ora: {
    source_id: "src:ora-bocc",
    url: "https://www.orangecountyfl.net/BoardofCommissioners.aspx",
    publisher: "Orange County, Florida",
    note: "Board of County Commissioners roster: Mayor Jerry L. Demings and Districts 1-6",
  },
} as const satisfies Record<string, SeedSource>;

/* ---- roster groups, transcribed from the sources above (2026-11-06) ---- */

const house: Array<[number, string, string]> = [
  [1, "Jimmy Patronis", "jimmy-patronis"],
  [2, "Neal Dunn", "neal-dunn"],
  [3, "Kat Cammack", "kat-cammack"],
  [4, "Aaron Bean", "aaron-bean"],
  [5, "John Rutherford", "john-rutherford"],
  [6, "Randy Fine", "randy-fine"],
  [7, "Cory Mills", "cory-mills"],
  [8, "Mike Haridopolos", "mike-haridopolos"],
  [9, "Darren Soto", "darren-soto"],
  [10, "Maxwell Frost", "maxwell-frost"],
  [11, "Daniel Webster", "daniel-webster"],
  [12, "Gus Bilirakis", "gus-bilirakis"],
  [13, "Anna Paulina Luna", "anna-paulina-luna"],
  [14, "Kathy Castor", "kathy-castor"],
  [15, "Laurel Lee", "laurel-lee"],
  [16, "Vern Buchanan", "vern-buchanan"],
  [17, "W. Steube", "w-steube"],
  [18, "Scott Franklin", "scott-franklin"],
  [19, "Byron Donalds", "byron-donalds"],
  [20, "Sheila Cherfilus-McCormick", "sheila-cherfilus-mccormick"],
  [21, "Brian Mast", "brian-mast"],
  [22, "Lois Frankel", "lois-frankel"],
  [23, "Jared Moskowitz", "jared-moskowitz"],
  [24, "Frederica Wilson", "frederica-wilson"],
  [25, "Debbie Wasserman Schultz", "debbie-wasserman-schultz"],
  [26, "Mario Diaz-Balart", "mario-diaz-balart"],
  [27, "Maria Salazar", "maria-salazar"],
  [28, "Carlos Gimenez", "carlos-gimenez"],
];

const mdCommission: Array<[number, string, string]> = [
  [1, "Oliver G. Gilbert, III", "oliver-g-gilbert-iii"],
  [2, "Marleine Bastien", "marleine-bastien"],
  [3, "Keon Hardemon", "keon-hardemon"],
  [4, "Micky Steinberg", "micky-steinberg"],
  [5, "Vicki L. Lopez", "vicki-l-lopez"],
  [6, "Natalie Milian Orbis", "natalie-milian-orbis"],
  [7, "Raquel A. Regalado", "raquel-a-regalado"],
  [8, "Danielle Cohen Higgins", "danielle-cohen-higgins"],
  [9, "Kionne L. McGhee", "kionne-l-mcghee"],
  [10, "Anthony Rodriguez", "anthony-rodriguez"],
  [11, "Roberto J. Gonzalez", "roberto-j-gonzalez"],
  [12, 'Juan Carlos "JC" Bermudez', "juan-carlos-jc-bermudez"],
  [13, "René Garcia", "rene-garcia"],
];

const broCommission: Array<[number, string, string, SeedSource]> = [
  [1, "Nan H. Rich", "nan-h-rich", SRC.bro1],
  [2, "Mark D. Bogen", "mark-d-bogen", SRC.bro2],
  [3, "Michael Udine", "michael-udine", SRC.bro3],
  [4, "Lamar P. Fisher", "lamar-p-fisher", SRC.bro4],
  [5, "Steve Geller", "steve-geller", SRC.bro5],
  [6, "Beam Furr", "beam-furr", SRC.bro6],
  [7, "Alexandra P. Davis", "alexandra-p-davis", SRC.bro7],
  [8, "Robert McKinzie", "robert-mckinzie", SRC.bro8],
  [9, "Hazelle P. Rogers", "hazelle-p-rogers", SRC.bro9],
];

const hilCommission: Array<[number, string, string]> = [
  [1, "Harry Cohen", "harry-cohen"],
  [2, "Ken Hagan", "ken-hagan"],
  [3, "Gwen Myers", "gwen-myers"],
  [4, "Christine Miller", "christine-miller"],
  [5, "Donna Cameron Cepeda", "donna-cameron-cepeda"],
  [6, "Chris Boles", "chris-boles"],
  [7, "Joshua Wostal", "joshua-wostal"],
];

const oraCommission: Array<[number, string, string]> = [
  [1, "Nicole H. Wilson", "nicole-h-wilson"],
  [2, "Mike Crabb", "mike-crabb"],
  [3, "Mayra Uribe", "mayra-uribe"],
  [4, "Maribel Gomez Cordero", "maribel-gomez-cordero"],
  [5, "Kelly Martinez Semrad", "kelly-martinez-semrad"],
  [6, 'Michael "Mike" Scott', "michael-mike-scott"],
];

const persons: SeedPerson[] = [];
const offices: SeedOffice[] = [];
const coverage: SeedCoverage[] = [];
const tenures: SeedTenure[] = [];

function seat(
  office_id: string,
  position_type: string,
  level: "federal" | "state" | "county",
  body: { name: string | null; key: string | null },
  county_fips: string | null,
  district_label: string | null,
  seat_sort_key: number | null,
  selection_rule: SeedOffice["selection_rule"],
  src: SeedSource,
  person: { name: string; slug: string },
  cover: Array<{ county_fips: string; relation: "all" | "part" }> = []
): void {
  const person_id = `per:${person.slug}`;
  persons.push({ person_id, display_name: person.name, source_id: src.source_id });
  offices.push({
    office_id,
    position_type,
    level,
    body_name: body.name,
    body_key: body.key,
    county_fips,
    district_label,
    seat_sort_key,
    selection_rule,
    source_id: src.source_id,
  });
  tenures.push({
    holder_id: `ten:${office_id.replace(/^off:/, "")}`,
    office_id,
    person_id,
    county_fips,
    source_id: src.source_id,
  });
  for (const c of cover) {
    coverage.push({ office_id, county_fips: c.county_fips, relation: c.relation, source_id: src.source_id });
  }
}

const allFour = COVERED.map((c) => ({ county_fips: c.fips, relation: "all" as const }));
const inCounty = (fips: string) => [{ county_fips: fips, relation: "part" as const }];
const wideInCounty = (fips: string) => [{ county_fips: fips, relation: "all" as const }];

/* federal-wide: serves every covered county entirely */
seat("off:us-president", "president", "federal", { name: null, key: null }, null, null, 1, "elected", SRC.wh, { name: "Donald J. Trump", slug: "donald-j-trump" }, allFour);
seat("off:us-vice-president", "vice_president", "federal", { name: null, key: null }, null, null, 2, "elected", SRC.wh, { name: "JD Vance", slug: "jd-vance" }, allFour);

/* US Senate FL: Class I and Class III seats (senate.gov classes) */
seat("off:us-senate-fl-class-i", "us_senator", "federal", { name: "United States Senate", key: "us-senate" }, null, "FL Class I", 1, "elected", SRC.senate, { name: "Rick Scott", slug: "rick-scott" }, allFour);
seat("off:us-senate-fl-class-iii", "us_senator", "federal", { name: "United States Senate", key: "us-senate" }, null, "FL Class III", 3, "elected", SRC.senate, { name: "Ashley Moody", slug: "ashley-moody" }, allFour);

/* US House FL delegation (all 28, D01) */
for (const [n, name, slug] of house) {
  seat(`off:us-house-fl-${n}`, "us_representative", "federal", { name: "United States House of Representatives", key: "us-house" }, null, `FL-${n}`, n, "elected", SRC.house, { name, slug });
}

/* FL statewide (D01: Governor/LG/Cabinet) */
seat("off:fl-governor", "governor", "state", { name: null, key: null }, null, null, 1, "elected", SRC.flgov, { name: "Ron DeSantis", slug: "ron-desantis" }, allFour);
seat("off:fl-lieutenant-governor", "lieutenant_governor", "state", { name: null, key: null }, null, null, 2, "appointed", SRC.flgov, { name: "Jay Collins", slug: "jay-collins" }, allFour);
seat("off:fl-attorney-general", "attorney_general", "state", { name: "Florida Cabinet", key: "fl-cabinet" }, null, null, 3, "elected", SRC.ag, { name: "James Uthmeier", slug: "james-uthmeier" }, allFour);
seat("off:fl-chief-financial-officer", "chief_financial_officer", "state", { name: "Florida Cabinet", key: "fl-cabinet" }, null, null, 4, "elected", SRC.cfo, { name: "Blaise Ingoglia", slug: "blaise-ingoglia" }, allFour);
seat("off:fl-agriculture-commissioner", "agriculture_commissioner", "state", { name: "Florida Cabinet", key: "fl-cabinet" }, null, null, 5, "elected", SRC.agri, { name: "Wilton Simpson", slug: "wilton-simpson" }, allFour);

/* county commissions and elected county executives (D01, H01) */
for (const [n, name, slug] of mdCommission) {
  seat(`off:md-cc-${n}`, "county_commissioner", "county", { name: "Miami-Dade County Commission", key: "md-commission" }, "12086", `District ${n}`, n, "elected", SRC.mdcc, { name, slug }, inCounty("12086"));
}
seat("off:md-mayor", "county_mayor", "county", { name: null, key: null }, "12086", null, 0, "elected", SRC.mdmayor, { name: "Daniella Levine Cava", slug: "daniella-levine-cava" }, wideInCounty("12086"));

for (const [n, name, slug, src] of broCommission) {
  seat(`off:bro-cc-${n}`, "county_commissioner", "county", { name: "Broward County Commission", key: "bro-commission" }, "12011", `District ${n}`, n, "elected", src, { name, slug }, inCounty("12011"));
}

for (const [n, name, slug] of hilCommission) {
  seat(`off:hil-cc-${n}`, "county_commissioner", "county", { name: "Hillsborough County Board of County Commissioners", key: "hil-commission" }, "12057", `District ${n}`, n, "elected", SRC.hil, { name, slug }, inCounty("12057"));
}

for (const [n, name, slug] of oraCommission) {
  seat(`off:ora-cc-${n}`, "county_commissioner", "county", { name: "Orange County Board of County Commissioners", key: "ora-commission" }, "12095", `District ${n}`, n, "elected", SRC.ora, { name, slug }, inCounty("12095"));
}
seat("off:ora-mayor", "county_mayor", "county", { name: null, key: null }, "12095", null, 0, "elected", SRC.ora, { name: "Jerry L. Demings", slug: "jerry-l-demings" }, wideInCounty("12095"));

export const SEED: SeedData = {
  sources: Object.values(SRC),
  persons,
  offices,
  coverage,
  tenures,
  winnerTenures: [],
  transitions: [],
  unresolved: [
    "FL legislators (state senate/house seats intersecting Miami-Dade, Broward, Hillsborough, Orange): UNRESOLVED — no verified roster retrieved in this pass and no verified district->county crosswalk exists (P1-01/P1-07 own it). Not seeded; no fake crosswalk.",
    "US House district -> county coverage rows: UNRESOLVED pending the same verified crosswalk. The 28 seats and holders ARE seeded (D01); their official_office_county rows wait. County pages will show them under partially_resolved/unavailable coverage, honestly labelled.",
    "Term dates for roster tenures: UNRESOLVED — roster pages state no term start/end; roster tenures seeded as pending_term_dates (roster assertion).",
    "FL-20 (Sheila Cherfilus-McCormick): house.gov roster cell carried a 'Vacancy' annotation beside the name at retrieval. Seeded as the listed occupant; revisit before treating the tenure as settled.",
    "Future tenure evidence: none seeded. winner_elect tenures require attached certification instruments (spec §6, review A1); the 8 decided-seat exceptions are carried as unofficial/projected transitions only and create no tenures. Counted 2026 contests likewise have no verified certification evidence at retrieval (spec §9).",
  ],
};

/* ---- H18/H19 membership exceptions (pe0 MEMBERSHIP_EXCEPTIONS) ----

   pe0 excluded 8 Miami-Dade races that never reached the Nov 3 ballot:
   7 unopposed under F.S. 101.151(7) and CC8 decided in the Aug 18 primary.
   Those winners still take office — but "deemed elected by statute" and
   "decided in the primary" are NOT certification instruments (C review A1,
   H16/H18: never call them winners until certified; statute is not a
   certificate). Until each SOE/DOS instrument is attached, these 8 live in
   the UNOFFICIAL/PROJECTED lane: names only, projection_status='projected',
   projection_basis carrying the honest unopposed/primary-decided fact and
   its provenance, phase='unofficial'. actual_certification_* stays NULL —
   a ref containing "pending attachment" must never satisfy a certified
   phase (guard in buildSeed + the public seam + 0063 CHECK).

   When an instrument is verified: flip the row to certified_winner_elect
   with certification_ref = the instrument and its own source row, and only
   then consider winner_elect tenures (none are seeded now — a projection
   never creates a winner_elect/current tenure). The 2 school-board winners
   stay transition-only (school_board is outside the Phase 1 roster, D01).

   Provenance of the decided facts (basis, not certification):
   0057_miami_dade_decided_seats.sql (VoterFocus 'Elected', read
   2026-10-13) + 0032_county_seats_decided.sql (F.S. 101.151(7) rule). */

const BASIS_UNOPPOSED =
  "Unopposed — F.S. 101.151(7) deeming rule at qualifying; provenance 0057_miami_dade_decided_seats.sql (VoterFocus 'Elected', read 2026-10-13) + 0032_county_seats_decided.sql. SOE/DOS certification instrument NOT attached — not a certified outcome";
const BASIS_PRIMARY =
  "Decided in the Aug 18, 2026 primary (elected_in_primary); provenance 0057_miami_dade_decided_seats.sql (VoterFocus 'Elected', read 2026-10-13) + 0032_county_seats_decided.sql. SOE primary canvass instrument NOT attached — not a certified outcome";

/* The 8 winners (MEMBERSHIP_EXCEPTIONS order). */
const decided: Array<{
  contest: string;
  office_id: string | null;
  slug: string;
  name: string;
  outcome: "unopposed" | "elected_in_primary";
  basis: string;
}> = [
  { contest: "FL-DAD-CC1-general", office_id: "off:md-cc-1", slug: "steve-gallon-iii", name: "Steve Gallon III", outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-CC4-general", office_id: "off:md-cc-4", slug: "micky-steinberg", name: "Micky Steinberg", outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-CC6-general", office_id: "off:md-cc-6", slug: "natalie-milian-orbis", name: "Natalie Milian Orbis", outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-CC8-general", office_id: "off:md-cc-8", slug: "danielle-cohen-higgins", name: "Danielle Cohen Higgins", outcome: "elected_in_primary", basis: BASIS_PRIMARY },
  { contest: "FL-DAD-CC10-general", office_id: "off:md-cc-10", slug: "anthony-rodriguez", name: "Anthony Rodriguez", outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-CC12-general", office_id: "off:md-cc-12", slug: "juan-carlos-jc-bermudez", name: 'Juan Carlos "JC" Bermudez', outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-SB4-general", office_id: null, slug: "roberto-j-alonso", name: "Roberto J. Alonso", outcome: "unopposed", basis: BASIS_UNOPPOSED },
  { contest: "FL-DAD-SB6-general", office_id: null, slug: "maria-rojas", name: "Maria Rojas", outcome: "unopposed", basis: BASIS_UNOPPOSED },
];

/* A1: NO winner_elect tenures are seeded. A statutory deeming rule is not a
   certification instrument, and a projection never creates a
   winner_elect/current tenure. The generator keeps the winnerTenures
   capability for the day instruments are attached and reviewed. */
export const SEED_WINNER_TENURES: SeedWinnerTenure[] = [];

export const SEED_TRANSITIONS: SeedTransition[] = decided.map((d) => ({
  assertion_id: `tr:${d.contest.toLowerCase()}`,
  contest_id: d.contest,
  office_id: d.office_id,
  person_id: `per:${d.slug}`,
  phase: "unofficial",
  outcome_kind: d.outcome,
  projection_status: "projected",
  projection_basis: d.basis,
  projection_source_id: "src:fs-101-151",
  certification_ref: null,
  certification_source_id: null,
  source_id: "src:fs-101-151",
}));

export const SEED_DECIDED_PERSONS: SeedPerson[] = [
  { person_id: "per:steve-gallon-iii", display_name: "Steve Gallon III", source_id: "src:fs-101-151" },
  { person_id: "per:roberto-j-alonso", display_name: "Roberto J. Alonso", source_id: "src:fs-101-151" },
  { person_id: "per:maria-rojas", display_name: "Maria Rojas", source_id: "src:fs-101-151" },
];

export const SEED_DECIDED_SOURCES: SeedSource[] = [
  {
    source_id: "src:fs-101-151",
    url: "https://www.flsenate.gov/Laws/Statutes/2026/101.151",
    publisher: "Florida Legislature",
    note: "F.S. 101.151(7): an unopposed candidate is not printed on the ballot and is deemed elected at qualifying; statutory basis for the 7 unopposed membership exceptions and the primary-decided canvass rule",
  },
  {
    source_id: "src:md-soe-elected",
    url: "https://www.votemiamidade.gov/elections/about/elected-officials.page",
    publisher: "Miami-Dade Supervisor of Elections",
    note: "SOE elected-officials page (inventory retrieved 200 @ 2026-11-04); the SOE canvass instrument per exception is pending attachment",
  },
];


/* Fold the decided-seat records into the single SEED object (they are
   defined after it because they reference its reviewed office IDs). */
SEED.sources.push(...SEED_DECIDED_SOURCES);
SEED.persons.push(...SEED_DECIDED_PERSONS);
SEED.winnerTenures.push(...SEED_WINNER_TENURES);
SEED.transitions.push(...SEED_TRANSITIONS);
SEED.unresolved.push(
  "Decided-seat certification instruments: the 8 H18/H19 transitions are seeded as unofficial/projected (A1) with basis F.S. 101.151(7) deeming / Aug primary + 0057/0032 provenance. The Miami-Dade SOE's qualifying/primary canvass instrument is NOT attached (src:md-soe-elected records the SOE page only) — until it is, no certified phase and no winner_elect tenures for these seats. No figures are stored or shown for these contests (§9)."
);
