import { notFound } from "next/navigation";
import Link from "next/link";
import { InitialsBlock, OfficialPortraitImg } from "@/components/features/OfficialPortraitImg";
import { portraitEligible } from "@/lib/official-ui";
import {
  cachedOfficial,
  getCertifiedResults,
  personCandidates,
  validPersonId,
  type OfficialProfileResult,
} from "@/lib/officials";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import {
  projectionForPerson,
  tenureTransitionView,
} from "@/lib/transition-view";
import type {
  OfficialAction,
  OfficialOffice,
  OfficialOfficeHolder,
} from "@/types/schema";

export const revalidate = 3600;

/* /officials/<person-id> (P1-11, spec rev3 §5.3; owner: E).

   The stable person profile (D02): the person is the identity, holder and
   term are selected context. Current and past tenures are labelled, a
   winner-elect status comes only from reviewed evidence, and a projected-
   incoming status is separate (H18) and never changes current tenure.
   "Has done" applies the fixed H12 rule from C's server-side surfacing
   (rolling 12-month final-passage votes + all primary-sponsored bills);
   body-wide incompleteness hides the votes section for everyone (H13).
   "Says" holds dated candidate-era links only through reviewed
   associations (P1-12) -- none are linked yet, and none are invented (D11).
   No scores, no manufactured biography, no fact-check grade. */

function SeatLine({ office, tenure }: { office: OfficialOffice; tenure: OfficialOfficeHolder }) {
  const parts = [office.body_name ?? office.position_type.replace(/_/g, " ")];
  if (office.district_label) parts.push(office.district_label);
  const term =
    tenure.term_start || tenure.term_end
      ? `Term ${tenure.term_start ?? "?"} – ${tenure.term_end ?? "present"}`
      : "Term dates not yet verified";
  return (
    <p className="text-body-sm text-on-surface-muted">
      {parts.join(" · ")} · {term}
      {tenure.verified_at ? ` · verified ${tenure.verified_at.slice(0, 10)}` : ""}
    </p>
  );
}

function ActionRow({ action }: { action: OfficialAction }) {
  return (
    <li className="border-b border-border py-2 last:border-b-0">
      <p className="text-body text-on-surface">{action.summary}</p>
      <p className="text-caption text-on-surface-muted">
        {action.occurred_at.slice(0, 10)}
        {action.vote_choice ? ` · ${action.vote_choice.replace(/_/g, " ")}` : ""}
        {action.vote_stage && action.vote_stage !== "final_passage"
          ? ` · ${action.vote_stage.replace(/_/g, " ")}`
          : ""}
        {" · source "}
        <span className="font-mono">{action.source_id}</span>
        {action.verified_at ? ` · verified ${action.verified_at.slice(0, 10)}` : ""}
      </p>
    </li>
  );
}

