# 008 - Verify and archive plan

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [001 - Confirm policy and run go/no-go check](001-confirm-policy-and-go-no-go.md)
- [002 - Guard and atomic currency change in the database](002-guard-and-atomic-currency-change.md)
- [003 - Expose currency change in the mobile repository](003-expose-currency-change-in-mobile-repository.md)
- [004 - Build the shared currency picker](004-shared-currency-picker.md)
- [005 - Workspace creation and settings currency UI](005-workspace-creation-and-settings-ui.md)
- [006 - Remove the account currency picker](006-remove-account-currency-picker.md)
- [007 - Record ADR 0007 and update docs](007-record-adr-and-update-docs.md)

## Goal

Confirm every task and acceptance criterion is complete and verified, then archive the plan.

## Audit

1. Every task file in `tasks/` is `done`, and its verification passed.
2. `plan.md` is `completed`.
3. Acceptance criteria AC-A1 to AC-A9 each have passing evidence.
4. Run the full validation:

```powershell
pnpm test:accounting
pnpm typecheck
pnpm lint
```

5. Check that all links in `plan.md` and the task files resolve.

## Archive

Only if the audit passes, move the whole folder:

`docs/copilot_plans/new/workspace-currency-policy/` → `docs/copilot_plans/completed/workspace-currency-policy/`

Then update any incoming relative links in other plans, and verify them.

If the audit fails, leave the plan in `new/` and report what is missing.

## Completion criteria

- [ ] Audit passes.
- [ ] Full validation passes.
- [ ] Folder is moved to `completed/` and links resolve.
