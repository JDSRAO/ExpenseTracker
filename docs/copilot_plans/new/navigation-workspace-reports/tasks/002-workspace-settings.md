# 002 - Add workspace settings

**Status:** pending

## Goal

Create a clearly scoped workspace-settings area separate from app settings.

## Prerequisites

- [Main plan](../plan.md)
- [001 - Define navigation and report contracts](001-navigation-report-contracts.md)

## Scope

- Add workspace-settings navigation through the workspace header.
- Identify the active workspace in the screen heading.
- Link existing Accounts and Budgets editors, Categories, Payment modes, Recurring transactions, Reconciliation, and Goals.
- Preserve app Settings for appearance, reminders, import, backup/restore, privacy, and sync status.
- Reuse existing editor routes and confirmation behavior.

Do not duplicate account/budget CRUD logic.

## Verification and docs

- Run `pnpm --filter @expense/mobile test`.
- Run `pnpm --filter @expense/mobile typecheck`.
- Update mobile navigation tests if route names or labels change.

## Completion criteria

- Workspace settings opens for the active workspace.
- App settings and workspace settings have distinct titles and scope.
- Existing account/budget/category/payment/recurring/editor routes remain reachable.
- Cancel/save/archive return navigation is explicit and predictable.
