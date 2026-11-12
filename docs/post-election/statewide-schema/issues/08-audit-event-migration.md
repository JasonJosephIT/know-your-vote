# 08 Migration: audit_event (append-only)

Status: blocked by 01
Type: task
Blast radius: high

Spec: §2.7, §3, plan B.5–B.7

## What to build
`audit_event` append-only: trigger rejects UPDATE/DELETE; no anon/authenticated grants. Helper in src/lib to write one row per automatic or human decision.

## Acceptance criteria
- [ ] UPDATE and DELETE raise.
- [ ] Every Class 1 auto-publish writes an audit row (test via dry-run ingest).

## Where to look
migration 0050 (content-freeze guard pattern), src/lib/admin/review.ts

## Tests
Trigger test; anon cannot read.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
