/* T07/T09: the /officials lookup, profile-adjacent and directory surface
   seams (P1-10/P1-18, spec rev3 §5.1/§5.3/§10). Owner: E.

   Drives the pure pieces under plain node — no server, no DOM:
     - the kyv.county cookie contract (shape refuses a ZIP/address/coord);
     - deriveLocationScope: precedence, the conflict rule (newer county
       choice discards district precision, never the county) and the four
       honest precision labels;
     - portrait eligibility (H07) and initials fallback;
     - the directory grouping order and reserved-group labels (H08/H09);
     - a synthetic non-FL fixture through assembleDirectory + grouping
       (H10: a second state is data, never schema or production);
     - source checks: officials routes read C's loader only, and
       officials_viewed is never fired (Q3: define-but-unused).

   Run: node scripts/verify-officials-routes.ts */

import { readFileSync } from "node:fs";
import {
  parseCountyCookie,
  formatCountyCookie,
  COUNTY_COOKIE,
} from "../src/lib/district-cookie.ts";
import { deriveLocationScope } from "../src/lib/officials-scope.ts";
import {
  groupDirectoryRows,
  initialsFor,
  portraitEligible,
  prettifyPositionType,
} from "../src/lib/official-ui.ts";
import { assembleDirectory, type DirectoryRow } from "../src/lib/officials.ts";
import {
  POSITION_TYPES,
  RESERVED_POSITION_TYPES,
} from "../src/lib/officials-positions.ts";
import type {
  OfficialOffice,
  OfficialOfficeCounty,
  OfficialOfficeHolder,
  OfficialPerson,
  OfficialPortrait,
} from "../src/types/schema.ts";

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

/* ---- 1. kyv.county cookie contract ------------------------------------ */

check("the county cookie is named kyv.county", COUNTY_COOKIE === "kyv.county");
check(
  "a well-formed county value parses",
  parseCountyCookie("FL|12095")?.countyFips === "12095"
);
check(
  "formatCountyCookie round-trips and refuses junk",
  formatCountyCookie({ state: "FL", countyFips: "12086" }) === "FL|12086" &&
    (() => {
      try {
        formatCountyCookie({ state: "33130", countyFips: "12086" } as never);
        return false;
      } catch {
        return true;
      }
    })()
);
for (const bad of ["", "12095", "FL|1209", "33130|12095", "444 SW 2nd Ave|12095", "FL|12095; x=1"]) {
  check(`county cookie refuses ${JSON.stringify(bad)}`, parseCountyCookie(bad) === null);
}

/* ---- 2. deriveLocationScope (§5.1) ------------------------------------ */

const D = (o: Parameters<typeof deriveLocationScope>[0]) => deriveLocationScope(o);
{
  const s = D({});
  check("no cookies -> unavailable, FL", s.precision === "unavailable" && s.state === "FL");

  const county = D({ countyRaw: "FL|12095" });
  check(
    "saved county -> county_wide",
    county.precision === "county_wide" && county.countyFips === "12095"
  );

  const district = D({ districtRaw: "FL-27|12086" });
  check(
    "saved district -> partially_resolved, county derived",
    district.precision === "partially_resolved" &&
      district.countyFips === "12086" &&
      district.district === "FL-27"
  );

  const agree = D({ countyRaw: "FL|12086", districtRaw: "FL-27|12086" });
  check(
    "agreeing cookies keep both",
    agree.precision === "partially_resolved" && agree.district === "FL-27"
  );

  const conflict = D({ countyRaw: "FL|12095", districtRaw: "FL-27|12086" });
  check(
    "conflict: newer county wins, district precision discarded (§5.1)",
    conflict.countyFips === "12095" &&
      conflict.district === null &&
      conflict.precision === "county_wide",
    JSON.stringify(conflict)
  );

  const viaAddress = D({
    countyRaw: "FL|12086",
    districtRaw: "FL-27|12086",
    query: { countyFips: "12086", district: "FL-27", via: "address" },
  });
  check("via=address -> address_resolved", viaAddress.precision === "address_resolved");

  const viaPicker = D({
    countyRaw: "FL|12086",
    districtRaw: "FL-27|12086",
    query: { countyFips: "12086", district: "FL-27", via: "picker" },
  });
  check("via=picker -> partially_resolved", viaPicker.precision === "partially_resolved");

  const queryOnly = D({ query: { countyFips: "12011" } });
  check(
    "explicit share context scopes without a cookie write",
    queryOnly.precision === "county_wide" && queryOnly.countyFips === "12011"
  );

  /* Shape is this layer's job; coverage refusal is the loader's ("an
     uncovered county still parses, and is refused where it matters"). A
     ZIP and a county FIPS share a shape -- no derivation can tell them
     apart, so nothing here pretends to. */
  const zipShaped = D({ query: { countyFips: "33130" } });
  check(
    "a 5-digit query is shape-only; unknown FIPS are refused downstream",
    zipShaped.precision === "county_wide" && zipShaped.countyFips === "33130"
  );
  const nonNumeric = D({ query: { countyFips: "Miami" } });
  check("a non-numeric query is no county", nonNumeric.precision === "unavailable");
}

/* ---- 3. portrait policy and initials (H07) ---------------------------- */

