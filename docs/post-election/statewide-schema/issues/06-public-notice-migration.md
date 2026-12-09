# 06 Migration: public_notice

Status: blocked by 01, 03
Type: task
Blast radius: high

Spec: §2.5, decision 3

## What to build
`public_notice` with notice_type CHECK allowlist (hearing, ordinance, zoning, budget, bid), first_published_on, hearing_at, source_url, publisher, evidence block. No full-text column.

## Acceptance criteria
- [ ] Insert with notice_type foreclosure/probate/name_change fails.
- [ ] No column can hold notice body text.
- [ ] RLS anon verified-only.

## Where to look
orange-sources.md §2

## Tests
Constraint test; RLS test.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
