import type { ModeContext, TransitionContext } from "@/lib/election";
import { getArchiveCycle, SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import { coveredCounty } from "@/lib/counties";
import {
  POST_ELECTION_NEXT,
  POST_ELECTION_RESULTS,
  POST_ELECTION_THANKS,
  archiveLabel,
  certificationAchievedLine,
  certificationCountdown,
  certificationUnknownLine,
  postElectionHeading,
} from "@/lib/scope-copy";

/* The interim home notice (P0-03, spec rev3 §4.2). The home page still
   says "your ballot"; until the pe1 hub replaces it, post-election mode
   shows this at the top and the ballot sections below get the archive
   label. No claim about who won — countdown lines say SCHEDULED with
   source, date and as-of, never "certified" or "winner-elect"; actual
   evidence gets its own line with the jurisdiction named (review F4).
   The heading and archive tag name the cycle from the registry (F7).

   Renders nothing outside post-election. Remove with the pe1 hub. */

function jurisdictionLabel(context: TransitionContext): string {
  if (context.countyFips == null) return "Statewide and federal contests";
  const county = coveredCounty(context.countyFips);
  return county ? `${county.name} County contests` : "County contests";
}

export function PostElectionNotice({ mode }: { mode: ModeContext }) {
  if (mode.mode !== "post-election") return null;
  const heading = postElectionHeading(
    mode.event ? getArchiveCycle(mode.event.cycleKey)?.label ?? null : null
  );
  /* One line per applicable obligation (review F4): its own countdown
     with its own jurisdiction, or its own "not yet verified" line. When
     more than one cycle is in context, each line names its cycle (review
     R3) so two pending obligations never read as one, and the key is the
     obligation's identity — never the line text, which can repeat. */
  const multiCycle = new Set(mode.contexts.map((c) => c.cycleKey)).size > 1;
  const lines = mode.contexts.map((context) => {
    const label = multiCycle
      ? `${jurisdictionLabel(context)} (${getArchiveCycle(context.cycleKey)?.label ?? context.cycleKey})`
      : jurisdictionLabel(context);
    return {
      key: `${context.cycleKey}:${context.countyFips ?? "state"}:${context.raceId ?? "-"}`,
      text:
        certificationCountdown(context.certificationDate, mode.asOfLocalDate, label) ??
        certificationAchievedLine(context.certificationDate, label) ??
        certificationUnknownLine(label),
    };
  });
  return (
    <aside
      aria-label="Election status"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-4 py-4 text-body-sm"
    >
      <p className="font-semibold text-primary-hover">{heading}</p>
      <p>
        {POST_ELECTION_THANKS} {POST_ELECTION_RESULTS}
      </p>
      <p>{POST_ELECTION_NEXT}</p>
      {lines.map((line) => (
        <p key={line.key} className="text-on-surface-muted">
          {line.text}
        </p>
      ))}
    </aside>
  );
}

/* The ballot sections' archive label, post-election only. */
export function ArchiveLabel({ mode }: { mode: ModeContext }) {
  if (mode.mode !== "post-election") return null;
  return (
    <p className="text-caption text-on-surface-muted">
      {archiveLabel(SERVED_ARCHIVE_CYCLE.label)}
    </p>
  );
}