function HasDone({ result }: { result: OfficialProfileResult }) {
  const a = result.actions;
  if (!a) {
    return (
      <p className="text-body text-on-surface-muted">
        We couldn&rsquo;t load a voting record for this person. This is a
        loading problem, not evidence about their work.
      </p>
    );
  }
  const votesHidden = !a.votesCoverage.complete;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-on-surface-muted">
        Votes in this record: every individual recorded final-passage floor
        vote in the last 12 months (since{" "}
        {a.window.start.toISOString().slice(0, 10)}), plus every bill this
        person primarily sponsored in the supported history. The rule is
        fixed for everyone.
      </p>
      <section aria-label="Votes" className="flex flex-col gap-2">
        <h3 className="text-h3 text-on-surface">Votes</h3>
        {votesHidden ? (
          <p className="text-body text-on-surface-muted">
            We haven&rsquo;t verified a complete voting record for this body.
          </p>
        ) : a.votes.length === 0 ? (
          <p className="text-body text-on-surface-muted">
            No recorded final-passage votes in this period (
            {a.window.start.toISOString().slice(0, 10)} to{" "}
            {a.window.end.toISOString().slice(0, 10)}).
          </p>
        ) : (
          <ul>
            {a.votes.map((v) => (
              <ActionRow key={v.action_id} action={v} />
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Bills sponsored" className="flex flex-col gap-2">
        <h3 className="text-h3 text-on-surface">Bills sponsored</h3>
        {!a.billCoverage.complete && (
          <p className="text-body-sm text-on-surface-muted">Bill records incomplete.</p>
        )}
        {a.bills.length === 0 ? (
          <p className="text-body text-on-surface-muted">
            No sponsored bills are recorded in the supported history.
          </p>
        ) : (
          <ul>
            {a.bills.map((b) => (
              <ActionRow key={b.action_id} action={b} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default async function OfficialProfilePage({
  params,
}: {
  params: Promise<{ personId: string }>;
}) {
  const { personId } = await params;
  if (!validPersonId(personId)) notFound();
  const result = await cachedOfficial(personId, new Date());
  if (result.state === "not_found") notFound();
  if (result.state === "unavailable" || !result.person) {
    return (
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-4 px-4 py-6">
        <h1 className="text-h1 text-on-surface">Profile unavailable</h1>
        <p className="text-body text-on-surface">
          We couldn&rsquo;t load this profile. This is a loading problem, not a
          judgment about the person.
        </p>
      </main>
    );
  }

  const person = result.person;
  const [certified, links] = await Promise.all([
    getCertifiedResults(SERVED_ARCHIVE_CYCLE.cycleKey),
    personCandidates(personId),
  ]);
  const contests = certified.contests;
  const { block: projection, note: projectionNote } = projectionForPerson(contests, personId);
  const current = result.tenures.find((t) => t.tenure.tenure_status === "current");
  const winnerElect = result.tenures.find((t) => t.tenure.tenure_status === "winner_elect");
  const eligible = portraitEligible(result.portrait);

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex items-start gap-4">
        {eligible && result.portrait ? (
          <OfficialPortraitImg src={result.portrait.image_url} name={person.display_name} px={96} />
        ) : (
          <InitialsBlock name={person.display_name} px={96} />
        )}
        <div className="flex flex-col gap-1">
          <h1 className="text-h1 text-on-surface">{person.display_name}</h1>
          {current && <SeatLine office={current.office} tenure={current.tenure} />}
          <p className="text-caption text-on-surface-muted">
            Sources and verification dates are shown on every record below.
            &ldquo;Verified&rdquo; means a source has been checked &mdash; not a
            grade of the person.
          </p>
        </div>
      </header>

      {(winnerElect || projection || projectionNote) && (
        <section
          aria-label="Election transition status"
          className="flex flex-col gap-2 rounded-md border border-border bg-surface p-4"
        >
          <h2 className="text-h3 text-on-surface">Election status</h2>
          {winnerElect &&
            (() => {
              const v = tenureTransitionView(winnerElect.tenure);
              return (
                <div>
                  <p className="text-body text-on-surface">
                    {v.statusLabel}
                    {v.outcomeLabel ? ` · ${v.outcomeLabel}` : ""}
                  </p>
                  {v.evidence && (
                    <p className="text-caption text-on-surface-muted">Evidence: {v.evidence}</p>
                  )}
                </div>
              );
            })()}
          {projection && (
            <div className="rounded-md border border-border bg-surface-muted p-2">
              <p className="text-caption text-on-surface">{projection.label}</p>
              <p className="text-body-sm text-on-surface">{projection.names.join(", ")}</p>
              {projection.asOf && (
                <p className="text-caption text-on-surface-muted">As of {projection.asOf}</p>
              )}
            </div>
          )}
          {projectionNote && (
            <p className="text-caption text-on-surface-muted">{projectionNote}</p>
          )}
          <p className="text-caption text-on-surface-muted">
            A projection is unofficial and never changes who currently holds the
            seat. Status advances only on reviewed certification and
            taking-office evidence.
          </p>
        </section>
      )}

      <section aria-label="Tenures" className="flex flex-col gap-2">
        <h2 className="text-h3 text-on-surface">Offices held</h2>
        {result.tenures.length === 0 ? (
          <p className="text-body text-on-surface-muted">
            No verified tenure records yet. Term dates not yet verified.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {result.tenures.map(({ tenure, office }) => {
              const v = tenureTransitionView(tenure);
              return (
                <li key={tenure.holder_id} className="rounded-md border border-border bg-surface p-3">
                  <p className="text-body text-on-surface">
                    {office.body_name ?? office.position_type.replace(/_/g, " ")}
                    {office.district_label ? ` · ${office.district_label}` : ""}
                  </p>
                  <SeatLine office={office} tenure={tenure} />
                  <p className="text-caption text-on-surface-muted">
                    {tenure.tenure_status.replace(/_/g, " ")} · {v.statusLabel}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="What they say" className="flex flex-col gap-2">
        <h2 className="text-h3 text-on-surface">What they say</h2>
        {links.state === "ok" && links.candidacies.length > 0 ? (
          <>
            <p className="text-body-sm text-on-surface-muted">
              Dated candidate-era material, kept in its original context:
            </p>
            <ul className="flex flex-col gap-1">
              {links.candidacies.map((c) => (
                <li key={c.candidate_id} className="text-body-sm">
                  <Link
                    href={`/candidates/${c.candidate_id}`}
                    className="text-primary underline underline-offset-2"
                  >
                    2026 candidacy ({c.election}) &mdash; {c.legal_name}
                  </Link>
                  <span className="text-caption text-on-surface-muted">
                    {" \u00b7 "}
                    {c.race_id}
                    {c.linkVerifiedAt ? ` \u00b7 linked ${c.linkVerifiedAt.slice(0, 10)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-body text-on-surface-muted">
            Dated statements from their own campaign material appear here when a
            reviewed link to a candidacy exists. None are linked yet; nothing is
            invented for this section.
          </p>
        )}
      </section>

      <section aria-label="What they have done" className="flex flex-col gap-2">
        <h2 className="text-h3 text-on-surface">What they have done</h2>
        <HasDone result={result} />
      </section>

      <p className="text-body-sm">
        <Link href="/officials" className="text-primary underline underline-offset-2">
          Back to your officials
        </Link>
        {" · "}
        <Link
          href={`/officials/directory?state=FL`}
          className="text-primary underline underline-offset-2"
        >
          Directory
        </Link>
      </p>
    </main>
  );
}
