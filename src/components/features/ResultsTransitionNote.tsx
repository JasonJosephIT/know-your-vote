import Link from "next/link";
import { getElectionMode } from "@/lib/election-mode";
import { getCertifiedResults } from "@/lib/officials";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import { transitionViewRow } from "@/lib/transition-view";

/* The race page's link to the results/transition view (P1-12, Q2 answer
   2026-11-06; owner: E). Shown only in post-election mode (H19: through
   taking office), and its copy states the contest's actual evidence state:
   pending until a certification instrument is verified for THIS contest,
   never an inference from reporting flags or a schedule. */
export async function ResultsTransitionNote({ raceId }: { raceId: string }) {
  const mode = await getElectionMode(new Date(), { state: "FL", countyFips: null });
  if (mode.mode !== "post-election") return null;
  const { contests } = await getCertifiedResults(SERVED_ARCHIVE_CYCLE.cycleKey);
  const view = contests.find((c) => c.contest_id === raceId)
    ? transitionViewRow(contests.find((c) => c.contest_id === raceId)!)
    : null;

  return (
    <section
      aria-label="Election results"
      className="flex flex-col gap-1 rounded-md border border-border bg-surface p-3"
    >
      <h2 className="text-h3 text-on-surface">Election results</h2>
      <p className="text-body-sm text-on-surface-muted">
        {view?.statusLabel === "Not yet certified" || !view
          ? "Certification evidence has not yet been verified for this contest."
          : `${view.statusLabel}${view.outcomeLabel ? ` \u00b7 ${view.outcomeLabel}` : ""}.`}
      </p>
      <p className="text-body-sm">
        <Link
          href="/results/2026-general"
          className="text-primary underline underline-offset-2"
        >
          See results and transitions for the 2026 general election
        </Link>
      </p>
    </section>
  );
}
