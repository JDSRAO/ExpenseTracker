**Status:** planned

# Consistent Loading, Error, and Success Foundation

## Goal

Give the Expense Tracker a consistent, understandable presentation for loading, ready, empty,
error, saving, success, and partial-success states while preserving existing local-ledger and
recovery behavior.

## User value

A normal user should be able to tell whether data is being loaded, ready, unavailable, or empty;
whether an action is still being processed; and whether an action succeeded, failed, or partly
succeeded. Messages should explain the next useful action without exposing database implementation
details.

## Scope

- Establish shared presentation contracts for loading, empty, error, saving, success, and
  partial-success states.
- Add reusable shared UI primitives where they remove repeated, inconsistent implementations.
- Apply the foundation to the primary read and entry surfaces:
  - Reports and report detail
  - Transactions
  - Budgets
  - Accounts
  - Fast Entry
  - Goals
  - Workspace switching
- Reuse existing repository recovery types and retry rules.
- Standardize success feedback and busy feedback where an existing workflow already completes an
  action.

## Explicit exclusions

- No accounting or money-calculation changes.
- No database or migration changes.
- No optimistic update that presents financial data as saved before posting succeeds.
- No automatic synchronization or network behavior.
- No changes to existing transaction stages or navigation structure.
- No ambient motion, particles, or new animation dependency.
- No changes to the existing local database when recovery fails.

## Assumptions

- `useRepositoryData` is the existing shared read-state mechanism.
- `RecoveryInfo` is the source of truth for repository-load and retry behavior.
- Shared UI primitives belong in `@expense/ui`; screen-specific copy and state selection belong in
  the mobile app.
- Empty data and unavailable data are separate states.
- Existing financial values continue to come from ledger-derived services and report read models.

## Alternatives considered

1. **Screen-by-screen copy and layout fixes**
   Adjust each screen independently.
   - Trade-off: Fastest for a few screens, but leaves different terminology and recovery behavior.
2. **Large global state machine**
   Centralize every loading and mutation state across the app.
   - Trade-off: Broad, risky, and incompatible with screen-specific repository workflows.
3. **Shared presentation primitives with existing data hooks**
   Define shared visual primitives and use the existing `useRepositoryData` and `RecoveryInfo`
   contracts for state decisions.
   - Trade-off: Requires focused adoption and tests, but is the smallest coherent foundation.

Recommended: shared presentation primitives with existing data hooks.

## Current behavior

Repository screens use [useRepositoryData.ts](../../../../apps/mobile/src/hooks/useRepositoryData.ts),
which exposes `data`, `loading`, `error`, and typed `recovery` information. Shared `EmptyState`,
buttons, and cards live in
[components.tsx](../../../../packages/ui/src/components.tsx). Shared success feedback is currently
provided by [toast.tsx](../../../../packages/ui/src/toast.tsx).

Repeated screen implementations currently combine `ActivityIndicator`, `EmptyState`, inline
recovery text, and custom buttons differently. This makes loading and failure surfaces vary in
hierarchy, copy, and action placement.

## Proposed architecture

- In `@expense/ui`, add only presentation primitives that remove real repeated patterns:
  - stable loading state;
  - structured empty/error state;
  - inline process/busy state;
  - consistent status feedback.
- In mobile screens, select loading, ready, empty, error, and partial-success states from existing
  repository and mutation results.
- Keep exact money values and financial calculations in existing ledger/report services.
- Keep retryability decisions based on existing `RecoveryInfo.retryability`.
- Preserve unsaved form values when repository options fail or a retry occurs.

## UX state rules

- **Loading:** Preserve the screen's layout shape and explain what is loading when useful. Avoid
  replacing a populated screen with an unrelated full-page spinner during refresh.
- **Ready:** Show the exact existing result and normal actions.
- **Empty:** Explain that no records exist and offer the most useful creation or refresh action.
- **Unavailable:** Explain that data could not be loaded and offer retry or restore only when
  supported by the existing recovery contract.
- **Saving:** Lock or busy-disable only the affected submit action, keep entered values visible,
  and prevent duplicate submission.
