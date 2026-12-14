# Measure resources — verified row by row (2026-09-24)

Session A, step 3. Every candidate URL from spec §10
(`docs/superpowers/specs/2026-09-23-measure-resource-ladder-design.md`) was
opened, plus a search for the primary sources the spec names as gaps. `kind`
and `stance` below are **proposals** under the §1 ladder rules, for the founder
to confirm (F7). No lean or organisation category is assigned (§11).

Rules applied: `official` and `reporting` are always `neutral`; a position
found only in news coverage is `reporting` + `neutral`, never an `argument`
row. Gate (F2): at least one `support` and one `oppose`, larger ≤ 2× smaller.

## Live state checked before this work

- `0034` and `0035` were **already applied** to production (this session's
  brief said otherwise). `measure_argument` is gone; `measure_resource` holds
  the 3 booklet rows (`official` / `neutral`); anon sees 0 of them because all
  three measures are still `listed`.
- `node scripts/verify-measure-resources.ts` and
  `node scripts/verify-measure-balance.ts` pass.

## Summary for the founder

| Amendment | Verified support | Verified oppose | Gate (≤2×) | Honest reading |
| --- | --- | --- | --- | --- |
| AM1 | 2 (TaxWatch analysis; 1 Substack) | 1 (1 Substack) | passes on count | Tier 4 is empty on **both** sides: every named advocate (RPOF, DeSantis, AFL-CIO, Driskell, LWV) was found only in news. Publishing on two Substacks and one guide would be thin. |
| AM2 | 5 | 4 | passes on count | Both NO `argument` rows (FEA toolkit, LWV Vote411 PDF) name an opposition with **no reasons**; the LWV PDF may be a neutral synopsis that lists opponents rather than LWV's own case; the sisusari post reads as undecided. Realistically 5 vs 1–2. |
| AM3 | 5 | 7 | passes | Strongest of the three. Reclassified to `reporting`/`neutral`: Florida Chamber, RPOF, DeSantis, Miami-Dade Sheriff (not found in their own words); Lake Wales page (argues a side, so not `official`) and the Martin County video (uploaded by CBS12). |

## Open points to check before any row is written

- **AM3 DeSantis.** The verifier says he called it "foolish". That word is his
  documented quote on **AM1**, so this may be a mix-up. Re-check before filing
  him on either side of AM3. **Resolved by 0038:** confirmed a mix-up — the
  "foolish" quote is his documented AM1 remark (WUSF/CBS Miami, 2026-09-15/16),
  and no primary DeSantis statement on AM3 itself was found. He is excluded
  from AM3 entirely per the founder's direction (F7 header comment in 0038).
- **Rows only seen as search snippets** (403 or paywall: WFLA, Bradenton Times,
  pcpao.gov, the flsenate/edr PDFs, several floridapolitics.com pieces) are
  not verified loads. Open them in a browser before seeding. **Resolved by
  0038:** none of these snippet-only rows were seeded — 0038's header lists
  every one of them under "EXCLUDED — not opened."
- **Sparker's Soapbox** (AM1) is a both-sides explainer. `commentary` cannot be
  `neutral`, so drop it. **Resolved by 0038:** dropped — AM1 is not seeded at
  all (see the Amendment 1 decision below), so Sparker's Soapbox is not a row
  in any migration.

## Decisions (2026-09-24)

Founder decisions, final:

- F1–F6 (spec §9) confirmed as drafted: drop `measure_argument`; the ≤2×
  symmetry rule; no lean printed on a resource row; the ≤140-char attribution
  `note`; `analysis` may carry a stance; an 8-row column cap.
- F7 (which measures seed first): **Amendment 3 only**, via
  `supabase/migrations/0038_measure_resources_am3.sql` — 14 verified rows (2
  support, 4 oppose, 8 neutral), `FL-AM3-general` moved to `published`.
- **Amendment 1 not published.** Tier 4 (`argument`) is empty on both sides:
  every named advocate or opponent (RPOF, Gov. DeSantis, Florida AFL-CIO,
  Rep. Driskell, League of Women Voters of Florida) was found only through
  news coverage, never their own primary statement, page, or archived
  testimony. What remains after excluding search-snippet-only rows is one
  `analysis` row (Florida TaxWatch, support) and two Substack posts — a
  guide and two personal blogs is a thin basis for a published page, even
  though the raw count passes the ≤2× gate.
- **Amendment 2 not published.** In the two documents we checked (FEA
  toolkit, LWV Vote411 PDF), both identified NO-side organizations (Florida
  Education Association, League of Women Voters of Florida) state their
  opposition with no stated reasons anywhere in their own material — a bare
  "opposed" listing, not a case. Publishing NO would show two named
  opponents who, on the page, appear to object without giving a reason.

<!-- per-amendment detail below -->

## Amendment 1 — Budget Stabilization Fund

Verified 2026-09-24 against §10 of `2026-09-23-measure-resource-ladder-design.md`. Every row below was opened with WebSearch (to locate the exact URL) and WebFetch (to open it), except where noted as blocked.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Evidence |
|---|---|---|---|---|---|---|---|---|
| 1 | https://constitutionalinitiatives.dos.fl.gov/Home/InitDetail?account=10&seqnum=108 | Yes | Florida Dept. of State, Div. of Elections | filed 2025-06-17 | document | official | neutral | DoS initiative-tracking page confirms **seqnum=108** for "Budget Stabilization Fund," HJR 5019, ballot no. 1. |
| 2 | https://www.flsenate.gov/Session/Bill/2025/5019/?Tab=Analyses | Yes | Florida Senate | posted 2025-08-15 | document | official | neutral | Senate bill page lists the staff analysis PDF for HJR 5019 (Budget Committee, post-meeting). |
| 3 | https://www.flhouse.gov/Sections/Bills/billsdetail.aspx?BillId=82516 | Yes | Florida House of Representatives | filed/signed 2025-06-17 | document | official | neutral | House bill-detail page: HJR 5019 text, vote history (House 100-1, Senate 29-4), and staff-analysis links (6/18/2025, 8/15/2025). |
| 4 | https://jamesmadison.org/2026-florida-amendment-guide/ | Yes | James Madison Institute | 2026-09-21 | article | analysis | neutral | Guide describes the mechanics of Amendment 1 with **no support/oppose recommendation stated** on the page — confirms the spec's "no recommendation found." |
| 5 | https://floridataxwatch.org/the-florida-taxpayers-guide-for-the-2026-constitutional-amendments/ | Yes | Florida TaxWatch | 2026-09-17/18 | document | analysis | support | "Florida TaxWatch Recommends a 'Yes' Vote on Amendment 1." |
| 6 | https://www.wusf.org/politics-issues/2026-09-15/desantis-splits-with-gop-amendment-1-reserve-funds | Yes | WUSF / Gray Rohrer, News Service of Florida | 2026-09-15 | article | reporting | neutral | Straight-news account reporting both DeSantis's ("foolish constitutional amendment proposal") and RPOF's positions — reporting, not argument. |
| 7 | https://www.cbsnews.com/miami/news/what-is-florida-amendment-1-gov-ron-desantis/ | Yes | CBS Miami / News Service of Florida | 2026-09-16 | article | reporting | neutral | Explainer of the measure plus DeSantis's opposition quote — straight news. |
| 8 | https://www.wfla.com/news/politics/desantis-breaks-with-gop-over-budget-stabilization-amendment/ | **No — HTTP 403** | WFLA (Nexstar) | 2026-09-15 (per search snippet) | article | reporting | neutral | Blocked by a bot/paywall gate on WebFetch; content not opened, only the search-result snippet was seen. Do not treat as verified. |
| 9 | https://thebradentontimes.com/stories/2026-constitutional-amendment-1-budget-stabilization-fund,212210 | **No — HTTP 403** | The Bradenton Times | undated in snippet | article | reporting | neutral | Same 403 block; content not opened. Search snippet only ("advocates say... critics argue..." — reads as balanced explainer). |
| 10 | https://www.ocalagazette.com/lawmakers-look-to-pump-up-rainy-day-fund/ | Yes | Ocala Gazette / Jim Turner & Jim Saunders, News Service of Florida | 2025-06-06 | article | reporting | neutral | Balanced legislative-process story; quotes House Speaker Perez for and Rich Templin against. |
| 11 | (Creative Loafing Tampa — no AM1-specific URL confirmed) | N/A | Creative Loafing Tampa | — | — | — | — | The only cltampa.com article found (`florida-lawmakers-finally-reach-budget-deal-heres-whats-in-it`, Gray Rohrer/NSF, 2026-05-25) does **not** mention the Budget Stabilization Fund or HJR 5019/Amendment 1 at all. No other AM1-specific Creative Loafing Tampa URL surfaced. Not a verified row. |
| 12 | https://amandainformed.substack.com/p/three-amendments-three-reasons-to | Yes | Amanda Informed (Substack, unaffiliated) | 2026-09-23 | article | commentary | oppose | "Budget decisions belong in the budget... a permanent, one-size-fits-all savings mandate written into the Constitution" is the wrong tool. |
| 13 | https://palmbeachexaminer.substack.com/p/stop-paying-rent-to-the-state-how | Yes | Karl Dickey's Freedom Vanguard (Substack, unaffiliated) | 2026-08-07 | article | commentary | support | Author says he will vote "YES on all three amendments," framing Amendment 1 as limiting "reckless government spending." |
| 14 | https://www.sparkers-soapbox.com/florida-amendment-1-budget-stabilization-fund-2026/ | Yes | Sandy Parker, Sparker's Soapbox (Substack-style blog, unaffiliated) | 2026-08-20, updated 2026-09-21 | article | **conflict — see Gaps** | **neutral** | Page is a balanced explainer citing both sides (Albritton/Power for; Driskell/Templin/DeSantis against) with no stance of its own — see Gaps note below; this is NOT the commentary+oppose row the spec's tier-5 NO cell implied. |

### Gaps

