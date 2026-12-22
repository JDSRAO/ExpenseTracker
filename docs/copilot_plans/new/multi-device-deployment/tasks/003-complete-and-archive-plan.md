# Complete and archive plan

**Status:** pending
**Plan:** [Multi-device deployment](../plan.md)

## Goal and scope
Audit every preceding task, confirm required verification, persist completed statuses, and move this entire plan folder to `docs/copilot_plans/completed/multi-device-deployment/`.

## Dependencies and files to inspect
Depends on `001-device-lifecycle-and-bootstrap-design` and `002-multi-device-validation`.

**Prerequisite task files:** [001 - Device lifecycle and bootstrap](001-device-lifecycle-and-bootstrap-design.md); [002 - Multi-device validation](002-multi-device-validation.md).

## Outcomes and invariants
Keep the plan under `docs/copilot_plans/new/` until all prerequisite task statuses are `done`, all required verification has passed, and the plan status is eligible to become `completed`. Then set this task to `done`, set the plan to `completed`, move the whole folder, and verify all links resolve in the completed location.

## Verification and docs
Before moving, rebase external relative Markdown links in this plan/task set that would not resolve
to the same targets from `docs/copilot_plans/completed/`. After moving, update incoming relative
links in other new/completed plans that target this folder's former location, then verify all
affected internal and external links.

Verify each plan/task status field, every prerequisite completion criterion and verification section, and the documented acceptance-criteria evidence. If any task is not `done`, verification is missing or failed, or the plan status is not eligible, leave the folder under `new/` and correct the blocker.

## Completion criteria
All preceding tasks are `done`, required verification has passed, this task is `done`, the plan is `completed`, and the whole folder resolves at `docs/copilot_plans/completed/multi-device-deployment/`.
