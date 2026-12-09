# Branch Consolidation Report — 2026-12-08

- **Integration branch:** `integrate/orange-phase-1` (local only; not pushed)
- **Base:** `main` at `4f8e0bf` (`docs: reviewer addendum for 2026-11-22 consolidation; fix spacing typo in admin login`)
- **Plan:** `docs/post-election/orange-phase-1/01-unblock-schema-and-merge.md` (branch `ao/know-your-vote-3/orange-phase-1-specs`, `a06777a`). Founder approved F1 on 2026-12-08 for the local integration and gate only; **merging to `main` is still the founder's call.**
- **Summary:** 3 merged (in order, gate after each), 1 conflict resolved, 0 regressions against the `main` baseline on this machine, `main` untouched, no live database touched.

## Branch Decisions

| order | branch | tip | decision | merge commit | conflicts resolved | gate |
|---|---|---|---|---|---|---|
| 1 | `mac-local/ao/receive-the-know/pe0-packet-a` | `1b06579` | `MERGE` | `cfaf2b3` | `src/lib/analytics.ts`: both sides extended `AnalyticsEvent` after `"voting_info_requested"`. Kept the union: `main`'s `civics_done`, `updates_signed_up`, then pe0's eight civic-habit names and `CIVIC_HABIT_EVENTS` unchanged, plus a three-line comment noting that `updates_signed_up` and `digest_signup` may name the same act (README F7) | Pass (no regression) |
| 2 | `mac-local/ao/receive-final-phase/p1-13-nav` | `0f3a2ba` | `MERGE` | `0443707` | None | Lint **1 error** (`DirectoryFilters.tsx:52`, `<a>` instead of `next/link`). Inherited from the branch tip; fixed by step 3's `621bd29`. Everything else no regression |
| 3 | `mac-local/ao/know-your-vote-49/statewide-w1` | `6e1322b` | `MERGE` | `e506a13` | None | Pass (no regression); the step-2 lint error is gone |

pe0 ⊂ p1-13-nav ⊂ statewide-w1 (strict ancestors), so the three merges bring in 51 branch commits with no duplicates. `git log --first-parent main..integrate/orange-phase-1` shows exactly the three merge commits.

Auto-merged files checked by hand or by their verify script:

