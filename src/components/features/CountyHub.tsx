import Link from "next/link";
import { CountyCarousel } from "@/components/features/CountyCarousel";
import { HubShareLink } from "@/components/features/HubShareLink";
import {
  cachedOfficial,
  cachedOfficialsForLocation,
  getCertifiedResults,
  getOfficialNews,
  validPersonId,
  type OfficialCard as OfficialCardData,
} from "@/lib/officials";
import { deriveLocationScope } from "@/lib/officials-scope";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import { projectionForPerson } from "@/lib/transition-view";

/* The county-hub child component (P1-17, spec rev3 §5.2; owner: F).

   G (P1-14) composes this at the root and passes the validated public
   context; this component owns the carousel, the same-page selected-person
   news, the H18 projected group and the share-URL contract. It never
   edits root composition and never writes location state.

   URL contract: ?state=FL&county=12095&official=<person-id>. The share
   link always carries state and county (a recipient with no cookie sees
   the same hub); a bare ?official= resolves against the saved county when
   the person belongs to it. Unknown ids get a neutral
   selection-unavailable message plus the unfiltered hub; a verified
   person outside this county gets the mismatch message and a profile
   link. */

export type CountyHubProps = {
  state: string;
  countyFips: string | null;
  official: string | null;
};

const CITY_NOTE = "Citywide view and city officials: coming in a later update.";
const NO_NEWS = "We haven\u2019t collected recent stories for this person.";
const NEWS_FAILED = "We couldn\u2019t load these stories.";

function NewsPanel({
  person,
  items,
  exactCount,
  window,
  sourceCheckStatus,
}: {
  person: { person_id: string; display_name: string };
  items: Array<{
    news: { id: string; title: string; url: string | null; published_at: string; item_type: string };
    relation: "named" | "related";
  }>;
  exactCount: number | null;
  window: { start: string; end: string };
  sourceCheckStatus: string;
}) {
  return (
    <section aria-label={`Recent stories about ${person.display_name}`} className="flex flex-col gap-2">
      <h2 className="text-h3 text-on-surface" id="hub-panel-title">
        Recent stories about {person.display_name}
      </h2>
      <p className="text-caption text-on-surface-muted">
        {exactCount === null
          ? "An exact count is unavailable for this window."
          : `${exactCount} ${exactCount === 1 ? "story" : "stories"} collected for ${window.start} to ${window.end}.`}
        {sourceCheckStatus !== "checked" && " Collection checks are still pending."}
      </p>
      {items.length === 0 ? (
        <p className="text-body text-on-surface-muted">{NO_NEWS}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map(({ news, relation }) => (
            <li key={news.id} className="rounded-md border border-border bg-surface p-3">
              <p className="text-body">
                {news.url ? (
                  <a
                    href={news.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    {news.title}
                  </a>
                ) : (
                  news.title
                )}
              </p>
              <p className="text-caption text-on-surface-muted">
                {news.published_at.slice(0, 10)} · {news.item_type.replace(/_/g, " ")} ·{" "}
                {relation === "named" ? "names this person" : "related coverage"}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-caption">
        <Link
          href={`/news?official=${encodeURIComponent(person.person_id)}`}
          className="text-primary underline underline-offset-2"
        >
          More stories about {person.display_name}
        </Link>
        {" · "}
        <Link
          href={`/officials/${person.person_id}`}
          className="text-primary underline underline-offset-2"
        >
          Full profile
        </Link>
      </p>
    </section>
  );
}

export async function CountyHub({ state, countyFips, official }: CountyHubProps) {
  const scope = deriveLocationScope({
    query: {
      state,
      countyFips,
      district: null,
      via: null,
    },
  });
  const roster = await cachedOfficialsForLocation(scope, new Date());
  const cards: OfficialCardData[] = roster.officials;

  const shareBase = `/?state=${encodeURIComponent(state)}${countyFips ? `&county=${encodeURIComponent(countyFips)}` : ""}`;

  /* Selected person: in-roster is a normal selection; a verified person
     outside this county gets the mismatch state; anything else is the
     neutral selection-unavailable message with the unfiltered hub. */
  const selectedId = official && validPersonId(official) ? official : null;
  const inRoster = selectedId ? cards.find((c) => c.person.person_id === selectedId) ?? null : null;
  const outsider =
    selectedId && !inRoster ? await cachedOfficial(selectedId, new Date()) : null;
  const outsiderOk = outsider && outsider.state === "ok" && outsider.person;

  const news = inRoster
    ? await getOfficialNews(inRoster.person.person_id, scope, new Date())
    : null;

  /* H18 projected group: a separate, labelled group — never inserted into
     the current-holder roster. Names, office context, source time; no
     unofficial figures anywhere in this subtree. */
  const contests = (await getCertifiedResults(SERVED_ARCHIVE_CYCLE.cycleKey)).contests;
  const projected = cards
    .map((c) => ({ card: c, p: projectionForPerson(contests, c.person.person_id) }))
    .filter((x) => x.p.block !== null);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-on-surface">Your county, your elected officials</h1>
        <p className="text-body text-on-surface-muted">
          {countyFips ? "County scope: all or part of your county." : "Statewide scope."}
          {" Change or forget your location with the chip at the top of the page."}
        </p>
        <HubShareLink url={`${shareBase}${selectedId ? `&official=${encodeURIComponent(selectedId)}` : ""}`} />
      </header>

      <CountyCarousel
        cards={cards}
        selectedPersonId={inRoster ? inRoster.person.person_id : null}
        shareBase={shareBase}
      />

      {projected.length > 0 && (
        <section aria-label="Projected incoming" className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3">
          <h2 className="text-h3 text-on-surface">Projected incoming · Unofficial</h2>
          <p className="text-caption text-on-surface-muted">
            Unofficial returns only. This is not a certified outcome and never
            changes who currently holds the seat.
          </p>
          <ul>
            {projected.map(({ card, p }) => (
              <li key={card.person.person_id} className="py-1">
                <p className="text-body text-on-surface">{p.block!.names.join(", ")}</p>
                <p className="text-caption text-on-surface-muted">
                  {card.office.body_name ?? card.office.position_type.replace(/_/g, " ")}
                  {p.block!.asOf ? ` · as of ${p.block!.asOf}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p aria-live="polite" className="sr-only">
        {inRoster
          ? `Showing stories about ${inRoster.person.display_name}`
          : "Showing the county roster"}
      </p>

      {inRoster ? (
        news && news.state === "ok" ? (
          <NewsPanel
            person={inRoster.person}
            items={news.items}
            exactCount={news.exactCount}
            window={news.window}
            sourceCheckStatus={news.sourceCheckStatus}
          />
        ) : (
          <p className="text-body text-on-surface-muted">{NEWS_FAILED}</p>
        )
      ) : selectedId && outsiderOk ? (
        <p className="rounded-md border border-border bg-surface p-3 text-body text-on-surface">
          That person is verified but doesn&rsquo;t serve this county.{" "}
          <Link
            href={`/officials/${selectedId}`}
            className="text-primary underline underline-offset-2"
          >
            See their profile
          </Link>
        </p>
      ) : selectedId ? (
        <p className="rounded-md border border-border bg-surface p-3 text-body text-on-surface-muted">
          That selection is unavailable. The county roster below is unfiltered.
        </p>
      ) : null}

      <p className="rounded-md border border-border bg-surface-muted p-3 text-body-sm text-on-surface-muted">
        {CITY_NOTE}
      </p>
    </div>
  );
}
