**Status:** pending

# 002 - Audit Affected Surfaces

[Back to plan](../plan.md)

## Prerequisites

- [001 - Define visual roles](001-define-visual-roles.md)

## Goal

Identify the smallest set of dashboard, transaction, report, account, and budget surfaces that must
change to establish the system consistently.

## Files and packages to inspect

- [DashboardScreen.tsx](../../../../../apps/mobile/src/screens/DashboardScreen.tsx)
- [TransactionsScreen.tsx](../../../../../apps/mobile/src/screens/TransactionsScreen.tsx)
- [ReportsScreen.tsx](../../../../../apps/mobile/src/screens/ReportsScreen.tsx)
- [AccountsScreen.tsx](../../../../../apps/mobile/src/screens/AccountsScreen.tsx)
- [BudgetsScreen.tsx](../../../../../apps/mobile/src/screens/BudgetsScreen.tsx)
- [TransactionRow.tsx](../../../../../apps/mobile/src/components/TransactionRow.tsx)

## Outcomes

- Record the primary, secondary, and utility priority for each screen.
- Mark cards that are structural and cards that should become rows or sections.
- Define responsive behavior at compact and intermediate widths.
- Identify loading, empty, error, text-scaling, and long-content states to verify.
- Produce a focused implementation map without changing source.

## Verification

- `pnpm --filter @expense/mobile test`
- Rendered or source-based layout review at supported phone widths.

## Completion criteria

- Affected components are classified into hero, section, row, utility, and error roles.
- No unrelated screen or accounting behavior is included.
- The implementation scope is limited to directly affected surfaces.
