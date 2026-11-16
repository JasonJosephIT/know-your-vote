# Orange County source registry — statewide phase 1 ("Orange County perfected")

**Plan:** statewide Florida plan (AO artifact `know-your-vote-48/plan.md`), week 1 item 3; exit criterion 1 (plan A.5).
**Decisions in force (STATUS.md, 2026-11-12):** government-action notices only; permits by one fixed published rule with no personal names or phone numbers; H09 lifted for Orange only (Orlando in full, other 12 municipalities roster + meetings); government-hosted events only.
**Compiled:** 2026-11-12, live single-request probes from a developer machine (this session), plus the 2026-11-06 probes in `officials-sources.md` and the Nov 3–4 Florida inventory (`/Users/jsloth/.ao/data/artifacts/know-your-vote-4/`).
**Format:** same as `officials-sources.md`.

**No source completeness is assumed or claimed.** `200 @ date` says the endpoint answered, not that its data is complete, current or parseable at volume. Probes used an honest user agent (`KnowYourVote-source-probe/1.0`), one GET per URL, one second apart; no crawling, no logins, no form posts, no paid APIs. A 403 or dropped connection is recorded as an **access condition**, never as a missing source.

Status labels: **VERIFIED 11-12** (fetched today), **UNVERIFIED** (not confirmed; do not build on it), **NEEDS HUMAN ASK** (only a person at the source can answer; drafts in AO artifact `know-your-vote-49/`).

## Primary-source tier rule

Same as `officials-sources.md`: the body's own pages and documents first; vendor-hosted pages (Legistar, NovusAgenda, Socrata, Communico, Municode) count only when linked from the body's official site. Deterministic parsing only. PDFs go to the review queue, never auto-publish (plan §C).

## 1. Meetings and agendas

| Body | Endpoint | Format | Pagination / IDs | Observed | Ingest |
|---|---|---|---|---|---|
| Orange BCC + 4 other bodies | `https://webapi.legistar.com/v1/occompt/bodies`, `/events`, `/events/{id}/eventitems`, `/eventitems/{id}/votes` | JSON (OData `$filter`, `$orderby`, `$top`) | `EventId`; `EventItemId`; `EventItemMatterFile` (e.g. `26-1322`); history back to 2011-01-04 | `200 @ 2026-11-12`. 5 bodies: Board of County Commissioners (138), Value Adjustment Board, Charter Review Commission, Public Hearings, Transportation Mobility Advisory Commission. Upcoming: BCC 2026-11-10, TMAC 2026-11-12. Agenda files present; minutes present through 2026-10-27 | **low** — first adapter (week 1 item 5) |
| Orange BCC recorded votes | same API, `/eventitems/{id}/votes` | JSON, per-member `Aye`/`Nay`/`Absent` | `VotePersonId`, `VoteEventItemId` | `200 @ 2026-11-12`. 44 of 114 items on the 2026-11-10 agenda carry `Pass`/`Approved` + mover. **Caveat:** `/eventitems/49152/votes` returned 7 rows tagged `VoteEventItemId 49277`, and `/eventitems/49152` itself 404s. Adapter must key votes on the returned `VoteEventItemId`, never on the URL id, and fixture-test this | **medium** — H12/H13 rules apply; closes plan §D "roll calls UNVERIFIED for Orange" as **published** |
| Orange BCC calendar (web) | `https://occompt.legistar.com/Calendar.aspx` | HTML | — | `200 @ 2026-11-12`. Evidence/link target only; use the API | n/a |
| City of Orlando council + 30+ boards | `https://orlando.novusagenda.com/AgendaPublic/` | ASP.NET/Telerik grid; agendas as `DisplayAgendaPDF.ashx?MinutesMeetingID=…` | meeting type select (Council Meeting = 1, Council Workshop = 33, Board of Zoning Adjustment = 27, …); default 6-month span | `200 @ 2026-11-12`. Grid shows meetings (e.g. 2026-11-06 Building and Fire Codes Board of Appeal). No robots.txt (404). Paging and filtering need ASP.NET postbacks | **high** — no API or feed found; PDF agendas go to review queue. Plan row "data format UNVERIFIED" now **VERIFIED: HTML grid + PDF** |
| Orange County calendar (meetings + county events) | `https://www.orangecountyfl.net/Home/CountyCalendar.aspx` (detail: `?m=dtlvw&d={id}`) | HTML | numeric event id `d` | `200 @ 2026-11-12`. Lists advisory boards (Roadway Agreement Committee, Impact Fee Committee, Parks Advisory Board), county programs, and commissioner-hosted events. robots.txt disallows `/Home/CountyCalendar/tabid/361/*` and `?*se=*` only | **medium** — HTML list. Replaces the plan's `apps.ocfl.net/countycalendar` (still `403 @ 2026-11-12`). Reuse question still goes to the county (NEEDS HUMAN ASK) |
| Other 12 municipalities | see §5 | — | — | — | per city; roster + meetings only (decision 4) |
| Orange County Public Schools board | `https://www.ocps.net/` | HTML | — | `200 @ 2026-11-12` (home page only). Board meeting source not located | UNVERIFIED |

