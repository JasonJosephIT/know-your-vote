import Link from "next/link";

import { COVERED_COUNTIES } from "@/lib/counties";

/* State/county filters for the directory (P1-18). A plain GET form -- the
   same shape the news page uses -- so filters live in the URL (shareable),
   survive a reload and work without JavaScript. Looking at another county
   is a view, never a move: nothing here writes to the device (§5.1). The
   clear control drops both filters. */
export function DirectoryFilters({
  state,
  countyFips,
}: {
  state: string | null;
  countyFips: string | null;
}) {
  return (
    <form
      action="/officials/directory"
      method="get"
      className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-surface p-3"
    >
      <label className="flex flex-col gap-1 text-label text-on-surface">
        State
        <select
          name="state"
          defaultValue={state ?? "FL"}
          className="rounded-md border border-border-strong bg-surface px-3 py-2 text-body"
        >
          <option value="FL">Florida</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-label text-on-surface">
        County
        <select
          name="county"
          defaultValue={countyFips ?? ""}
          className="rounded-md border border-border-strong bg-surface px-3 py-2 text-body"
        >
          <option value="">All of Florida</option>
          {COVERED_COUNTIES.map((c) => (
            <option key={c.fips} value={c.fips}>
              {c.name} County
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="rounded-md border border-primary bg-primary px-4 py-2 text-label text-on-primary transition-colors hover:border-primary-hover hover:bg-primary-hover"
      >
        Apply filters
      </button>
      <Link
        href="/officials/directory"
        className="text-body-sm text-primary underline underline-offset-2"
      >
        Clear filter
      </Link>
    </form>
  );
}