- **Success:** Use concise confirmation and the existing return/navigation behavior.
- **Partial success:** Name what succeeded, what failed, and which retry is safe.
- **Stale or interrupted:** Do not claim success without a completed operation. Keep the user in a
  recoverable state.

## Copy conventions

- Prefer: “Could not load transactions” over technical database language.
- Prefer: “Try again” for retryable local repository failures.
- Prefer: “Restore a compatible backup” for a non-retryable restore requirement.
- Do not say “saved” until the journal or mutation completes.
- Do not say “deleted” when the operation archives or preserves history.
- For partial success, describe the completed and incomplete parts separately.

## Accessibility

- Loading and success states expose clear accessible labels or live regions.
- Error and recovery states remain reachable by screen readers.
- Busy actions expose `disabled` and `busy` states.
- Stable layout and reading order remain intact under text scaling.
- Touch targets remain at least 44 pt on iOS and 48 dp on Android.
- Reduced Motion behavior is preserved; no essential state depends on animation.
- Color is never the only indicator of loading, success, warning, or failure.

## Risks

- Some screens have genuinely different empty and unavailable actions.
- Replacing all spinners may expose layout shifts or stale data.
- Shared components can become too abstract if they model mutation-only cases.
- Partial-success cases need specific copy and may not share one generic contract.
- A shared presentation may need to preserve existing recovery titles and descriptions.

## Task list

1. [001 - Define state contract](tasks/001-define-state-contract.md)
2. [002 - Add shared state primitives](tasks/002-add-shared-state-primitives.md)
3. [003 - Apply foundation to reports and transactions](tasks/003-reports-and-transactions-states.md)
4. [004 - Apply foundation to budgets and accounts](tasks/004-budgets-and-accounts-states.md)
5. [005 - Apply foundation to entry and goals](tasks/005-entry-and-goals-states.md)
6. [006 - Apply foundation to workspace and form loading](tasks/006-workspace-and-form-states.md)
7. [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md)

## Dependencies

- Task 002 depends on 001 for the presentation contract.
- Tasks 003-006 depend on 002 for reusable primitives.
- Tasks 004 and 006 may proceed in parallel after 002.
- Task 007 depends on all implementation tasks and required verification.

## Acceptance criteria

- **AC1:** Shared loading, empty, unavailable, saving, success, and partial-success contracts exist
  and are typed.
- **AC2:** Primary read screens distinguish loading, ready, empty, and unavailable states.
- **AC3:** Retry actions appear only for retryable states; restore guidance appears only for
  non-retryable states.
- **AC4:** Fast Entry and other mutations expose duplicate-safe busy, failure, and success behavior.
- **AC5:** Success and partial-success copy accurately describes completed operations.
- **AC6:** Shared UI remains accessible, text-scalable, and compatible with light and dark themes.
- **AC7:** Existing financial values and ledger behavior remain unchanged.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Define state contract](tasks/001-define-state-contract.md), [002 - Add shared state primitives](tasks/002-add-shared-state-primitives.md) | Shared UI tests, typecheck, lint |
| AC2 | [003 - Apply foundation to reports and transactions](tasks/003-reports-and-transactions-states.md), [004 - Apply foundation to budgets and accounts](tasks/004-budgets-and-accounts-states.md) | Focused screen tests |
| AC3 | [003 - Apply foundation to reports and transactions](tasks/003-reports-and-transactions-states.md) through [006 - Apply foundation to workspace and form loading](tasks/006-workspace-and-form-states.md) | Recovery and screen tests |
| AC4 | [005 - Apply foundation to entry and goals](tasks/005-entry-and-goals-states.md) | Fast Entry and goal tests |
| AC5 | [002 - Add shared state primitives](tasks/002-add-shared-state-primitives.md), [005 - Apply foundation to entry and goals](tasks/005-entry-and-goals-states.md) | Toast and mutation tests |
| AC6 | [002 - Add shared state primitives](tasks/002-add-shared-state-primitives.md), [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md) | Mobile/UI tests and accessibility/device checks |
| AC7 | [003 - Apply foundation to reports and transactions](tasks/003-reports-and-transactions-states.md) through [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md) | Existing mobile tests; accounting tests only if accounting behavior is touched |
