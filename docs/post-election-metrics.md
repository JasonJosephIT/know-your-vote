# Post-election civic-habit metrics

P0-04 (spec rev3 §4.2, H02). Aggregate event names only — no accounts, no
personal data, no address, email, ZIP, raw URL, person identity or
persistent device ID in any property. Names live in
`src/lib/analytics.ts` (`CIVIC_HABIT_EVENTS`); this file is what each one
means and the question it answers. An unfired name is a defined name, not
a claim that data exists.

| Metric (event name) | Definition | The question it answers |
|---|---|---|
| `return_visit_7d` | A visit that happens 7–13 days after that same anonymous visitor's previous visit. Derived only from a privacy-preserving mechanism that already exists; no new identifier may be created for it. | Do people come back within a week, or is every session a one-off? |
| `return_visit_30d` | The same, 30–59 days after the previous visit. | Does the habit survive a month — the window the weekly email is for? |
| `officials_viewed` | A view of the officials lookup, directory or a person profile. | Are people using the "who represents me" surfaces once the ballot is behind us? |
| `this_week_viewed` | A view of the This Week surface. | Is the weekly update surface getting used? |
| `digest_signup` | A completed, explicit opt-in to the weekly email. | How many people want the email as their habit surface? |
| `digest_opened` | A real open of a delivered weekly email, recorded by the email delivery pipeline. | Do the emails get read? |
| `civic_card_shared` | A share action on a civic card. The only allowed property is a non-identifying surface label (for example `official-card`). | Do people pass anything on? |
| `take_part_clicked` | A click on a Take Part call to action. | Does the "do something next" step get used? |

## Measurement status (2026-11-06)

- `return_visit_7d` / `return_visit_30d`: **unmeasured.** Plausible's
  custom events carry no cross-visit identity, and this product stores no
  persistent device ID (anonymous by default). Nothing in the current
  privacy-preserving analytics derives a return visit, so these names stay
  unfired. If a server-derived method appears later it must be documented
  here before anything fires; do not add tracking to satisfy the metric.
- `digest_opened`: **unmeasured.** It needs the Phase 2 email pipeline's
  real delivery receipts. Never synthesize opens.
- `officials_viewed`, `this_week_viewed`, `take_part_clicked`: names
  defined now, fired when their Phase 1 surfaces ship (they do not exist
  yet).
- `digest_signup`: fires with the Phase 2 opt-in flow. Until then a
  reminder-signup is not a digest signup — do not report it as one.
- `civic_card_shared`: fires with the Phase 1 share-card work.

## Privacy-page disclosure check (no edit in this ticket)

Adding these names does not collect anything new today: nothing is
currently fired that was not already fired, and no identifier is added.
When the Phase 1/2 surfaces start firing `officials_viewed`,
`this_week_viewed`, `civic_card_shared`, `take_part_clicked`,
`digest_signup` and `digest_opened`, the privacy page should gain one
plain sentence that aggregate page/email usage events measure whether the
civic-habit features are used. That copy change is a later ticket — listed
here so it is not forgotten (spec rev3 §4.2).
