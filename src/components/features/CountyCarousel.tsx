"use client";

import { useCallback, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InitialsBlock, OfficialPortraitImg } from "@/components/features/OfficialPortraitImg";
import { portraitEligible } from "@/lib/official-ui";
import type { OfficialCard as OfficialCardData } from "@/lib/officials";

/* The county-hub hero carousel (P1-17, spec rev3 §5.2; owner: F).

   One data list, native horizontal scrolling, and selection as a real
   button with aria-pressed. Selecting a person updates ?official= on the
   same page (the URL contract G's root reads) and nothing else about the
   visitor's saved location. Keys are the stable person IDs, so a
   selection change re-renders in place and the focused button keeps focus
   across the router update; the panel title is announced by the hub's
   aria-live region, not by re-announcing the feed. No autoplay, no party
   or prominence in the order, same card size for everyone (H03/H07). */

export function CountyCarousel({
  cards,
  selectedPersonId,
  shareBase,
}: {
  cards: OfficialCardData[];
  selectedPersonId: string | null;
  shareBase: string;
}) {
  const router = useRouter();
  const scroller = useRef<HTMLUListElement>(null);
  const [isPending, startTransition] = useTransition();

  const select = useCallback(
    (personId: string) => {
      /* URL contract (§5.2): state and county always travel with the
         person id, so a recipient with no cookie sees the same hub. */
      const url = `${shareBase}&official=${encodeURIComponent(personId)}`;
      startTransition(() => {
        router.replace(url, { scroll: false });
      });
    },
    [router, shareBase]
  );

  const nudge = (dir: -1 | 1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 240), behavior: "smooth" });
  };

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-caption text-on-surface-muted" aria-hidden>
          {cards.length} seats
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Scroll to previous officials"
            className="rounded-md border border-border bg-surface px-3 py-2 text-label text-on-surface transition-colors hover:border-primary hover:text-primary"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Scroll to next officials"
            className="rounded-md border border-border bg-surface px-3 py-2 text-label text-on-surface transition-colors hover:border-primary hover:text-primary"
          >
            →
          </button>
        </div>
      </div>
      <ul
        ref={scroller}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
        aria-label="Your county's officials"
      >
        {cards.map((data) => {
          const id = data.person.person_id;
          const selected = id === selectedPersonId;
          return (
            <li key={id} className="snap-start">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => select(id)}
                disabled={isPending && selected}
                className={`flex w-[220px] flex-col items-start gap-2 rounded-md border p-3 text-left transition-colors ${
                  selected
                    ? "border-primary bg-primary-muted"
                    : "border-border bg-surface hover:border-primary"
                }`}
              >
                {portraitEligible(data.portrait) && data.portrait ? (
                  <OfficialPortraitImg src={data.portrait.image_url} name={data.person.display_name} />
                ) : (
                  <InitialsBlock name={data.person.display_name} />
                )}
                <span className="text-heading text-on-surface">{data.person.display_name}</span>
                <span className="text-body-sm text-on-surface">
                  {data.office.body_name ?? data.office.position_type.replace(/_/g, " ")}
                  {data.office.district_label ? ` · ${data.office.district_label}` : ""}
                </span>
                <span className="text-caption text-on-surface-muted">
                  {data.coverageRelation === "part"
                    ? "Serves part of your county"
                    : data.coverageRelation === "all"
                      ? "Serves your county"
                      : data.office.level === "federal"
                        ? "Federal"
                        : data.office.level === "state"
                          ? "Statewide"
                          : "County"}
                </span>
              </button>
              <p className="mt-1 text-caption">
                <a
                  href={`/officials/${id}`}
                  className="text-primary underline underline-offset-2"
                >
                  Full profile
                </a>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
