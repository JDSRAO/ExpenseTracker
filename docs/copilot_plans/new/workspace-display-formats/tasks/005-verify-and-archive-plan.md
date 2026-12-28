# 005 - Verify and archive plan

**Status:** pending

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [001 - Trace display paths and decide week boundary](001-trace-display-and-decide-week-boundary.md)
- [002 - Replace locale with display formats in the data layer](002-replace-locale-with-display-formats.md)
- [003 - Build the presets and the shared formatter](003-presets-and-shared-formatter.md)
- [004 - Formats settings UI](004-formats-settings-ui.md)

## Goal

Confirm every task and acceptance criterion is complete and verified, then archive the plan.

## Audit

1. Every task file in `tasks/` is `done`, and its verification passed.
2. `plan.md` is `completed`.
3. Acceptance criteria AC-B1 to AC-B8 each have passing evidence.
4. Run the full validation:

```powershell
pnpm test:accounting
pnpm typecheck
pnpm lint
```

5. Check that all links in `plan.md` and the task files resolve.

## Archive

Only if the audit passes, move the whole folder:

`docs/copilot_plans/new/workspace-display-formats/` → `docs/copilot_plans/completed/workspace-display-formats/`

Then update incoming relative links in other plans, and verify them. The link to `../workspace-currency-policy/plan.md` in `plan.md` must still resolve after the move.

If the audit fails, leave the plan in `new/` and report what is missing.

## Completion criteria

- [ ] Audit passes.
- [ ] Full validation passes.
- [ ] Folder is moved to `completed/` and links resolve.