## 2. Public notices (government-action only)

| Source | Endpoint | Format | Observed | Ingest |
|---|---|---|---|---|
| Statewide newspaper notices (s. 50.0211) | `https://floridapublicnotices.com/` | React single-page app; county filter (Orange = option `48`); publication list includes West Orange Times, Business Observer – Orange; links to `flpress.ipublishadportal.com` | `200 @ 2026-11-12`; robots.txt `404`. User agreement read 2026-11-12 by the plan session: disclaimers only, no clause on automated access or reuse | **blocked on permission** — NEEDS HUMAN ASK (Florida Press Service). Until answered: links-only, no indexing, and its internal API is not to be reverse-engineered |
| Orange County designated notice website (s. 50.0311) | none found | — | Plan session: six searches found none. Not re-searched today | UNVERIFIED, likely none — NEEDS HUMAN ASK (Orange County) |
| Orange County Clerk of Courts | `https://www.myorangeclerk.com/Misc-Pages/About-Us/Public-Notices` | HTML | `200 @ 2026-11-12`. Page is the Clerk's own announcements ("Public Notice – Law Protects Clerk of Courts"), **not** a legal-notice feed. robots.txt `404` | not a notices source; do not ingest. Clerk real-property notices (foreclosure sales) are private-party notices — excluded by decision 3 |
| City of Orlando project notices | `orlando.gov/Building-Development/City-Projects/Public-Notice-…` | HTML pages | robots.txt **disallows** these specific pages (2026-11-12) | do not fetch; link only if the city links them elsewhere |
| Statute s. 50.0311 (2026 text) | leg.state.fl.us | HTML | `200 @ 2026-11-12`. "Governmental agency" includes county, municipality, school board, other local unit (sub. 1). For clerk/comptroller **real-property** notices, the clerk's own website counts (sub. 2). Any agency may use the **county's** website if cheaper (sub. 3). History: s. 5, ch. 2022-103; s. 4, ch. 2026-112 | **Closes plan row:** the enacted text read today does **not** let a city self-host on its own site; it may use the county's designated site. Own-website option is the clerk/comptroller's, for real property only |

## 3. Permits

