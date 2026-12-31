# Premium UX Recommendations

**Status:** Reference recommendations — not approved implementation

These recommendations define a premium, calm, trustworthy visual direction for Finora.
They preserve the existing warm-gold and charcoal brand and do not change ledger behavior,
navigation contracts, financial calculations, database behavior, or roadmap status.

## 1. Decisive screen hierarchy

Give every screen one clear priority and keep secondary financial information quieter.

- Reports should lead with net cash flow.
- Budgets should lead with available to spend.
- Accounts should lead with the selected account balance.
- Transactions should lead with the record list.
- Goals should lead with progress toward the active goal.

**Purpose:** Help users recognize what matters first and reduce visual competition.

## 2. Refined financial typography

Use a clear financial type hierarchy:

- Distinctive hero amount.
- Smaller supporting amounts.
- Tabular numerals for scanability.
- Visible labels for positive and negative values.
- No truncation or `adjustsFontSizeToFit` for financial values.

**Purpose:** Make exact financial data easy to read, verify, and trust.

## 3. Dashboard information density

Structure overview content as:

1. One hero snapshot.
2. Three or four compact metrics.
3. One ranked, ledger-derived insight.
4. Quick report and management shortcuts.
5. Advanced reports behind progressive disclosure.

**Purpose:** Show the big picture without overcrowding or repeating equal-weight cards.

## 4. Ledger-derived insights

Use short factual observations when the existing data supports them, such as spending comparisons,
category budget usage, and highest source-account spending.

Every insight should:

- State the selected period.
- Use exact ledger-derived values.
- Provide a clear drill-down.
- Avoid forecasts or financial advice.

**Purpose:** Turn data into understandable guidance without implying prediction or judgment.

## 5. Premium loading, empty, and error states

Align loading and recovery screens with the final layout:

- Use layout-matched loading placeholders for repeatable content.
- Keep existing values visible during supported refresh operations.
- Separate “nothing exists” from “data is unavailable.”
- Explain what happened in plain language.
- Offer retry or restore only when the existing recovery contract supports it.

**Purpose:** Keep the app calm and reassuring during waiting and failure.

## 6. Transaction detail

Present transaction information as a clear financial record:

- Transaction and merchant header.
- Posted or awaiting-posting status.
- Source, destination, category, date, and amount.
- Receipt evidence.
- Correction or reversal action.
- Clear statement that original history remains preserved after a correction.

**Purpose:** Give users complete context and visible financial-history trust.

## 7. Lightweight filter sheets

Make filtering feel immediate and reversible:

- Show live constraints.
- Show the result count before applying.
- Keep reset and apply actions clear.
- Show compact applied-filter context after dismissal.
- Preserve period and search context.

**Purpose:** Help users know exactly what changed and which data is being shown.

## 8. Subtle haptic hierarchy

Use haptics only for meaningful moments:

- Successful transaction posting.
- Workspace or category selection.
- Refresh completion.
- Destructive confirmation.

Avoid haptics for ordinary scrolling, typing, filters, or every button press.

**Purpose:** Make the app feel precise and responsive without becoming intrusive.

## 9. Spatial transition continuity

Use continuity only where a real relationship exists:

- Transaction row to transaction detail.
- Report card to report detail.
- Budget card to budget editor.
- Account card to account summary.
- Goal card to goal detail.
- Workspace header to workspace switcher.

**Purpose:** Help users understand where they came from and where they are going.

## 10. First-run trust onboarding

Use a short, optional introduction to explain only essential concepts:

- Workspaces separate financial records.
- Accounts organize exact ledger entries.
- Budgets use posted expense activity.
- Corrections preserve history.
- Data is stored locally.
- Backup and restore exist in Settings.

**Purpose:** Build confidence before users make their first financial decision.

## 11. Search and result context

Make search behavior explicit:

- Show active result counts.
- Keep search context visible.
- Preserve relevant scroll position.
- Distinguish no matches from unavailable data.
- Provide a clear reset action.
- Do not imply search coverage for fields that are not indexed.

**Purpose:** Make search feel predictable and avoid false certainty.

## 12. Success and correction language

Use calm, specific confirmations:

- “Transaction posted.”
- “Correction created — original history preserved.”
- “Workspace switched.”
- “Backup restored.”
- “Changes were not saved.”

Use visible status icons and text, not color alone. Reserve celebration-style effects for genuine
milestones, not routine saves.

**Purpose:** Provide immediate confidence while accurately describing financial consequences.

## Implementation guardrails

- Keep accounting, money, and report calculations outside React Native presentation components.
- Preserve exact minor-unit values and immutable ledger history.
- Preserve platform navigation, Back behavior, edge gestures, safe areas, text scaling, and touch
  targets.
- Honor Reduce Motion and provide a meaningful non-spatial state alternative.
- Test success and correction copy against actual operation outcomes.
- Prefer reusable shared patterns over isolated screen decoration.
