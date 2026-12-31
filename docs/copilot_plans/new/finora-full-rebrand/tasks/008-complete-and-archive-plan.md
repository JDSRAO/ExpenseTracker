**Status:** blocked

# 008 - Complete and Archive the Finora Rebrand Plan

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define the Finora Brand Contract](001-define-finora-brand-contract.md)
- [002 - Create Reusable Finora Brand Assets](002-create-finora-brand-assets.md)
- [003 - Implement Shared Theme and Typography](003-implement-finora-theme.md)
- [004 - Apply the Finora Identity to Mobile Surfaces](004-apply-finora-mobile-identity.md)
- [005 - Rename App Configuration and Native Identifiers](005-rename-app-identifiers.md)
- [006 - Rebrand Exports and Release Metadata](006-rebrand-exports-and-release.md)
- [007 - Verify the Complete Rebrand](007-verify-finora-rebrand.md)

## Goal

Audit the plan, mark it complete only after all work and verification pass, and move the complete
folder from `docs/copilot_plans/new/` to `docs/copilot_plans/completed/`.

## Outcomes

- Verify every task is `done`.
- Verify the plan status can be `completed`.
- Verify every required verification in task 007 passed.
- Rebase relative Markdown links affected by the archive move.
- Update any new or completed plans that link to this plan’s former location.
- Verify all links resolve after the move.

## Verification

- Audit `plan.md` status and every task status.
- Re-run or confirm the verification set in [007](007-verify-finora-rebrand.md).
- Use repository-relative link checks before and after the move.

## Completion criteria

- Set this task to `done` and the plan to `completed`.
- Move the entire plan folder only after all prerequisites are done and verification passes.
- Do not archive if any required verification is missing or failed.

## Blocker

Task 007 is blocked by the unavailable Android APK build environment. The archive task cannot
complete or move the plan folder until every prerequisite is `done` and task 007 verification
passes.
