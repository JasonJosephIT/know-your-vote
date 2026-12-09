# Officials source matrix — Phase 1 (P1-01)

**Spec:** `phase1-spec-and-handoff.md` rev 3 §8, tickets P1-01 (this file) and
issue `.scratch/pe1-officials/issues/01-official-source-research.md`.
**Compiled:** 2026-11-06 from live endpoint probes (this session) and the
Florida inventory (`/Users/jsloth/.ao/data/artifacts/know-your-vote-4/`,
retrieved 2026-11-03/04, files `sources.csv`, `county_source_endpoints.csv`,
`seats.csv`).

**No source completeness is assumed or claimed.** Every row below records
what was observed at its fetch date. A 200 says the endpoint answered, not
that its data is complete, current or machine-parseable at volume. Probes
used a Mozilla user agent from a developer machine; bot-blocked results
(403) are recorded as access conditions, not as missing sources.

## Primary-source tier rule

Follow `src/lib/official-sources.ts`: a body's own pages are primary
documents; vendor-hosted pages count only with an explicit link from an
official county/state page and an allowlisted resolved host (spec §8).
Deterministic parsing only — no LLM guesses for names, vote stages,
winners or identity joins (§8). Two deliberate distinctions:

- **congress.gov** is excluded from the election-notice official list
  (official-sources.ts D6) but IS the canonical bill/sponsorship record for
  legislative action ingest (spec §8). Different jobs, different rules.
- **Election Watch (floridaelectionwatch.gov) tab/pipe downloads** are
  discovery/working data only — never certification evidence (spec §9).

Retrieval evidence format below: `status @ date` (probe), `sha256` where
the inventory captured one. Rate limits: all probes were single requests;
no bulk crawling was performed. Treat host politeness as mandatory in
adapters (bounded requests/timeouts, §8).

## Body matrices

### U.S. House of Representatives (us-house)

| Concern | Endpoint | Format | Pagination / IDs | Observed | Ingest |
|---|---|---|---|---|---|
| Roster | `https://www.house.gov/representatives` | HTML table per state (`caption id="state-…"`), columns District/Name/Party/Office/Phone/Committees | one page, 435 rows; district number + name | `200 @ 2026-11-06` (1,238,803 bytes); inventory `200 @ 2026-11-03` | low |
| Roll-call votes | `https://clerk.house.gov/Votes` (index); per-roll `clerk.house.gov/evs/<year>/ROLL_<n>.asp` + XML/CSV variants | HTML index; per-roll vote tables with member vote codes | roll number enumerates the session; member ID = bioguide/state-district | index `200 @ 2026-11-06`; `ROLL_500.asp` `404` (no such roll — pattern alive, number absent) | medium — exhaustive catalog = every eligible roll of the declared window, full pagination (§7) |
| Bills + sponsorships | `https://www.congress.gov/…` (bill text, sponsors, actions) | HTML/CSV exports behind a bot wall | bill number (`HR…`) + congress number; sponsor = bioguide | `403 @ 2026-11-06` to scripted UA (browser access works) | high — access condition; use allowed download/API-free paths only, **no purchased API/key** (§8) |

Official ID fields: state-district on the roster; bioguide in
senate/congress metadata. Scope/date bounds: House serves 2-year terms;
the vote catalog's window is the declared one (H12: rolling 12 months).
Terms/attribution: house.gov and clerk.house.gov are U.S. Government works
(public domain); attribution still recorded per row (§6 source rows).

### U.S. Senate (us-senate)

| Concern | Endpoint | Format | Pagination / IDs | Observed | Ingest |
|---|---|---|---|---|---|
| Roster | `https://www.senate.gov/general/contact_information/senators_cfm.xml` | XML, `<member>` per senator: `member_full`, name, party, state, class, bioguide_id, website | single file, 100 members; state + class (I/II/III) | `200 @ 2026-11-06` (52,533 bytes); inventory `200 @ 2026-11-03` | low |
| Roll-call votes | `https://www.senate.gov/legislative/LIS/roll_call_lists/…` + per-vote pages | HTML lists per congress/session | congress/session + vote number; member = LIS/bioguide | `403 @ 2026-11-06` to scripted UA (bot wall; browser access works) | medium/high — access condition |
| Bills + sponsorships | `https://www.congress.gov/…` | same as House | bill + congress number | `403 @ 2026-11-06` to scripted UA | high |

