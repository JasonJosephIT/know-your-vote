import type { ModeContext } from "@/lib/election";
import {
  POST_ELECTION_ARCHIVE_LABEL,
  POST_ELECTION_HEADING,
  POST_ELECTION_NEXT,
  POST_ELECTION_RESULTS,
  POST_ELECTION_THANKS,
  certificationCountdown,
} from "@/lib/scope-copy";

/* The interim home notice (P0-03, spec rev3 §4.2). The home page still
   says "your ballot"; until the pe1 hub replaces it, post-election mode
   shows this at the top and the ballot sections below get the archive
   label. No claim about who won — the countdown copy says SCHEDULED and
   its source, never "certified" or "winner-elect" (spec rev3 §4.1).

   Renders nothing outside post-election. Remove with the pe1 hub. */

export function PostElectionNotice({ mode }: { mode: ModeContext }) {
  if (mode.mode !== "post-election") return null;
  const countdown = certificationCountdown(
    mode.certificationDate,
    mode.asOfLocalDate
  );
  return (
    <aside
      aria-label="Election status"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-4 py-4 text-body-sm"
    >
      <p className="font-semibold text-primary-hover">{POST_ELECTION_HEADING}</p>
      <p>
        {POST_ELECTION_THANKS} {POST_ELECTION_RESULTS}
      </p>
      <p>{POST_ELECTION_NEXT}</p>
      {countdown && <p className="text-on-surface-muted">{countdown}</p>}
    </aside>
  );
}

/* The ballot sections' archive label, post-election only. */
export function ArchiveLabel({ mode }: { mode: ModeContext }) {
  if (mode.mode !== "post-election") return null;
  return (
    <p className="text-caption text-on-surface-muted">{POST_ELECTION_ARCHIVE_LABEL}</p>
  );
}
