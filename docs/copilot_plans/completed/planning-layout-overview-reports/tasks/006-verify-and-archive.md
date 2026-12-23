# 006 - Complete verification and archive the plan

**Status:** done

## Plan and prerequisites

- [Back to plan](../plan.md)
- Prerequisites:
  - [001 - Define period-aware Overview and shared layout contracts](001-period-layout-contracts.md)
  - [002 - Redesign the Overview screen](002-overview-screen.md)
  - [003 - Add the reusable floating add-transaction action](003-floating-add-action.md)
  - [004 - Redesign the Reports screen](004-reports-screen.md)
  - [005 - Add layout and interaction tests](005-layout-tests.md)

## Goal

Perform the final status audit and move this completed plan only after every prerequisite and required
verification has passed.

## Audit

Verify:

- [plan.md](../plan.md) and every task file list a valid status.
- Every task has the required implementation and verification outcome.
- All plan links and task links resolve before and after the move.
- The plan acceptance criteria AC-1 through AC-10 are met or explicitly blocked.
- `pnpm --filter @expense/mobile test` passes.
- `pnpm test:accounting` passes.
- `pnpm typecheck` passes.
- `pnpm lint` passes.
- Android/iOS or text-scaling verification is complete, or the remaining gap is explicitly documented.

## Verification audit

- Mobile: 24 test files passed, 139 tests passed.
- Accounting: ledger 26 tests passed; database 42 tests passed.
- Typecheck: 9 tasks passed.
- Lint: 9 tasks passed.
- Workspace test: passed.
- **Blocked:** Android/iOS physical-device or emulator layout and text-scaling verification remains
  incomplete and is not claimed as complete.

## Archive action

Before moving the folder:

1. Set this task to `done` only if every preceding task is `done`.
2. Set the plan status to `completed`.
3. Move the entire plan folder from `docs/copilot_plans/new/planning-layout-overview-reports/` to
   `docs/copilot_plans/completed/planning-layout-overview-reports/`.
4. Rebase external relative links so they continue to resolve from the completed location.
5. Update any links in other plans that refer to this former location.
6. Verify every internal and external Markdown link after the move.

If any prerequisite is not done or verification has failed, leave the plan under `new/`,
keep this task pending or blocked, and correct the remaining work.

## Completion criteria

- This task is marked `done`.
- The plan is marked `completed`.
- The folder exists only under `docs/copilot_plans/completed/planning-layout-overview-reports/`.
- All plan/task links resolve after the move.
