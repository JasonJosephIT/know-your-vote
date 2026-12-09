import Link from "next/link";
import { ArchiveLabel } from "@/components/features/PostElectionNotice";
import { BallotAtAGlance } from "@/components/features/BallotAtAGlance";
import { LocationEntry } from "@/components/features/LocationEntry";
import { RaceScopePicker } from "@/components/features/RaceScopePicker";
import { ScopedRaces, ScopeNote } from "@/components/features/ScopedRaces";
import { SharedBallot } from "@/components/features/SharedBallot";
import { SectionDivider } from "@/components/brand/SectionDivider";
import { LedgeArt } from "@/components/brand/Ledge";
import { Art } from "@/components/brand/Art";
import { TrackView } from "@/components/features/TrackView";
import { districtRace, getCoveredDistricts } from "@/lib/resolve";
import { getStatewideRaces } from "@/lib/races";
import { getActiveMeasures } from "@/lib/measures";
import { addressEntryEnabled, geocoderConfigured } from "@/lib/geocode";
import { coveredCountyNames } from "@/lib/counties";
import {
  houseRaceNotOnBallot,
  locationFieldCopy,
  NOT_COVERED_SENTENCE,
} from "@/lib/scope-copy";
import { districtOptions, homeSections, parseRaceScope } from "@/lib/race-scope";
import { parseDistrictCookie, DISTRICT_COOKIE } from "@/lib/district-cookie";
import { cookies } from "next/headers";
import type { ModeContext } from "@/lib/election";

/* The preserved ballot landing (P1-14, spec rev3 §5.2/H14; owner: G).

   These are the sections the root used to carry first (issue 14: "move
   current ballot sections to /ballot-adjacent component, do not delete").
   They live here so Elections (/ballot) keeps the full 2026 general
   landing — archive label, races at a glance, the shared ballot, the
   scoped views and the U.S. House step — while the civic root becomes the
   county hub. Every legacy URL keeps its content; nothing is redirected
   away (H14). */

export async function BallotLanding({
  show,
  electionMode,
}: {
  show?: string | string[];
  electionMode: ModeContext;
}) {
  const cookieDistrict = parseDistrictCookie(
    (await cookies()).get(DISTRICT_COOKIE)?.value
  );
  const savedRaceRead = cookieDistrict && districtRace(cookieDistrict.district);
  const [races, measures, districts, savedRace] = await Promise.all([
    getStatewideRaces(),
    getActiveMeasures(),
    getCoveredDistricts(),
    savedRaceRead,
  ]);
  const saved =
    cookieDistrict &&
    (districts.length === 0 ||
      districts.some(
        (d) =>
          d.countyFips === cookieDistrict.countyFips &&
          d.district === cookieDistrict.district
      ))
      ? cookieDistrict
      : null;
  const savedSeat =
    savedRace?.decided && savedRace.holder
      ? { decided: savedRace.decided, holder: savedRace.holder }
      : null;
  const ballotRendered = races.length > 0 || measures.length > 0;

  const scope = parseRaceScope(
    show,
    districts.map((d) => d.district)
  );
  const showAll = scope.kind === "all";
  const addressEnabled = addressEntryEnabled();
  const suggestEnabled = geocoderConfigured();
  const field = locationFieldCopy(addressEnabled);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <ArchiveLabel mode={electionMode} />
      <BallotAtAGlance sections={homeSections(scope)} />
      <RaceScopePicker
        action="/ballot"
        scope={scope}
        districts={districtOptions(districts)}
      />
      {scope.kind !== "all" && <ScopeNote scope={scope} allHref="/ballot" />}

      {scope.kind === "county" || scope.kind === "district" ? (
        <>
          <ArchiveLabel mode={electionMode} />
          <ScopedRaces scope={scope} />
        </>
      ) : (
        <>
          <ArchiveLabel mode={electionMode} />
          {ballotRendered && <TrackView event="ballot_viewed" />}
          <SharedBallot seam />
        </>
      )}

      {showAll && (
        <>
          <div className="relative mt-[28px] mb-[12px] lg:mt-[72px] lg:mb-0">
            <SectionDivider variant="zigzag" />
            <div className="absolute inset-x-0 top-1/2">
              <LedgeArt
                name="sit-divider"
                height={150}
                edge="top"
                className="right-0 hidden lg:block"
              />
              <LedgeArt
                name="sit-divider"
                height={88}
                edge="top"
                className="right-0 lg:hidden"
              />
            </div>
          </div>

          <section id="house-race" className="flex flex-col gap-3">
            {saved ? (
              <>
                <div className="flex flex-col gap-1 lg:pr-[112px]">
                  <h2 className="text-h2">
                    {savedSeat ? "No U.S. House race on your ballot" : "Your U.S. House race"}
                  </h2>
                  <p className="text-body-sm text-on-surface-muted lg:max-w-[65ch]">
                    You&rsquo;re set to {saved.district}.{" "}
                    {savedSeat
                      ? houseRaceNotOnBallot(saved.district, savedSeat)
                      : "Your House race depends on where you live, so it's linked below rather than listed above."}{" "}
                    {NOT_COVERED_SENTENCE}
                  </p>
                  <p className="text-body-sm text-on-surface-muted lg:max-w-[65ch]">
                    We remember the district, never your address or ZIP; the
                    chip at the top of the page changes it or forgets it.
                  </p>
                </div>
                <Link
                  href={`/candidates?view=races&district=${saved.district}&county=${saved.countyFips}`}
                  className="w-fit text-body-sm text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  See your races for {saved.district}
                </Link>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1 lg:pr-[112px]">
                  <h2 className="text-h2">Add your U.S. House race</h2>
                  {addressEnabled ? (
                    <p className="text-body-sm text-on-surface-muted lg:max-w-[65ch]">
                      Your U.S. House race isn&rsquo;t in the list above, because
                      it depends on where you live. Give us your {field.noun} and
                      we&rsquo;ll add it. We have House races for{" "}
                      {coveredCountyNames()} counties so far, and we keep only
                      the district, never your {field.noun}.
                    </p>
                  ) : (
                    <p className="text-body-sm text-on-surface-muted lg:max-w-[65ch]">
                      Your U.S. House race isn&rsquo;t in the list above, because
                      it depends on where you live. Choose your district below
                      and we&rsquo;ll add it. We have House races for{" "}
                      {coveredCountyNames()} counties so far, and we keep only
                      the district you choose.
                    </p>
                  )}
                </div>
                <div className="lg:flex lg:items-end lg:gap-8">
                  <div className="min-w-0 lg:flex-1">
                    <LocationEntry
                      submitLabel="Add my House race"
                      addressEnabled={addressEnabled}
                      suggestEnabled={suggestEnabled}
                      coverageNote={false}
                      districts={districts}
                      pickerCollapsed
                      privacyNote={false}
                    />
                  </div>
                  <Art
                    name="person-kyv-tote"
                    height={160}
                    className="hidden shrink-0 lg:block"
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
