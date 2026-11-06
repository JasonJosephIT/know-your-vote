import "server-only";

import { unstable_cache } from "next/cache";

import { modeFor, type ElectionScope, type ModeContext } from "@/lib/election";
import {
  publicElectionEventsResult,
  type ElectionEvent,
} from "@/lib/notifications/election-events";
import { createAnonServerClient } from "@/lib/supabase/server";

/* Cached server seam for the date-driven mode (P0-01, spec rev3 §4.1).
   Caches the verified event READ like the other loaders (same
   "election-dates" tag as home-events, so a corrected date revalidates
   both); the mode itself is recomputed per call from the injected `now`
   and the request's scope, so a cached entry can never pin yesterday's
   mode. All cycles are read — concurrent cycles are retained and never
   mixed. Read with the anon key (0062: verified rows only). */

const cachedEvents = unstable_cache(
  async (): Promise<{ events: ElectionEvent[]; ok: boolean }> => {
    try {
      const anon = await createAnonServerClient();
      return await publicElectionEventsResult(anon);
    } catch {
      /* Missing client config or a thrown read is an unavailable source,
         not "no election". */
      return { events: [], ok: false };
    }
  },
  ["election-mode-events-all-cycles"],
  { revalidate: 3600, tags: ["election-dates"] }
);

export async function getElectionMode(
  now: Date,
  scope: ElectionScope
): Promise<ModeContext> {
  const { events, ok } = await cachedEvents();
  return modeFor(events, now, scope, { sourceStatus: ok ? "ok" : "unavailable" });
}
