# 07 Migration: permit

Status: blocked by 01, 03; address column waits on founder decision (orange-sources.md §7 item 5)
Type: task
Blast radius: high

Spec: §2.6, decision 3

## What to build
`permit` table with no person/contractor/phone columns; selection_rule id; evidence block.

## Acceptance criteria
- [ ] Schema has no column matching /name|phone|email|contractor|owner/.
- [ ] RLS anon verified-only.

## Where to look
orange-sources.md §3 (Orlando ryhf-m453 columns to drop)

## Tests
Schema-introspection test for banned column names; RLS test.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
