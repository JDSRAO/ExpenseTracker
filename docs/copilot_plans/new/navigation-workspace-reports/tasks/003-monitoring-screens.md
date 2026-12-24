# 003 - Refocus account and budget monitoring

**Status:** pending

## Goal

Make Accounts and Budgets useful monitoring surfaces with configuration links.

## Prerequisites

- [Main plan](../plan.md)
- [001 - Define navigation and report contracts](001-navigation-report-contracts.md)
- [002 - Add workspace settings](002-workspace-settings.md)

## Scope

Accounts:

- lead with ledger-derived assets and liabilities;
- retain account activity, reconciliation, card outstanding, and available credit;
- add “Manage accounts” navigation;
- replace setup-heavy primary actions with the management link.

Budgets:

- lead with active-period progress;
- show overall/category spent, limit, remaining, rollover, warning, and exceeded states;
- add “Manage budgets” navigation;
- replace setup-heavy primary actions with the management link.

Preserve ledger-derived values and existing archive confirmations.

## Verification and docs

- Run `pnpm --filter @expense/mobile test`.
- Run `pnpm test:accounting`.
- Run `pnpm --filter @expense/mobile typecheck`.

## Completion criteria

- Monitoring screens no longer present lifecycle setup as the default primary workflow.
- Empty states offer real management actions.
- Status copy is visible without relying on color.
- Account and budget values remain ledger/reporting derived.
