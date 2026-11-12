# 04 Migration + compute: coverage_status labels

Status: blocked by 03
Type: task
Blast radius: high

Spec: §2.3, plan A.1, B.3

## What to build
`coverage_status` table and a pure function src/lib/coverage-status.ts that computes label + reason from endpoint health and completeness checks. Anon reads label, reason, paused_since, computed_at.

## Acceptance criteria
- [ ] covered only when all endpoints healthy and completeness passed.
- [ ] One broken endpoint downgrades to partial/paused automatically.
- [ ] Zero items vs non-zero 28-day median => degraded, never 'nothing there' (criterion 7).
- [ ] Reason strings describe our pipeline, never the county; banned-terms check passes.

## Where to look
src/lib/coverage.ts (existing wording), docs/voice-and-tone.md

## Tests
Unit tests for every label transition; failure drill fixture.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
