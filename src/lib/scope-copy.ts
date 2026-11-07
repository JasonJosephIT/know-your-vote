/* What this guide covers of a voter's ballot, said the same way on the home
   page and in the races view.

   The home page used to say the House race was "the one part of your ballot
   that depends on where you live", and the races view that every voter "gets
   the same ballot". Both read as the whole ballot. What ships is the
   statewide races, the amendments, U.S. House, and selected county races in
   four counties; Florida House and Senate seats, judges, local ballot
   questions, city races and special districts are on real ballots and not
   here (CoverageSummary's "Not covered" row, /methodology#not-covered). The
   sentences that make those claims live here so they can't drift apart, and
   so scripts/verify-home-coverage.ts can run them under plain node.

   Pure and dependency-free: the one import is type-only, so it is erased at
   runtime, the same split as unopposed.ts and listing-copy.ts. */

import type { DecidedSeat } from "@/lib/unopposed";

/** The contests on a voter's ballot that this guide doesn't cover, as one
    sentence. Judges come first because they are on every Florida ballot (the
    Supreme Court retention question); the rest depend on where you live.
    Keep in step with CoverageSummary's "Not covered" row. */
export const NOT_COVERED_CONTESTS =
  "Your ballot also has contests this guide doesn't cover: judges, and, depending on where you live, Florida House and Senate seats, local ballot questions, and city and special-district races.";
/* Mark your ballot prints NOT_COVERED_CONTESTS alone (founder 2026-10-14);
   everywhere else says where the full list is. */
export const NOT_COVERED_SENTENCE = `${NOT_COVERED_CONTESTS} Your county's sample ballot lists every one.`;

/** Why a decided seat is not on the November ballot, as the short tag a
    race list prints after the holder's name. Same words as CountyRaces. */
export const DECIDED_TAG: Record<DecidedSeat["decided"], string> = {
  unopposed: "elected without opposition",
  elected_in_primary: "decided in the August primary",
};

/** The home page's sentence for a saved district whose U.S. House race will
    not be printed. Names the one person who takes the seat, which is only
    ever done for a decided seat (unopposed.ts), and says why: the two
    reasons are opposite facts about an election and are never merged. */
export function houseRaceNotOnBallot(
  district: string,
  seat: DecidedSeat
): string {
  const name = seat.holder.legalName;
  return seat.decided === "unopposed"
    ? `There's no U.S. House race on your ballot this year. ${name} is elected without opposition: no one else qualified in ${district}, and Florida doesn't print an unopposed race.`
    : `There's no U.S. House race on your ballot this year. The ${district} race was decided in the August primary, and ${name} takes the seat.`;
}

/** The location field's words. The field takes a street address and
    nothing else (founder, 2026-10-12: no ZIP option): a ZIP can sit in
    more than one district, an address sits in one census block. A ZIP
    inside the address is fine, and Census needs it or the city. With
    ADDRESS_LOOKUP_OFF set there is no field at all, only the district
    picker, so the words are about the district and never ask for a ZIP. */
export function locationFieldCopy(addressEnabled: boolean): {
  /** What the voter gives, mid-sentence: "Give us your ___". */
  noun: string;
  label: string;
  /** The field's placeholder: an example of what to type, never the label
      (the label is visible above the field; interface review 2026-10-05).
      It is the shape, not a street: any real example would be someone's
      street, and Census needs the city or ZIP with it. */
  example?: string;
  /** A line under the label saying what the field needs, so the rule is
      visible after the placeholder goes. */
  hint?: string;
  /** street-address. It autofills the street lines alone, and the field
      then asks for the city or ZIP code (the needsPlace answer). The token
      it replaced, postal-code, would autofill the one thing the field now
      refuses. */
  autoComplete?: "street-address";
} {
  return addressEnabled
    ? {
        noun: "address",
        label: "Your address",
        example: "Street and city, or street and ZIP",
        hint: "Your house number and street, with your city or ZIP code.",
        autoComplete: "street-address",
      }
    : {
        noun: "district",
        label: "Your congressional district",
      };
}

