# Account reconciliation

**Status:** planned

## Goal and user value
Help users compare a statement balance with ledger activity and resolve differences without hiding history.

## Scope and exclusions
Include statement date/balance, activity matching, reconciliation state, and approved adjustments. Exclude bank connectivity and automatic statement import.

## Current behavior and architecture
Domain defines `Reconciliation`; account balances/activity are available from ledger/database. No reconciliation workflow is present in the roadmap implementation. Add durable schema and UI around ledger-derived account activity.

## Flow, invariants, and risks
Choose account/date, enter statement balance, review included activity/difference, confirm matched state, and optionally create explicit correcting entry. Provide undo/reopen policy and useful mismatch errors.

## Decisions and acceptance
Never alter or delete posted entries to force a match. Resolve whether reconciled status is reversible and how adjustments are represented. Acceptance: ledger balance and statement difference are reproducible.

## Tasks and dependencies
1. `001-reconciliation-service` — depends on account activity/balance.
2. `002-reconciliation-ui-and-tests` — depends on task 1.

