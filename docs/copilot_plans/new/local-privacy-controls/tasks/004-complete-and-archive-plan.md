# 004 - Complete and archive plan

**Status:** pending

Plan: [On-device privacy controls](../plan.md)

## Goal and scope

Audit task statuses, required verification, documentation, and links before filing this plan.

## Prerequisites and verified files

Depends on [001 - Verify platform APIs and lock contract](001-platform-auth-and-lock-contract.md), [002 - Implement local lock and preview redaction](002-local-lock-and-preview-redaction.md), and [003 - Verify, document, and complete](003-privacy-verification-and-docs.md). Review this plan, task files, `docs/roadmap.md`, and incoming links.

## Completion and archive gate

Confirm the persisted plan and every task status are consistent; require tasks 001–003 to be `done`; confirm mobile tests, typecheck, lint, build, required device smoke tests, and privacy copy review passed. Otherwise keep the folder in `new/`. Before moving, rebase any external relative links whose targets would change. When the audit passes, set this task to `done` and plan to `completed`, move the whole folder to `docs/copilot_plans/completed/local-privacy-controls/`, update the roadmap and any incoming plan links to the completed location, and verify all internal, external, and incoming links after the move.
