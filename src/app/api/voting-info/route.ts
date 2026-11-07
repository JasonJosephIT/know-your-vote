import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { coveredCountyNames } from "@/lib/counties";
import {
  emailSenderConfigured,
  officialSources,
  remindersPaused,
} from "@/lib/notifications/config";
import { verifiedElectionEvents } from "@/lib/notifications/election-events";
import { getElectionMode } from "@/lib/election-mode";
import { isElectionSeason } from "@/lib/election";
import { SERVED_ARCHIVE_CYCLE } from "@/lib/election-registry";
import { easternToday, eventsForCounty } from "@/lib/notifications/schedule";
import { welcomeEmail } from "@/lib/notifications/templates";
import {
  markWelcomeSent,
  welcomeSentWithinWindow,
} from "@/lib/notifications/welcome-throttle";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { resolveZip, ZIP_RE } from "@/lib/resolve";
import { resendApiKey } from "@/lib/server-keys";
import { siteOrigin, unsubscribeHeaders, unsubscribeUrl } from "@/lib/site-url";
import { createServiceClient } from "@/lib/supabase/service";

/* Where-to-vote opt-in email (FR-010) — the ONLY flow that handles personal
   data. Stores email, zip, consent timestamp, unsubscribe token, whether
   the address is still subscribed and when the welcome was last sent,
   nothing else, and never claims success when delivery failed (PRD § 11).

   The welcome email goes at most once a day per address and ZIP, and at
   most three times a day per address (src/lib/notifications/
   welcome-throttle.ts): a repeat is saved but sends nothing, and answers
   with the status and body a send does.

   No request this route makes to Supabase carries the address, the ZIP or
   the unsubscribe token in its URL, which the API gateway logs: the ZIP is
   resolved against a cached copy of the whole zip_district table
   (resolveZip), the upsert sends its row in the body, and the throttle's
   read and stamp call SQL functions whose arguments travel in the body
   (until migration 0058 is applied, those two fall back to filters that do
   put the address and the token in the URL).

   A 400 about one field names it ({ error, field: "zip" | "email" }), so
   the form puts the message under that field by key, never by matching
   its words (Mobbin catalog 2026-10-12, RS5). The words are the ones the
   form's own checks use, so a ZIP or email the form let through and this
   route refused reads the same. 429, 502 and 503 name no field. */

const ZIP_MESSAGE = "Enter a 5-digit ZIP code.";
const EMAIL_MESSAGE = "Enter an email address, like name@example.com.";

const body = z.object({
  zip: z.string().regex(ZIP_RE, ZIP_MESSAGE),
  email: z.string().email(EMAIL_MESSAGE).max(254, EMAIL_MESSAGE),
  consent: z.literal(true, { message: "Consent required" }),
});

type Field = "zip" | "email";

function isField(key: unknown): key is Field {
  return key === "zip" || key === "email";
}

