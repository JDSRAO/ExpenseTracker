# 004 - Complete and archive plan

**Status:** pending

Plan: [Transaction receipt attachments](../plan.md)

## Goal and scope

Audit implementation status, required verification, backup compatibility, and plan links before archiving.

## Prerequisites and verified files

Depends on [001 - Define media and backup container contract](001-media-and-backup-contract.md), [002 - Persist attachment metadata and local files](002-attachment-persistence-and-storage.md), and [003 - Add transaction UI and media-aware backup/restore](003-attachment-ui-and-backup-restore.md). Review this plan, all tasks, `docs/roadmap.md`, backup/schema guidance, and incoming plan links.

## Completion and archive gate

Confirm the persisted plan and every task status are consistent; require tasks 001–003 `done`; confirm import-export, database, mobile, typecheck, lint, and build verification passed, including old-backup compatibility and failed-restore recovery. Otherwise leave this folder in `new/`. Before moving, rebase any external relative links whose targets would change. When the audit passes, set this task `done` and the plan `completed`, move the whole folder to `docs/copilot_plans/completed/transaction-receipts/`, update the roadmap and any incoming plan links to the completed location, and verify all internal, external, and incoming links after the move.
