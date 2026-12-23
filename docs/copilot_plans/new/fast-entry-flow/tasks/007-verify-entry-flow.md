**Status:** pending

# 007 - Verify Entry Flow

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)
- [002 - Add capture stage](002-add-capture-stage.md)
- [003 - Organize details stage](003-organize-details-stage.md)
- [004 - Add review and confirmation](004-add-review-and-confirmation.md)
- [005 - Preserve advanced entry variants](005-preserve-advanced-entry-variants.md)
- [006 - Add staged entry tests](006-add-staged-entry-tests.md)

## Goal

Verify staged entry across mobile layouts, themes, text scaling, validation, and real posting.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- Live phone walkthrough for expense and one advanced variant.

## Outcomes

- Confirm capture is concise and details/review remain usable.
- Confirm keyboard, safe-area, narrow-width, and text-scaling behavior.
- Confirm loading, empty, validation, receipt, cancel, and submission failures.
- Confirm no duplicate submission after retry or attachment failure.
- Confirm posted transaction and repeat-draft behavior remain consistent.

## Completion criteria

- All required commands pass or have a repository-specific recorded blocker.
- The common expense flow is reachable in fewer visible choices than the current form.
- Every financial invariant remains covered by accounting tests.
