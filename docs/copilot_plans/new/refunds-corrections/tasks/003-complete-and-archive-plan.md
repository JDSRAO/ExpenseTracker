# Complete and archive plan

**Status:** pending
**Plan:** [Refunds and corrections](../plan.md)

## Goal and scope
Audit every preceding task, confirm required verification, persist completed statuses, and move this entire plan folder to `docs/copilot_plans/completed/refunds-corrections/`.

## Dependencies and files to inspect
Depends on `001-refund-links-and-atomic-posting` and `002-refund-correction-ui-and-verification`.

**Prerequisite task files:** [001 - Refund links and posting](001-refund-links-and-atomic-posting.md); [002 - Refund and correction UI](002-refund-correction-ui-and-verification.md).

## Outcomes and invariants
Keep the plan under `docs/copilot_plans/new/` until all prerequisite task statuses are `done`, all required verification has passed, and the plan status is eligible to become `completed`. Then set this task to `done`, set the plan to `completed`, move the whole folder, and verify all links resolve in the completed location.

## Verification and docs
Verify each plan/task status field, every prerequisite completion criterion and verification section, and the documented acceptance-criteria evidence. If any task is not `done`, verification is missing or failed, or the plan status is not eligible, leave the folder under `new/` and correct the blocker.

## Completion criteria
All preceding tasks are `done`, required verification has passed, this task is `done`, the plan is `completed`, and the whole folder resolves at `docs/copilot_plans/completed/refunds-corrections/`.