- **(a) Florida Channel archive of Rich Templin's House Budget Committee testimony** — NOT located. Search only surfaced his testimony second-hand through News Service of Florida coverage (Ocala Gazette row #10, and the Sparker's Soapbox summary) and a Facebook post from Florida AFL-CIO's own page. No `thefloridachannel.org` clip URL for this specific hearing was found. Templin's opposition remains `reporting`-sourced only.
- **(b) Gov. DeSantis's own video/transcript** — NOT located. flgov.com's September 2026 press-release list (fetched directly) has no entry on Amendment 1; his opposition (posted to X on 2026-09-14 per news accounts) was reported only through coverage (WUSF, CBS Miami, ClickOrlando, News4Jax, Townhall). No primary flgov.com, official YouTube, or Florida Channel URL found.
- **(c) RPOF's own page/statement for YES** — NOT located. `florida.gop/fl_amendments_positions/` (fetched directly) is a stale 2024-cycle page that does not mention Amendment 1 at all. Evan Power's quote ("Government should not spend it all and then come back for more...") is known only via press coverage (WUSF, floridianpress.com, tampafp.com, einpresswire.com syndication). No rpof.org/florida.gop 2026 press release URL for this endorsement was found.
- **(d) DoS seqnum + joint resolution + staff analysis** — FOUND and verified: DoS seqnum **108** (row #1), HJR 5019 text/votes on flhouse.gov (row #3), and the staff analysis listing on flsenate.gov (row #2).
- **(e) LWV Florida or Driskell primary statement** — NOT located as usable content. `lwvfl.org/voter-guide-2026/` links two PDFs ("Vote411 Voter Guide – Florida Proposed Amendments," English and Spanish) but their content could not be confirmed to mention Amendment 1 specifically (WebFetch returned only the link labels, not PDF text). Driskell's opposition ("You don't get to talk about saving money for a rainy day when it's still raining...") is known only through news coverage (WFLA/Yahoo/SNN, all reporting the same floor-debate quote); no driskell.house.gov / campaign-site primary statement was found.

### Gate count

- Confirmed non-neutral rows: **support = 2** (row #5 TaxWatch analysis, row #13 palmbeachexaminer commentary), **oppose = 1** (row #12 amandainformed commentary).
- 2 ≤ 2× 1 → **within the ≤2× symmetry rule on raw count**, but this is misleading: neither side has a single verified tier-4 `argument` row from a primary source (RPOF's and DeSantis's own statements are gap (b)/(c); AFL-CIO/Driskell/LWV are gap (a)/(e)). The spec's own "Gate risk" note for AM1 — that NO has no primary-source argument row — is confirmed still open after this research pass, and it now applies to YES as well: both sides currently clear the ladder only at tier 2 (one side) and tier 5 (both sides), with tier 4 empty on both.

### Verifier notes

**DONE_WITH_CONCERNS**

Gate count line: support = 2, oppose = 1 (excluding neutral); 2 ≤ 2×1 holds numerically, but tier-4 `argument` is empty on both sides — every named tier-4 advocate/opponent (RPOF, DeSantis, Florida AFL-CIO/Templin, Driskell, LWV Florida) was found only through `reporting` coverage, never their own primary page/video/testimony archive, despite direct fetches of flgov.com's press list and florida.gop's amendment-positions page (neither mentions Amendment 1). WFLA and Bradenton Times URLs are blocked (HTTP 403) and were not actually opened — only search snippets were seen, so they are not verified loads. No Creative Loafing Tampa URL specific to Amendment 1 could be confirmed. Sparker's Soapbox is filed under the spec's tier-5 NO cell but its actual content is a neutral, both-sides explainer, not oppose commentary — that source can't satisfy the CHECK constraint (`commentary` requires non-neutral stance) as written and needs a founder call on whether to drop it or reclassify it.

## Amendment 2 — Agricultural tangible personal property

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Evidence |
|---|-----|-------|---------------------|------|--------|------|--------|----------|
| 1 | https://constitutionalinitiatives.dos.fl.gov/Home/InitDetail?account=10&seqnum=109 | Yes | Florida Dept. of State, Division of Elections | Made ballot 06/18/2025; election year 2026 | document | official | neutral | Confirms seqnum=109, "Ballot Number 2," sponsor HJR 1215, effective tax years from 2027. |
| 2 | https://www.flsenate.gov/Session/Bill/2025/318/Analyses/2025s00318.ft.PDF | Yes | The Florida Senate, Committee on Finance and Tax (nonpartisan staff) | 2025-04-16 | document | official | neutral | "Staff estimate that the joint resolution will reduce local ad valorem revenue by approximately $31 million." |
| 3 | https://jamesmadison.org/2026-florida-amendment-guide/ | Yes | James Madison Institute | 2026-09-21 | article | analysis | neutral | Describes the amendment factually; page gives no support/oppose recommendation for AM2. |
| 4 | https://floridataxwatch.org/the-florida-taxpayers-guide-for-the-2026-constitutional-amendments/ | Yes | Florida TaxWatch | 2026-09-17 | document/article | analysis | support | "Amendment 2 is another way of chipping away at this onerous tax" — recommends YES. |
| 5 | https://mynews13.com/fl/orlando/news/2026/04/09/floridians-to-vote-on-amendment-on-tangible-property-tax-for-agricultural-businesses | Yes | Spectrum News / MyNews13, Jason Delgado | 2026-04-09 | article | reporting | neutral | Straight-news piece quoting both Rep. Alvarez (support) and Rep. Eskamani (oppose) without editorializing. |
| 6 | https://www.aginfo.net/report/62493/Southeast-Regional-Ag-News/Florida-Voters-to-Decide-on-Agricultural-Tax-Break-in-2026 | Yes | Ag Information Network of the West, Haylie Shipp | 2025-05-07 | article | reporting | neutral | Straight-news coverage of the legislative vote; gives both sides, slightly more space to supporters. |
| 7 | https://news.bloombergtax.com/daily-tax-report-international/florida-legislature-proposes-property-tax-exemption-constitutional-amendment | Partial (paywalled after opening paragraph) | Bloomberg Tax, "Bloomberg Tax Automation" | 2025-07-09 | article | reporting | neutral | Headline + lede visible only: factual description of the legislature's action, no advocacy language seen. |
| 8 | https://thebradentontimes.com/stories/2026-constitutional-amendment-2-agricultural-tangible-personal-property-tax-exemption,212219 | No — HTTP 403 (bot wall) | The Bradenton Times | unknown | article (assumed) | reporting (assumed, unconfirmed) | — | Could not open; tried WebFetch, blocked. Content not verified. |
| 9 | https://www.wfla.com/news/florida/new-amendment-aims-to-cut-costs-for-florida-farms/ | No — HTTP 403 (bot wall) | WFLA (Nexstar) | unknown | article (assumed) | reporting (assumed, unconfirmed) | — | Could not open; tried WebFetch twice (WFLA URL and the WKRG mirror at wkrg.com), both blocked 403. Content not verified from this fetch, though the headline/summary is corroborated second-hand via search snippets only — not treated as a verified read. |
| 10 | https://floridafarmbureau.org/news/vote-yes-on-amendment-2/ | Yes | Florida Farm Bureau Federation | 2026-09-11 | article | argument | support | "Vote YES on Amendment 2 to protect local food production, preserve family farms..." |
| 11 | https://www.fdacs.gov/News-Events/Press-Releases/2024-Press-Releases/Constitutional-Amendment-Proposed-to-Support-Florida-Agriculture-by-Eliminating-Multiple-Taxation-of-Agricultural-Production | Yes | Florida Dept. of Agriculture & Consumer Services — Commissioner Wilton Simpson's own statement | 2024-01-08 | document/article | argument | support | "Food security is a national security issue, and this proposed constitutional amendment represents a pivotal step..." |
| 12 | https://www.tampabay.com/viewpoints/2026/09/23/florida-amendment-farm-equipment-tangible-tax/ | Partial (subscriber paywall past headline) | Tampa Bay Times "Viewpoints" (opinion), bylined Danny Alvarez and Pat Durden | 2026-09-23 (nearby date; exact publish date not confirmed past paywall) | article | argument | support | Headline: "Vote yes on Amendment 2 for Florida's farmers, food security and landscape" — labeled opinion column. |
| 13 | https://feaweb.org/action-center/voter-toolkit/ | Yes | Florida Education Association (own site) | undated on page | article | argument | oppose | Lists Amendment 2 under "OPPOSED BY FEA" — a position statement, no reasoning given. |
| 14 | https://www.lwvfl.org/wp-content/uploads/2026-State-Amendments-Synopses-English-from-Vote411-1.pdf | Yes | League of Women Voters of Florida (Vote411 synopsis, own PDF) | 2026 (undated within doc) | document | argument | oppose | "Opponents Florida Education Association, LWV of Florida" — names itself as opponent, no reasoning given. |
| 15 | https://palmbeachexaminer.substack.com/p/stop-paying-rent-to-the-state-how | Yes | Karl Dickey, Substack ("Freedom Vanguard") | 2026-08-07 | article | commentary | support | "Taxing the means of production increases the cost of food and harms agricultural independence." |
| 16 | https://sisusari.substack.com/p/florida-amendment-2-who-exactly-gets | Yes | Sari Lindroos-Valimaki, Substack | 2026-09-24 | article | commentary | oppose (see caveat) | "Do I have enough information to put this exemption into the Florida Constitution now? That's the question I'm still asking." — reads as an undecided/skeptical piece, not a clean oppose case; flagged below. |
| 17 | https://amandainformed.substack.com/p/three-amendments-three-reasons-to | Yes | Amanda Informed, Substack | 2026-09-23 | article | commentary | oppose | "This amendment was never designed around struggling small farmers... it doesn't phase out for large operations, and it doesn't expire." |

Not opened / not usable as rows:
- Republican Party of Florida (RPOF) "own page" — searched repeatedly (rpof.org / florida.gop); found no dedicated RPOF statement on Amendment 2. One news piece (floridianpress.com, 2026-09-09, Alexa Ryan) quotes individual GOP lawmakers (Sen. Collins, Rep. Alvarez, Commissioner Simpson) in support but does not state an RPOF party position — this is "via news" at best, not a primary RPOF statement, and no argument row is proposed for RPOF.
- flhouse.gov staff analysis for HJR 1215 — the guessed direct-download URL 404'd; the correct analysis PDF/path was not located in this session (would need a fresh search of flhouse.gov's bill page rather than a guessed filename).

### Gaps

- **FEA / LWV reasoning (the most important ask):** Found. Both organizations' *own* primary material was located and opened — feaweb.org's voter toolkit (row 13) and LWV Florida's own Vote411 PDF (row 14). Both confirm their opposition to Amendment 2. **Neither gives a reason** — each is a bare "opposed" listing (FEA: a header tag with no rationale; LWV: a synopsis document that names itself as an opponent inside an otherwise neutral ballot summary, no argument text). A local county league page (lwvmanatee.org, checked for context, not used as a row) likewise only lists positions, no reasoning. This matches the spec's own stated risk in §10: "no reasoning page found for either" — confirmed still true as of today's search.
- **Senate/House fiscal analysis PDF (~$31M/yr):** Found and opened — row 2, the Senate Finance & Tax bill analysis dated 2025-04-16, confirms the $31M figure directly (not just via Ballotpedia as the spec worried). The joint resolution itself is CS/SJR 318 / CS/HJR 1215 (not yet independently opened as bill text in this pass, only the analysis). A House-side staff analysis PDF was not located (guessed URL 404'd).
- **DoS initiative page seqnum=109:** Found and opened — row 1.
- **Wilton Simpson's own statement (fdacs.gov):** Found and opened — row 11.
- **RPOF's own page for YES:** Not found. Remains a gap; only individual-lawmaker quotes in news coverage exist.
- **Other primary NO statements (counties, school boards, Florida Policy Institute):** Not searched beyond FEA/LWV in this pass — out of the spec's explicit AM2 list, so not pursued further; flagging as unexplored rather than confirmed absent.
- Two reporting URLs (Bradenton Times, WFLA/WKRG) could not be opened at all (403 bot walls) and are excluded from the gate count as unverified.
- Bloomberg Tax and the Tampa Bay Times op-ed are paywalled past the headline/lede; classification (reporting-neutral and argument-support respectively) rests on the visible headline and opening text only, not the full body.

### Gate count

Excluding neutral rows: **5 support** (TaxWatch, Farm Bureau, Wilton Simpson/FDACS, Tampa Bay Times op-ed, palmbeachexaminer) vs **4 oppose** (FEA, LWV Vote411, sisusari, amandainformed). Larger (5) ≤ 2× smaller (4 → cap 8): **passes** the §4 rule numerically — but see concerns below before treating this as a real gate pass.

## Amendment 3 — Homestead exemption

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Evidence |
|---|-----|-------|--------------------|------|--------|------|--------|----------|
| 1 | https://constitutionalinitiatives.dos.fl.gov/Home/InitDetail?account=10&seqnum=110 | Loads (browser) | Florida Dept. of State, Div. of Elections | undated (live database) | document | official | neutral | "increases the homestead exemption... to $150,000 in 2027 and $250,000 in 2028" |
| 2 | https://flsenate.gov/Session/Bill/2026F/1F/Analyses/h0001z.SAC.PDF | Loads (PDF, 535KB; WebFetch couldn't decode text but file downloads) | Florida House staff analysis, HJR 1F | 2026-06-16 | document | official | neutral | staff analysis of the joint resolution provisions |
| 3 | https://edr.state.fl.us/content/conferences/revenueimpact/archives/2026F/_pdf/impact0710.pdf | Loads (PDF, 1.2MB; downloads fine, text not decodable via fetch) | Revenue Estimating Conference / EDR | 2026 (session) | document | official | neutral | REC recurring impact ≈ −$11.86B (per secondary reporting of same document) |
| 4 | https://www.pcpao.gov/amendment3 | **Blocked** — HTTP 403 via WebFetch (likely bot wall); WebSearch snippet confirms content | Pinellas County Property Appraiser | 2026 (live page) | document | official | neutral | "does not support or oppose any constitutional amendment... provided solely to explain" |
| 5 | http://ocfl.net/OpenGovernment/PropertyTaxAmendment3.aspx | Loads | Orange County Government, FL | 2026 (© footer) | document | official | neutral | "intent is to provide factual information so residents can make informed decisions" |
| 6 | https://lakewalesfl.gov/938/Property-Tax-Impact-2026 | Loads | City of Lake Wales, FL (official site) | undated | document | **flag — see Gaps** | **flag — see Gaps** | page argues AM3 impacts are "immediate and severe," calls ballot language "misleading" |
| 7 | https://jamesmadison.org/2026-florida-amendment-guide/ | Loads (via search; not directly fetched) | James Madison Institute | 2026 | document | analysis | neutral (guide format; poll separately below) | covers all three 2026 amendments |
| 8 | https://floridapolitics.com/archives/811800-jmi-property-tax-poll/ | Loads (via search; not directly fetched, other FP links returned HTTP 402) | Florida Politics, reporting JMI poll | 2026 (Sept, pre-820604 follow-up) | article | reporting | neutral | "support falls below the 60% threshold... once voters learn" tradeoffs |
| 9 | https://jaxtoday.org/2026/09/21/florida-taxwatch-urges-no-vote-on-amendment-3/ (guide: https://floridataxwatch.org/the-florida-taxpayers-guide-for-the-2026-constitutional-amendments/) | Loads (via search) | Florida TaxWatch guide; covered by Jacksonville Today | 2026-09-18 (guide), 2026-09-21 (coverage) | document | analysis | oppose | "Florida TaxWatch urges 'No' vote on Amendment 3" |
| 10 | https://www.floridapolicy.org/posts/voter-guide-what-floridians-should-know-about-amendment-3 and https://www.floridapolicy.org/posts/florida-property-tax-amendment-ballot-language-summary | Loads (via search) | Florida Policy Institute | 2026 | document/article | analysis | oppose (implicit; frames "cost shift" and service-cut risk without recommending a vote, but doesn't recommend "yes" either — see Gaps) | "reduce local revenue by nearly $12 billion on a recurring basis" |
| 11 | https://www.clickorlando.com/election-2026/2026/09/23/floridas-amendment-3-could-change-property-taxes-heres-what-voters-need-to-know/ | Loads (via search) | ClickOrlando (WKMG) | 2026-09-23 | article | reporting | neutral | explainer of provisions and debate |
| 12 | https://www.cbsnews.com/miami/news/florida-property-tax-cut-amendment-local-government-revenue-losses-2026-ballot-measure/ | Loads (via search) | CBS Miami | 2026 | article | reporting | neutral | "could cost local governments nearly $12 billion a year by 2031" |
| 13 | https://www.wlrn.org/government-politics/2026-09-21/florida-realtors-pour-millions-of-dollars-into-amendment-3-push-as-opponents-warn-of-budget-cuts | Loads (via search) | WLRN | 2026-09-21 | article | reporting | neutral | "Realtors pour millions... opponents warn of budget cuts" |
| 14 | https://floridaphoenix.com/2026/09/15/florida-gop-endorses-amendment-3-american-planners-association-opposes/ | Loads (via search) | Florida Phoenix | 2026-09-15 | article | reporting | neutral | reports GOP endorsement + APA opposition |
| 15 | https://www.wflx.com/2026/09/18/gov-desantis-sheriffs-clash-over-amendment-3-poll-shows-support-below-passage-threshold/ | Loads (via search) | WFLX | 2026-09-18 | article | reporting | neutral | reports St. Pete Polls: ~45% support, 30% oppose |
| 16 | https://www.tampabaybeacons.com/2026/09/15/tax-town-hall-turns-contentious-in-largo/ | Loads (via search) | Tampa Bay Beacons | 2026-09-15 | article | reporting | neutral | reports contentious town hall on AM3 |
| 17 | https://www.wctv.tv/2026/07/20/impact-amendment-3-floridas-revenue-estimating-conference-releases-new-projections/ | Loads (via search) | WCTV | 2026-07-20 | article | reporting | neutral | reports REC's $4.95B (FY27-28) → $11.86B (FY31-32) projections |
| 18 | https://www.youtube.com/watch?v=Kc6QYIVx0XI ("What happens if the property tax amendment passes?", Battleground Florida) | Loads (browser verified) | **WFLA News Channel 8** (Nexstar, Tampa) — **not WUSF; see Gaps** | ~2 weeks before 2026-09-24 (≈2026-09-10) | video, 52:52 | reporting | neutral | segment on how AM3 affects local governments |
| 19 | https://voteyeson3.com/ | Loads (browser verified) | Vote Yes on 3 (Florida Realtors' committee) | undated | document | argument | support | "Vote YES on Amendment 3... meaningful property tax relief" |
| 20 | https://www.floridarealtors.org/news-media/news-articles/2026/09/florida-realtors-launches-vote-yes-3-campaign | Loads (browser verified) | Florida Realtors | 2026-09-09 | article | argument | support | "Florida Realtors supports Amendment 3 because it offers... meaningful property tax relief" |
| 21 | https://www.flchamber.com/amendment3 | Loads (browser verified) | Florida Chamber of Commerce | 2026 | document | **analysis/neutral — reclassify; see Gaps** | **neutral, not support — see Gaps** | page is an educational hub; CEO Mark Wilson is quoted as skeptical AM3 reaches 60%, no formal endorsement found |
| 22 | RPOF endorsement (no working primary URL found — see Gaps) | **Blocked/not found** — florida.gop/fl_amendments_positions and /constitutional_amendments_1_3/ and /amendment-3/ all resolved to stale pages about earlier (2020/2024) amendment cycles | Republican Party of Florida (claimed); actually sourced only via Florida Phoenix/WLRN/The Floridian reporting | 2026-09-15/16 (per reporting) | — | **reporting, not argument — see Gaps** | neutral per rule (no primary RPOF statement located) |
| 23 | Gov. DeSantis opposition (reported by ClickOrlando: "'Foolish:' Gov. DeSantis blasts...") https://www.clickorlando.com/news/florida/2026/09/15/foolish-gov-desantis-blasts-florida-republicans-over-new-amendment-proposal/ | Loads (via search) | ClickOrlando reporting DeSantis's own social-media remarks | 2026-09-15 | article | **reporting, not argument per rule** | **neutral** | DeSantis reportedly calls the amendment "foolish" — note: DeSantis's actual stance is OPPOSE per this coverage, contradicting the spec table's placement of him under YES |
| 24 | https://www.flsenate.gov/PublishedContent/Offices/President/6_2_26_Senate_Passes_Historic_Property_Tax_Cut_for_Florida_Homeowners.pdf | Loads (PDF, 264KB; downloads, text not decodable via fetch) | Senate President Ben Albritton's office | 2026-06-02 | document | argument | support | (per search) "What better way to celebrate... than a massive property tax cut through a $250,000 homestead exemption" |
| 25 | Miami-Dade Sheriff (Rosie Cordero-Stutz) — no direct primary URL opened; reported via https://floridapolitics.com/archives/821424-... (paywalled 402) and https://floridianpress.com/2026/09/miami-dade-county-sheriff-rosie-cordero-stutz-quells-safety-concerns-on-amendment-3/ | Florida Politics = 402 Payment Required; Floridian Press loads via search only | Sheriff posted her own statement to X/Twitter per reporting; I did not open the tweet itself | 2026-09-2x | social post (per reporting) | **reporting, not argument per rule — primary tweet not independently verified** | neutral | "Tax relief and public safety are not competing priorities" (quoted by press) |
| 26 | https://www.wftv.com/news/local/florida-sheriffs-association-launches-ad-campaign-against-amendment-3/66LZUYYIPFBOROT66T2GCA62DI/ | Loads (via WebFetch) | WFTV (reporting on the ad) | 2026-09-15 | article | reporting | neutral | describes ad; does not embed/link the ad itself |
| 27 | **Gap fill:** https://www.youtube.com/shorts/i1HMUpBJ780 "Amendment 3 Rips Out Public Safety Funding" | Loads (browser verified) | **Florida Sheriffs Association** (own YouTube channel) | 9 days before 2026-09-24 (≈2026-09-15) | video, 16 sec (short) | argument | oppose | "Amendment 3 slashes funding for deputies, firefighters, and 911 operators" |
| 28 | **Gap fill — "Math" ad:** found via YouTube search, title "Vote No On Amendment 3 'Math'" | Loads (browser verified via search results page; not opened directly) | **Vote No On 3** (own YouTube channel) | 3 days before 2026-09-24 (≈2026-09-21); matches https://floridapolitics.com/archives/820954-vote-no-on-3-launches-math-ad-calling-amendment-3-a-public-safety-nightmare/ (blocked 402 directly, confirmed via search) | video, 0:31 (also a 15s cutdown) | argument | oppose | "Amendment 3 means DEEP CUTS to sheriffs, firefighters..." / "the math says Amendment 3 is a public safety nightmare" |
| 29 | https://www.flcities.com/propertytaxes/ | Loads (browser verified) | Florida League of Cities | page timestamp 2026-09-18 | document | argument | oppose | "Amendment 3 is not a tax cut, it's a tax shift" |
| 30 | https://1000fof.org/propertytax/ | Loads (browser verified) | 1000 Friends of Florida | ~2026-07 (per reporting of when position formalized) | document | argument | oppose | "1000 Friends of Florida opposes Amendment 3 because the modest savings... would be outweighed by the lasting harm" |
| 31 | APA Florida opposition (no single stable URL found; reported via https://floridaphoenix.com/2026/09/15/florida-gop-endorses-amendment-3-american-planners-association-opposes/ ; primary campaign page https://whatsatstakefl.org/) | whatsatstakefl.org loads per search (not directly fetched) | APA Florida (quotes attributed to president Allara Mills-Gutcher) | 2026-09-15 (reporting) | document/article | argument | oppose | "APA Florida cannot support the amendment in its current form" |
| 32 | https://www.clickorlando.com/election-2026/2026/09/16/public-safety-leaders-urge-floridians-to-vote-no-on-amendment-3/ (Lake Mary presser: Florida Professional Firefighters + FOP + sheriffs) | Loads (via WebFetch) | WKMG News 6 & ClickOrlando (per the page's own JSON-LD `publisher` credit — corrected from a guessed "Central Florida Public Media collaborative"; M-7, final-review fix round) | 2026-09-16 | article | **reporting of a presser, not itself an argument page — see Gaps** | neutral (as a news article) | quotes Firefighters president Wayne Bernoska and Sheriff Grady Judd at the Lake Mary press conference |
| 33 | https://palmbeachexaminer.substack.com/p/vote-yes-on-florida-amendment-3-for | Loads (via search) | Palm Beach Examiner (Substack, unaffiliated) | 2026 | article | commentary | support | "Vote Yes on Florida Amendment 3 for Property Tax Relief" |
| 34 | https://bellaverderealty.com/news/local-news/florida-amendment-3-2026-pros-cons-solivita/ | Loads (via search) | Bella Verde Realty (realtor blog) | 2026 | article | commentary | pros/cons framing — net leans support (listed to weigh both, but publisher is a realty business with financial interest in the exemption) | outlines pros (tax relief) and cons (fee/service risk) |
| 35 | https://politicalcortadito.com/2026/09/03/amendment-3-daniella-levine-cava-no-campaign/ | Loads (via WebFetch, confirmed) | Political Cortadito (Ladra / Elaine de Valle), unaffiliated blog | 2026-09-03 | article | commentary | oppose | "It just decides who gets the bill" |
| 36 | https://amandainformed.substack.com/p/three-amendments-three-reasons-to | Loads (via search) | Amanda Informed (Substack, unaffiliated) | 2026 | article | commentary | oppose | "Three Amendments, Three Reasons to Vote No" |
| 37 | https://www.youtube.com/watch?v=37lN8L0PCT0 "Will Amendment 3 lower your property taxes? Jenny Fields explains" | Loads (browser verified) | **CBS 12 News – WPEC** (not the Property Appraiser's own channel — see Gaps) | ~1 month before 2026-09-24 (≈2026-08-11 per search) | video, 1:29 | reporting (**not official — see Gaps**) | neutral | Fields: "Lower your taxable value. That's it" |
| 38 | https://www.youtube.com/watch?v=EX3t4tN9a6I "New tool helps Florida voters research Amendment 3 property taxes" | Loads (browser verified) | WPTV News (covering Florida TaxWatch's tool) | ~1 month before 2026-09-24 (≈2026-08-21) | video, 2:36 | reporting | neutral | "Florida Tax Watch launched a tool to help voters research Amendment 3" |
| 39 | https://www.youtube.com/watch?v=r6M34w74GuI "Amendment 3 backers say bigger property tax break could help Florida homeowners stay put" | Loads (browser verified) | CBS 12 News – WPEC | 7 days before 2026-09-24 (≈2026-09-17) | video, 3:36 | reporting | neutral | "Supporters... say the proposed changes... could help homeowners stay in their homes" |
| 40 | Sheriffs' TV ad, video row (same underlying campaign as row 26/27) | See row 27 — best available primary is the FSA short, 16 sec | Florida Sheriffs Association | 2026-09-15 | video | argument | oppose | see row 27 |

### Title (verbatim), fix round 1 (2026-09-24)

0038 originally filed 9 of its 14 rows' titles as reconstructions from the
URL slug rather than the page's own headline/`<title>`. Each was re-opened
(WebFetch, or `curl` for the ones that would decode) and the title column
below is the page's own title/headline, verbatim, with only a trailing
` | Site Name` suffix stripped:

| Row (# above) | Source | 0038's original title | Verbatim title (verified) |
|---|---|---|---|
| 1 | DoS InitDetail (seqnum 110) | "Initiative Detail: Increased Homestead Exemption (seqnum 110)" | INCREASED HOMESTEAD EXEMPTION; LOWER CAP ON INCREASES IN NON-HOMESTEAD PROPERTY ASSESSMENTS (the page's own bolded initiative title; `<title>` tag itself is just "Constitutional Initiatives" — a generic SPA shell, not usable) |
| 5 | ocfl.net/.../PropertyTaxAmendment3.aspx | "Property Tax Amendment 3" | Property Tax Amendment 3 (confirmed via `<title>` tag — unchanged) |
| 20 | floridarealtors.org launch article | "Florida Realtors Launches ''Vote Yes 3'' Campaign" | Florida Realtors launches Vote Yes on 3 campaign (confirmed via `<title>`/og:title — corrects case and "Vote Yes 3" → "Vote Yes on 3") |
| 26 | wftv.com sheriffs ad report | "Florida Sheriffs Association launches ad campaign against Amendment 3" | Florida Sheriff's Association launches ad campaign against Amendment 3 (confirmed via og:title — the page's own `<title>` tag is a generic section title, "Amendment Three: How property tax changes affect funding - WFTV", not this article's headline; og:title is the article-specific one) |
| 27 | FSA YouTube short | "Amendment 3 Rips Out Public Safety Funding" | Amendment 3 Rips Out Public Safety Funding (confirmed via YouTube oEmbed — unchanged) |
| 29 | flcities.com/propertytaxes | "Property Taxes" | Property Taxes (confirmed via `<title>` tag — unchanged) |
| 30 | 1000fof.org/propertytax | "Property Tax" | Florida's Proposed Property Tax Reform (confirmed via `<title>` tag; 0038's title was not this page's own — it read like a topic label, not the headline) |
| 32 | ClickOrlando Lake Mary presser | "Public safety leaders urge Floridians to vote no on Amendment 3" | Public safety leaders urge Floridians to vote no on Amendment 3 (confirmed via `<title>`/og:title — unchanged) |
| 35 | Political Cortadito | "Amendment 3: Daniella Levine Cava's 'no' campaign" | Amendment 3 looks like a winner — until Florida voters learn what it does (confirmed via a text-rendering fetch that got past the page's bot check; 0038's title used the URL slug's topic, not the actual headline, which is the deck/subhead "Mayor Daniella Levine Cava starts 'No on 3' campaign," not the page `<title>`) |

All 9 rows were reachable this round (none dropped); 0038 updated in place.
Support/oppose/neutral counts are unchanged (2/4/8) since no row's stance,
kind, or inclusion changed — only 5 of the 9 titles above actually differ
from what 0038 originally filed (rows 1, 20, 26, 30, 35); the other 4 (rows
5, 27, 29, 32) already matched verbatim by coincidence and are listed here
only as confirmation that they were checked, not left un-verified.

### Title (verbatim), fix round 2 (2026-09-24)

Round 1 missed row 19 (voteyeson3.com) — its title was never re-verified
against the live page, only carried over from the spec table as "Vote Yes
on 3."

| Row (# above) | Source | Prior title | Verbatim title (verified) |
|---|---|---|---|
| 19 | voteyeson3.com | "Vote Yes on 3" | Vote YES on 3 (confirmed via `<title>` tag and og:title, both "Vote YES on 3" — corrects case: "Yes" → "YES") |

voteyeson3.com opened cleanly (curl `<title>` and og:title agree); not
dropped. Support/oppose/neutral unchanged (2/4/8) — this is a case-only
correction, stance/kind/inclusion untouched.

### Published dates for the 4 YouTube rows (final-review fix round, 2026-09-24)

I-1: the neutral block sorts by `published_at` desc (nulls last), so the 4
YouTube rows (rows 18, 37, 38, 39) sat last with NULL dates. Each video's
own upload date, pulled from its page metadata
(`curl -sL URL | grep -o '"uploadDate":"[^"]*"'`, which agreed with
`"publishDate"` in every case):

| Row (# above) | Video | `uploadDate` (page metadata, full timestamp) | `published_at` filed |
|---|---|---|---|
| 18 | youtube.com/watch?v=Kc6QYIVx0XI ("What happens if the property tax amendment passes?", WFLA) | 2026-09-09T12:01:38-07:00 | 2026-09-09 |
| 37 | youtube.com/watch?v=37lN8L0PCT0 (Jenny Fields, CBS12) | 2026-08-10T18:32:10-07:00 | 2026-08-10 |
| 38 | youtube.com/watch?v=EX3t4tN9a6I (TaxWatch tool, WPTV) | 2026-08-21T14:13:08-07:00 | 2026-08-21 |
| 39 | youtube.com/watch?v=r6M34w74GuI ("backers say", CBS12) | 2026-09-17T05:18:40-07:00 | 2026-09-17 |

All 4 verified; none left NULL. Row inclusion and stance unchanged.

### Gaps

- **pcpao.gov** returned HTTP 403 to WebFetch (likely bot-blocking); content confirmed only via search-engine cache/snippet, not opened directly.
- **flsenate.gov / edr.state.fl.us PDFs** (rows 2, 3, 24) download fine (confirmed file sizes) but WebFetch could not decode the PDF text; content facts above come from secondary reporting of the same documents, not my own read of the PDF text.
- **floridapolitics.com** returned HTTP 402 Payment Required on direct fetch for at least 3 URLs (JMI poll, Math-ad launch, Miami-Dade Sheriff) — a metered paywall. Content for those rows is from search-result snippets only, not a direct open.
- **Lake Wales city page** (row 6) is a government website but its content argues a position ("immediate and severe," calls ballot language "misleading") rather than staying neutral — this conflicts with the ladder's rule that `official` must always be `neutral`. Flagging for the founder: either this page isn't truly "official" tier (it reads as municipal advocacy, which is itself notable), or it needs to be dropped/reclassified.
- **Florida Chamber of Commerce** (row 21): the spec table lists it under YES/argument. My read of flchamber.com/amendment3 found no formal "vote yes" endorsement — it's framed as an educational hub with the CEO quoted expressing skepticism the amendment reaches 60%. I could not confirm a support stance; recommend reclassifying as neutral/informational (analysis or a non-argument reporting-style page) pending confirmation of an actual Chamber board vote/endorsement.
- **RPOF endorsement** (row 22): I could not find a live, current RPOF primary page about the 2026 property-tax Amendment 3 — florida.gop's own `/amendment-3/`, `/fl_amendments_positions/`, and `/constitutional_amendments_1_3/` pages all resolved to stale content from earlier ballot cycles (2020 primary-election Amendment 3, 2024 marijuana Amendment 3/4). The endorsement is real per multiple news outlets (Florida Phoenix, WLRN, The Floridian) quoting RPOF Chairman Evan Power, but per the rules that makes it `reporting`/`neutral`, not an `argument` row, unless a primary RPOF page is found elsewhere.
- **Gov. DeSantis** (row 23): the spec table places him under YES/argument, but the one primary signal I could find (via ClickOrlando reporting his own remarks) has him calling the amendment "foolish" — i.e., he appears to oppose it, not support it. This is reporting either way per the rules (no primary DeSantis statement page opened), but the stance direction in the spec table looks backwards and should be rechecked by the founder.
- **Miami-Dade Sheriff** (row 25): reporting says she posted her position to her own social-media account, which would be a primary source if opened directly — I did not locate/open the tweet itself, so I'm leaving this as `reporting`/`neutral` per the rule rather than promoting it to `argument`.
- **Florida Professional Firefighters + FOP "Lake Mary presser"** (row 32): I found solid reporting of the press conference (ClickOrlando/CFPM) with direct quotes, but no organizational primary-source page (a Firefighters or FOP press release) distinct from the news coverage. Treated as reporting.
- **Florida Sheriffs Association's full broadcast "train wreck" TV ad** (the specific ad referenced by wftv.com and other outlets) — I could not locate that exact longer ad as a standalone, individually loadable video with a clear duration. What I found and verified instead is the Association's own 16-second YouTube short ("Amendment 3 Rips Out Public Safety Funding"), which is a primary source but likely a cutdown, not the full TV spot. This is the best fill I have for the "find the ad video" gap the spec calls out.
- **"Vote No on 3 'Math' ad"** — filled: Vote No On 3's own YouTube upload, 0:31 (also a 15-second cutdown exists), confirmed via YouTube search results (not opened frame-by-frame, but title/channel/runtime read from the results list).
- **WUSF "Battleground Florida" video** (row 18) — the video I found matching this description ("What happens if the property tax amendment passes?") is published under **WFLA News Channel 8** (Nexstar/Tampa), not WUSF. I could not find a WUSF-branded version of this segment; flagging the mismatch rather than guessing WUSF content.
- **Martin County Property Appraiser Jenny Fields video** (row 37) — the spec table calls this `official`, but the video is uploaded by CBS12 News – WPEC's own channel (a TV station interviewing Fields), not the Property Appraiser's own channel. Reclassified above as `reporting`, not `official`.
- Several rows (7, 8, 10, 11–17, 22, 33, 34, 36) were confirmed only through WebSearch result snippets, not a direct WebFetch/browser open of the final page — noted per-row above as "via search."

### Gate count

Counting only clearly-verified `argument`/`commentary` rows with a definite stance (excluding neutral/reporting/official/analysis-neutral rows, and excluding the reclassified RPOF/DeSantis/Miami-Dade-Sheriff/Chamber rows since those are now `reporting`/neutral, not argument):

- **Support (oppose excluded):** Vote Yes on 3 (19), Florida Realtors release (20), Senate President Albritton release (24), palmbeachexaminer.substack.com (33), bellaverderealty.com (34) = **5**
- **Oppose:** FSA short-ad (27), Vote No on 3 "Math" ad (28), Florida League of Cities (29), 1000 Friends of Florida (30), APA Florida (31), Political Cortadito (35), amandainformed.substack.com (36) = **7**

Larger (7) ≤ 2× smaller (5 × 2 = 10): **yes, gate holds** — 7 ≤ 10.

However, this reclassifies three of the spec's assumed YES/argument rows (Florida Chamber, RPOF, Gov. DeSantis, Miami-Dade Sheriff) down to neutral/reporting per the ladder's own rule that a position found only via news coverage isn't an argument row. If the founder instead finds and adds primary pages for RPOF, Albritton is already counted, DeSantis, or the Miami-Dade Sheriff's tweet, the YES count would rise and the ratio would tighten further in AM3's favor — it does not break the gate either way.

### Verifier notes

DONE_WITH_CONCERNS

Gate count line: Support = 5, Oppose = 7 (verified argument/commentary rows only); 7 ≤ 2×5=10, so the 2× rule holds and AM3 can still clear the gate.

Concerns: several tier-4 rows the spec pre-assigned to YES/argument (Florida Chamber of Commerce, RPOF endorsement, Gov. DeSantis, Miami-Dade Sheriff) turned out, on primary-source verification, to be either not a formal endorsement (Chamber), sourced only through news coverage rather than a primary page (RPOF, Miami-Dade Sheriff), or actually opposed rather than supportive (DeSantis) — all reclassified to reporting/neutral per the ladder's own rule and excluded from the gate count above. Two of the spec's "official" tier video/document rows (Lake Wales city page, Martin County appraiser YouTube video) don't fit their assigned kind either: Lake Wales argues a position (breaking official-must-be-neutral), and the Fields video is TV-station content, not the appraiser's own channel. Several sources — pcpao.gov, all flsenate.gov/edr.state.fl.us PDFs, and multiple floridapolitics.com articles — could not be opened directly (403/402/undecodable PDF) and are reported here via search snippets only. The Sheriffs Association's full broadcast TV ad and a stable RPOF primary page could not be located at all; a 16-second FSA YouTube short and search-result metadata for the "Math" ad were the best substitutes found for the two explicit gap-fill requests.

---

# Widened search, 2026-09-26

The search now covers organisations and officials likely to state a case on
AM1 or AM2 in their own words, on both sides. Pages the fetcher couldn't open
were opened in a real browser with the TypeSafe computer-control loop, and
the Florida House Journals were searched for vote explanations.

## Official vote explanations (House and Senate Journals)

| Amendment | Record | Result |
| --- | --- | --- |
| AM2 (CS/HJR 1215, 2025) | House Journal No. 31, April 25, 2025, PDF p. 155: vote sequence 256, "Nays — 1 Eskamani" | **Found.** It is a signed "Explanation of Vote for Sequence Number 256" by Rep. Dr. Anna V. Eskamani (District 42). She gives her reasons: the REC-estimated $30M fiscal impact on local governments with "no guardrails to prevent windfalls", that it would mostly benefit "a handful of giant agribusinesses", and that a more targeted approach could support smaller farmers. This is the first **NO case with reasons in the opponent's own words.** It is proposed as `argument` / `oppose`, and the publisher is the Florida House of Representatives (Journal). The founder should confirm whether a legislator's journal explanation is filed as `argument` or `official`. |
| AM1 (HJR 5019, 2025) | House Journal No. 39, June 16, 2025: vote sequence 431, 100–1 | **No explanation filed.** The lone NO was Rep. Caruso. After the roll call, Hinson was recorded NO and Basabe changed from yea to nay. The journal's explanations for that day cover sequences 432 and 435 only. The Senate's vote was checked too: 2025 Senate bound journal, Vol. II, p. 1576 of the journal (PDF p. 937), vote 29–4. The NO votes were Berman, Jones, Osgood and Smith, and Avila recorded a vote preference for yea. **None of them filed a vote explanation.** |

## Blocked pages re-opened in a real browser (2026-09-26, TypeSafe computer-control loop)

The web fetcher got 403 errors or paywalls on these pages, so each one was
opened in Claude's built-in browser. The article text was read from the DOM,
and TypeSafe (jev-latest) judged `goal_done`, `step_ok` and `stuck`. Every
page marked "opened" was also confirmed from its extracted body text.

| Page | Result | TypeSafe | kind / stance |
| --- | --- | --- | --- |
| WFLA — "DeSantis breaks with GOP over budget stabilization amendment" (AM1) | **Opened.** A straight-news article; it quotes RPOF chair Evan Power for and reports DeSantis against. | done 0.93 | reporting / neutral |
| The Bradenton Times — "Amendment 1: Budget Stabilization Fund, Explained" (2026-09-12) | **Opened.** A balanced explainer ("advocates say… critics argue…"). | done 0.91 | reporting / neutral |
| The Bradenton Times — "Amendment 2: Agricultural Tangible Personal Property Tax Exemption, Explained" (2026-09-12) | **Opened.** An explainer. | done 0.91 | reporting / neutral |
| WFLA — "New amendment aims to cut costs for Florida farms" (AM2) | **Blocked.** "Access to this page has been denied" (bot protection), so the skill's stop rule applied. | stuck 0.92 | — |
| WKRG (same story, WMBB reporting) — wkrg.com/news/new-amendment-aims-to-cut-costs-for-florida-farms/ | **Opened** through a different entry point: the syndicated copy. It quotes a farmer for AM2 and notes counties could raise other taxes. | done 0.72; confirmed on the page | reporting / neutral |
| Tampa Bay Times column — "Vote yes on Amendment 2 for Florida's farmers, food security and landscape" (2026-09-23, Danny Alvarez and Pat Durden) | **Opened.** The full text renders (21 paragraphs), and the reasons given are food security and taxing equipment every year. | done 0.79; confirmed on the page | argument / support |
| Bloomberg Tax — "Florida Legislature Proposes Property Tax Exemption Constitutional Amendment" (AM2) | **Opened.** A short news brief, fully visible. | done 0.85 | reporting / neutral |

# Amendment 2 — widened search (2026-09-26)

Scope note: Florida is running a second, unrelated "Amendment 2" this cycle — SJR 2-F from the 2026F special session (homestead exemption to $150k/$250k). Several search results below returned that measure instead of the one this brief covers (HJR 1215/CS SJR 318, general-election Nov 3 2026, DoS seqnum=109, agricultural tangible personal property). Every row in the table below was checked against the correct measure before inclusion.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence (≤15 words) |
|---|-----|-------|---------------------|------|--------|------|--------|-----------------|----------------------|
| 1 | https://floridafarmbureau.org/yeson2/ | Yes | Florida Farm Bureau Federation (own site) | undated (references Nov 2026 election) | article | argument | support | Yes — 4 stated reasons | "A YES vote... would support Florida farms, protect open spaces... preserve local food" |
| 2 | https://www.flcities.com/propertytaxes/ | Yes | Florida League of Cities (own site) | current/live page | article | — | — | N/A | Page covers Amendment 3 (homestead) only; does not mention Amendment 2 anywhere — not usable as a row |
| 3 | https://noto2.org/f/vote-no-on-amendment-2 | Yes | Florida Wildlife Advocates ("NoTo2.org") | 2024 | article | — | — | N/A | This is the 2024 hunting/fishing Amendment 2 campaign, unrelated measure/year — not usable |
| 4 | https://floridapolitics.com/archives/736070-legislature-votes-to-put-agriculture-tax-cut-on-statewide-ballot-in-2026/ | No — HTTP 402 paywall | Florida Politics | ~2025 | article | reporting (assumed) | — | Could not open; Rep. Eskamani's opposition quote about the amendment is known only through this and other news reporting (mynews13, floridapolitics), never from her own page, press release, or social account found in this pass — treated as `reporting` + `neutral`, not an `argument` row |
| 5 | (search only — no stable URL located) | Not opened | Rep. Anna Eskamani | 2025 floor debate | — | — | oppose (in reporting only) | Yes, per news — cites $30M local-government hit and benefit to large agribusiness | Not a row: quote exists only inside news coverage (mynews13.com, floridapolitics.com); no primary Eskamani statement, release, or social post with the quote was found |

## Groups checked, nothing found (no own-words material on Amendment 2, support or oppose)

- Florida Cattlemen's Association (no dedicated statement; a past president co-bylined the Tampa Bay Times op-ed already verified in the prior pass, but that is a TBT byline, not an Association statement)
- Florida Fruit & Vegetable Association
- Florida Nursery Growers & Landscape Association (FNGLA)
- Florida Citrus Mutual
- Florida Sugar Cane League
- Florida Dairy Farmers
- Florida Forestry Association
- Florida Poultry Federation
- Florida Strawberry Growers Association (checked floridastrawberry.org/news/ via search — nothing surfaced)
- Florida Blueberry Growers
- Florida Black Farmers & Agriculturalists Association
- Florida Organic Growers (FOG)
- Florida Farmers Union / National Young Farmers Coalition FL
- UF/IFAS Extension (no dedicated AM2 explainer found; only third-party outlets restate the same generic description)
- Florida Ag Coalition (no organization by this name found to exist)
- Florida Association of Counties
- Florida School Boards Association (FSBA legislative updates found, no AM2-specific position)
- Florida Association of District School Superintendents
- Florida Property Appraisers Association / PAAF (has an Amendment 3 FAQ; nothing on Amendment 2)
- Florida Policy Institute (has Amendment 3 fiscal-impact material; nothing on Amendment 2)
- 1000 Friends of Florida
- Florida Tax Collectors
- Florida Sheriffs Association (its property-tax concern, confirmed by opening the WLRN article, is explicitly about **Amendment 3**, not Amendment 2 — quote: "significantly concerned with Constitutional Amendment 3")
- Individual county commissions / property appraisers with a published AM2 position (none located beyond the already-known PAAF Amendment 3 FAQ)
- Newspaper editorial boards (Orlando Sentinel, Miami Herald, Sun-Sentinel, Palm Beach Post): no editorial on the 2026 agricultural Amendment 2 was located. One AI-search summary claimed all four opposed "Amendment 2" — verified false: it was conflating the unrelated 2024 hunting/fishing Amendment 2. Not treated as a finding.
- FEA (feaweb.org voter toolkit, re-checked): still only the bare "OPPOSED BY FEA" tag, no reasoning text anywhere on the toolkit page.
- LWV Florida (Vote411 PDF and lwvfl.org, re-checked): still only names itself as an opponent inside the neutral synopsis; no separate press release or position page with reasoning was found this pass either.

## Gate picture

Verified rows carried forward from the prior session (2026-09-24), unchanged by this pass:
- **Support (5):** Florida TaxWatch (analysis), Florida Farm Bureau (floridafarmbureau.org "vote-yes" news post), Wilton Simpson/FDACS, Tampa Bay Times "Viewpoints" op-ed, palmbeachexaminer Substack.
- **Oppose (4):** FEA voter toolkit, LWV Florida Vote411 PDF, sisusari Substack (caveated as undecided, not a clean oppose), amandainformed Substack.

This pass adds one more support-side `argument` row with its own stated reasons (Florida Farm Bureau's dedicated `floridafarmbureau.org/yeson2/` page — a second, more detailed URL than the one already verified) and **zero** new oppose-side rows with reasons. No group approached in this widened search — agricultural, county/city/school, tax-collector, appraiser, or editorial — has published its own words giving a reason to vote NO on Amendment 2. The only NO-side reasoning found anywhere (Rep. Eskamani's $30M-local-impact / large-ag-benefit argument) exists solely inside news reporting, never in her own statement, release, or social post, so it stays `reporting` + `neutral` and cannot become an `argument` row. The FEA/LWV gap the brief asked about again resolves the same way as 2026-09-24: both are still bare "opposed" listings with no reasons in their own material.

**Superseded 2026-09-26:** Eskamani's reasons were found in her own signed House Journal vote explanation (see "Official vote explanations"); founder calls C1/D2 file it and the FEA and LWV listings as argument/oppose. 0040 seeds 5 support / 4 oppose.

## Amendment 1 — widened search (2026-09-26)

Every URL below was opened (WebFetch, or `curl -sL -A "Mozilla/5.0"` where WebFetch was blocked/summarized-only) and read in full before being logged. Rows marked "not opened" were only ever seen as a search snippet and are excluded from the gate count.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://florida.gop/florida-gop-officially-endorses-amendments-1-and-3/ | Yes (curl, raw text confirmed) | Republican Party of Florida — Chairman Evan Power, own press release | 2026-09-14 | article (press release) | argument | support | Yes | "Amendment 1 keeps Florida prepared for storms, emergencies, and downturns without raising taxes." |
| 2 | https://feaweb.org/action-center/voter-toolkit/ | Yes (curl, raw text confirmed) | Florida Education Association (own site) | undated, 2026-cycle page | article | argument | oppose | No — bare listing | "Amendment 1 OPPOSED BY FEA / Budget Stabilization Fund" — no rationale given for this specific amendment on the page (caution: the same page also carries an unrelated older flier titled "Vote NO on Amendment 1" about a *different*, prior-cycle partisan-school-board amendment also numbered "Amendment 1" — do not conflate; that flier's reasoning text is not about the Budget Stabilization Fund). |
| 3 | https://onyourballot.vote411.org/race-detail.do?id=71659260 | Yes (curl, raw text confirmed) | League of Women Voters (Vote411 — LWV's own voter-guide platform) | 2026 (live page) | document | argument | oppose | No — bare listing | "Opponents: Florida Education Association, LWV of Florida" printed on LWV's own Vote411 page, inside an otherwise neutral pro/con summary; no reasoning text accompanies the self-naming. Same pattern as the already-verified Amendment 2 LWV Vote411 PDF row. |
| 4 | https://flaflcio.org/category/press/ | Yes | Florida AFL-CIO (own site) | reviewed full category listing | — | — | — | — | No press release mentions Amendment 1, HJR 5019, Budget Stabilization Fund, or rainy day fund. Templin's opposition remains reporting-only (gap a unchanged). |
| 5 | https://flaflcio.org/category/legislative/ | Yes | Florida AFL-CIO (own site) | reviewed full category listing | — | — | — | — | Same result — no AM1/HJR 5019 post found on the union's own site. |
| 6 | https://www.flgov.com/eog/news/press | Yes | Executive Office of the Governor (own site) | September 2026 listing reviewed | — | — | — | — | No release on Amendment 1, Budget Stabilization Fund, or rainy day fund; September releases cover appointments, judicial nominations, a sales-tax holiday, etc. DeSantis's opposition remains sourced only to news coverage of his social-media post (gap b unchanged). |
| 7 | https://www.floridapolicy.org (site search) | Partial — post titles/summaries reviewed, no AM1-specific page found | Florida Policy Institute (own site) | n/a | — | — | — | — | FPI's site has budget-overview and Amendment 3 pieces but no Amendment 1 / Budget Stabilization Fund post located. |

### Groups checked, nothing found (own-words material on Amendment 1, either side)

- Florida Chamber of Commerce (flchamber.com has an Amendment 3 hub page; no Amendment 1 page or statement found)
- Associated Industries of Florida (AIF) — no AM1 statement in weekly legislative updates or site search
- Americans for Prosperity–Florida — no AM1-specific statement found
- Florida Retail Federation, NFIB Florida, Florida Realtors, Florida Home Builders Association — no AM1 statements found (Realtors' and NFIB's public activity found instead concerns Amendment 2/3, not AM1)
- James Madison Institute — confirmed (already verified 2026-09-24): guide describes AM1 mechanics, states no recommendation
- AFSCME Florida, SEIU Florida — no AM1-specific statement found
- Florida Center for Fiscal and Economic Policy — no AM1-specific material found
- Florida Association of Counties, Florida League of Cities — no AM1-specific position found (League of Cities' public advocacy located instead is about Amendment 3, not AM1)
- Florida Democratic Party (own site), Florida House Democratic Caucus, Florida Senate Democratic Caucus — no own-site statement on AM1 found; Driskell's opposition remains reporting-only (gap e unchanged)
- The Florida Channel — searched its 2025 legislative-session archive and video search; no hearing clip for HJR 5019 / House Budget Committee testimony (Templin's testimony) located (gap a unchanged)
- Newspaper editorial boards (Tampa Bay Times, Orlando Sentinel, Miami Herald, Sun Sentinel, Palm Beach Post) — no specific AM1 editorial text could be opened/verified; one search-engine summary claimed several boards "oppose" AM1 but supplied no article URL and could not be corroborated by opening any actual editorial — treated as unverified, not used

### Gate picture

Previously verified (2026-09-24, unchanged): tier 1 `official` — DoS/Senate/House bill pages (neutral); tier 2 `analysis` — Florida TaxWatch (support), James Madison Institute guide (neutral); tier 3 `reporting` — several neutral news explainers; tier 5 `commentary` — Amanda Informed Substack (oppose), palmbeachexaminer/Freedom Vanguard Substack (support); Sparker's Soapbox flagged as a stance/kind conflict, unresolved.

New from this widened pass: **tier 4 `argument` is no longer empty on either side.**
- Support: Republican Party of Florida's own press release (row 1) — closes prior gap (c).
- Oppose: Florida Education Association's own voter toolkit (row 2) and League of Women Voters of Florida's own Vote411 page (row 3) — both bare "opposed" listings with no stated reasoning, but both are the organization's own words about this specific amendment, matching the precedent already accepted for Amendment 2's FEA/LWV rows.

Updated tier-4 count: support = 1 (RPOF), oppose = 2 (FEA, LWV) — within the ≤2× symmetry rule. Combined with the pre-existing tier-2/tier-5 rows, both YES and NO now clear at least one non-neutral tier on top of tier-4. Still-open gaps: no primary-source statement was found from DeSantis, Rich Templin/Florida AFL-CIO, or Fentrice Driskell themselves (all three remain reporting-only), and no Florida Channel hearing-testimony video was located.

## Weekly re-check, 2026-10-09

Covers material published since 2026-09-26. Every row below was opened with `curl -sL -A 'Mozilla/5.0'` and its body text read. The 2026-10-05 run reported no change; it missed row 1 (published 2026-10-02).

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://www.chronicleonline.com/opinion/letters_to_editor/a-bigger-rainy-day-fund-makes-sense/article_0b78ca85-1655-582d-bf77-7a05b48d85d0.html | Yes (curl, body text confirmed) | Citrus County Chronicle, Letters to the Editor; signed George Wilson, Homosassa | 2026-10-02 | article | commentary | support | Yes (reserve against storms and economic shortfalls) | "Increasing the rainy day fund — the Budget Stabilization Fund — makes perfect sense." |
| 2 | https://floridapolitics.com/archives/823095-a1-jolly-floridagop-desantis/ | Yes (curl HTTP 200, body text confirmed) | Florida Politics / A.G. Gancarski | 2026-10-03 | article | reporting | neutral | n/a | Reports Democratic gubernatorial candidate David Jolly's support from a press availability: "I support raising that cap." |
| 3 | https://www.wptv.com/news/political/elections-local/amendments-1-2-lesser-known-florida-ballot-amendments-focus-on-state-reserves-farm-tax-breaks | Yes (curl, body text confirmed) | WPTV / Scott Sutton | 2026-10-08 | article (with embedded video) | reporting | neutral | n/a | Explainer covering AM1 and AM2; gives supporters' and opponents' views without naming any of them. |

Notes:
- Row 1 is a private citizen's letter, so it is filed as `commentary`, not `argument`. The founder should confirm how letters to the editor are filed.
- David Jolly's position (row 2) is known only through news coverage. No video of the press availability and no statement from his campaign was found, so it stays `reporting`/neutral.
- An Albritton quote ("makes Florida's balance sheet more durable") showed up only in a search-engine summary. No source page was found, so it is not opened and not a row.
- Checked, nothing new: flgov.com press releases through 2026-10-08 (no Amendment 1 release), flaflcio.org press listing (newest post 2026-06-16), Florida Policy Institute site search (Amendment 3 only), FEA and LWV Florida (lwvfl.org blocked by Cloudflare, so not opened). No newspaper editorial-board piece on either amendment was found.
- Amendment 2: no new organisation statement on either side. The florida.gop post "Republican Party of Florida Endorses Proposed Agricultural Tax Cut Amendment" is dated 2025-05-19 and doesn't name Amendment 2, so it is outside this re-check's window and not a row.

**Gate picture, AM1:** support adds one `commentary` row (row 1). Oppose still has no case with reasons in the opponent's own words, only the FEA and LWV bare listings.
**Gate picture, AM2:** unchanged from the 2026-09-26 state; no new rows.

## Weekly re-check, 2026-10-12

Covers material published since the 2026-10-09 re-check. Each URL below was fetched with `curl -sL -A 'Mozilla/5.0 ...'` and its body text read (the Villages-News URL redirected once, to its `http://` canonical form, which is the one read). One page is logged as blocked, not opened.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://www.villages-news.com/2026/10/08/what-is-the-budget-stabilization-fund-and-why-should-i-care/ | Yes (curl, HTTP 200 after one redirect, body text confirmed) | Villages-News.com, Letters to the Editor; signed Charlene Griffin, Village of Tamarind Grove | 2026-10-08 (`datePublished` 2026-10-08T15:00:41Z) | article | commentary | oppose | Yes (worried the amendment's "critical state need" withdrawal clause becomes a slush fund that leaves too little for a true emergency) | "that is why I've decided to vote 'no' on Amendment 1" |

Not opened / not usable as a row:
- https://www.yourobserver.com/news/2026/oct/07/observer-recommends-state-amendments/ — "Observer recommends: State Amendments 1 & 2," dated 2026-10-07, would be a newspaper's own editorial-board recommendation on both AM1 and AM2 if it opened. Blocked by a Cloudflare JS challenge on every attempt: WebFetch (HTTP 403), `curl` with two different desktop user-agent strings, and a headless-Chromium fetch (Playwright, `/opt/pw-browsers`) that waited 15+ seconds for the challenge to clear. The page title never left "Just a moment..." in the browser attempt. Per the rules, a search-engine snippet describing its recommendation does not count as a read, so it is not filed as a row. Worth another try next week in case the bot wall relaxes.

Checked, nothing new:
- flgov.com press releases through 2026-10-11 (hurricane response, appointments, an I-95 interchange opening — nothing on Amendment 1 or 2)
- flaflcio.org press and legislative-post listings (still nothing newer than 2026-06-16; no AM1 statement in Rich Templin's or the union's own words)
- lwvfl.org / Vote411 PDF (fetched directly this time, not blocked — still only names LWV as an opponent inside a neutral synopsis, no reasoning text on either amendment)
- flgov.com's own site has no Amendment 1 or 2 release; DeSantis's opposition to AM1 remains sourced only to news coverage of his social-media post
- florida.gop press releases (no new AM1 or AM2 post beyond the already-filed 2026-09-14 endorsement and the out-of-window 2025-05-19 agricultural post)
- Florida Policy Institute site search (still only Amendment 3 material)
- Florida Farm Bureau, Florida Chamber of Commerce, Florida Realtors, pcfb.org (Polk County Farm Bureau) — no 2026-cycle Amendment 2 statement found beyond the Farm Bureau's already-filed `yeson2/` page
- Newspaper editorial boards (Miami Herald, Sun-Sentinel, Orlando Sentinel, Palm Beach Post) — no AM1 or AM2 editorial located and opened; one editorial (Your Observer, above) was found but could not be opened
- No new YouTube video or ad-campaign page was found for either amendment this week

**Gate picture, AM1:** oppose adds one `commentary` row with stated reasons (row 1 above), balancing the 2026-10-09 pass's one `commentary` support row. Tier 4 `argument` is unchanged: support = 1 (RPOF), oppose = 2 (FEA, LWV, both bare listings). No primary-source statement was found this week from DeSantis, Rich Templin/Florida AFL-CIO, or Fentrice Driskell in their own words.
**Gate picture, AM2:** unchanged; no new rows found on either side this week.

## AM1 sided rows re-opened for 0059, 2026-10-14

Founder, 2026-10-14: seed the row above with every other verified AM1 sided row, and keep AM1 listed. `supabase/migrations/0059_am1_verified_resources.sql` seeds 8 rows: support 4 (RPOF release, TaxWatch guide, Citrus County Chronicle letter, Palm Beach Examiner) and oppose 4 (FEA toolkit, LWV VOTE411 page, Villages-News letter, Amanda Informed). Each URL was re-opened with `curl -sIL` and a GET of the body, and its title, date and quoted text were read again. All 8 loaded (HTTP 200; VOTE411 answers HEAD with 405 and GET with 200).

- Palm Beach Examiner's own `<title>`, og:title and `<h1>` read "Stop Paying Rent to the State How Florida Amendments 1, 2, and 3 Cut Your Taxes", with no colon. 0059 uses that. 0040's AM2 row for the same post has a colon.
- FEA's toolkit now also lists Amendment 3 as "OPPOSED BY FEA". That is outside this pass and is not a row.
- Your Observer, "Observer recommends: State Amendments 1 & 2" (2026-10-07, byline Matt Walsh), opened for the first time. It ends its Amendment 1 section with "We recommend: Vote no on Amendment 1". It is **not seeded**: it was never a verified row, and its kind (editorial `argument` or columnist `commentary`) needs a founder call. Adding it would make AM1 4 support / 5 oppose, which still passes the gate.
- The 2026-10-09 re-check's two neutral `reporting` rows (row 2, Florida Politics / A.G. Gancarski on David Jolly, 2026-10-03; row 3, WPTV / Scott Sutton's AM1-AM2 explainer, 2026-10-08) are verified but in neither 0041 nor 0059, so anon's 10 neutral rows do not include them. 0059 seeds sided rows only; they are owed to a later neutral-rows migration.

## Rows re-opened for 0060 (AM1 publish), 2026-10-14

Founder decisions, 2026-10-14: publish AM1 before the content freeze, add the Your Observer piece to AM1 as oppose `commentary`, add the 2026-10-09 re-check's two neutral `reporting` rows, and add FEA's toolkit to AM3 as oppose `argument` if AM3's gate stays balanced. `supabase/migrations/0060_am1_publish.sql` holds the AM1 rows and the publish. Each URL was opened again on 2026-10-14 with `curl -sIL` for the status chain and a GET of the body; the title, date, author and quoted text below were read off the page.

| # | URL | Loads | Publisher / author | Date | kind | stance | Title (verbatim) | Evidence | In 0060? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://www.yourobserver.com/news/2026/oct/07/observer-recommends-state-amendments/ | Yes (HTTP 200; the 2026-10-12 Cloudflare wall is gone) | Your Observer, opinion page; Matt Walsh, "the CEO and founder of Observer Media Group" | 2026-10-07 (`article:published_time` 2026-10-07T05:00:00-04:00) | commentary (founder) | oppose | Observer recommends: State Amendments 1 & 2 | "We recommend: Vote no on Amendment 1" | Yes, AM1 |
| 2 | https://floridapolitics.com/archives/823095-a1-jolly-floridagop-desantis/ | Yes (HTTP 200 with a plain `Mozilla/5.0` user agent; a full desktop-Chrome user agent gets Cloudflare's 403 "Update Browser Required") | Florida Politics / A.G. Gancarski | 2026-10-03 (JSON-LD `datePublished`) | reporting | neutral | Amendment 1 scrambles traditional partisan lines, pitting David Jolly and the Florida GOP against Ron DeSantis | Quotes Jolly ("I support raising that cap."), RPOF chair Evan Power for and Gov. DeSantis against | Yes, AM1 |
| 3 | https://www.wptv.com/news/political/elections-local/amendments-1-2-lesser-known-florida-ballot-amendments-focus-on-state-reserves-farm-tax-breaks | Yes (HTTP 200) | WPTV / Scott Sutton | 2026-10-08 (JSON-LD `datePublished`) | reporting | neutral | Amendments 1 & 2: Lesser-known Florida ballot amendments focus on state reserves, farm tax breaks | "Opponents, however, argue that setting aside additional money in reserves could limit the state's ability to address immediate needs" | Yes, AM1 |
| 4 | https://feaweb.org/action-center/voter-toolkit/ | Yes (HTTP 200) | Florida Education Association (own site) | undated | argument | oppose | Constitutional Amendments | "Amendment 3 / OPPOSED BY FEA / Save Our Homes From Excessive Property Taxes" | **No**, see below |

Notes:
- Row 1's title is the page's `<h1>`. Its `<title>` adds "Opinion: " before and " | Your Observer" after.
- Row 3's title is the page's `<h1>`, og:title and JSON-LD headline. Its `<title>` tag is a different line ("Amendments 1 & 2: What to know about these lesser-known ballot measures"), the caption of the embedded video.
- Row 1 also states an Amendment 2 recommendation: its Amendment 2 section ends "We recommend: Vote yes on Amendment 2". **Not seeded.** Decision 2 covers AM1 only, so an AM2 row needs the founder.
- Row 4 still lists AM3 as opposed by FEA, but **it is not seeded.** AM3 is published with 2 support and 4 oppose rows (read live 2026-10-14). A fifth oppose row makes it 2 vs 5, and 5 > 2 × 2, so `measure_sides_balanced('FL-AM3-general')` turns false. Tried in an embedded-Postgres replay of every migration, the insert is refused at commit ("measure FL-AM3-general is published: both sides must be present and the larger at most twice the smaller"). The founder's condition fails, so the row waits for the founder's call.
- Possible pipeline gap on AM3, for the founder, **not acted on**: four pages already verified for AM1 or AM2 also state an AM3 position. The RPOF release urges "YES on Amendment 3". Palm Beach Examiner says "voting YES on all three amendments". TaxWatch's guide says it "Recommends a 'No' Vote on Amendment 3". Amanda Informed says "That is why I am voting no on Amendment 3". None is an AM3 row today; 0038 excluded the RPOF and Palm Beach Examiner AM3 material as unopened at the time. With all four plus FEA, AM3 would be 4 support / 7 oppose (7 ≤ 8, passes). This needs the source check in `news-fairness.md` §2 and the founder's yes before any row is written (AGENTS.md, Neutrality).

**Gate picture after 0060, AM1:** support 4, oppose 5, neutral 12; 5 ≤ 2 × 4, passes. Status `published` once applied.
**Gate picture, AM3:** unchanged at support 2, oppose 4, neutral 9; 4 ≤ 2 × 2, passes at the boundary.

## Rows for 0061 (AM3 and AM2), 2026-10-14

Founder decision, 2026-10-14 ("add for both"), on the two questions the 0060 section left open: add FEA's AM3 listing together with the four already-verified pages that state an AM3 position, and add Your Observer's AM2 recommendation. `supabase/migrations/0061_am3_am2_more_sides.sql` holds them. Each URL was opened on 2026-10-14 (`curl -sIL` for the status chain, a GET of the body) by one reader, then re-fetched by a second reader trying to refute the title, date, author and quote; none was refuted. Every page was already a row for another amendment.

| # | Measure | URL | Loads | Publisher / author | Date | kind | stance | Title (verbatim) | Evidence | In 0061? |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | AM3 | https://florida.gop/florida-gop-officially-endorses-amendments-1-and-3/ | Yes (HTTP 200) | Republican Party of Florida, own release | 2026-09-14 (`article:published_time`) | argument | support | Florida GOP Officially Endorses Amendments 1 and 3 | "The Florida GOP urges Floridians to vote YES on Amendment 1, YES on Amendment 2, and YES on Amendment 3." | Yes |
| 2 | AM3 | https://palmbeachexaminer.substack.com/p/stop-paying-rent-to-the-state-how | Yes (HTTP 200) | Palm Beach Examiner (Substack; wordmark "Karl Dickey’s Freedom Vanguard") / Karl Dickey | 2026-08-07 (JSON-LD) | commentary | support | Stop Paying Rent to the State How Florida Amendments 1, 2, and 3 Cut Your Taxes | "I can tell you that I will be voting YES on all three amendments this coming November." | Yes |
| 3 | AM3 | https://feaweb.org/action-center/voter-toolkit/ | Yes (HTTP 200) | Florida Education Association, own site | undated | argument | oppose | Constitutional Amendments | "Amendment 3 / OPPOSED BY FEA / Save Our Homes From Excessive Property Taxes", linking the Division of Elections page for the 2026 AM3 (seqnum 110) | Yes |
| 4 | AM3 | https://floridataxwatch.org/the-florida-taxpayers-guide-for-the-2026-constitutional-amendments/ | Yes (HTTP 200) | Florida TaxWatch (author box: Kurt Wenner) | 2026-09-17 (`itemprop="datePublished"`) | analysis | oppose | The Florida Taxpayer's Guide for the 2026 Constitutional Amendments | "Florida TaxWatch Recommends a “No” Vote on Amendment 3." | Yes |
| 5 | AM3 | https://amandainformed.substack.com/p/three-amendments-three-reasons-to | Yes (HTTP 200) | Amanda Informed (Substack, pen name) | 2026-09-23 (JSON-LD) | commentary | oppose | Three Amendments, Three Reasons to Vote No | "That is why I am voting no on Amendment 3." | Yes |
| 6 | AM2 | https://www.yourobserver.com/news/2026/oct/07/observer-recommends-state-amendments/ | Yes (HTTP 200) | Your Observer, opinion page / Matt Walsh, CEO and founder of Observer Media Group | 2026-10-07 (`article:published_time`) | commentary | support | Observer recommends: State Amendments 1 & 2 | "We recommend: Vote yes on Amendment 2" (a no-break space follows the colon) | Yes |

Notes:
- Row 2 settles the Palm Beach Examiner title: `<h1>`, og:title, JSON-LD headline and `<title>` all read it with no colon, and "Stop Paying Rent to the State:" does not occur on the page. 0040's AM2 row had a colon; 0061 corrects it. The post predates the court-ordered ballot-title rewrite and calls AM3 "SAVE OUR HOMES FROM EXCESSIVE PROPERTY TAXES"; the $150,000 / $250,000 figures and HJR 1 make it the 2026 AM3.
- Row 3's `<h1>` is "Voter Toolkit"; "Constitutional Amendments" is the `<h2>` over the 2026 list, the title its AM1 and AM2 rows already use. The page also carries a hidden 2024 block ("Vote NO on Amendment 1", partisan school boards). It is not the 2026 AM1 and must never be quoted for it.
- Row 4's title keeps the straight apostrophe its AM1 and AM2 rows use; the page sets a curly one. The guide gives both sides, an analysis and a conclusion before the recommendation, so `analysis` (F5), as for AM1 and AM2. The same page recommends Yes on AM1 and AM2.
- Row 6's Amendment 2 section concedes costs ("Selected tax exemptions for one group over another distorts fairness.") before recommending Yes. The page says recommendations on every amendment "will appear in the Oct. 17 editions", so a later consolidated piece may follow.

**Sweep of every stored page for positions not yet recorded (the equal-search-effort step, AGENTS.md).** Every sided page stored for AM1, AM2 or AM3 was opened again on 2026-10-14 and read for an explicit position on another amendment. Found, **not in 0061** (founder's call):
- LWV of Florida's Vote411 synopsis PDF (already an AM2 row) lists "League of Women Voters of Florida" among AM3's opponents (page 5). It also lists LWV among AM1's opponents, which duplicates LWV's existing AM1 row.
- The RPOF release (row 1) also urges "YES on Amendment 2"; its body says the party "endorsed Amendment 2 in May of last year". Like FEA's and LWV's listings, it is a bare statement of position.
- Your Observer published a separate AM3 editorial on 2026-10-14, "Amendment 3: It's wrong" (Matt Walsh), ending "We recommend: Vote no on Amendment 3".
- Unopened leads: two Tampa Bay Times columns on AM3 (one "Why I’m voting yes on Florida’s Amendment 3", one "Why I’m voting no on Florida Amendment 3"), a dedicated Palm Beach Examiner AM3 post, and a Palm Beach Post AM2 piece linked from the Farm Bureau page.

No other stored page states a position on an amendment it is not already a row for (VOTE411's AM1 page, the Villages-News and Chronicle letters, Farm Bureau, the Tampa Bay Times AM2 column, FDACS, Vote Yes on 3, Florida Realtors, the Sheriffs Association short, League of Cities, 1000 Friends, Political Cortadito). Political Cortadito is behind a Cloudflare challenge and was read only through a summarising fetch, so no text from it is quoted. Rep. Eskamani's House Journal vote explanation (an AM2 oppose row) was **not** re-read: flhouse.gov blocks scripted fetches, and it explains a single House vote on the AM2 resolution.

The leads were opened the same day and re-checked by a second reader; none was refuted. Tampa Bay Times, 2026-10-14: "Why I’m voting yes on Florida’s Amendment 3" by Dariel Fernandez, Miami-Dade tax collector (reprinted from the Miami Herald), and "Why I’m voting no on Florida Amendment 3" by Michael W. Davey, former mayor of Key Biscayne. Palm Beach Examiner, 2026-09-20: "Vote Yes on Florida Amendment 3 for Property Tax Relief" (Karl Dickey, only about AM3). Your Observer's AM3 editorial is part one of two; part two was not yet published. The Palm Beach Post AM2 piece could not be read (PressReader 404, palmbeachpost.com 402); its Naples Daily News copy is by Wilton Simpson and Jeb S. Smith, whose organisations already have AM2 rows.

**Gate picture after 0061.** AM3: support 4, oppose 7, neutral 9; 7 ≤ 2 × 4, passes. AM2: support 6, oppose 4, neutral 9; 6 ≤ 2 × 4, passes. AM1 unchanged at 4 / 5 / 12. One find at a time from there: LWV's AM3 listing, 4 / 8 (passes); Your Observer's AM3 editorial, 4 / 8 (passes); both, 4 / 9 (fails, 9 > 8); the Tampa Bay Times pair, 5 / 8 (passes); every AM3 find together, 5 / 10 (passes at the limit); RPOF's AM2 yes, 7 / 4 (passes). The choices are in `am3-am2-more-sides-decisions-2026-10-14.html`.

## Weekly re-check, 2026-10-19

Covers material not previously catalogued in this document. Every URL below was
opened with `curl -sL -A 'Mozilla/5.0 ...'` and its body text read directly
(not just a WebFetch summary); two were also cross-checked with WebFetch. One
URL could not be opened at all and is excluded. This pass found three county-
or chapter-level organisations' own pages taking a position on AM1 and/or AM2
— the first of either kind found below the state level. All three pages also
address AM3 and/or other 2026 measures; only the AM1/AM2 material is reported
here, per scope. Note on dating: the Palm Beach County Democratic Party page
is dated 2026-10-07, before the last entries filed in this document
(2026-10-12 and 2026-10-14) — it was missed by earlier passes, which did not
search county party or county labor-council sites; it is reported now as a
pipeline-gap fix, not because it is newly published.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://pbcdemocraticparty.org/no-on-1-2-3-yes-on-our-schools-parks-and-libraries/ | Yes (curl HTTP 200, body text confirmed; `article:published_time` metadata read directly) | Palm Beach County Democratic Party (own site) | 2026-10-07 | article | argument | oppose | Yes | "it writes budget policy into the Constitution, where it's hard to fix" (AM1) |
| 2 | https://pbcdemocraticparty.org/no-on-1-2-3-yes-on-our-schools-parks-and-libraries/ | Yes (same page as row 1) | Palm Beach County Democratic Party (own site) | 2026-10-07 | article | argument | oppose | Yes | "paid for by local governments, which means cuts to local services" (AM2) |
| 3 | https://hillsboroughcountydemocrats.org/vote | Yes (curl HTTP 200, body text confirmed) | Hillsborough County Democratic Party (own site) | undated (live page footer reads "©2025"; content references the Nov. 3, 2026 ballot and tax years beginning 2027) | article | argument | oppose | Yes | "It's written to help the biggest operators most." (AM2) |
| 4 | https://unionhall.aflcio.org/browardcounty/2026-broward-afl-cio-endorsements | Yes (curl HTTP 200, body text confirmed) | Broward County AFL-CIO (own site) | undated (footer "© 2026") | article | argument | oppose | No — bare listing | "Ammendment 1 ... OPPOSE" [sic] — no rationale given on the page |
| 5 | https://unionhall.aflcio.org/browardcounty/2026-broward-afl-cio-endorsements | Yes (same page as row 4) | Broward County AFL-CIO (own site) | undated (footer "© 2026") | article | argument | oppose | No — bare listing | "Ammendment 2 ... OPPOSE" [sic] — no rationale given on the page |

Notes:
- Row 3 (Hillsborough County Democratic Party): the same page takes "No
  Recommendation" on AM1 and gives a neutral summary of its provisions — not
  a row, consistent with the rule that only a stated for/against case counts.
- Rows 4–5 (Broward County AFL-CIO) match the bare-listing pattern already
  accepted for FEA's and LWV Florida's AM1/AM2 rows (no reasoning text, just
  a named organisation's own stated position).
- Not opened / excluded: **Miami-Dade Democratic Party**,
  `https://www.miamidadedems.org/official-2026-endorsements` — blocked
  (HTTP 403) on every attempt (WebFetch, curl with two different user
  agents, and a Wayback Machine lookup). A third-party article (WLRN,
  2026-10-15) reports this page also recommends NO on AM1, with a link to
  the page but no quoted reasoning, but per the rules a secondhand report of
  an unopened primary page is not a verified row.
- Checked, nothing new found: Florida AFL-CIO (state level, `flaflcio.org` —
  no new post), Gov. DeSantis / flgov.com press list (no AM1 or AM2 release),
  Rep. Driskell (no AM1-specific statement located; her public comments this
  period concern Amendment 3), Florida Policy Institute site search (no AM1
  or AM2 page), Florida Democratic Party state site (`floridadems.org` — its
  own amendment posts found were all from the 2024 cycle), Orange County
  Democratic Party, newspaper editorial boards (Palm Beach Post, South
  Florida Sun-Sentinel, Orlando Sentinel, Miami Herald, Tampa Bay Times — no
  2026 AM1/AM2 editorial located), Florida Farm Bureau, Florida Realtors,
  Florida Chamber of Commerce (no new AM2 statement beyond what is already
  filed).
- David Jolly's support for AM1 remains known only through news coverage
  (floridapolitics.com, via the WLRN/WGCU 2026-10-15 explainer); no campaign
  statement or own-site page was found, so it stays `reporting`/neutral.

**Gate picture, AM1:** if rows 1 and 4 above were added to the currently
published counts (support 4, oppose 5 per the 0060 gate), oppose would rise
to 7; 7 < 2 × 4 = 8 passes below the boundary, with one oppose-row headroom.
**Gate picture, AM2:** correction (2026-10-22) — AM2 is already `published`
via `0040_measure_resources_am2.sql`, not `listed` as this section first
said; `/measures/FL-AM2-general` appears as a live published page in
`a11y-perf-2026-10-04.md`, confirming this independently of the migration
file. The published baseline is support 5, oppose 4. If rows 2, 3, and 5
above were added, oppose would rise to 7; 7 ≤ 2 × 5 = 10 still passes. This
PR still applies no migration and changes no live row — any seeding is a
founder decision, as with every prior row in this document.

### Correction, 2026-10-22

A PR review (`JasonJosephIT`, review 5607913257) flagged the AM2
publication-status error above, which checks out against `0040` and the
a11y doc and is fixed in place. The same review also asserted that
`https://www.miamidadedems.org/official-2026-endorsements` "now opens" and
opposes AM1 and AM2 with no reasons given, and asked that this be appended
as a dated verification. Re-checked just now (curl with two user agents,
and WebFetch, independently of the review): the page still returns
**HTTP 403** for every attempt from this session. Per this document's own
rule, an unopened page is not a verified row regardless of what a review
comment reports, so Miami-Dade Democratic Party stays excluded, unchanged
from the note above. If the founder has in fact opened this page from a
browser session that gets past its bot wall, say so with the page's own
text or a screenshot and it can be added next pass.


The blocked result in the preceding correction is specific to that session.
In this founder-authorized publication session, the same primary URL returned
HTTP 200 with a plain Mozilla/5.0 user agent; the response body was read, not
inferred from the PR review. Its amendment recommendations explicitly read
AM1 No / No / Non (#251) and AM2 No / No / Non (#253). The page title is
"Official 2026 Endorsements by the Miami-Dade Democratic Party" and its h1 is
"2026 Official Endorsements". Separate fetch environments can receive
different bot-wall results; the successful direct read is the basis below.

## Founder-authorized publication, 2026-10-21

The founder requested the reviewed resources live, preserving the direction to
keep AM1 below the boundary unless further qualifying support-side sources are
verified. All four pages were re-opened on October 21 (HTTP 200). The earlier
Miami-Dade blocked-fetch result above is historical: its own endorsement page
now opens and states opposition to both AM1 and AM2, without reasons. Both are
verified argument/oppose candidates under the FEA/LWV bare-endorsement precedent.
Miami-Dade AM1 remains held from seeding by the founder, not disqualified or
removed from the research record.

The original five rows plus Miami-Dade AM2 were applied as an explicit
founder-authorized content-freeze exception, documented in
`corrections/2026-10-21-amendment-resource-publication.md`, with the exact
transaction in the paired `.sql` file. Existing rows and publication statuses
were unchanged. The exception does not alter the standing freeze policy.

Live anon readback after commit (2026-10-22 00:52 UTC / October 21 EDT):
AM1 published, **4 support / 7 oppose / 12 neutral**; AM2 published,
**5 support / 8 oppose / 9 neutral**. All six new resources are publicly readable.
AM1 remains below the 4 / 8 boundary; Miami-Dade AM1 is absent, as directed.

Public-page postflight: invalidated the production measure cache tags, then
confirmed both pages return HTTP 200/cache HIT and include all six new links.
The held Miami-Dade AM1 link is absent.

## Weekly re-check, 2026-10-26

Covers material published or found since the 2026-10-14 entries above. Every row below was fetched directly (`curl -sL -A 'Mozilla/5.0 ...'`) and its full body text read; two blocked pages are logged as not opened, not as rows. This pass widened the search to county-level Democratic party committees, a category not checked in any prior session.

| # | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | https://pbcdemocraticparty.org/no-on-1-2-3-yes-on-our-schools-parks-and-libraries/ | Yes (curl, HTTP 200, full body read) | Palm Beach County Democratic Party (own site), signed "Communications Committee Chair" | 2026-10-07 (page byline, 8:26 am) | article | argument | oppose | Yes — cites the $750M/yr annual transfer and locking budget policy into the Constitution | "would tie up about $16.4 billion over roughly 22 years" that could fund schools, health care and housing now |
| 2 | https://pbcdemocraticparty.org/no-on-1-2-3-yes-on-our-schools-parks-and-libraries/ | Yes (same page, same fetch) | Palm Beach County Democratic Party (own site), signed "Communications Committee Chair" | 2026-10-07 | article | argument | oppose | Yes — cites the ~$31M/yr cost to local governments | "It's a break worth about $31 million a year, paid for by local governments" |
| 3 | https://hillsboroughcountydemocrats.org/vote | Yes (curl, HTTP 200, full body read) | Hillsborough County Democratic Party (own site), "Make A Plan to Vote" page | undated (no byline date on the page; a cited news link elsewhere on the page is dated 2026-06-14, but that is not this page's own date) | article | argument | oppose | Yes — cites the Revenue Estimating Conference's ≈$28.7M/yr local-government loss and "no dollar cap" favoring the largest operators | "It drains local budgets with no guardrails." |

Row 1 and row 2 are the same page's Amendment 1 and Amendment 2 sections respectively, filed as two rows because each is a separate `measure_resource` (different `measure_id`, same `source_id`). The same page's Amendment 3 section is out of this routine's scope and not filed.

The Hillsborough County Democratic Party page's Amendment 1 section is headed "No Recommendation" and states no position — it is informational only (describes the mechanism and "the balance between fiscal conservatism" versus "the flexibility to fund annual spending priorities") and is not filed as a row for either stance.

### Not opened

- https://www.miamidadedems.org/official-2026-endorsements — cited by a WLRN article (2026-10-15) as the Miami-Dade Democratic Party's source for opposing Amendment 1. Blocked by a Cloudflare JS challenge on every attempt: `curl` with a desktop user-agent (HTTP 403, `cf-mitigated: challenge`), and the Wayback Machine's closest snapshot (2026-10-16) could not be fetched either (blocked by egress policy / "unable to fetch from web.archive.org"). Per the rules, not opened, not a row. Worth another try next week.

### Groups checked, nothing found (this pass)

- Broward, Orange County, and Pinellas County Democratic parties — no 2026 Amendment 1 or Amendment 2 position located; only stale 2024-cycle material (a different, same-numbered Amendment 1/2) surfaced in search.
- florida.gop press releases through 2026-10-19 — none mention Amendment 1 or Amendment 2 (one Oct 19 release is unrelated campaign material; the only AM1/AM2 release remains the 2026-09-14 endorsement already filed).
- flgov.com press releases through 2026-10-21 — none on Amendment 1 or Amendment 2 (hurricane response, appointments, and one Oct 21 release on Amendment 3 only).
- Florida TaxWatch — no new October statement on Amendment 1 or Amendment 2 found (its only new material concerns Amendment 3).
- Florida Policy Institute site — still only Amendment 3 material.
- lwvfl.org / Vote411 — re-checked, unchanged: still a bare "opposed" listing with no reasoning text for either amendment.

### Caution, re-confirmed

- feaweb.org's voter toolkit still carries an unrelated, older "Vote NO on Amendment 1" flier about the 2024 partisan-school-board amendment (also numbered "Amendment 1"). This is the same conflation flagged on 2026-09-26 — it is not new reasoning about the Budget Stabilization Fund, and is not filed as a row.

### Gate picture

**AM1** (published, 0060: support 4, oppose 5): this pass adds one new `argument`/oppose row (Palm Beach County Democratic Party) with stated reasons. Oppose would become 6 against support 4; 6 ≤ 2 × 4 holds. No DeSantis, Rich Templin/Florida AFL-CIO, or Fentrice Driskell statement in their own words was found this pass — all three remain reporting-only.

**AM2** (published, 0040: support 5, oppose 4): this pass adds two new `argument`/oppose rows with stated reasons (Palm Beach County and Hillsborough County Democratic parties). Oppose would become 6 against support 5; 6 ≤ 2 × 5 holds. No new YES-side organisation's own case was found this pass.

## Weekly re-check, 2026-11-02

Covers both amendments. Every URL below was fetched with `curl -sL -A 'Mozilla/5.0 ...'` (WebFetch first, where WebFetch could load it) and its body text read. Two newspaper editorial-board pages were found this pass that neither the 2026-09-26 nor the 2026-10-12 search located — both checks explicitly looked for Orlando Sentinel and Sun Sentinel material on AM1/AM2 and reported none found. Their publish dates (2026-09-30 and 2026-10-03) are earlier than the 2026-10-12 cutoff, so they are gap-fills of a prior miss, the same way the 2026-10-09 pass's row 1 and the 2026-10-14 Your Observer row were — not material that appeared this week.

| # | Amendment | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence (≤15 words) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | AM1 | https://www.sun-sentinel.com/2026/10/03/list-of-sun-sentinel-endorsements-editorial/ | Yes (curl, HTTP 200) | South Florida Sun Sentinel Editorial Board (own site) | Published 2026-10-03; updated 2026-10-30 | article | argument | oppose | No — bare listing, same pattern as the already-filed FEA/LWV rows | "Amendment 1, Budget Stabilization Fund: No" |
| 2 | AM2 | https://www.sun-sentinel.com/2026/10/03/list-of-sun-sentinel-endorsements-editorial/ | Yes (curl, HTTP 200) | South Florida Sun Sentinel Editorial Board (own site) | Published 2026-10-03; updated 2026-10-30 | article | argument | oppose | No — bare listing | "Amendment 2, Agricultural Land Tax Exemption: No" |
| 3 | AM1 | https://www.orlandosentinel.com/2026/09/30/endorsement-vote-no-on-amendments-1-and-2/ | Partial — curl HTTP 200, but body paywalled past the lede (headline and opening sentence confirmed) | Orlando Sentinel Editorial Board (own site) | 2026-09-30 | article | argument | oppose | Implied, not confirmed in full — the visible lede frames both amendments as inconsistent/hypocritical, but the stated reasons are paywalled | "If you want to know what hypocrisy in action looks like" (headline: "Endorsement: Vote 'no' on Amendments 1 and 2") |
| 4 | AM2 | https://www.orlandosentinel.com/2026/09/30/endorsement-vote-no-on-amendments-1-and-2/ | Partial — same as row 3 | Orlando Sentinel Editorial Board (own site) | 2026-09-30 | article | argument | oppose | Implied, not confirmed in full — see row 3 | Same piece; headline names both amendments, full reasoning paywalled |

Not opened / not usable as a row:
- https://www.miamiherald.com/opinion/election-recommendations/article317353696.html — Miami Herald Editorial Board's 2026 recommendations page, reported (via a WLRN 2026-10-23 voter guide and a 2026-10-21 Coral Springs roundup) to list "No" on Amendments 1, 2 and 3. WebFetch and a `curl` with a desktop user agent both failed to load miamiherald.com at all. Not opened, not a row — the Herald's own words were never read, only secondary reporting of them.
- https://www.palmbeachpost.com/story/opinion/endorsements/2026/10/06/palm-beach-post-editorial-board-endorsements-for-the-nov-3-election/92119677007/ — Palm Beach Post Editorial Board's 2026 endorsements page (dated 2026-10-06, found via a WLRN link). `curl` returned HTTP 402 ("Access Restricted"). Not opened; WLRN's own page confirms the Post's section lists candidate races but doesn't show an Amendment 1/2 position either way.
- TCPalm — no 2026 Amendment 1 or 2 editorial located in search; only its 2024 (different amendments) recommendations surfaced.

## Groups and searches checked, nothing new found (2026-11-02)

- Florida AFL-CIO (flaflcio.org `/category/press/` and `/category/legislative/`, re-fetched) — still no post mentioning Amendment 1, Budget Stabilization Fund, or rainy day fund. Templin's opposition remains known only through reporting of his committee testimony.
- Gov. DeSantis's own channels — no primary flgov.com release or social post text located; his continued opposition is known only through a 2026-10-21 Florida Phoenix/States Newsroom report of remarks at a Miami-Dade Sheriff's Office event (for Amendment 3) where he said he "would encourage" a no vote on Amendment 1. Reporting only, not opened as his own words.
- Fentrice Driskell, Florida Policy Institute — no 2026-cycle AM1 statement found in their own words; Florida Policy Institute's site still carries only Amendment 3 material.
- Florida Cattlemen's Association, Florida Citrus Mutual — no AM2 statement, support or oppose, found.
- Vote Yes/Vote No campaign-committee sites for Amendment 1 (e.g. a `voteyeson1`-style domain) — none found; unlike Amendment 3's `voteyeson3.com`, no dedicated committee site for Amendment 1 turned up in search.
- Letters to the editor specifically about Amendment 2 (searched Tampa Bay Times, Villages-News, Citrus County Chronicle) — none found this pass, beyond the already-filed Amendment 1 letters.
- Newspaper conflation check: confirmed every row above is about the Nov. 3, 2026 general-election Amendment 1 (HJR 5019, Budget Stabilization Fund) and Amendment 2 (CS/HJR 1215, agricultural tangible personal property), not the 2024 hunting/fishing Amendment 2 or the 2026F special-session homestead measure.

## Gate picture, 2026-11-02

**AM1:** Published gate (after 0060) is support 4, oppose 5, neutral 12 (5 ≤ 2×4, passes). Adding the two new oppose rows above (Sun Sentinel, Orlando Sentinel) would make it support 4, oppose 7 — 7 ≤ 2×4 = 8, still passes, but closer to the cap than before. Tier-4 `argument` on oppose would then hold four rows (FEA, LWV, Sun Sentinel, Orlando Sentinel), three of them bare or partial listings with no confirmed reasoning text; DeSantis, Rich Templin/Florida AFL-CIO and Fentrice Driskell remain reporting-only in their own words.

**AM2:** Published gate (0040) is support 5, oppose 4 (4 ≤ 2×5, passes). Adding the same two new oppose rows would make it oppose 6 — 6 ≤ 2×5 = 10, comfortably passes. No new support-side row was found for AM2 this pass.

## Weekly re-check, 2026-12-14

Covers material not previously catalogued in this document, searched since the
2026-11-02 entries above. Both Amendment 1 and Amendment 2 were decided at the
Nov. 3, 2026 general election — news coverage (not opened as a row; context
only) reports both fell short of the 60% threshold and failed. This pass
still searched for new primary-source statements, since a measure's own
case can be published, or found for the first time, after the vote.

Every URL below was opened directly: `curl -sL -A 'Mozilla/5.0 ...'` for
x.com (WebFetch returns HTTP 403 on x.com), WebFetch elsewhere. Two pages
that looked like fresh Amendment 2 finds turned out, on direct reads, to be
about the **2020** minimum-wage Amendment 2, not the 2026 agricultural
tangible personal property measure — logged under "Conflation checks,"
not as rows.

| # | Amendment | URL | Loads | Publisher / author | Date | Format | kind | stance | Gives reasons? | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | AM1 | https://x.com/RonDeSantis/status/2117784328721531189 | Yes — curl HTTP 200; x.com serves the post's text server-side in the `og:description`/`description` meta tags (WebFetch gets HTTP 403 on x.com directly) | Gov. Ron DeSantis, own X account | 2026-11-04 | social post | argument | oppose | No — a reaction to the amendment's defeat, not a restated rationale | "Amendment 1 — a testament to our failed former speaker of the House — is deservedly going down in flames. Good riddance." |
| 2 | AM1 | https://x.com/RonDeSantis/status/2099636846099661272 | Yes — curl HTTP 200, same method | Gov. Ron DeSantis, own X account | 2026-09-14 | social post | argument | oppose | Yes — the reserve is already "maxed out" and surplus should fund tax relief instead | "This is a foolish constitutional amendment proposal. We already have a maxed out rainy day fund and have run the largest surpluses in state history." |

Notes:
- Row 1 is new material: published 2026-11-04, after the 2026-11-02 cutoff of the prior entry in this document.
- Row 2 is a **pipeline-gap fix**, not newly published material. Every prior pass (2026-09-24, 2026-09-26, 2026-10-09, 2026-10-12, 2026-10-14, 2026-11-02) searched for a primary DeSantis statement on Amendment 1 and recorded it as **gap (b): not located** — his opposition was known only through news coverage of a September 2026 social-media post, with "No primary flgov.com, official YouTube, or Florida Channel URL found." This pass located and directly opened the X post itself. Gap (b) is closed: DeSantis's own words on Amendment 1 are now a verified row, not reporting-only.
- Both rows are the same person, same platform, two separate dated posts with different text — filed as two rows, not merged, so the founder can decide whether to seed one or both.
- WebFetch could not load either x.com URL (HTTP 403 both times); `curl -sL -A 'Mozilla/5.0 ...'` loaded both directly from x.com itself (HTTP 200), and the quoted text above is from that direct load's own `og:description` meta tag, not from a news article's embed or summary.

### Conflation checks (not rows)

- https://frla.org/news-release/florida-farms-retailers-homebuilders-and-convenience-stores-among-other-small-businesses-urge-voters-to-oppose-ballot-amendment-2/ (Florida Restaurant & Lodging Association, redirects to wp.frla.org) — opened directly (HTTP 200 after redirect). Its own `og:description` reads: "...urging voters to oppose Ballot Amendment 2, a constitutional mandate that would raise Florida's minimum wage to $15 an hour." This is the **2020** minimum-wage Amendment 2, confirmed by its `article:modified_time` of 2020-09-24. Not a 2026 AM2 row.
- https://thecapitolist.com/pro-business-organizations-urge-florida-voters-to-reject-ballot-amendment-2/ — opened directly. Byline "By Jordan Kirkland · September 24, 2020"; covers the same 2020 minimum-wage measure as the FRLA release above (a search result's current-date page header had made it look like 2026 material). Not a 2026 AM2 row.
- https://pcfb.org/?p=1352 (Polk County Farm Bureau, "Why You Should be Concerned About Ballot Amendment 2 in November") — opened directly. Page does not name a year or identify which Amendment 2; the site's most recent posts are from mid-2026 and unrelated to any ballot measure. Not usable as a row either way.

### Groups and searches checked, nothing new found (2026-12-14)

- Florida AFL-CIO (`flaflcio.org/category/press/`, full list re-read) — newest post is June 16, 2026 (candidate endorsements under "Labor 2026"); still no post naming Amendment 1, the Budget Stabilization Fund, or a rainy day fund. Rich Templin's opposition remains known only through reporting of his committee testimony.
- Fentrice Driskell — no own-words statement (own site, press release, or verified social post) found on Amendment 1; her floor remarks remain known only through news and the House Journal's roll call (no filed vote explanation — see the 2026-09-26 entry above).
- League of Women Voters of Florida (`lwvfl.org/voter-guide-2026/`, re-fetched directly) — page still only links the Vote411 PDFs by name with no League reasoning visible on the page itself; unchanged from every prior pass.
- Florida Policy Institute (site search for "amendment 1") — still only Amendment 3 material through its most recent posts (Nov. 2026 posts concern SNAP/USDA funding, unrelated).
- flgov.com press releases through 2026-12-09 — none on Amendment 1 or Amendment 2 (hurricane/flood response, judicial appointments, holiday closures, an America 250 event, an Everglades anniversary).
- Florida Farm Bureau, Florida Citrus Mutual — no own-site post found about Amendment 2 since the election. A Nov. 29, 2026 Bay News 9 report quotes Florida Citrus Mutual's Matt Joyner on the measure's defeat, but only through the reporter's coverage, not the organization's own page or release — reporting, not a row.
- Newspaper editorial boards (Tampa Bay Times, Miami Herald, Palm Beach Post) — no 2026 Amendment 1 or Amendment 2 editorial located beyond the Sun Sentinel and Orlando Sentinel pieces already logged in the 2026-11-02 entry above.

**Gate picture, AM1:** Live published gate (per the 2026-10-21 founder-authorized publication) is support 4, oppose 7, neutral 12. Adding row 2 above (and/or row 1) as a seeded `argument`/oppose row would make oppose 8 against support 4; 8 ≤ 2×4 = 8 passes exactly at the boundary. This is a founder decision like every prior row in this document; no migration was written.

**Gate picture, AM2:** No new row found this pass. Published gate (0040, unchanged) remains support 5, oppose 4.
