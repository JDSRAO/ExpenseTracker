# 007 - Record ADR 0007 and update docs

**Status:** pending

Plan: [workspace-currency-policy](../plan.md)

## Prerequisites

- [002 - Guard and atomic currency change in the database](002-guard-and-atomic-currency-change.md)
- [005 - Workspace creation and settings currency UI](005-workspace-creation-and-settings-ui.md)
- [006 - Remove the account currency picker](006-remove-account-currency-picker.md)

## Goal

Documentation matches the shipped behavior. The decision is recorded as an ADR.

## Scope

- Create `docs/adrs/0007-workspace-currency.md`. It supersedes ADR 0004 for MVP. Note that 0005 is already taken.
- Mark `docs/adrs/0004-multi-currency.md` as superseded by 0007 for MVP. Keep its FX content for the future multi-currency mode.
- Update `docs/accounting-rules.md` (lines 39–40) for one currency per workspace and the dormant FX rule.
- Update `docs/copilot_plans/new/MVP.MD` (line 423, "reporting currency selector") to describe the chosen behavior.
- Update the schema guide and data dictionary if they list account currency as user-editable (locate in this task).
- Update the roadmap status only if the repository convention requires it. Do not change it silently.

## Steps

1. Draft ADR 0007 with context, decision, consequences, and the lock rule.
2. Update ADR 0004 status and the accounting rules.
3. Update MVP and any schema or data dictionary entries found in this task.
4. Re-read each changed doc against the shipped code.

## Completion criteria

- [ ] ADR 0007 exists and is linked from ADR 0004.
- [ ] Accounting rules state one currency per workspace.
- [ ] No doc still says accounts can choose their own currency.

## Verification

- Documentation only. Re-read each changed file. Run `pnpm test:accounting` to confirm nothing else changed in behavior.
