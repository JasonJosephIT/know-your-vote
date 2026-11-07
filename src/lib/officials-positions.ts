/* The one fixed position-type vocabulary and display order (spec §5.3, H08).

   `src/types/schema.ts` holds the `PositionType` union; this module holds the
   ORDERED list the directory and seed both read, so "one fixed display order"
   is literally one array. `county_mayor` is a county office and never
   collapses into city `mayor` — the two are separate entries and the seed
   treats them differently (H09 refuses the city one).

   Reserved groups are listed on purpose: the directory shows them as
   "coming in a later update" / "not yet covered" rather than hiding them and
   implying the office does not exist (§5.3). */

import type { PositionType } from "../types/schema.ts";

/* Launch order: federal, statewide, state legislature, county. Then the
   reserved groups in directory order. Numeric seat order within a type is
   seat_sort_key, not this array. */
export const POSITION_TYPES: readonly PositionType[] = [
  "president",
  "vice_president",
  "us_senator",
  "us_representative",
  "governor",
  "lieutenant_governor",
  "attorney_general",
  "chief_financial_officer",
  "agriculture_commissioner",
  "state_senator",
  "state_representative",
  "county_commissioner",
  "county_mayor",
  "county_executive",
  "county_sheriff",
  "county_clerk",
  "county_comptroller",
  "county_tax_collector",
  "county_property_appraiser",
  "county_supervisor_of_elections",
  "school_board",
  "school_superintendent",
  "judicial",
  "mayor",
  "city_council",
  "special_district",
];

/* Types the directory lists but does not populate in Phase 1. */
export const RESERVED_POSITION_TYPES: readonly PositionType[] = [
  "county_sheriff",
  "county_clerk",
  "county_comptroller",
  "county_tax_collector",
  "county_property_appraiser",
  "county_supervisor_of_elections",
  "school_board",
  "school_superintendent",
  "judicial",
  "mayor",
  "city_council",
  "special_district",
];

/* H09: no city officials or city seeds in Phase 1, no special-district
   ingest. The seed refuses these even when a legacy candidate row exists
   (T04). `mayor` here is the CITY mayor; `county_mayor` is deliberately not
   in this set. */
export const PHASE1_SEED_REFUSED_TYPES: readonly PositionType[] = [
  "mayor",
  "city_council",
  "special_district",
];

export function positionOrder(type: PositionType): number {
  const i = POSITION_TYPES.indexOf(type);
  return i === -1 ? POSITION_TYPES.length : i;
}

export function isSeedRefused(type: PositionType): boolean {
  return PHASE1_SEED_REFUSED_TYPES.includes(type);
}