| Source | Endpoint | Format | Observed | Ingest |
|---|---|---|---|---|
| City of Orlando "Permit Applications" | `https://data.cityoforlando.net/resource/ryhf-m453.json` (metadata `/api/views/ryhf-m453.json`) | Socrata SODA JSON (`$select`, `$where`, `$order`, `$limit`) | `200 @ 2026-11-12`. 1,115,401 rows; `rowsUpdatedAt` 2026-11-12 16:30 UTC; "updated daily"; provenance `official`; **no license or attribution set**. robots.txt `Crawl-delay: 1` | **low** — second adapter (week 1 item 5). Columns include `property_owner_name`, `parcel_owner_name`, `contractor`, `contractor_name`, `contractor_address`, `contractor_phone_number`, `private_provider_qualifier_name`: **drop all at ingest** (decision 3). Keep: `permit_number`, `application_type`, `worktype`, `application_status`, `processed_date`, `issue_permit_date`, `estimated_cost`, `commissioner_district`, `neighborhood`, `plan_review_type` (ten fields; `plan_review_type` added by founder 2026-11-16 because Orlando records commercial work there — a review category, not personal data). Selection rule `orlando-new-build-demo-commercial@2`: new build, demolition or commercial (matched on `application_type`, `worktype` or `plan_review_type`) with `estimated_cost` ≥ $500,000 (founder 2026-11-16). **No street address** (founder, 2026-11-12): drop `permit_address`, `location`, `parcel_number`, `geocoded_column` too |
| Orange County (unincorporated) | `https://fasttrack.ocfl.net/` (`PermitsAllTypes.aspx`, `MyPermits.aspx?id=Search`) | ASP.NET portal, search forms | `200 @ 2026-11-12`; robots.txt disallows `/OnlineServices/Default.aspx` only. No bulk export found | UNVERIFIED for bulk; label stays **Partial** |
| Orange County open-data hub | `https://ocgis-datahub-ocfl.hub.arcgis.com/api/search/v1/collections/all/items?q=permit` | OGC API JSON | `200 @ 2026-11-12`. One match: "Transportation Impact Fees" (Feature Service). **No permits layer.** robots.txt `Crawl-delay: 60` | closes plan row: **no permits layer on the hub** |

## 4. Community events (government-hosted only)

| Host | Endpoint | Format | Observed | Ingest |
|---|---|---|---|---|
| City of Orlando | `https://www.orlando.gov/Events` | HTML (Granicus OpenCities), 48 event links on page 1, 17 pagination pages | `200 @ 2026-11-12`. No RSS, iCal or JSON-LD found. robots.txt allows `/Events` (only ~115 past-event pages disallowed). Includes non-city events (e.g. pub crawl, private festivals) — host check required per event | **medium** — HTML list + per-event host filter. **Terms:** orlando.gov legal notices: "commercial use of the website materials is prohibited without the written permission of the City" (to the extent the Public Records Act allows). Resolved 2026-11-16: not a blocker, Know Your Vote is a non-profit (founder) |
| Orange County | county calendar (see §1) | HTML | `200 @ 2026-11-12` | medium |
| Orange County Library System | `https://attend.ocls.org/events` (Communico) | HTML; Communico events API `/v3/attend/events` needs key + secret | `200 @ 2026-11-12`; robots.txt disallows `/results*`, `/sitesearch*`. OCLS links an RSS index at `ocls.org/connect-library/rss` (not yet probed) | NEEDS HUMAN ASK (API key). Until then: RSS if it carries events, else none |
| Parks (county, Orlando) | not located | — | — | UNVERIFIED |

## 5. Officials' records

