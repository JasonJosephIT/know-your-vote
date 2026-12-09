import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  COUNTY_COOKIE,
  DISTRICT_COOKIE,
  parseCountyCookie,
  parseDistrictCookie,
} from "@/lib/district-cookie";
import { DeadlineBanner } from "@/components/features/DeadlineBanner";
import { InstallCard } from "@/components/features/InstallCard";
import {
  REMINDER_SIGNUP_ID,
  ReminderSignupCta,
} from "@/components/features/ReminderSignupCta";
import { CoverageSummary } from "@/components/features/CoverageSummary";
import { HomeNews } from "@/components/features/HomeNews";
import { HomeMasthead } from "@/components/features/HomeMasthead";
import { VotingResources } from "@/components/features/VotingResources";
import { MarkBallotCard } from "@/components/features/MarkBallotCard";
import { LocationEntry } from "@/components/features/LocationEntry";
import { SaveCountyPicker } from "@/components/features/SaveCountyPicker";
import { CountyHub } from "@/components/features/CountyHub";
import { BallotLanding } from "@/components/features/BallotLanding";
import { Art } from "@/components/brand/Art";
import { HeroRotator } from "@/components/brand/HeroRotator";
import { pickLead } from "@/components/brand/hero-walk";
import { SectionDivider } from "@/components/brand/SectionDivider";
import { getCoveredDistricts } from "@/lib/resolve";
import { addressEntryEnabled, geocoderConfigured } from "@/lib/geocode";
import { reminderPromotionLive } from "@/lib/notifications/config";
import { isElectionSeason } from "@/lib/election";
import { getElectionMode } from "@/lib/election-mode";
import { locationFieldCopy } from "@/lib/scope-copy";
import { validCountyFips, validPersonId, validState } from "@/lib/officials";

/* The home page's share card: the walkers card (site illustration layer,
   2026-10-11), on this page only. Every other page inherits the layout's
   text-only card, so illustrated people never sit under a race's or a
   candidate's link (src/app/layout.tsx). Title and words are the layout's;
   only the image changes. Recommended (pending founder confirmation). To
   flip: delete this function and the home page shares the text card too. */
export async function generateMetadata(
  _props: unknown,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const og = (await parent).openGraph;
  return {
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      ...(og?.title ? { title: og.title } : {}),
      ...(og?.siteName ? { siteName: og.siteName } : {}),
      ...(og?.description ? { description: og.description } : {}),
      images: [
        {
          url: "/brand/site/og-card-walkers.png",
          width: 1200,
          height: 630,
          alt: "Know Your Vote. Florida candidates, in their own words. Every quote linked to its source. No ZIP needed.",
        },
      ],
    },
  };
}

