import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ARCHIVE_CYCLES,
  MEMBERSHIP_EXCEPTIONS,
  SERVED_ARCHIVE_CYCLE,
  transitionEntriesFor,
} from "@/lib/election-registry";
import { getRacesById } from "@/lib/races";
import { racesForCounty } from "@/lib/resolve";
import { getCertifiedResults } from "@/lib/officials";
import {
  certificationCountdown,
  evidenceMatrix,
  transitionViewRow,
  type TransitionViewRow,
} from "@/lib/transition-view";

/* /results/2026-general (P1-15, spec rev3 §5.3/§9/§9.1; packet H).

   The per-contest transition view: decided-before-the-general seats,
   general-election contests awaiting certification, and (when a reviewed
   unofficial-return snapshot ever supports one) a names-only projected
   block. Figures appear only where a contest-specific certification
   instrument has been verified (H16) -- none has been, so this page ships
   its honest pending state, which is valid launch behavior.

   The 8 Miami-Dade off-ballot winners (7 unopposed under F.S. 101.151(7),
   1 decided in the August primary) show as winner-elect with names and
   evidence only: no figures and no general-election contest row. They are
   never labelled "certified" without a certification source.

   Countdowns come from pe0's SCHEDULE_REGISTRY (H19): a schedule supports
   a countdown only. Nothing here imports the unpublished local results
   prototype or any reporting flag. */

/* Slug <-> cycle key, derived from the registry — the one reviewed place
   cycle keys live (verify-election-scope: no bare cycle-key literals).
   "general_2026" <-> "2026-general". */
function slugFor(cycleKey: string): string {
  const [kind, year] = cycleKey.split("_");
  return `${year}-${kind}`;
}
function cycleForSlug(slug: string): string | null {
  return ARCHIVE_CYCLES.map((c) => c.cycleKey).find((k) => slugFor(k) === slug) ?? null;
}