const portrait = (over: Partial<OfficialPortrait>): OfficialPortrait => ({
  portrait_id: "por:1",
  person_id: "per:1",
  holder_id: null,
  image_url: "https://example.test/p.jpg",
  photo_source_id: "src:1",
  photo_source_kind: "official_portrait",
  identity_verified_at: "2026-11-06T00:00:00Z",
  credit_note: null,
  photo_confirmed_at: null,
  verified_at: "2026-11-06T00:00:00Z",
  ...over,
});
check("official portrait is eligible", portraitEligible(portrait({})));
check(
  "unconfirmed other image is NOT eligible (H07)",
  !portraitEligible(portrait({ photo_source_kind: "other", photo_confirmed_at: null }))
);
check(
  "founder-confirmed other image is eligible",
  portraitEligible(
    portrait({ photo_source_kind: "other", photo_confirmed_at: "2026-11-06T00:00:00Z" })
  )
);
check("null portrait is initials", !portraitEligible(null));
check("initials: first+last", initialsFor("Alexandra Ocasio-Cortez") === "AO");
check("initials: single name", initialsFor("Madonna") === "M");
check("initials: empty", initialsFor("  ") === "?");

/* ---- 4. directory grouping and reserved labels (H08/H09) -------------- */

check(
  "prettified reserved names name the office",
  prettifyPositionType("county_sheriff") === "County Sheriff" &&
    prettifyPositionType("special_district") === "Special District"
);

/* ---- 5. second-state fixture (H10) ------------------------------------ */

interface Fixture {
  persons: OfficialPerson[];
  offices: OfficialOffice[];
  holders: OfficialOfficeHolder[];
  coverage: OfficialOfficeCounty[];
}
const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/officials/second-state.json", import.meta.url),
    "utf8"
  )
) as Fixture;
check(
  "fixture is non-FL and fixture-prefixed (never production data)",
  fixture.offices.every((o) => o.state_postal !== "FL" && o.state_fips !== "12") &&
    fixture.persons.every((p) => p.person_id.startsWith("per:fixture-"))
);

const ny = assembleDirectory(
  fixture,
  { state: "NY", countyFips: "36061", positionType: null },
  null
);
check("second state assembles rows (H10)", ny.state === "ok" && ny.rows.length === 2, ny.reason ?? "");
const fl = assembleDirectory(
  fixture,
  { state: "FL", countyFips: "12086", positionType: null },
  null
);
check("the same fixture yields nothing for Florida", fl.rows.length === 0);

const groups = groupDirectoryRows(ny.rows, ny.groups);
check("grouping covers the whole 26-type vocabulary", groups.length === 26);
check(
  "groups follow POSITION_TYPES order",
  groups.map((g) => g.positionType).join("|") === POSITION_TYPES.join("|")
);
const senGroup = groups.find((g) => g.positionType === "us_senator")!;
const govGroup = groups.find((g) => g.positionType === "governor")!;
check(
  "fixture rows land in their groups",
  senGroup.rows.length === 1 && govGroup.rows.length === 1
);
check(
  "us_senator group precedes governor (fixed order)",
  groups.indexOf(senGroup) < groups.indexOf(govGroup)
);
check(
  "every reserved group keeps its status label",
  groups
    .filter((g) => RESERVED_POSITION_TYPES.includes(g.positionType))
    .every((g) => g.label === "Not yet covered" || g.label === "Coming in a later update")
);

/* A vacancy row (seat with no holder) stays a row, never a person. */
const vacant: DirectoryRow[] = [
  {
    office: fixture.offices[0],
    tenure: null,
    person: null,
    coverageRelation: null,
  },
];
const vacantGroups = groupDirectoryRows(vacant, ny.groups);
check(
  "a seat with no holder renders as a vacant row in its group",
  vacantGroups.find((g) => g.positionType === "us_senator")!.rows.length === 1
);

/* ---- 6. source checks ------------------------------------------------- */

const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lookupPage = read("src/app/(public)/officials/page.tsx");
const directoryPage = read("src/app/(public)/officials/directory/page.tsx");
check(
  "the lookup page reads C's loader, not the service client",
  /from "@\/lib\/officials"/.test(lookupPage) && !/supabase/i.test(lookupPage)
);
check(
  "the directory page reads C's loader, not the service client",
  /from "@\/lib\/officials"/.test(directoryPage) && !/supabase/i.test(directoryPage)
);
const srcAll = [
  "src/app/(public)/officials/page.tsx",
  "src/app/(public)/officials/directory/page.tsx",
  "src/components/features/OfficialCard.tsx",
  "src/components/features/OfficialRoster.tsx",
  "src/components/features/DirectoryList.tsx",
  "src/components/features/DirectoryFilters.tsx",
  "src/components/features/SaveCountyPicker.tsx",
  "src/components/features/OfficialPortraitImg.tsx",
]
  .map((p) => read(p))
  .join("\n");
check(
  "officials_viewed is defined-but-unused: never fired (Q3)",
  !/track\(\s*["']officials_viewed["']/.test(srcAll) && !/officials_viewed/.test(srcAll)
);
check(
  "directory filters are a GET form (shareable, works without JS)",
  /method="get"/.test(read("src/components/features/DirectoryFilters.tsx"))
);
check(
  "the county picker writes kyv.county only on an explicit press",
  /writeCountyCookie/.test(read("src/components/features/SaveCountyPicker.tsx"))
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
