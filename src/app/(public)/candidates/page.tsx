import Link from "next/link";
import { cookies } from "next/headers";
import { DISTRICT_COOKIE, parseDistrictCookie } from "@/lib/district-cookie";
import { CandidateBrowser } from "@/components/features/CandidateBrowser";
import { MarkBallotCard } from "@/components/features/MarkBallotCard";
import { RaceScopePicker } from "@/components/features/RaceScopePicker";
import { ScopedRaces, ScopeNote } from "@/components/features/ScopedRaces";
import { SharedBallot } from "@/components/features/SharedBallot";
import { SavedCandidates } from "@/components/features/SavedCandidates";
import { YourRaces } from "@/components/features/YourRaces";
import { getCoveredDistricts, resolveZip } from "@/lib/resolve";
import { districtOptions, parseRaceScope } from "@/lib/race-scope";

export const metadata = {
  title: "Candidates — Know Your Vote",
  alternates: { canonical: "/candidates" },
};

type View = "browse" | "races" | "saved";

const TABS: Array<{ view: View; label: string }> = [
  { view: "browse", label: "Browse candidates" },
  { view: "races", label: "Your races" },
  { view: "saved", label: "Keeping in mind" },
];

const SUBTITLES: Record<View, string> = {
  browse:
    "Every candidate across the four covered counties, including seats already decided — the same rules for every candidate.",
  races: "The races we cover on your ballot, by address or district, side by side.",
  saved: "Candidates you've saved, with their official links in one place.",
};

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    q?: string;
    county?: string;
    area?: string;
    zip?: string;
    district?: string;
    change?: string;
    scope?: string;
    show?: string | string[];
  }>;
}) {
  const sp = await searchParams;

  /* The saved district, unless the URL already carries a location or the voter
     came here to change it. Reading cookies makes this route dynamic — which is
     why only this page and the landing page do it, and why the chip reads them
     client-side instead. A URL location always wins, and never writes the
     cookie: sharing a ballot must not move someone else's district. */
  const saved = sp.change
    ? null
    : parseDistrictCookie((await cookies()).get(DISTRICT_COOKIE)?.value);
  /* `scope=statewide` counts: it is an answer about where the voter is (in
     Florida, not placeable yet), and a saved district must not override it. */
  const hasUrlLocation = Boolean(
    sp.zip || sp.county || sp.district || sp.scope
  );
  const scope = sp.scope === "statewide" ? "statewide" : undefined;
  const zip = sp.zip;
  const district =
    sp.district ?? (hasUrlLocation ? undefined : saved?.district);
  const county = sp.county ?? (hasUrlLocation ? undefined : saved?.countyFips);

  const requested = TABS.find((t) => t.view === sp.view)?.view;
  /* Arriving with a location (an old shared ?zip= link, say) means the
     voter wants their races even without an explicit view param. An `area`
     is a browse filter, so it pins the browse tab the same way — that is what
     the policy-area chips on a brief link to. */
  const view: View =
    requested ??
    (sp.area ? "browse" : zip || county || scope ? "races" : "browse");

  /* The races tab keeps any location already in the URL. Nothing on the
     site builds a ZIP into a link any more (2026-10-12), but an old shared
     ?zip= link still resolves (YourRaces), and the tab carries that ZIP
     forward with the district it came with: the same ballot, not a new
     link. Dropping it left the district without its county, and the tab
     opened on the empty "add your address" prompt. */
  const tabHref = (tab: View) => {
    if (tab === "races") {
      const params = new URLSearchParams({ view: "races" });
      if (zip) params.set("zip", zip);
      if (district) params.set("district", district);
      if (!zip && county) params.set("county", county);
      if (scope && !zip && !county && !district) params.set("scope", scope);
      return `/candidates?${params}`;
    }
    return tab === "browse" ? "/candidates" : `/candidates?view=${tab}`;
  };

  const ballotParams = new URLSearchParams();
  if (district && county) ballotParams.set("district", district);
  if (county) ballotParams.set("county", county);
  if (scope && !county) ballotParams.set("scope", scope);
  const ballotHref = `/ballot${ballotParams.size ? `?${ballotParams}` : ""}`;

  /* "Show races for" (RaceScopePicker, founder 2026-10-13), the same
     control as the home page's, on the races view only. Its form carries
     view=races and the district and county already in the URL, so "All
     races" comes back to the same voter's races; never a ZIP (an old ?zip=
     link drops it there, and the saved district, if any, takes over) and
     never an address. A statewide ?scope= rides along the way tabHref
     carries it. "all", and anything parseRaceScope doesn't know, is the
     races view exactly as before; the other choices need no location. The
     covered-district read is the cached one YourRaces makes. */
  const districts = view === "races" ? await getCoveredDistricts() : [];
  const raceScope = parseRaceScope(
    sp.show,
    districts.map((d) => d.district)
  );
  /* A district needs its county to come back as a ballot: without one
     YourRaces shows the empty address prompt (review 2026-10-13). An old
     ?zip= link brings a district but no county, so the county is worked
     out here, never by carrying the ZIP: from the ZIP on the server
     (resolveZip reads the cached table, nothing goes in a request URL),
     else from the district when it lies in one covered county. */
  let pickerCounty = sp.county;
  if (sp.district && !pickerCounty && zip) {
    try {
      pickerCounty = (await resolveZip(zip)).countyFips;
    } catch {
      /* The district-only answer below still applies. */
    }
  }
  if (sp.district && !pickerCounty) {
    const homes = districts.filter((d) => d.district === sp.district);
    if (homes.length === 1) pickerCounty = homes[0].countyFips;
  }
  const pickerHidden: Record<string, string> = { view: "races" };
  if (sp.district && pickerCounty) pickerHidden.district = sp.district;
  if (pickerCounty) pickerHidden.county = pickerCounty;
  if (scope && !sp.district && !pickerCounty) pickerHidden.scope = scope;
  const allRacesHref = `/candidates?${new URLSearchParams(pickerHidden)}`;

  return (
    <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col gap-5 px-5 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-h1">Candidates</h1>
        <p className="text-body-sm text-on-surface-muted">{SUBTITLES[view]}</p>
      </header>

      <nav aria-label="Candidate views" className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = tab.view === view;
          return (
            <Link
              key={tab.view}
              href={tabHref(tab.view)}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-caption transition-colors ${
                active
                  ? "bg-primary-muted text-primary-hover"
                  : "bg-surface-muted text-on-surface-muted hover:text-on-surface"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Where an entered address lands, so the way to mark this ballot is
          the first thing after the tabs. It carries the location the page
          has, never a ZIP. */}
      <MarkBallotCard href={ballotHref} />

      {view === "browse" && (
        <CandidateBrowser q={sp.q} countyFips={sp.county} area={sp.area} />
      )}
      {view === "races" && (
        <RaceScopePicker
          action="/candidates"
          scope={raceScope}
          districts={districtOptions(districts)}
          hidden={pickerHidden}
        />
      )}
      {view === "races" && raceScope.kind !== "all" && (
        <ScopeNote scope={raceScope} allHref={allRacesHref} />
      )}
      {view === "races" && raceScope.kind === "statewide" && <SharedBallot />}
      {view === "races" &&
        (raceScope.kind === "county" || raceScope.kind === "district") && (
          <ScopedRaces scope={raceScope} />
        )}
      {view === "races" && raceScope.kind === "all" && (
        <YourRaces
          zip={zip}
          district={district}
          county={county}
          scope={scope}
        />
      )}
      {view === "saved" && <SavedCandidates />}
    </main>
  );
}