/* Nav-order freshness bound (P1-13 P3): the layout bakes D08 ordering, so
   static pages must refresh at least daily for a 60-day promotion to flip. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ election: string }>;
}) {
  const { election } = await params;
  if (!cycleForSlug(election)) return {};
  return {
    title: "Election results and transitions — Know Your Vote",
    alternates: { canonical: `/results/${election}` },
  };
}

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ election: string }>;
}) {
  const { election } = await params;
  const cycleKey = cycleForSlug(election);
  if (!cycleKey) notFound();

  const [certified, mdRaces, allRaces] = await Promise.all([
    getCertifiedResults(cycleKey),
    racesForCounty("12086"),
    getRacesById(SERVED_ARCHIVE_CYCLE.raceIds),
  ]);

  /* Contest titles for the counted universe (the archive membership).
     The registry's county members carry labels; statewide/federal ones
     come from the race rows. Order is the reviewed membership order. */
  const titleByRace = new Map<string, string>();
  for (const r of allRaces) titleByRace.set(r.raceId, r.office);
  for (const m of SERVED_ARCHIVE_CYCLE.members) {
    if (m.office && !titleByRace.has(m.raceId)) titleByRace.set(m.raceId, m.office);
  }

  const assertionByContest = new Map(
    certified.contests.map((c) => [c.contest_id, c])
  );

  /* Decided-before-the-general section: the reviewed membership exceptions
     only. Names come from the county race list's decided-seat holder (the
     D-B shape in unopposed.ts), never from a candidate row standing in as
     a person. */
  const decidedRaces = new Map(
    mdRaces.filter((r) => r.decided && r.holder).map((r) => [r.raceId, r])
  );
  const decidedRows = MEMBERSHIP_EXCEPTIONS.filter(
    (e) => e.disposition === "excluded"
  ).map((e) => {
    const race = decidedRaces.get(e.raceId);
    const contest = assertionByContest.get(e.raceId);
    return {
      raceId: e.raceId,
      name: race?.holder?.legalName ?? "Name pending review",
      seat: race ? (race.office ?? e.raceId) : e.raceId,
      view: contest ? transitionViewRow(contest) : null,
    };
  });

  /* Counted contests: every archive member without a decided outcome. */
  const decidedIds = new Set(decidedRows.map((d) => d.raceId));
  const countedRows: Array<{ raceId: string; title: string; view: TransitionViewRow | null }> =
    SERVED_ARCHIVE_CYCLE.members
      .filter((m) => !decidedIds.has(m.raceId))
      .map((m) => {
        const contest = assertionByContest.get(m.raceId);
        return {
          raceId: m.raceId,
          title: titleByRace.get(m.raceId) ?? m.raceId,
          view: contest ? transitionViewRow(contest) : null,
        };
      });

  /* Rows that carry a transition assertion, for the evidence matrix. */
  const viewRows = [
    ...decidedRows.map((d) => d.view).filter((v): v is TransitionViewRow => v !== null),
    ...countedRows.map((c) => c.view).filter((v): v is TransitionViewRow => v !== null),
  ];
  const matrix = evidenceMatrix(viewRows);

  const statewideCountdown = certificationCountdown(
    transitionEntriesFor(cycleKey, { state: "FL", countyFips: null })[0] ?? null,
    new Date()
  );
  const countyCountdown = certificationCountdown(
    transitionEntriesFor(cycleKey, { state: "FL", countyFips: "12086" })[0] ?? null,
    new Date()
  );

  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-on-surface">
          2026 Florida general election &mdash; results and transitions
        </h1>
        <p className="text-body text-on-surface-muted">
          This page shows vote totals only for contests whose certification
          instrument has been verified. Unopposed and primary-decided seats are
          decided without numbers and never show any. A published schedule
          supports a countdown; it is not a certification.
        </p>
      </header>

      <section
        aria-label="Certification status"
        className="flex flex-col gap-2 rounded-md border border-border bg-surface p-4"
      >
        <h2 className="text-h3 text-on-surface">Where certification stands</h2>
        <p className="text-body text-on-surface">
          {matrix.certifiedCounted} of {matrix.countedTotal} general-election
          contests have verified certification evidence.{" "}
          {matrix.decidedWithoutFigures} seats were decided before the general
          election (unopposed or in the primary).{" "}
          {matrix.projected > 0
            ? `${matrix.projected} projection(s) shown as unofficial, names only.`
            : "No unofficial projections have been verified."}
        </p>
        <p className="text-body-sm text-on-surface-muted">{statewideCountdown.copy}</p>
        {statewideCountdown.kind !== "none" && statewideCountdown.sourceUrl && (
          <p className="text-caption text-on-surface-muted">
            Source:{" "}
            <a
              href={statewideCountdown.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              Florida Election Watch timeline
            </a>
            {" \u00b7 as of "}
            {"asOf" in statewideCountdown && statewideCountdown.asOf
              ? statewideCountdown.asOf
              : statewideCountdown.date}
          </p>
        )}
        <p className="text-body-sm text-on-surface-muted">{countyCountdown.copy}</p>
      </section>

      <section aria-label="Decided before the general" className="flex flex-col gap-3">
        <h2 className="text-h3 text-on-surface">Decided before the general election</h2>
        <p className="text-body-sm text-on-surface-muted">
          These seats were settled before November: no contest appears on the
          general ballot for them, so there are no results to report. The
          winner takes the office.
        </p>
        <ul className="flex flex-col gap-2">
          {decidedRows.map((d) => (
            <li
              key={d.raceId}
              className="rounded-md border border-border bg-surface p-3"
            >
              <p className="text-heading text-on-surface">{d.name}</p>
              <p className="text-body-sm text-on-surface">{d.seat}</p>
              <p className="text-body-sm text-on-surface-muted">
                {d.view?.outcomeLabel ?? "Decided"} &mdash;{" "}
                {d.view?.statusLabel ?? "winner-elect"}
                {d.view?.evidence ? ` \u00b7 ${d.view.evidence}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="General-election contests" className="flex flex-col gap-3">
        <h2 className="text-h3 text-on-surface">General-election contests</h2>
        <p className="text-body-sm text-on-surface-muted">
          Figures appear here only when a certification instrument has been
          verified for that contest. Until then the contest stays labelled
          &ldquo;Not yet certified&rdquo; with no numerical placeholders.
        </p>
        <ul className="flex flex-col gap-2">
          {countedRows.map((c) => (
            <li
              key={c.raceId}
              className="flex flex-col gap-1 rounded-md border border-border bg-surface p-3"
            >
              <p className="text-body text-on-surface">{c.title}</p>
              <p className="text-caption text-on-surface-muted">
                {c.view?.statusLabel ?? "Not yet certified"}
                {c.view?.showFigures
                  ? " \u00b7 figures shown only from the verified certificate"
                  : ""}
              </p>
              {c.view?.projection && (
                <div className="rounded-md border border-border bg-surface-muted p-2">
                  <p className="text-caption text-on-surface">
                    {c.view.projection.label}
                  </p>
                  <p className="text-body-sm text-on-surface">
                    {c.view.projection.names.join(", ")}
                  </p>
                  {c.view.projection.asOf && (
                    <p className="text-caption text-on-surface-muted">
                      As of {c.view.projection.asOf}
                    </p>
                  )}
                </div>
              )}
              {c.view?.projectionNote && (
                <p className="text-caption text-on-surface-muted">
                  {c.view.projectionNote}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <p className="text-body-sm">
        <Link href="/" className="text-primary underline underline-offset-2">
          Back to your county hub
        </Link>
      </p>
    </main>
  );
}
