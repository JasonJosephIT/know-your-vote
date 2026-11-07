import Link from "next/link";
import type { DirectoryGroup } from "@/lib/official-ui";
import { prettifyPositionType } from "@/lib/official-ui";
import { RESERVED_POSITION_TYPES } from "@/lib/officials-positions";
import type { DirectoryRow } from "@/lib/officials";
import { InitialsBlock } from "@/components/features/OfficialPortraitImg";

/* Position-first directory body (P1-18, §5.3/H08): every group in the one
   fixed vocabulary order, rows in the loader's seat order (jurisdiction and
   natural seat number; never party or prominence). One row per seat/tenure
   -- a person holding two seats appears twice here (the hub carousel is
   where people dedupe). Reserved groups stay visible with their status. */

function Row({ row }: { row: DirectoryRow }) {
  const { office, tenure, person, coverageRelation } = row;
  return (
    <li className="flex items-center gap-3 border-b border-border py-2 last:border-b-0">
      {person ? (
        <>
          {/* The directory DTO carries no portrait rows, so initials are the
              H07 fallback here; the profile page shows the portrait. */}
          <InitialsBlock name={person.display_name} px={40} />
          <span className="flex flex-col">
            <Link
              href={`/officials/${person.person_id}`}
              className="text-body text-primary underline-offset-2 hover:underline"
            >
              {person.display_name}
            </Link>
            <span className="text-caption text-on-surface-muted">
              {office.body_name ?? office.position_type.replace(/_/g, " ")}
              {office.district_label ? ` \u00b7 ${office.district_label}` : ""}
              {coverageRelation === "part" ? " \u00b7 part of your county" : ""}
              {tenure?.tenure_status === "pending_term_dates"
                ? " \u00b7 term dates not yet verified"
                : ""}
            </span>
          </span>
        </>
      ) : (
        <span className="flex flex-col">
          <span className="text-body text-on-surface-muted">
            No verified current holder
          </span>
          <span className="text-caption text-on-surface-muted">
            {office.body_name ?? office.position_type.replace(/_/g, " ")}
            {office.district_label ? ` \u00b7 ${office.district_label}` : ""}
          </span>
        </span>
      )}
    </li>
  );
}

export function DirectoryList({ groups }: { groups: DirectoryGroup[] }) {
  return (
    <div className="flex flex-col gap-8">
      {groups.map((g) => {
        const reserved = RESERVED_POSITION_TYPES.includes(g.positionType);
        const heading = reserved
          ? prettifyPositionType(g.positionType)
          : g.label;
        return (
          <section
            key={g.positionType}
            aria-label={heading}
            className="flex flex-col gap-2"
          >
            <h2 className="text-h3 text-on-surface">{heading}</h2>
            {reserved ? (
              <p className="text-body-sm text-on-surface-muted">{g.label}</p>
            ) : g.rows.length === 0 ? (
              <p className="text-body-sm text-on-surface-muted">
                No verified seats listed yet. This is a coverage limit, not a
                sign the office doesn&rsquo;t exist.
              </p>
            ) : (
              <ul className="rounded-md border border-border bg-surface px-3">
                {g.rows.map((row, i) => (
                  <Row
                    key={`${row.office.office_id}:${row.tenure?.holder_id ?? "vacant"}:${i}`}
                    row={row}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
