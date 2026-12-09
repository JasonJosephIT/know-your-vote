# 03 Migration: source_endpoint registry

Status: blocked by 01
Type: task
Blast radius: high

Spec: §2.2

## What to build
`source_endpoint` with module, adapter, cadence, terms_note, access_state, health_state, last_* fields, failure_count, median, go_live_at. No anon grants. Seed file generated from orange-sources.md rows (dry-run).

## Acceptance criteria
- [ ] floridapublicnotices row seeded access_state=permission_pending.
- [ ] apps.ocfl.net/countycalendar not seeded (403; county calendar uses orangecountyfl.net).
- [ ] go_live_at NULL for every seeded row.

## Where to look
docs/post-election/orange-sources.md, src/lib/news-sources.ts (existing per-outlet robots notes)

## Tests
RLS test: anon cannot read.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
