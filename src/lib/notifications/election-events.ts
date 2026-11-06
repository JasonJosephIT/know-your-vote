import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/* Reads for the election_event table (0007). Only VERIFIED rows ever reach
   a page, an email, or a calendar file: verified_by NULL means the founder
   has not yet checked the date against details_url (plan F4) — by design
   those rows do not exist as far as any send path is concerned.

   Two readers, one per key. verifiedElectionEvents is for the service-role
   client (crons, the subscription route), which bypasses RLS, so it filters
   on verified_by itself. publicElectionEvents is for the anon client (the
   home banner and the calendar file): 0062's policy hands anon verified rows
   only and withholds the verified_by column, so it cannot filter on it. */

export type ElectionEvent = {
  id: string;
  event_type:
    | "registration_deadline"
    | "vbm_request_deadline"
    | "ballot_return_deadline"
    | "early_voting_start"
    | "early_voting_end"
    | "election_day";
  election: string;
  /* NULL (or absent, in fixtures) for a statewide row. A county row
     (0043) replaces the statewide row of the same event_type for voters in
     that county — eventsForCounty in ./schedule.ts is the one place that
     applies the override. */
  county_fips?: string | null;
  event_date: string; // ISO date
  /* How the deadline is satisfied (0021). A machine token, never rendered
     raw — ics.ts turns it into the sentence a voter reads. NULL for the
     rows that are not deadlines: early voting bounds and election day. */
  rule: "postmarked_by" | "received_by" | null;
  details_url: string;
  /* When the row was last verified (stamped). A corrected date is
     re-stamped, so ics.ts derives SEQUENCE and DTSTAMP from it: a calendar
     that imported the old date takes the new file as an update. Absent in
     fixtures. */
  verified_at?: string | null;
};

const EVENT_COLUMNS =
  "id, county_fips, event_type, election, event_date, rule, details_url, verified_at";

/* Every verified row for the election, statewide and county (0043).
   Callers never use the list raw: eventsForCounty (./schedule.ts) picks the
   dates that apply to one county, or to a voter whose county is unknown.

   This read used to be statewide-only (county_fips IS NULL), which was
   right while every row was statewide. The four covered counties open
   early voting on Oct 19 and close it on Nov 1 — five days before and one
   day after the statewide minimum — so their rows now matter. No new
   column is selected, so this reader works before and after 0043 is
   applied (0021's lesson: a reader selecting a column the live table
   lacks returns no dates at all). */
export async function verifiedElectionEvents(
  service: SupabaseClient,
  election?: string
): Promise<ElectionEvent[]> {
  let query = service
    .from("election_event")
    .select(EVENT_COLUMNS)
    .not("verified_by", "is", null)
    .order("event_date");
  if (election) query = query.eq("election", election);
  const { data, error } = await query;
  /* Read failure degrades to "no dates" — callers already render without
     them (§0.7 graceful no-op). */
  if (error) return [];
  return (data ?? []) as ElectionEvent[];
}

/* The same rows through the anon key. No verified_by filter: RLS (0062) is
   the filter, and anon holds no grant on that column. Before 0062 is applied
   the read is refused and this returns [] — no dates, never unverified ones. */
export async function publicElectionEvents(
  anon: SupabaseClient,
  election: string
): Promise<ElectionEvent[]> {
  const { events } = await publicElectionEventsResult(anon, election);
  return events;
}

/* The same read, but it says whether the source answered. getElectionMode
   (src/lib/election-mode.ts) needs the distinction: a failed read is
   sourceStatus=unavailable (safe fallback, spec rev3 §4.1), not a claim
   that no election exists. election is optional — omit it to read every
   cycle's rows (concurrent cycles are retained, never mixed). */
export async function publicElectionEventsResult(
  anon: SupabaseClient,
  election?: string
): Promise<{ events: ElectionEvent[]; ok: boolean }> {
  let query = anon
    .from("election_event")
    .select(EVENT_COLUMNS)
    .order("event_date");
  if (election) query = query.eq("election", election);
  const { data, error } = await query;
  if (error) return { events: [], ok: false };
  return { events: (data ?? []) as ElectionEvent[], ok: true };
}
