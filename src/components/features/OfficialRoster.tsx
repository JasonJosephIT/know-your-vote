import type { OfficialCard as OfficialCardData } from "@/lib/officials";
import { OfficialCard } from "@/components/features/OfficialCard";

/* The /officials roster, grouped by jurisdiction level (P1-10, §5.3).
   Order is the loader's fixed seat order within a group (county → state →
   federal; officials-surfacing.ts LEVEL_RANK): never party, photo, news
   count or prominence. One card size for everyone. */

const LEVELS: Array<{ level: "county" | "state" | "federal"; label: string }> = [
  { level: "county", label: "County" },
  { level: "state", label: "State" },
  { level: "federal", label: "Federal" },
];

export function OfficialRoster({ officials }: { officials: OfficialCardData[] }) {
  if (officials.length === 0) {
    return (
      <p className="text-body text-on-surface-muted">
        We don&rsquo;t have a verified roster for this area yet. This is a
        coverage limit, not a sign that the seats are empty.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {LEVELS.map(({ level, label }) => {
        const cards = officials.filter((o) => o.office.level === level);
        if (cards.length === 0) return null;
        return (
          <section key={level} aria-label={label} className="flex flex-col gap-3">
            <h2 className="text-h3 text-on-surface">{label}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {cards.map((data) => (
                <OfficialCard
                  key={`${data.office.office_id}:${data.tenure.holder_id}`}
                  data={data}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
