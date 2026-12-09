/* Saved-location -> OfficialsScope (spec rev3 §5.1, P1-10; owner: E).

   Pure and server-free: the /officials page, the verify script and the
   DistrictChip-clear path all share one derivation, so a cookie pair
   cannot mean two things on two surfaces. Inputs are raw cookie values and
   an optional explicit query context; the output is C's OfficialsScope
   (src/lib/officials.ts), precision included.

   Precedence (§5.1): a validated explicit share context first, then the
   saved cookies. A shared query never writes a cookie -- that happens only
   on the voter's own action. When a newer explicit county choice
   contradicts the legacy district cookie, the county wins and the district
   precision is discarded, never the county.

   Precision is what we can honestly claim about coverage (§5.1):
     unavailable           no saved county at all
     county_wide           county known; every seat serving all or part of
                           the county may appear
     partially_resolved    a congressional district is also known (narrowing
                           U.S. House only); FL legislative and county
                           commission seats are not address-mapped yet
     address_resolved      same narrowing, and THIS request's scope came
                           from a resolved street address (`via=address`)
                           rather than a picker or a saved choice
   A saved district cookie is `partially_resolved` unless the request says
   otherwise: the cookie does not record its own provenance, so we never
   claim address-level certainty we do not hold. */

import {
  parseCountyCookie,
  parseDistrictCookie,
  type CountyChoice,
  type DistrictChoice,
} from "./district-cookie.ts";
import type { LocationPrecision, OfficialsScope } from "./officials.ts";

export type ScopeQuery = {
  state?: string | null;
  countyFips?: string | null;
  district?: string | null;
  /** "address" | "picker" -- how a fresh lookup resolved, when it did. */
  via?: string | null;
};

export type ScopeInput = {
  query?: ScopeQuery | null;
  countyRaw?: string | null;
  districtRaw?: string | null;
};

const STATE_RE = /^[A-Z]{2}$/;
const DISTRICT_RE = /^FL-\d{1,2}$/;

function stateFromDistrict(d: DistrictChoice): string {
  return d.district.split("-")[0];
}

export function deriveLocationScope(input: ScopeInput): OfficialsScope {
  const query = input.query ?? null;
  const countyChoice: CountyChoice | null =
    query?.countyFips && /^\d{5}$/.test(query.countyFips)
      ? {
          state: query.state && STATE_RE.test(query.state) ? query.state : "FL",
          countyFips: query.countyFips,
        }
      : parseCountyCookie(input.countyRaw);
  const districtChoice: DistrictChoice | null =
    query?.district && DISTRICT_RE.test(query.district) && query.countyFips && /^\d{5}$/.test(query.countyFips)
      ? { district: query.district, countyFips: query.countyFips }
      : parseDistrictCookie(input.districtRaw);

  /* Newer explicit county choice wins a contradiction: keep the county,
     discard the district precision (§5.1). Agreement keeps both. */
  const district =
    districtChoice &&
    (!countyChoice || districtChoice.countyFips === countyChoice.countyFips)
      ? districtChoice.district
      : null;

  const countyFips = countyChoice?.countyFips ?? districtChoice?.countyFips ?? null;
  const state =
    countyChoice?.state ??
    (districtChoice ? stateFromDistrict(districtChoice) : "FL");

  let precision: LocationPrecision = "unavailable";
  if (countyFips && district) {
    precision = query?.via === "address" ? "address_resolved" : "partially_resolved";
  } else if (countyFips) {
    precision = "county_wide";
  }

  return { state, countyFips, district, precision };
}