| File | Check | Result |
|---|---|---|
| `supabase/migrations/README.md` | One ledger row per number | 0060, 0061 (`main`'s applied row), 0062, **0063** (branch row), `0064+ free`. No leftover "0061 claimed, PR #207" text |
| `scripts/verify-migrations.mjs` | Runs: replays 0001→0063 on PGlite with the RLS invariants | PASS |
| `src/app/(public)/privacy/page.tsx`, `privacy/how-it-works/page.tsx` | `verify-privacy-pages.ts` | PASS |
| `STATUS.md` | New on `main` (added by pe0, extended by statewide-w1) | Kept as the branch has it; this phase's F1–F8 lines are not yet added |

## Test Results: Baseline vs After Each Merge

Commands match `.github/workflows/ci.yml` (`checks` and `build` jobs). Build used the CI placeholder env. No `.env.local` exists in this worktree, so the three live-DB scripts were skipped identically every run.

| Check | Baseline `main` `4f8e0bf` | After 1 (pe0) `cfaf2b3` | After 2 (p1) `0443707` | After 3 (w1) `e506a13` | Delta vs baseline |
|---|---|---|---|---|---|
| `npm run lint` | PASS, 0 errors, 5 warnings | PASS, 0 / 5 | **FAIL, 1 error**, 8 warnings | PASS, 0 errors, 8 warnings | +3 warnings (below) |
| `npx tsc --noEmit` | PASS | PASS | PASS | PASS | none |
| `node scripts/verify-all.mjs` | 93 passed, **9 failed**, 3 skipped, 105 total | 98 / 9 / 3, 110 | 111 / 9 / 3, 123 | **113 passed, 9 failed, 3 skipped, 125 total** | +20 scripts, all passing; failure set identical |
| `verify-all --python` | 403 tests in 6 folders, 1 skipped, 1 folder failed | same | same | same | none |
| `npm run build` | PASS, 38/38 static pages | PASS, 38/38 | PASS, 40/40 | PASS, 40/40 | +2 pages (officials routes) |

New lint warnings (unused variables, all from branch code, none an error):
- `scripts/verify-frozen-art.ts:41` `HOME`
- `scripts/verify-home-coverage.ts:228` `homeSrc`
- `src/app/(public)/page.tsx:119` `suggestEnabled`

### Why the baseline is not clean here (Windows, not code)

The 2026-11-22 report ran on Linux and showed 102 passed, 0 failed and 7 Python folders. This run was on Windows 11 (Node 26.13.1), with no WSL distro or Docker available, so every number above was taken on the same machine, from the baseline onward.

1. **Line endings.** Git for Windows' system config sets `core.autocrlf=true`, so the first checkout wrote CRLF and 12 scripts failed on `\r`. Every tracked LF file was rewritten as LF (content hashes verified identical to the index), and all merges ran with `core.autocrlf=false core.eol=lf` per command. No repo config was written. That cleared 3 of the 12.
2. **The same 9 scripts fail on every run, for Windows path reasons:** `verify-agent-run.mjs` (shells out to `sh`/`date` and compares run directories), `verify-art-files.ts`, `verify-incumbent-chip.ts`, `verify-list-unsubscribe.ts`, `verify-running-mate.ts`, `verify-task-icons.ts`, `verify-request-urls.ts` (allowlists written with `/`, scanner reports `\`), `verify-reminder-schedule.ts`, `verify-voter-links.ts` (`ERR_UNSUPPORTED_ESM_URL_SCHEME`: a `c:` path passed to the ESM loader).
3. **Python:** the `toollayer` folder fails because `Civic Awareness (Know Your Vote)/Agents/Orchestrator : Synthesis Layer/` contains `:`, which Windows cannot check out. That folder (and the seventh one CI counts) cannot run here.

**Linux CI has not run on this branch.** Before merging, the branch must pass `.github/workflows/ci.yml` on Linux, where the expected result is 0 failed and 7 Python folders. That needs a push, which was not authorised.

## Production-Safety Checks (plan 01 §4)

| # | Check | How | Result |
|---|---|---|---|
| M1 | Election mode on deploy day | `modeFor` with the clock at 2026-12-09, 12-11, 12-14 and 2027-01-05, scopes FL / Orange / Miami-Dade, the reviewed 2026 key dates (temporary script, not committed) + `verify-election-mode.ts` (covers 12-04 and 02-01) | PASS: post-election in all 12 cases |
| M2 | Officials pages before 0063 is applied | `verify-officials-loaders.ts`: a dead or erroring database is `unavailable`, never an empty roster or a 404 | PASS |
| M3 | Old URLs | `verify-urls.mjs` | PASS |
| M4 | No stored location (ADR-004) | `verify-no-stored-location.ts` | PASS |
| M5 | Reminders off-season | `dueRemindersByScope` at the 14:00 UTC cron on the same four days | PASS: 0 due each day |

Also passing: `verify-civic-metrics.ts` (the resolved `analytics.ts`), `verify-legistar-occompt.ts`, `verify-orlando-permits.ts` (rule @2, personal fields dropped).

## Reviewer Notes

- **Merging this to `main` deploys production.** After the merge, `0063_officials_core.sql` still needs the founder's live apply (read-back queries and rollback are in its header). Until then, officials pages show "unavailable" (M2).
- Not done here, by scope: the 0064–0072 reservations in `supabase/migrations/README.md`, the ticket amendments, and tickets 09–10 (plan 01 "Acceptance criteria", items 4–5). Each is a docs-only commit that can go on this branch before the merge.
- `src/app/(public)/page.tsx:119` `suggestEnabled` is computed and never used. Harmless for the build, but worth a look: it may be a home-page feature the mode switch meant to gate.
- Gate logs are kept outside the repo (system temp `kyv-gate/`), one folder per step.