/* The civic root (P1-14, spec rev3 §5.1/§5.2/H04; owner: G).

   Saved county (or an explicit shared ?state&county context) makes this
   the county hub — F's CountyHub component, composed here and nowhere
   else. With no saved county it is the location prompt. A legacy ?show=
   scoped ballot link keeps its view AT THIS URL (H14: no redirect, no
   content loss) and is rendered by the preserved BallotLanding. The
   interim post-election notice (P0-03) is removed: the hub and the
   results route carry that context now. No weekly-digest promise and no
   new signup (D10) — the existing reminder signup stays election-mode
   gated exactly as pe0 left it. */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    show?: string | string[];
    state?: string;
    county?: string;
    official?: string;
  }>;
}) {
  const sp = await searchParams;
  const jar = await cookies();
  const cookieCounty = parseCountyCookie(jar.get(COUNTY_COOKIE)?.value);
  const cookieDistrict = parseDistrictCookie(jar.get(DISTRICT_COOKIE)?.value);
  const districts = await getCoveredDistricts();
  const savedDistrict =
    cookieDistrict &&
    (districts.length === 0 ||
      districts.some(
        (d) =>
          d.countyFips === cookieDistrict.countyFips &&
          d.district === cookieDistrict.district
      ))
      ? cookieDistrict
      : null;

  /* §5.1 precedence: validated explicit share context, then the saved
     cookies. A shared query never writes a cookie. */
  const queryCounty = validCountyFips(sp.county ?? "") ? sp.county! : null;
  const state = validState(sp.state ?? "") ? sp.state! : "FL";
  const countyFips =
    queryCounty ?? cookieCounty?.countyFips ?? savedDistrict?.countyFips ?? null;
  const official = sp.official && validPersonId(sp.official) ? sp.official : null;

  const electionMode = await getElectionMode(new Date(), {
    state: "FL",
    countyFips: countyFips ?? null,
  });
  const electionSeason = isElectionSeason(electionMode.mode);
  const promoteReminders = reminderPromotionLive();
  const addressEnabled = addressEntryEnabled();
  const suggestEnabled = geocoderConfigured();
  const field = locationFieldCopy(addressEnabled);

  /* Legacy scoped-ballot share links (?show=county-12086, ?show=FL-27…)
     keep their content at this exact URL (H14). The hub is the canonical
     home; these views are preserved, not redirected — with the masthead,
     dates and news column around them, as every scoped view always had. */
  const legacyScope = Boolean(sp.show);

  return (
    <>
      <HomeMasthead />
      <main className="mx-auto grid w-full max-w-[680px] flex-1 grid-cols-1 content-start gap-6 px-5 py-5 lg:max-w-[1120px] lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-x-12 lg:py-8">
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-3 lg:gap-6">
            <h1 className="text-h1 sm:text-display">
              Florida candidates, in their own words.
            </h1>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[58%_minmax(0,1fr)]">
              <p className="text-body text-on-surface sm:text-body-lg">
                See the races we cover and what each candidate says, quoted
                from their own campaign sites with every source linked. The
                same rules for every candidate. No ZIP, no account, no
                agenda.
              </p>
              <HeroRotator lead={pickLead()} />
            </div>
          </div>

          {/* Seasonal election card + official resources: election modes
              only (issue 14: off-season home has no ballot content). The
              banner and the card are pe0's mode-gated features; the card
              links to the preserved ballot landing at /ballot. */}
          {electionSeason && (
            <div className="flex flex-col gap-3 empty:hidden">
              <DeadlineBanner
                remindersHref={
                  promoteReminders ? `#${REMINDER_SIGNUP_ID}` : undefined
                }
                countyFips={countyFips ?? undefined}
              />
              <VotingResources countyFips={countyFips ?? undefined} />
              <MarkBallotCard />
            </div>
          )}

          {legacyScope ? (
            <BallotLanding show={sp.show} electionMode={electionMode} />
          ) : (
            <>
              {/* The hub (H04): saved county -> F's CountyHub; otherwise the
                  location prompt. CountyPicker writes kyv.county on an
                  explicit press only; the address/district flow writes the
                  district cookie and returns here. */}
              {countyFips ? (
                <CountyHub state={state} countyFips={countyFips} official={official} />
              ) : (
            <section
              aria-label="Set your location"
              className="flex flex-col gap-4 rounded-md border border-border bg-surface p-4"
            >
              <h2 className="text-h2">Your county, your elected officials</h2>
              <p className="text-body text-on-surface-muted">
                Choose your county to see who serves it, or give us your{" "}
                {field.noun} to narrow your U.S. House district. We keep only
                the county and district &mdash; never your {field.noun}, ZIP or
                address.
              </p>
              <LocationEntry to="home" pickerCollapsed={false} />
              <SaveCountyPicker />
            </section>
          )}

          {/* Q2 home link (post-election mode): results and transitions,
              with the honest evidence state. */}
          {electionMode.mode === "post-election" && (
            <section
              aria-label="Election results"
              className="flex flex-col gap-1 rounded-md border border-border bg-surface p-3"
            >
              <h2 className="text-h3 text-on-surface">Election results</h2>
              <p className="text-body-sm text-on-surface-muted">
                Certification evidence has not yet been verified for every
                contest. Figures appear only where a certification instrument
                has been verified.
              </p>
              <p className="text-body-sm">
                <Link
                  href="/results/2026-general"
                  className="text-primary underline underline-offset-2"
                >
                  See results and transitions for the 2026 general election
                </Link>
              </p>
            </section>
          )}
            </>
          )}
        </div>

        <aside
          aria-label="Florida election news"
          className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-l lg:border-border-strong lg:pl-6"
        >
          <HomeNews countyFips={countyFips ?? undefined} />
        </aside>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
          <CoverageSummary
            hasDistrict={Boolean(savedDistrict)}
            addressEnabled={addressEnabled}
          />
          <div className="relative mt-[24px] lg:mt-0">
            <SectionDivider variant="wave" />
            <Art
              name="walker-row"
              height={48}
              className="absolute bottom-[6px] right-0 lg:hidden"
            />
          </div>
          {promoteReminders && electionSeason && (
            <ReminderSignupCta countyFips={countyFips ?? undefined} />
          )}

          <InstallCard />

          <p className="text-caption text-on-surface-muted">
            We quote what each candidate says, in their own words. You decide.{" "}
            <Link
              href="/methodology"
              className="underline underline-offset-2 hover:text-on-surface"
            >
              How we stay fair
            </Link>{" "}
            ·{" "}
            <Link
              href="/privacy"
              className="underline underline-offset-2 hover:text-on-surface"
            >
              Privacy
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