| Body | Roster endpoint | Observed | Notes |
|---|---|---|---|
| Orange County Mayor + BCC districts 1–6 | `https://www.orangecountyfl.net/BoardofCommissioners.aspx` | `200 @ 2026-11-12` (and 2026-11-06) | seeded already (`officials-sources.md`). Legistar `/persons` mixes staff, test and system accounts with members — do **not** use it as a roster |
| Supervisor of Elections "Your Elected Officials" | `https://voteorangefl.gov/your-elected-officials/` | `200 @ 2026-11-12` | cross-check only |
| City of Orlando Mayor + Council districts 1–6 | `https://www.orlando.gov/Our-Government/Mayor-City-Council` | `200 @ 2026-11-12`; page names Mayor Buddy Dyer and district commissioners | roster in full (decision 4) |
| Apopka | `https://www.apopka.gov/` | `200 @ 2026-11-12` ("Official Website") | roster + meetings page not yet located |
| Bay Lake | `https://cityofbaylakefl.gov/` | `200 @ 2026-11-12` (`www.baylakegov.org` does not resolve) | inside Central Florida Tourism Oversight District |
| Belle Isle | `https://www.belleislefl.gov/` | **dropped connection** to scripted request (HTTP/2 `ENHANCE_YOUR_CALM`, then empty reply on HTTP/1.1) @ 2026-11-12 | access condition (Municode host), not missing; browser check needed |
| Eatonville | `https://www.townofeatonville.org/` | `200 @ 2026-11-12` | — |
| Edgewood | `https://www.edgewood-fl.gov/` | **dropped connection** (same as Belle Isle) @ 2026-11-12 | access condition |
| Lake Buena Vista | not found (`lakebuenavistafl.gov` does not resolve; one web search found none) | — | UNVERIFIED. CFTOD (`oversightdistrict.org`, `200`) is a special district, not the city |
| Maitland | `https://www.itsmymaitland.com/` | `200 @ 2026-11-12` | — |
| Oakland | `https://www.oaklandfl.gov/` | `200 @ 2026-11-12` | — |
| Ocoee | `https://www.ocoee.org/` | `200 @ 2026-11-12` | — |
| Windermere | `https://www.town.windermere.fl.us/` | `200 @ 2026-11-12` | — |
| Winter Garden | `https://www.cwgdn.com/` | `200 @ 2026-11-12` | — |
| Winter Park | `https://cityofwinterpark.org/` | `200 @ 2026-11-12` | — |

Municipal home pages are reachability only: roster page, meeting platform and cadence per city are next-step work, then each row moves to its own matrix.

## 6. Local news (existing sweep, `src/lib/news-sources.ts`)

| Outlet | Feed | Observed | Policy note (from news-sources.ts) |
|---|---|---|---|
| Central Florida Public Media | `cfpublic.org/politics.rss` | `200 @ 2026-11-12`, 12 items | — |
| WFTV Channel 9 | `wftv.com/arc/outboundfeeds/rss/?outputType=xml` | `200`, 15 items | — |
| WESH 2 | `wesh.com/topstories-rss` | `200`, 20 items | Hearst robots header prohibits crawlers/aggregation — founder policy item |
| Orlando Weekly | `orlandoweekly.com/feed/?partner-feed=all` | `200`, 25 items | — |
| WKMG News 6 | `clickorlando.com/arc/outboundfeeds/rss/?outputType=xml` | `200`, 20 items | AI_POLICY_HOLD since 2026-10-09 |
| FOX 35 Orlando | `fox35orlando.com/rss/category/news` | `200`, 25 items | placed by market (studios in Seminole) |
| Orlando Sentinel | Google News sitemap (site 403s) | not probed today | lean raters disagree; founder decides |

Seven outlets for Orange. Any skew between officials' coverage is shown with counts, not corrected (AGENTS.md neutrality rule).

## 7. Open items

| # | Item | Owner |
|---|---|---|
| 1 | Florida Press Service: permission to index floridapublicnotices.com for Orange government-action notices | NEEDS HUMAN ASK — draft ready |
| 2 | OCLS: Communico events API key + secret | NEEDS HUMAN ASK — draft ready |
| 3 | Orange County: is there a 50.0311 designated notice website; may we read and link the county calendar on a schedule | NEEDS HUMAN ASK — draft ready |
| 4 | orlando.gov "no commercial use" clause | **resolved 2026-11-16 (founder):** not a blocker — Know Your Vote is a non-profit |
| 5 | Permit address | **decided 2026-11-12:** district + neighbourhood only, no street address |
| 6 | Belle Isle, Edgewood: confirm pages in a browser; Lake Buena Vista official site | next session |
| 7 | OCPS board meetings source; county and Orlando parks calendars; OCLS RSS contents | next session |
| 8 | Legistar vote-id mismatch (`49152` → `49277`): fixture test in the meetings adapter | week 1 item 5 |
| 9 | Sunshine law s. 286.011 (2026 text read today): boards "must provide reasonable notice of all such meetings"; s. 286.0114 (public comment) fetched `200`. No fixed notice period in statute, so freshness criterion 2 stays our own target | closed — no change |
