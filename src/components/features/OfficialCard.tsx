import Link from "next/link";
import type { OfficialCard as OfficialCardData } from "@/lib/officials";
import { portraitEligible } from "@/lib/official-ui";
import {
  InitialsBlock,
  OfficialPortraitImg,
} from "@/components/features/OfficialPortraitImg";
import { COVERED_COUNTIES } from "@/lib/counties";

/* One official on a roster or carousel card (P1-10; shared with F/P1-17
   later). Same fields and the same space for every person (H03/§5.2): photo
   or initials, name, office/seat, geographic scope. No party, no score, no
   prominence. The portrait rule is H07: an official portrait, or another
   image only with founder confirmation, else initials. */

function countyName(fips: string): string | null {
  return COVERED_COUNTIES.find((c) => c.fips === fips)?.name ?? null;
}

function seatLabel(data: OfficialCardData): string {
  const { office } = data;
  const parts = [office.body_name ?? office.position_type.replace(/_/g, " ")];
  if (office.district_label) parts.push(office.district_label);
  return parts.join(" · ");
}

function scopeLabel(data: OfficialCardData): string {
  const { office, coverageRelation } = data;
  if (coverageRelation === "part") return "Serves part of your county";
  if (coverageRelation === "all") return "Serves your county";
  if (office.level === "county" && office.county_fips) {
    const name = countyName(office.county_fips);
    return name ? `${name} County` : "County-wide";
  }
  if (office.level === "state") {
    return office.district_label ? `Florida · ${office.district_label}` : "Statewide";
  }
  return office.district_label ? `U.S. ${office.district_label}` : "Florida";
}

export function OfficialCard({
  data,
  showCoverage = true,
}: {
  data: OfficialCardData;
  showCoverage?: boolean;
}) {
  const { person, portrait, tenure } = data;
  const eligible = portraitEligible(portrait);
  return (
    <article className="flex w-full flex-col gap-2 rounded-md border border-border bg-surface p-3">
      <Link
        href={`/officials/${person.person_id}`}
        className="flex items-start gap-3 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {eligible && portrait ? (
          <OfficialPortraitImg src={portrait.image_url} name={person.display_name} />
        ) : (
          <InitialsBlock name={person.display_name} />
        )}
        <span className="flex flex-col gap-[2px]">
          <span className="text-heading text-primary">{person.display_name}</span>
          <span className="text-body-sm text-on-surface">{seatLabel(data)}</span>
          {showCoverage && (
            <span className="text-caption text-on-surface-muted">{scopeLabel(data)}</span>
          )}
          {tenure.tenure_status === "pending_term_dates" && (
            <span className="text-caption text-on-surface-muted">
              Term dates not yet verified
            </span>
          )}
        </span>
      </Link>
    </article>
  );
}
