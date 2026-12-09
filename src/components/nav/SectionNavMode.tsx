import { SectionNav } from "@/components/nav/SectionNav";
import { getElectionMode } from "@/lib/election-mode";

/* Server side of the nav's mode-aware ordering (P1-13, spec rev3 §5.3).

   Reads the date-driven mode seam (P0-01) and hands the client island one
   boolean: are there verified elections 0-60 days ahead (D08)? The read is
   the cached events load in election-mode.ts — no cookies, no request
   APIs — so ISR pages keep their revalidate, and a missing source yields
   no promotion rather than a wrong order (§4.1 safe fallback).

   Scope is { state: "FL", countyFips: null }: the nav is global chrome and
   the layout must not read the district cookie (that would make every
   revalidate=3600 page dynamic). So nav promotion follows statewide and
   federal elections only — the spec's own unknown-county rule ("For
   unknown county use statewide events only", §4.1). A county-only election
   inside 60 days does not flip the order until a county-aware seam exists;
   that boundary is reported, not hidden. */
export async function SectionNavMode() {
  const mode = await getElectionMode(new Date(), {
    state: "FL",
    countyFips: null,
  });
  return (
    <SectionNav promoteElections={mode.promoteElections.length > 0} />
  );
}
