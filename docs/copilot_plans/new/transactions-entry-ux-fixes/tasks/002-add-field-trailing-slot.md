# 002 - Add Field trailing slot

**Status:** pending

## Goal

Let the shared `Field` component render an optional trailing control (for example, a clear button and a filter icon) inside the input container.

## Prerequisites

None. Can run in parallel with [001](001-fix-amount-keyboard-and-validation.md).

Main plan: [../plan.md](../plan.md)

## Scope

- [components.tsx](../../../../../packages/ui/src/components.tsx) around lines 600–625: add an optional `trailing?: React.ReactNode` prop to `Field`. Render it inside the input row, after the `TextInput`.
- Keep the layout and styling of existing callers unchanged when `trailing` is not passed.

## Invariants

- The prop is optional and purely additive. Existing `Field` callers render the same output.
- The trailing node does not change the `TextInput` value, error text, or label behavior.

## Test-first step

1. In the existing `packages/ui` test files, add a focused test that renders `Field` with a `trailing` node and asserts the node is present next to the input. Use the file that already tests `Field`, if one exists. Otherwise, add the test to the existing test file for `components.tsx`.
2. Run `pnpm --filter @expense/ui test` and confirm the new test fails because the prop is not rendered.

## Implementation

Add the prop and render it. Then rerun the same command until it passes.

## Verification

- `pnpm --filter @expense/ui test` passes.
- `pnpm --filter @expense/ui typecheck` passes.
- `pnpm --filter @expense/ui lint` passes.

## Completion criteria

- [ ] Failing test written first, then the prop added.
- [ ] Existing `Field` callers unchanged (no changed props or defaults).
- [ ] Tests, typecheck, and lint pass for `@expense/ui`.
- [ ] Status set to `done` in this file and in [../plan.md](../plan.md) when this task is complete.
