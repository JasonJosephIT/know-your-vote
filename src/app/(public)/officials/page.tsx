import { cookies } from "next/headers";
import Link from "next/link";
import { LocationEntry } from "@/components/features/LocationEntry";
import { OfficialRoster } from "@/components/features/OfficialRoster";
import { SaveCountyPicker } from "@/components/features/SaveCountyPicker";
import {
  COUNTY_COOKIE,
  DISTRICT_COOKIE,
} from "@/lib/district-cookie";
import { deriveLocationScope } from "@/lib/officials-scope";
import {
  cachedOfficialsForLocation,
  validCountyFips,
  validState,
  type LocationPrecision,
} from "@/lib/officials";

export const metadata = {
  title: "Your officials — Know Your Vote",
  alternates: { canonical: "/officials" },
};

/* /officials: the lookup and roster page (P1-10, spec rev3 §5.3).

   Scope precedence (§5.1): a validated explicit query context (a share or
   the post-lookup redirect), then the saved cookies, then the lookup
   itself. A shared query never writes a cookie -- only an explicit press
   does. Precision is honest about what the scope can prove (§5.1): a
   county is county-wide; a saved district narrows U.S. House only; FL
   legislative and county commission seats are not address-mapped yet.

   The roster comes from C's cached loader only (never the service client),
   in the loader's fixed seat order. The directory is one click away. */

const PRECISION_COPY: Record<LocationPrecision, string> = {
  county_wide:
    "This list covers the people who serve your county \u2014 county, state and federal. We can\u2019t narrow it to your exact address yet, so a seat that covers only part of the county is included too.",
  partially_resolved:
    "Your saved choice narrows your U.S. House district. Florida legislative and county commission seats aren\u2019t mapped to addresses yet, so those lists cover your county.",
  address_resolved:
    "Your address narrows your U.S. House district. Florida legislative and county commission seats aren\u2019t mapped to addresses yet, so those lists cover your county.",
  unavailable:
    "Choose your county to see who serves it. You can also enter an address to narrow your U.S. House district.",
};

export default async function OfficialsPage({
  searchParams,
}: {
  searchParams: Promise<{ county?: string; district?: string; state?: string; via?: string }>;
}) {
  const sp = await searchParams;
  const jar = await cookies();
  const query =
    sp.county || sp.district
      ? {
          state: sp.state ?? null,
          countyFips: sp.county ?? null,
          district: sp.district ?? null,
          via: sp.via ?? null,
        }
      : null;
  const scope = deriveLocationScope({
    query:
      query && (!query.state || validState(query.state)) && (!query.countyFips || validCountyFips(query.countyFips))
        ? query
        : null,
    countyRaw: jar.get(COUNTY_COOKIE)?.value,
    districtRaw: jar.get(DISTRICT_COOKIE)?.value,
  });
  const hasScope = scope.countyFips !== null;
  const result = hasScope
    ? await cachedOfficialsForLocation(scope, new Date())
    : null;

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-on-surface">Your officials</h1>
        <p className="text-body text-on-surface-muted">
          Verified current officeholders, grouped by level. Every name links to
          a profile with sources and dates.
        </p>
      </header>

      {hasScope && result ? (
        <>
          <p className="rounded-md border border-border bg-surface-muted p-3 text-body-sm text-on-surface">
            {PRECISION_COPY[scope.precision]}
          </p>
          {result.rosterFreshness.stale && (
            <p className="text-body-sm text-on-surface-muted">
              The roster was last reconciled on{" "}
              {result.rosterFreshness.lastReconciliation ?? "an unknown date"}.
              It may be out of date.
            </p>
          )}
          <OfficialRoster officials={result.officials} />
          {result.uncoveredCategories.length > 0 && (
            <p className="text-body-sm text-on-surface-muted">
              Some offices are not yet covered here (sheriff, clerk, judicial,
              school board and city offices, among others). Their absence is a
              coverage limit, not a sign the offices don&rsquo;t exist.
            </p>
          )}
          <p className="text-body-sm">
            <Link
              href={`/officials/directory?state=${scope.state}${scope.countyFips ? `&county=${scope.countyFips}` : ""}`}
              className="text-primary underline underline-offset-2"
            >
              See the full directory by position
            </Link>
          </p>
          <details className="rounded-md border border-border bg-surface p-4">
            <summary className="cursor-pointer text-heading text-primary">
              Change your location
            </summary>
            <div className="mt-4 flex flex-col gap-6">
              <LocationEntry to="officials" pickerCollapsed={false} />
              <SaveCountyPicker />
            </div>
          </details>
        </>
      ) : (
        <div className="flex flex-col gap-6">
          <p className="text-body text-on-surface">
            {PRECISION_COPY.unavailable}
          </p>
          <LocationEntry to="officials" pickerCollapsed={false} />
          <SaveCountyPicker />
        </div>
      )}
    </main>
  );
}
