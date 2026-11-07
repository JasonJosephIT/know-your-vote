import Link from "next/link";
import { DirectoryFilters } from "@/components/features/DirectoryFilters";
import { DirectoryList } from "@/components/features/DirectoryList";
import { groupDirectoryRows } from "@/lib/official-ui";
import {
  getOfficialsDirectory,
  validCountyFips,
  validState,
} from "@/lib/officials";

/* Nav-order freshness bound (P1-13 P3): the layout bakes D08 ordering, so
   static pages must refresh at least daily for a 60-day promotion to flip. */
export const revalidate = 3600;

export const metadata = {
  title: "Directory of officials — Know Your Vote",
  alternates: { canonical: "/officials/directory" },
};

/* /officials/directory (P1-18, spec rev3 §5.3/H08): every in-scope verified
   seat grouped by normalized position type, in the one fixed vocabulary
   order. Filters are shareable URL params; the county filter is
   intersection semantics (county seats AND state/federal seats that reach
   the county), the state filter limits office jurisdiction, not residence.
   Reserved groups render with their status -- city groups say "Coming in a
   later update", the rest "Not yet covered" -- and no city or special-
   district row is ever seeded (H09). */

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; county?: string }>;
}) {
  const sp = await searchParams;
  const state = typeof sp.state === "string" && validState(sp.state) ? sp.state : null;
  const countyFips =
    typeof sp.county === "string" && validCountyFips(sp.county) ? sp.county : null;
  /* No cached wrapper exists for this loader (C ships them for the
      location and profile seams), so every render reads the current
      rows — the read is uncached; DATA freshness is still whatever the
      ingest/reconciliation behind those rows has achieved (D09), not a
      property of this call. */
  const result = await getOfficialsDirectory({
    state,
    countyFips,
    positionType: null,
  });

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-on-surface">Directory of officials</h1>
        <p className="text-body text-on-surface-muted">
          Every verified seat we track, grouped by position. Rows follow
          jurisdiction and seat order &mdash; never party or prominence. A
          county filter shows that county&rsquo;s seats and the state and
          federal seats that reach it.
        </p>
      </header>

      <DirectoryFilters state={state} countyFips={countyFips} />

      {result.state === "unavailable" ? (
        <p className="text-body text-on-surface">
          We couldn&rsquo;t load the directory. This is a loading problem, not a
          sign that these offices don&rsquo;t exist.
        </p>
      ) : (
        <DirectoryList groups={groupDirectoryRows(result.rows, result.groups)} />
      )}

      <p className="text-body-sm">
        <Link href="/officials" className="text-primary underline underline-offset-2">
          Back to your officials
        </Link>
      </p>
    </main>
  );
}
