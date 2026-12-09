import Link from "next/link";
import { Art } from "@/components/brand/Art";
import { CONTACT_EMAIL } from "@/lib/contact";

/* Nav-order freshness bound (P1-13 P3): the layout bakes D08 ordering, so
   static pages must refresh at least daily for a 60-day promotion to flip. */
export const revalidate = 3600;

export const metadata = {
  title: "Terms of use — Know Your Vote",
  alternates: { canonical: "/terms" },
};

/* AWAITING FOUNDER (and ideally legal) REVIEW. Launch handoff §1, founder
   decision 1 ("decide on a terms page"): RECOMMENDED, pending founder
   confirmation — ship a short, plain terms page rather than none, because
   only /privacy existed and nothing on the site said in one place that we
   are independent, endorse no one, and quote candidates rather than speak
   for them. This is a plain-language draft, not legal advice; no lawyer has
   read it.

   It promises only what the site does today (see /methodology): verbatim
   quotes from candidates' own sites with a link to each source, no
   endorsements, no fact-checks. A change to what ships means a change here.

   TO FLIP (no terms page): delete this file, remove the /terms entry from
   FOOTER_LINKS in src/components/nav/SiteFooter.tsx and from staticPages in
   src/app/sitemap.ts, and drop the /terms sentence at the end of
   src/app/(public)/privacy/page.tsx. */

/* Bump on any change to the text below, so a reader can tell when it last
   changed. */
const TERMS_EFFECTIVE_DATE = "2026-10-04";

const linkClass = "text-primary underline underline-offset-2";

export default function TermsPage() {
  return (
    <main className="relative mx-auto flex w-full max-w-[680px] flex-1 flex-col gap-5 px-5 py-8">
      {/* Decorative (design.md site illustration layer): the skater rolls
          in the right gutter, about 122px wide in a gutter of about 360px
          at 1400, so it shows from 1400px only and never touches text. */}
      <Art
        name="person-skater"
        height={160}
        className="absolute top-36 left-full ml-12 hidden min-[1400px]:block"
      />
      <h1 className="text-h1">Terms of use</h1>
      <p className="text-body-lg text-on-surface-muted">
        Know Your Vote is a free voter guide for Florida. These are the ground
        rules for using it, in plain language.
      </p>
      <p className="text-body-sm text-on-surface-muted">
        Effective{" "}
        <time dateTime={TERMS_EFFECTIVE_DATE}>{TERMS_EFFECTIVE_DATE}</time>
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Who we are</h2>
        <p className="text-body">
          Know Your Vote is independent. We are not affiliated with any
          candidate, campaign, political party or government agency.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">No endorsements</h2>
        <p className="text-body">
          Nothing on this site is an endorsement. We don&rsquo;t tell you who to
          vote for or how to vote on a ballot question, and we don&rsquo;t rank
          candidates. Which candidates appear, and in what order, follows the
          same rules for everyone, described on our{" "}
          <Link href="/methodology" className={linkClass}>
            methodology
          </Link>{" "}
          page.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Candidates&rsquo; words are their own</h2>
        <p className="text-body">
          What a candidate says here is quoted word for word from their own
          campaign website, with a link to the page it came from. The words are
          the candidate&rsquo;s, not ours. We don&rsquo;t check whether they are
          true, and quoting them doesn&rsquo;t mean we agree with them.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Information is provided as is</h2>
        <p className="text-body">
          We work to keep everything here accurate and current, but we
          can&rsquo;t promise it is complete or free of errors, and a brief
          reflects what a candidate&rsquo;s site said on the day we read it. We
          provide the site as is, without guarantees of any kind.
        </p>
        <p className="text-body">
          For official information &mdash; your registration, your sample
          ballot, your polling place, and every deadline &mdash; rely on your
          county Supervisor of Elections and the{" "}
          <a href="https://dos.fl.gov/elections/" className={linkClass}>
            Florida Division of Elections
          </a>
          . If anything here disagrees with them, they are right.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Links to other sites</h2>
        <p className="text-body">
          We link to sites we don&rsquo;t run: candidates&rsquo; campaign sites,
          news outlets, official election offices, and others. We don&rsquo;t
          control them and aren&rsquo;t responsible for what they say or do,
          including how they handle your data. A link is not an endorsement.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Your privacy</h2>
        <p className="text-body">
          You can use the whole site without an account. What we store, and what
          we don&rsquo;t, is set out on our{" "}
          <Link href="/privacy" className={linkClass}>
            privacy
          </Link>{" "}
          page.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h2">Questions and corrections</h2>
        <p className="text-body">
          If you think something here is wrong, unfair or out of date, or you
          have a question about these terms, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>

      <p className="text-body-sm text-on-surface-muted">
        We may update these terms. When we do, the date at the top changes.
      </p>
    </main>
  );
}