/* ---- post-election interim home notice (P0-03, spec rev3 §4.2) ---------

   The home page still says "your ballot"; until the pe1 hub replaces it,
   post-election mode shows this short neutral notice at the top and
   labels the ballot sections as archive. No claim about who won (H18/H16:
   no winner language before certification, and even then this notice
   names nobody). Countdown copy follows spec rev3 §4.1 exactly: it says
   SCHEDULED with source, date and AS-OF, never "certified" or
   "winner-elect"; actual evidence gets its own line with the jurisdiction
   named (review F4). */

/** The heading names the cycle the mode is about (review F7) — never an
    assumed-active election. */
export function postElectionHeading(cycleLabel: string | null): string {
  return cycleLabel ? `The ${cycleLabel} is over.` : "This election is over.";
}
export const POST_ELECTION_THANKS = "Thanks for using Know Your Vote.";
export const POST_ELECTION_RESULTS =
  "Certified results are coming. We will show them with the source and the date they were certified \u2014 not before.";
export const POST_ELECTION_NEXT =
  "Next up: officials \u2014 who represents you \u2014 and This Week updates.";

/** The ballot sections' archive tag, from the served cycle's label
    (review F7). */
export function archiveLabel(cycleLabel: string): string {
  return `Archive: ${cycleLabel}`;
}

/** Day number of an ISO date, for whole-day countdown math. */
function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

function prettyDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function prettyTimestamp(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function sourceNote(sourceUrl: string | null, retrievedAt: string | null): string {
  if (!sourceUrl) return "";
  return ` Source: ${sourceUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}${
    retrievedAt ? `, read ${prettyTimestamp(retrievedAt)}` : ""
  }.`;
}

type CertDate = {
  date: string | null;
  status: string;
  sourceUrl: string | null;
  retrievedAt: string | null;
};

/** The countdown line for one obligation (spec rev3 §4.1, review F3/F4):
    SCHEDULED only, scoped to its jurisdiction, with the date it counts
    from (as-of) spelled out. An elapsed schedule says exactly that and
    never upgrades itself to "certified". Actual evidence never appears
    here — see certificationAchievedLine. */
export function certificationCountdown(
  cert: CertDate | null,
  asOfLocalDate: string,
  jurisdictionLabel: string
): string | null {
  if (!cert?.date || cert.status !== "scheduled") return null;
  const asOf = ` (as of ${prettyDate(asOfLocalDate)})`;
  const days = dayNumber(cert.date) - dayNumber(asOfLocalDate);
  const source = sourceNote(cert.sourceUrl, cert.retrievedAt);
  if (days > 0) {
    return `${jurisdictionLabel}: scheduled certification in ${days} day${days === 1 ? "" : "s"} \u2014 ${prettyDate(cert.date)}${asOf}.${source}`;
  }
  return `${jurisdictionLabel}: scheduled certification date passed; confirmation not yet verified. It was ${prettyDate(cert.date)}${asOf}.${source}`;
}

/** Actual, reviewed certification evidence — its own line, jurisdiction
    named, never blended into the countdown (review F4). */
export function certificationAchievedLine(
  cert: CertDate | null,
  jurisdictionLabel: string
): string | null {
  if (!cert?.date || cert.status !== "actual") return null;
  return `${jurisdictionLabel}: certified on ${prettyDate(cert.date)}.${sourceNote(cert.sourceUrl, cert.retrievedAt)}`;
}

/** Said plainly when an obligation has no verified schedule at all
    (spec rev3 §4.1: "Missing schedule data gives unknown dates and no
    countdown"). */
export function certificationUnknownLine(jurisdictionLabel: string): string {
  return `${jurisdictionLabel}: certification date not yet verified.`;
}
