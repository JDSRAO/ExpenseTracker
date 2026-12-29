**Status:** pending

# 008 - Complete and archive plan

[Back to plan](../plan.md)

## Goal

Audit implementation status, required verification, and links before filing the plan.

## Dependencies

- [001 - Update navigation contracts](001-update-navigation-contracts.md)
- [002 - Build Reports landing layout](002-build-reports-landing-layout.md)
- [003 - Build Account analysis screen](003-build-account-analysis-screen.md)
- [004 - Link report management actions](004-link-report-management-actions.md)
- [005 - Add report states and recovery](005-add-report-states-and-recovery.md)
- [006 - Add focused navigation and report tests](006-add-focused-navigation-and-report-tests.md)
- [007 - Verify responsive and native behavior](007-verify-responsive-and-native-behavior.md)

## Audit

Before changing status or moving the folder:

1. Verify every task file is `done`.
2. Set the plan to `completed` only if every acceptance criterion is supported by completed task
   verification.
3. Confirm mobile, reporting, accounting, typecheck, lint, and available build results.
4. Verify every plan/task link resolves from `docs/copilot_plans/new/reports-goals-navigation/`.
5. Rebase external relative links whose resolution would change after the move.
6. Move the whole folder to
   `docs/copilot_plans/completed/reports-goals-navigation/`.
7. Update incoming links in other new/completed plans that targeted the former location.
8. Verify links after the move.

## Completion criteria

- All preceding tasks are `done`.
- All required verification has passed or is recorded as an explicit unavailable native-device gap.
- The plan status is changed to `completed`.
- This task is changed to `done`.
- The folder is moved to `docs/copilot_plans/completed/reports-goals-navigation/`.
- No broken internal or external links remain.
