# 003 - Consolidate entry layout

**Status:** done

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define type-switch state](001-define-type-switch-state.md)
- [002 - Add transaction-type selector](002-add-transaction-type-selector.md)

## Goal

Replace the capture/details stage split with one concise, scrollable entry layout.

## Scope

- Put amount, description/merchant, and required type-specific fields directly in the form.
- Keep split controls, note, and receipts under More details.
- Preserve existing dropdown, date picker, validation anchor, and first-error scrolling behavior.
- Auto-expand More details when a hidden field fails validation.
- Preserve loading, empty, retry, unavailable-option, and repeat-draft states.
- Preserve cancellation/discard confirmation and receipt staging.

## UX invariants

- More details never hides a required field without a visible summary or error.
- Opening optional details does not move or reset required values.
- Text scaling and keyboard height preserve access to the primary review action.
- The last row remains reachable above keyboard and safe-area boundaries.

## Tests

Extend `FastEntryScreen.test.tsx` for:

- Required common fields remain visible.
- More details contains only optional controls.
- Hidden validation expands the relevant disclosure.
- Receipt and repeat behavior survives consolidation.
- Loading, retry, cancel, and submission-error states remain usable.

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting`

## Completion criteria

- The Fast Entry route presents one scrollable form instead of capture/details stage screens.
- Existing type-specific fields remain complete and reachable.
- More details disclosure behavior is deterministic.
- Existing recovery behavior remains visible and actionable.