export async function POST(request: NextRequest) {
  const { allowed } = rateLimit(`voting-info:${clientKey(request)}`, 5, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests — give it a minute and try again." },
      { status: 429 }
    );
  }


  let parsed;
  try {
    parsed = body.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return NextResponse.json(
      { error: issue?.message ?? "Invalid request", ...(isField(field) ? { field } : {}) },
      { status: 400 }
    );
  }
  const { zip } = parsed.data;
  /* One address, one spelling. The table is unique on (email, zip5) and
     email is case-sensitive TEXT, so "Ana@x.com" and "ana@x.com" used to be
     two subscriptions and two copies of every reminder. Mail providers
     treat the address case-insensitively in practice; the live table held
     no mixed-case rows when this landed (2026-10-04, 0 rows in all). */
  const email = parsed.data.email.trim().toLowerCase();

  const resolved = await resolveZip(zip);

  /* Mode gate (P0-02, spec rev3 §4.2; review F6): outside
     pre-election/election-window there is no enrollment promise and no
     welcome send. Scoped to the resolved county (spec §4.1: county rows
     override statewide; unknown county reads statewide only) and placed
     before any storage or send — saved subscribers are untouched, this
     only stops NEW signups. Response shape is stable (`available: false`,
     `reason: "out-of-season"`). */
  const season = await getElectionMode(new Date(), {
    state: "FL",
    countyFips: resolved.countyFips ?? null,
  });
  if (!isElectionSeason(season.mode)) {
    return NextResponse.json(
      {
        error: "Election reminders aren't available right now.",
        available: false,
        reason: "out-of-season",
      },
      { status: 409 }
    );
  }

  if (!resolved.inCoverage || !resolved.county) {
    return NextResponse.json(
      {
        error: `We don't cover that ZIP yet — we can only send info for ZIP codes in ${coveredCountyNames()} counties.`,
        field: "zip",
      },
      { status: 400 }
    );
  }
  const sources = officialSources(resolved.county);

  /* Same check, same 503, same words as before src/lib/notifications/
     config.ts existed — it is now the one place that decides it. A missing
     service-role key still lands in the createServiceClient catch below,
     exactly as it did. */
  if (!emailSenderConfigured()) {
    return NextResponse.json(
      { error: "Email delivery isn't configured yet — nothing was sent or stored." },
      { status: 503 }
    );
  }

  let service;
  try {
    service = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "We couldn't save your request — nothing was sent. Try again shortly." },
      { status: 503 }
    );
  }

  const { data: subscription, error: upsertError } = await service
    .from("voting_info_subscription")
    .upsert(
      { email, zip5: zip, active: true },
      { onConflict: "email,zip5" }
    )
    .select("unsubscribe_token")
    .single();
  if (upsertError || !subscription) {
    return NextResponse.json(
      { error: "We couldn't save your request — nothing was sent. Try again shortly." },
      { status: 503 }
    );
  }

  /* One welcome email per address and ZIP per 24 hours (three per address),
     so this endpoint can't be used to flood someone's inbox or spend the
     Resend quota. The row above is saved (or switched back on) either way.
     A skipped send returns the status and body a real one does; it answers
     sooner, which welcome-throttle.ts lists among its known limits. If the
     check itself fails, nothing is sent and the voter is told so, as for a
     failed send. */
  let sentRecently: boolean;
  try {
    sentRecently = await welcomeSentWithinWindow(service, email, zip);
  } catch {
    return NextResponse.json(
      { error: "We saved your request but the email didn't send — try again shortly." },
      { status: 502 }
    );
  }
  if (sentRecently) return signedUp();

  /* Dates come from founder-verified election_event rows (plan A5), the
     voter's county's own where it has them (0043: early voting opens Oct 19
     in all four covered counties). The copy, and which dates it lists on a
     given Florida day, live in welcomeEmail (src/lib/notifications/
     templates.ts), where scripts/verify-reminder-schedule.ts renders it for
     every day of the run-up. */
  /* The cycle these dates come from is the one the mode gate just
     approved (review F2). SERVED_ARCHIVE_CYCLE is only the explicit
     historical fallback, never an assumed-active election. */
  const events = eventsForCounty(
    await verifiedElectionEvents(
      service,
      season.event?.cycleKey ?? SERVED_ARCHIVE_CYCLE.cycleKey
    ),
    resolved.countyFips ?? null
  );
  const message = welcomeEmail({
    zip,
    county: resolved.county,
    district: resolved.district ?? null,
    office: sources.office,
    stateUrl: sources.state.url,
    /* The site's fixed address (src/lib/site-url.ts), not this request's:
       a signup that arrives on a preview or *.vercel.app address must
       still send links to the site. */
    origin: siteOrigin(),
    unsubscribeUrl: unsubscribeUrl(subscription.unsubscribe_token),
    events,
    today: easternToday(),
    hasRaces: resolved.races.length > 0,
    remindersOn: !remindersPaused(),
  });

  const resend = new Resend(resendApiKey());
  const { error: sendError } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: message.subject,
    text: message.text,
    /* The mail app's own Unsubscribe button, on the same link as the
       email's footer (RFC 8058; src/lib/site-url.ts). */
    headers: unsubscribeHeaders(subscription.unsubscribe_token),
  });

  if (sendError) {
    return NextResponse.json(
      { error: "We saved your request but the email didn't send — try again shortly." },
      { status: 502 }
    );
  }

  /* The stamp the 24-hour check reads. Best-effort, as before: if it
     fails, the next signup for this address sends again. By token, in a
     request body (welcome-throttle.ts). */
  await markWelcomeSent(service, subscription.unsubscribe_token);

  return signedUp();
}

/* The one success answer, whether this request sent the welcome email or
   skipped it as a repeat within 24 hours. One function, so the two can
   never drift apart. */
function signedUp() {
  return NextResponse.json({ ok: true });
}
