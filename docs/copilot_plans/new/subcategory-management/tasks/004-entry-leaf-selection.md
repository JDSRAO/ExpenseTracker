# 004 - Apply exact leaves to entry

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Make every transaction category picker consume only exact eligible standalone or child leaves.

## Dependencies

Depends on [001 - Define hierarchy contracts](001-hierarchy-contracts.md).

**Prerequisite task files:** [001 - Define hierarchy contracts](001-hierarchy-contracts.md).

## Scope

Update shared entry options and the relevant mobile workflows:

- Fast Entry, details, splits, card purchase, and transfer fee.
- Repeat past transaction and recurring templates.
- Correction/refund category selection.
- Category filters and transaction detail presentation.

Parent names may be section headings only. Standalone leaves appear in a separate section.
Show full leaf paths in review and stale-selection recovery.

## Test-first step

Update `apps/mobile/src/screens/FastEntryScreen.test.tsx`,
`apps/mobile/src/screens/entryForm.test.tsx`, and relevant filter/detail tests for:

- parent with active children is excluded;
- standalone leaf remains selected;
- child leaf shows `Parent -> Child`;
- split rows use exact leaves;
- stale/archived/non-leaf selections require replacement.

Run before implementation:

`pnpm --filter @expense/mobile test`

The test is expected to fail because entry options are flat and hierarchy metadata is absent.

## Implementation outcomes

- Shared entry options expose hierarchy and exact-leaf eligibility.
- All category consumers use the same list rules.
- Review UI uses full category paths.
- Invalid stale selections are explicitly recoverable.

## Verification and docs

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- Run device-level accessibility checks for search, dropdown selection, review, text scaling,
  TalkBack/VoiceOver, and stale-selection recovery.

## Completion criteria

- No transaction workflow can submit a parent with active children.
- Split and standalone category paths are unambiguous.
- Repeat/recurring drafts handle unavailable selections safely.
