# 01 Migration: jurisdiction

Status: ready-for-agent (after 0063 merges)
Type: task
Blast radius: high

Spec: docs/post-election/statewide-schema/spec.md §2.1

## What to build
`jurisdiction` table with kind CHECK, parent FK, county_fips check, verified_at; RLS anon read verified rows; types in src/types/schema.ts.

## Acceptance criteria
- [ ] Applies cleanly on top of 0063; RLS test (anon sees verified only, cannot write).
- [ ] FIPS/kind check rejects a municipality without county_fips.
- [ ] Types updated.

## Where to look
supabase/migrations/0063_officials_core.sql (office_county_level_check pattern), src/lib/counties.ts, src/lib/fl-counties.ts

## Tests
RLS test; check-constraint test.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
