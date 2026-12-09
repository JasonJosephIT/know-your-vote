import Link from "next/link";
import { NewsFeed } from "@/components/features/NewsFeed";
import {
  CATEGORIES,
  CATEGORY_IDS,
  SUB_ISSUES,
  issueFilterIds,
  issueFilterLabel,
} from "@/lib/news-issues";
import { COVERED_COUNTIES } from "@/lib/resolve";
import { Art } from "@/components/brand/Art";

/* Nav-order freshness bound (P1-13 P3): the layout bakes D08 ordering, so
   static pages must refresh at least daily for a 60-day promotion to flip. */
export const revalidate = 3600;

export const metadata = {
  title: "Electoral news — Know Your Vote",
  alternates: { canonical: "/news" },
};

/* County filter — candidate-news-PRD.md §7 (task C9).

   A plain GET form, the same shape CandidateBrowser already uses for its
   county picker, so switching county is a normal navigation: shareable,
   reload-stable, and working without JavaScript. It deliberately does NOT
   write anything to the device — §7's rule is that looking at Broward is a
   view, not a move. (TASK-070 removed the location store entirely, so there
   is nothing to overwrite; this keeps it that way.)

   Issue filter — added 2026-09-23. A second <select> in the same GET form, so
   it composes with the county and still works without JavaScript. The id is
   checked against the taxonomy HERE (`issueFilterIds`), and an unknown value
   is dropped rather than echoed: the subtitle and the empty state then say
   nothing about an issue that does not exist. The route re-checks it with
   zod; neither trusts the other. */
export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ county?: string; issue?: string }>;
}) {
  const sp = await searchParams;
  const selected = COVERED_COUNTIES.find((c) => c.fips === sp.county);
  const issue =
    typeof sp.issue === "string" && issueFilterIds(sp.issue)
      ? sp.issue
      : undefined;
  const issueLabel = issueFilterLabel(issue) ?? undefined;

  return (
    <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col gap-5 px-5 py-8">
      {/* At lg the header is a row: the text on the left, a small spot
          illustration on the right (site illustration layer, design.md). It
          stays in the header, above the filters, so it is never inside or
          near the story list, and its own column keeps it off every line of
          text. Below lg it is hidden and the header is the plain column. */}
      <header className="flex flex-col gap-1 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          {/* "Local" came off with the ZIP gate (TASK-069): with no location
            this page is statewide, and calling that local would be the same
            overclaim the landing page dropped in TASK-067. */}
          <h1 className="text-h1">Electoral news</h1>
          {/* Only what this feed shows. It used to promise candidate news and
            pipeline updates, but both are scoped to a race and /news asks
            for no race, so neither ever appeared here. The county pick now
            matches the county's rows (newsScopes in src/lib/news-scope.ts),
            so "add its items" is true. */}
          <p className="text-body-sm text-on-surface-muted">
            A calm digest of election news and official sources, no hot takes.
            {selected
              ? ` Showing ${selected.name} County plus statewide items.`
              : " Statewide by default — pick a county to add its items."}
            {/* A category matches any of its sub-issues (issueFilterIds), so
              the wording says "an issue under", not "tagged". */}
            {issueLabel &&
              (issue && CATEGORY_IDS.includes(issue)
                ? ` Only stories tagged with an issue under “${issueLabel}”.`
                : ` Only stories tagged “${issueLabel}”.`)}
          </p>
          {/* Where the outlets and their lean disclosures live, now that lean is
            not on the card (news-fairness.md §1, amended 2026-09-19). */}
          <p className="text-body-sm">
            <Link
              href="/news/outlet"
              className="text-primary underline underline-offset-2"
            >
              Where the news comes from
            </Link>
          </p>
        </div>
        <Art
          name="news-empty"
          height={140}
          className="hidden shrink-0 lg:block"
        />
      </header>

      {/* a11y-perf-2026-10-04.md fix 3 (WCAG 1.4.10 Reflow). A <select> is
          as wide as its longest option, and the Issue list's longest is wider
          than a phone: the page measured 423px at 320 to 412px viewports. Each
          field wrapper is a flex item, and a flex item's min-width:auto would
          not let it shrink below that, so the select's own max-w-full had
          nothing to bound it. min-w-0 max-w-full on both wrappers lets a field
          narrow to the form's width; a long option is then cut short in the
          closed select, and the open list still shows it in full.

          Fix 10 (WCAG 1.4.11 Non-text Contrast; 2.4.7 Focus Visible). The
          selects' edge is border-input (4.03:1 on white; recommended pending
          founder confirmation, how to flip in globals.css @theme) instead of
          border-strong (1.68:1). No focus:outline-none on the selects or the
          button, so the global :focus-visible ring shows; the primary border
          on focus stays as an extra cue. The button keeps border-strong: its
          text names it, so its edge is not what identifies it. */}
      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-0 max-w-full flex-col gap-1">
          <label
            htmlFor="news-county"
            className="text-caption text-on-surface-muted"
          >
            County
          </label>
          <select
            id="news-county"
            name="county"
            defaultValue={selected?.fips ?? ""}
            className="rounded-md border border-border-input bg-surface px-3 py-3 text-body text-on-surface focus:border-primary"
          >
            <option value="">Statewide only</option>
            {COVERED_COUNTIES.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-0 max-w-full flex-col gap-1">
          <label
            htmlFor="news-issue"
            className="text-caption text-on-surface-muted"
          >
            Issue
          </label>
          {/* Categories first, then every sub-issue grouped under its
              category — both in the taxonomy's own order, which is the quiz's
              and not a ranking. */}
          <select
            id="news-issue"
            name="issue"
            defaultValue={issue ?? ""}
            className="max-w-full rounded-md border border-border-input bg-surface px-3 py-3 text-body text-on-surface focus:border-primary"
          >
            <option value="">All issues</option>
            <optgroup label="Issue areas">
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </optgroup>
            {CATEGORIES.map((c) => (
              <optgroup key={c.id} label={c.label}>
                {SUB_ISSUES.filter((s) => s.categoryId === c.id).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="rounded-md border border-border-strong bg-surface px-4 py-3 text-body text-on-surface hover:bg-surface-muted focus:border-primary"
        >
          Show news
        </button>
      </form>

      <NewsFeed county={selected?.fips} issue={issue} issueLabel={issueLabel} />
    </main>
  );
}
