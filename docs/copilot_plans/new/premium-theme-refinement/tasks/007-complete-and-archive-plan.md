**Status:** pending

# 007 - Complete and Archive Plan

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define theme token roles](001-define-theme-token-roles.md)
- [002 - Audit theme and component usage](002-audit-theme-and-component-usage.md)
- [003 - Implement shared theme roles](003-implement-shared-theme-roles.md)
- [004 - Restyle dashboard and entry surfaces](004-restyle-dashboard-and-entry-surfaces.md)
- [005 - Restyle ledger and supporting screens](005-restyle-ledger-and-supporting-screens.md)
- [006 - Verify themes and responsive states](006-verify-themes-and-responsive-states.md)

## Goal

Audit every status and required verification before archiving the completed plan.

## Completion criteria

- Verify every task is `done`.
- Verify the plan status is `completed`.
- Confirm all required verification for the implementation tasks and this task has passed.
- If any task is blocked or verification is missing or failed, leave the plan under `new/`,
  correct the status or resolve the blocker, and do not archive it.
- Before moving the folder, rebase external relative Markdown links that would change resolution
  after relocation.
- Move the entire folder from
  `docs/copilot_plans/new/premium-theme-refinement/` to
  `docs/copilot_plans/completed/premium-theme-refinement/`.
- Update incoming relative links in other plans that point to the old location.
- Verify every internal and external Markdown link still resolves after the move.
- Set this task to `done` and the plan to `completed` only after the audit passes.
