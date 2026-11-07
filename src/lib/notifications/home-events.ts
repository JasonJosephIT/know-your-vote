import "server-only";

import { unstable_cache } from "next/cache";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import {
  publicElectionEvents,
  type ElectionEvent,
} from "@/lib/notifications/election-events";
import { createAnonServerClient } from "@/lib/supabase/server";

/* Every verified date for the active election, statewide and county
   (0043). This used to come from getPublicElectionDates (src/lib/
   election-dates.ts, removed 2026-10-04 once nothing else read it), which
   kept only the registration deadline and Election Day — not enough to
   roll forward to the vote-by-mail and early-voting dates. Same hour-long
   cache, same "election-dates" tag, so a correction still revalidates it.
   The key changed with the county rows, so no entry cached before them
   (statewide rows only) is served after.

   Read with the anon key (0062: verified rows only, RLS-enforced), not the
   service-role key — a public page has no reason to bypass RLS.
   createAnonServerClient throws inside the cache when the Supabase URL or
   anon key is missing, so that is never cached as "no dates".

   Moved here from DeadlineBanner (layout pass 2026-10-11) so the home
   masthead reads the same cached entry; the key is unchanged. */
const cachedEvents = unstable_cache(
  async (cycleKey: string): Promise<ElectionEvent[]> =>
    publicElectionEvents(await createAnonServerClient(), cycleKey),
  ["deadline-banner-events-by-county"],
  { revalidate: 3600, tags: ["election-dates"] }
);

/* [] on any failure: no verified dates means no banner and no masthead
   date line, never a guessed date.

   cycleKey defaults to the served archive cycle; pass the mode's cycle
   when a different cycle is driving the season (review F9) so the banner
   shows that cycle's verified dates rather than none. */
export async function homeElectionEvents(
  cycleKey: string = SERVED_ARCHIVE_CYCLE.cycleKey
): Promise<ElectionEvent[]> {
  try {
    return await cachedEvents(cycleKey);
  } catch {
    return [];
  }
}
