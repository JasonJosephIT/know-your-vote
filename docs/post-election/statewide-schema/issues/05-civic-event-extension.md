# 05 Migration: civic_event (pe2 01 + statewide columns)

Status: blocked by 01; supersedes or amends pe2 ticket 01 — coordinate, do not create two civic_event migrations
Type: task
Blast radius: high

Spec: §2.4

## What to build
pe2 civic_event plus kind community_event, jurisdiction_id, host_body, official_url, status (cancelled_per_source), last_rechecked_at, official_office_id, source_endpoint_id, evidence block.

## Acceptance criteria
- [ ] Exactly one civic_event migration exists across branches.
- [ ] Index on starts_at, jurisdiction_id.
- [ ] RLS anon verified-only.

## Where to look
claude/civics-app-strategy-redesign-22e49c:.scratch/pe2-this-week/issues/01-civic-event-migration.md

## Tests
RLS test; cancelled status round-trip.

## Ground rules (apply to every ticket)
- Read AGENTS.md first: this Next.js has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing route code.
- Neutrality (AGENTS.md): never pad, trim or frame to even out counts. A thin county is shown thin, with its reason.
- Spec §1 rules: text IDs never renamed, anon reads verified rows only, citation + evidence block required, dry-run by default, no score columns, no personal-data columns.
- Migrations: next free number at write time (coordinate with pe2 ticket 01), never edit applied ones. A human applies migrations live after review.
- Gate: `npm run typecheck && npm run lint && npm run verify`.

## Comments
