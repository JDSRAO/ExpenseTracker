**Status:** pending

# 003 - Organize Details Stage

[Back to plan](../plan.md)

## Dependencies

- [001 - Define staged entry state](001-define-staged-entry-state.md)
- [002 - Add capture stage](002-add-capture-stage.md)

## Goal

Group required and optional details around the chosen transaction type.

## Files and packages to inspect

- [FastEntryScreen.tsx](../../../../../apps/mobile/src/screens/FastEntryScreen.tsx)
- [entryFormValidation.ts](../../../../../apps/mobile/src/screens/entryFormValidation.ts)
- [components.tsx](../../../../../packages/ui/src/components.tsx)

## Outcomes

- Show category/account/payment mode fields according to transaction type.
- Keep merchant, date, note, split, and receipt in optional or secondary groups.
- Preserve the existing first-invalid-field scrolling and keyboard dismissal behavior.
- Explain unavailable or missing options with a next action.
- Prevent review until relevant required fields pass validation.

## Verification

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`

## Completion criteria

- The details stage exposes only type-relevant controls plus clearly optional fields.
- Validation errors return to the correct field and preserve entered values.
- No accounting result is calculated in React Native.
