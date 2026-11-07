/* P1-16: copy/methodology closeout (spec rev3 §5/§10; owner: H).

   The disclosure copy must describe the SHIPPED states, never more:
   the fixed surfacing rule and window, body-wide vote completeness
   (roster-only county votes, partial federal/FL retrieval), pending term
   dates, portrait provenance, zero certified/winner_elect claims for the
   8 decided seats absent instruments, projection names-only labelling,
   reviewed-association-only history links, pending news source-check with
   the outside index unsupported (so skew stays "unclear"), the weekly
   email as a future milestone (no signup, no implied availability), and
   no "everyone / all data" claims.

   Run: node scripts/verify-officials-copy.ts */

import { readFileSync } from "node:fs";

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (ok) console.log(`  ok  ${name}`);
  else {
    failures++;
    console.error(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8")
    .replace(/<\/?[a-z][^>]*>/g, " ")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&rsquo;|&apos;/g, "'")
    .replace(/&mdash;/g, "-")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
const methodology = read("src/app/(public)/methodology/page.tsx");
const about = read("src/app/(public)/about/page.tsx");

/* The fixed rule and window (H12/D03 approved). */
check(
  "methodology states the fixed rule in plain words",
  /One fixed rule for/i.test(methodology) &&
    /final-passage floor vote in the last 12 months/i.test(methodology) &&
    /primarily sponsored/i.test(methodology) &&
    /No party, no .key votes., no scores/i.test(methodology)
);
/* Completeness honesty (H13/D-partial retrieval). */
check(
  "methodology says votes appear only for complete bodies",
  /complete voting record for a legislative body/i.test(methodology) &&
    /hidden for every member/i.test(methodology)
);
check(
  "methodology names the real coverage gaps: roster-only county, partial federal/FL",
  /County commissions are roster-only/i.test(methodology) &&
    /Federal and Florida legislative retrieval is partial/i.test(methodology)
);
check(
  "methodology keeps pending term dates honest",
  /Term dates not yet verified/i.test(methodology)
);
/* Results claims (H16/H18). */
check(
  "methodology makes zero certified claims for the decided seats",
  /never .certified., and never with vote totals/i.test(methodology) &&
    /zero contests/i.test(methodology)
);
check(
  "projections are labelled unofficial and names-only",
  /unofficial, with its source and time/i.test(methodology)
);
/* History/portraits (H07/H14). */
check(
  "history links require reviewed associations; losers keep pages",
  /reviewed association ties the two/i.test(methodology) &&
    /Losing candidates keep their pages/i.test(methodology) &&
    /never guessed/i.test(methodology)
);
check(
  "portraits need provenance, else initials",
  /official government portrait/i.test(methodology) && /initials/i.test(methodology)
);
/* Neutrality/news honesty (§7/§2). */
check(
  "collection counts are not activity claims; skew stays unclear",
  /not a measure of their importance or activity/i.test(methodology) &&
    /labelled unclear, not real-world fact/i.test(methodology) &&
    /outside comparisons those checks need are not supported/i.test(methodology)
);
/* Weekly email stage (H02/D10): no signup, no implied availability. */
check(
  "weekly email is a future milestone with no signup and no implied sending",
  /not here yet/i.test(methodology) &&
    /next milestone/i.test(methodology) &&
    /nothing on this site signs you up/i.test(methodology)
);
/* No completeness overclaims anywhere. */
check(
  "no 'everyone who represents you' or all-data claims",
  !/everyone who represents you|all (the )?(officials|data|votes)|complete (voting )?records? for (everyone|all)/i.test(
    methodology + about
  )
);
check(
  "about states the new purpose and the honest gaps",
  /who currently serves your county/i.test(about) &&
    /under one fixed rule/i.test(about) &&
    /certification instrument has been verified/i.test(about) &&
    /weekly email habit we are building next is not on this site yet/i.test(about)
);
check(
  "the stale 'we don't cover records and votes' claim is gone",
  !/We don.t cover what a candidate has done in office/i.test(methodology)
);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
