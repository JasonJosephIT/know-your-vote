# 02 Seed: jurisdiction (67 counties, 411 municipalities, Orange 13)

Status: blocked by 01
Type: task
Blast radius: medium

Spec: §2.1 Seed

## What to build
Generated seed SQL (dry-run file, not applied) from inventory counties.csv and municipalities.csv (AO artifact know-your-vote-4). Orange's 13 municipalities + OCPS linked by hand from orange-sources.md §5; all other municipalities parent_id NULL (crosswalk not_collected — no guessing).

## Acceptance criteria
- [ ] 67 county rows match src/lib/fl-counties.ts FIPS exactly.
- [ ] Orange: 13 municipalities with parent fl-12095.
- [ ] No municipality outside Orange gets a guessed parent.

## Where to look
scripts/officials-seed.sql (seed style), /Users/jsloth/.ao/data/artifacts/know-your-vote-4/

## Tests
verify script comparing seed to fl-counties.ts.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
