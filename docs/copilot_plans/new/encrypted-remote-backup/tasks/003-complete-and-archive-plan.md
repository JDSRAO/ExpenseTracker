# Complete and archive plan

**Status:** pending
**Plan:** [Encrypted remote backup](../plan.md)

## Goal and scope
Audit every preceding task, confirm required verification, persist completed statuses, and move this entire plan folder to `docs/copilot_plans/completed/encrypted-remote-backup/`.

## Dependencies and files to inspect
Depends on `001-backup-threat-model-and-key-decision` and `002-encrypted-upload-and-restore`.

**Prerequisite task files:** [001 - Backup threat model and key decision](001-backup-threat-model-and-key-decision.md); [002 - Encrypted remote backup](002-encrypted-upload-and-restore.md).

## Outcomes and invariants
Keep the plan under `docs/copilot_plans/new/` until all prerequisite task statuses are `done`, all required verification has passed, and the plan status is eligible to become `completed`. Then set this task to `done`, set the plan to `completed`, move the whole folder, and verify all links resolve in the completed location.

## Verification and docs
Before moving, rebase external relative Markdown links in this plan/task set that would not resolve
to the same targets from `docs/copilot_plans/completed/`. After moving, update incoming relative
links in other new/completed plans that target this folder's former location, then verify all
affected internal and external links.

Verify each plan/task status field, every prerequisite completion criterion and verification section, and the documented acceptance-criteria evidence. If any task is not `done`, verification is missing or failed, or the plan status is not eligible, leave the folder under `new/` and correct the blocker.

## Completion criteria
All preceding tasks are `done`, required verification has passed, this task is `done`, the plan is `completed`, and the whole folder resolves at `docs/copilot_plans/completed/encrypted-remote-backup/`.
