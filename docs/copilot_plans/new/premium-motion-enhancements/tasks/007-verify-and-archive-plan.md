**Status:** pending

# 007 - Verify and Archive Plan

[Back to plan](../plan.md)

## Dependencies

- [001 - Shared motion foundation](001-shared-motion-foundation.md)
- [002 - Tab and workspace continuity](002-tab-and-workspace-continuity.md)
- [003 - Fast Entry motion](003-fast-entry-motion.md)
- [004 - Report and budget transitions](004-report-and-budget-transitions.md)
- [005 - Transaction and toast feedback](005-transaction-and-toast-feedback.md)
- [006 - Goals and focal success](006-goals-and-focal-success.md)

## Goal

Complete device, accessibility, and automated verification, then archive the plan only after every
required gate passes.

## Verification

- `pnpm --filter @expense/ui test`
- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test:accounting` if any implementation task touched accounting behavior
- Android emulator/device check for normal and Reduce Motion
- iOS simulator/device check for normal and Reduce Motion
- Dark/light theme check
- Large text/font-scale check
- Interrupted tab, workspace, stage, filter, and toast interaction check

## Completion gate

1. Verify every task file is `done`.
2. Verify [plan.md](../plan.md) is `completed`.
3. Confirm all required verification has passed.
4. If any task is blocked or verification failed, keep the plan under
   `docs/copilot_plans/new/premium-motion-enhancements/`, correct the status or blocker, and do not
   archive it.
5. When all gates pass, set this task to `done`, set the plan status to `completed`, then move the
   complete folder to `docs/copilot_plans/completed/premium-motion-enhancements/`.
6. Rebase external relative Markdown links after the move and update incoming links in other plans
   that target the former location.
7. Verify every plan/task link resolves after the move.
