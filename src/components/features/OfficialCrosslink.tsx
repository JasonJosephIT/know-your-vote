import Link from "next/link";
import { candidatePerson } from "@/lib/officials";

/* Candidate -> official-profile crosslink (P1-12, spec rev3 §5.3/§6/H14;
   owner: E). Renders only when the reviewed person/candidate bridge
   resolves — the readers fail closed on unreviewed rows and conflicts
   (0063), and nothing here matches names. Losing candidates and any
   candidate without a bridge row see no change at all: their page and
   canonical are exactly as before (H14). */
export async function OfficialCrosslink({ candidateId }: { candidateId: string }) {
  const link = await candidatePerson(candidateId);
  if (link.state !== "ok" || !link.person || !link.linkVerified) return null;
  return (
    <p className="rounded-md border border-border bg-surface p-3 text-body-sm">
      This candidate has an officials profile:{" "}
      <Link
        href={`/officials/${link.person.person_id}`}
        className="text-primary underline underline-offset-2"
      >
        see {link.person.display_name}&rsquo;s profile
      </Link>
      . The link exists only where a reviewed association ties the two
      records together.
    </p>
  );
}