### Florida House (fl-house)

| Concern | Endpoint | Format | Pagination / IDs | Observed | Ingest |
|---|---|---|---|---|---|
| Roster | `https://www.flhouse.gov/Sections/Representatives/representatives.aspx` | HTML member list | 120 districts | `200 @ 2026-11-06`; inventory `200 @ 2026-11-03`. **Verify membership afresh before any import** (spec §8: the old inventory's assertions are not current) | low |
| Roll-call votes | `https://www.myfloridahouse.gov/Sections/Votes/myvotes.aspx` | HTML vote index; per-vote member choice tables | session + vote identifier | `200 @ 2026-11-06` | medium |
| Bills | `https://www.myfloridahouse.gov/Sections/Bills/…` | HTML bill pages (status/actions/sponsors) | bill number + session | not probed this pass (rely on same host as votes; re-verify in P1-06) | medium |

### Florida Senate (fl-senate)

| Concern | Endpoint | Format | Pagination / IDs | Observed | Ingest |
|---|---|---|---|---|---|
| Roster | `https://www.flsenate.gov/Senators` | HTML member list | 40 districts | `200 @ 2026-11-03` (inventory) | low |
| Bills | `https://www.flsenate.gov/Session/Bills` | HTML bill index | session + bill number | `200 @ 2026-11-06` | medium |
| Roll-call votes | `flsenate.gov` session/vote pages | HTML per-vote member lists | session + vote number | **path not confirmed** — `/Session/Votes`, `/Session/Votes/2026`, `/Session/Votes.aspx` all `404 @ 2026-11-06`. Vote history is linked per member/bill page; P1-06 must re-discover the canonical index before ingest | unknown |

**Attendance** is published in some member/bill histories (both chambers)
but is **not a Phase 1 launch requirement** (D11: statements, attendance
and outcome scoring are not launch feed requirements). Record availability
in adapter logs; do not ingest or display attendance in Phase 1.

### County commissions (D01: Miami-Dade, Broward, Hillsborough, Orange)

| Body | Roster endpoint | Agendas/minutes (evidence only, §7) | Observed |
|---|---|---|---|
| Miami-Dade | `https://www.miamidade.gov/global/government/commission/home.page` (Meet Your Commissioners, districts 1–13) + `…/government/mayor/home.page` | county clerk/legislative information (`miamidade.gov/govaction/`) | `200 @ 2026-11-06` (names extracted; seed cites these) |
| Broward | `https://www.broward.org/commission` + `/district1`…`/district9` (member + district municipalities on each) | commission meeting records on broward.org | **Cloudflare 403 to curl/webfetch @ 2026-11-06**; retrieved via AO browser (title "County Commission", nine single-member districts). Access condition for adapters: scripted UA blocked — browser-rendered fetch or official link allowlist needed |
| Hillsborough | `https://www.hillsboroughcounty.org/en/government/board-of-county-commissioners` (member pages `/commissioners/<slug>`) | BOCC meetings/minutes pages | `200 @ 2026-11-06` (7 members + district pairing extracted) |
| Orange | `https://www.orangecountyfl.net/BoardofCommissioners.aspx` (+ `/District{n}Commissioner.aspx`, `/Mayor.aspx`) | BCC eAgenda | `200 @ 2026-11-06` (Mayor + districts 1–6 extracted) |

County votes: where machine-readable recorded votes exist, they follow the
same body-wide complete-catalog rule as legislatures (§7); where they do
not, the body launches **roster-only** and the vote section hides for every
member (H13). A convenient subset of agenda PDFs is never "completeness".
County agendas/minutes are ingest evidence, not a meetings calendar (§7).

### County Supervisors of Elections (qualification/election evidence)

Roster/results endpoints per the inventory (`county_source_endpoints.csv`,
`2026-11-04`):

| County | Roster endpoint | Results endpoint | Observed |
|---|---|---|---|
| Miami-Dade | `https://www.votemiamidade.gov/elections/about/elected-officials.page` | `https://enr.electionsfl.org/DAD/4087/Summary/`, `…/data/results-archive.page` | roster `200` retrieved; results links discovered, not retrieved |
| Broward | `https://browardvotes.gov/candidates/elected-officials` | `https://browardvotes.gov/results-information/election-results-information` | roster `200` retrieved; results discovered, not retrieved |
| Hillsborough | (SOE site; not in the four-county inventory extract — record in P1-07) | — | pending P1-07 |
| Orange | `https://voteorangefl.gov/your-elected-officials/` | `https://voteorangefl.gov/election-results/` | roster `200` retrieved; results discovered, not retrieved |

### Results / certification (feeds P1-15, not Phase 1 ingest)

Per spec §9 (checked 2026-11-06T19:22:24Z by the spec task, and unchanged
by this pass): no certified 2026 figures verified. Election Watch schedule
(Nov 16 county official returns, Nov 17 statewide certification) is a
**schedule, not a certificate**. Certification instruments come from the
DOS archive and the four SOEs' canvass/certification records; each contest's
figures require its own explicit instrument (H16). Unopposed and
primary-decided seats never produce "certified numerical results" (§9) —
their outcome is a qualifying/canvass fact (see roster scope below).

## Declared roster scope (D01) and membership exceptions

Launch roster: FL Governor/LG/Cabinet; President/VP and the full FL
congressional delegation; FL legislators intersecting the four counties;
county commissions and elected county executives in the four counties.
Do not say "everyone who represents you".

**FL legislators intersecting the four counties: UNRESOLVED source** — no
county legislative-delegation roster was retrieved in this pass and no
verified district→county crosswalk exists. P1-06 must source it or report
the gap; no fake crosswalk (spec §5.1). This is the one open roster-scope
item.

**Membership exceptions (from pe0's `MEMBERSHIP_EXCEPTIONS`,
`src/lib/election-registry.ts` on the pe0 base):** eight Miami-Dade seats
never reached the Nov 3 ballot (7 unopposed under F.S. 101.151(7), CC8
decided in the Aug 18 primary). Their winners still take office — the
H18/H19 transition layer covers each as winner-elect with names and source
only, no figures. Provenance per exception: `0057_miami_dade_decided_seats.sql`
(VoterFocus 'Elected' status, read 2026-10-13) + `0032_county_seats_decided.sql`.
VoterFocus is a working source; the official instrument for each is the
SOE's qualifying/primary canvass certification — attach when verified.

## Reuse of the Nov 3 Florida inventory

Per orchestrator direction the inventory under
`/Users/jsloth/.ao/data/artifacts/know-your-vote-4/` is discovery evidence
for this matrix (endpoints, formats, retrieval hashes). Its dated
assertions are **not** current office/seat completeness and its named rows
are not unique-person claims (spec §1): nothing in P1-03 seeds tenures from
its counts, and every seeded person still cites a fresh official page.

## Phase 1 ingest recommendation

1. **Now (P1-05/06/07):** federal House/Senate roll-call + sponsorship
   catalogs for covered members; FL House/Senate votes + bills for members
   intersecting the four counties (once the roster source exists); four
   county commission rosters (already source-verified above). Roster-only
   is acceptable where votes are unavailable (H13).
2. **Defer:** attendance/statements/outcome scoring (D11); city and
   special-district everything (H09); co-sponsorship as sponsorship (D04);
   committee votes as final passage (§7); any paid API or key acquisition
   (§8).
3. **Blocked pending evidence:** congress.gov/senate.gov scripted access
   (403) — adapters must use allowed access paths or fail loudly with the
   access condition recorded; flsenate vote index path; FL legislative
   district→county intersection.

Freshness plan (D09): body actions/catalog 48h from a successful full
reconciliation; roster/coverage 7 days; adapter runs record retrieval
time, final URL, status, SHA-256 and parser version (§8), and a failed
partial run never advances `complete_through`.
