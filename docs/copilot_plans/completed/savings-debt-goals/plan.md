# Savings allocations and debt goals

**Status:** completed

## Goal and user value

Help users assign shared savings toward multiple purposes and track debt paydown without confusing planning allocations with actual account balances or ledger activity.

## Scope and exclusions

Support savings goals linked to one asset account and debt goals linked to one liability account. Multiple savings goals may allocate exact amounts from the same asset account. Debt goals capture the starting liability balance and allow a target balance (zero by default). Both may have an optional target date.

Exclude transfers or journal postings created by goal actions, FX conversion, automatic sweeps, debt-interest predictions, budget replacements, investment/net-worth projections, and the optional cash-flow forecast.

## Confirmed decisions and assumptions

- If later outflows make a savings account balance lower than its total goal allocations, preserve allocations and show the shortfall.
- Debt progress is net liability change since goal creation; purchases, interest, fees, and repayments all affect it and may cause regression.
- One goal links to one same-currency account; multiple savings goals may link to the same asset account.
- New or increased allocations cannot exceed the current ledger-derived account balance. Existing shortfalls remain visible and can be reduced/reassigned.
- Archiving a savings goal releases its allocation for other goals without moving money or changing ledger history.
- A debt target is a non-negative account-currency balance no greater than the captured starting balance; zero is the default.

## Current behavior and source of truth

Accounts and ledger-derived balances exist in `packages/domain/src/models.ts`, `packages/ledger/src/balances.ts`, and `packages/database/src/repository.ts`. Mobile account views and repository contracts are in `apps/mobile/src/data/types.ts` and `apps/mobile/src/data/sqliteRepository.ts`. Budget workflows are implemented separately and have no effect on goal journals. Savings and debt goals are represented by durable SQLite records and an accessible mobile Goals workflow. Credit-card liability balances derive from the ledger.

## Proposed architecture and data flow

Define goal and allocation contracts in domain/validation; calculate savings allocation coverage and debt-goal progress from exact, ledger-derived account balances in a service/reporting boundary; persist goal metadata and allocation changes in SQLite with stable IDs, schema versions, revisions, source/correlation IDs, and operation-log records. Add an additive migration after the current schema version, never assume a fixed migration number. Extend backup validation/restore. Mobile composes these services; it does not calculate money.

Savings allocations are planning metadata, not postings or a second asset. Debt goals snapshot the current normalized liability balance when created; progress uses subsequent ledger balances, with regressions and shortfalls clearly shown. No journal entry is ever edited or silently created by goal CRUD.

## End-to-end flow and states

1. A Dashboard link opens a Goals screen; no seventh bottom tab is added initially.
2. Create a savings goal by choosing an asset account, target/currency, optional date, and allocation. Show existing account balance and allocated totals separately.
3. Add or edit allocations only when the new total fits the current account balance; if existing ledger activity causes a shortfall, preserve allocations, label the shortfall, and allow explicit reduction/reassignment.
4. Create a debt goal by choosing a liability account with a positive balance, snapshotting its current balance, and setting a target balance/date. Show when new ledger activity increases debt or the target is reached.
5. Edit/archive with confirmation and visible effect; archive retains audit history and releases the savings earmark. Loading, empty, archived-account, storage, and validation errors have a retry/recovery path.

## Risks and verification

Use exact integer minor units and explicit account currency. Test shared-account allocation totals, concurrency/atomicity, insufficient balance, outflow shortfalls, archive/reassignment, debt regression from new charges/interest, credit/zero liability, correction history, backup restore, and workspace isolation. Do not count transfers as income/expense or duplicate balances in UI.

## Ordered tasks and dependencies

1. [001 - Define goal and progress contracts](tasks/001-goal-and-progress-contracts.md) — independent; exact rules precede persistence and presentation.
2. [002 - Persist goals and extend backup](tasks/002-goal-persistence-and-backup.md) — depends on task 001's validated model and lifecycle.
3. [003 - Add ledger-derived goal read models and mobile workflow](tasks/003-goal-read-model-and-mobile-workflow.md) — depends on tasks 001 and 002.
4. [004 - Complete and archive plan](tasks/004-complete-and-archive-plan.md) — depends on tasks 001–003.

No dependency on budget workflows, recurring transactions, cloud sync, or the new receipt/import-profile plans. Serialize database and backup work with other migration plans and finish the current reconciliation migration first.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Shared savings allocations are exact, explicit, and bounded by current ledger-derived balance when increased. | [001](tasks/001-goal-and-progress-contracts.md), [003](tasks/003-goal-read-model-and-mobile-workflow.md) | Deterministic boundary tests for allocation and workspace/currency validation. |
| AC-02: Later account outflows preserve allocations and expose shortfall; goal archive releases allocation without posting. | [001](tasks/001-goal-and-progress-contracts.md), [003](tasks/003-goal-read-model-and-mobile-workflow.md) | Ledger fixture and mobile tests for shortfall, reassignment, and archive. |
| AC-03: Debt goal progress tracks net liability changes from a captured starting balance, including regressions. | [001](tasks/001-goal-and-progress-contracts.md), [003](tasks/003-goal-read-model-and-mobile-workflow.md) | Tests cover repayments, purchases, interest/fees, target reached, and zero/credit balance. |
| AC-04: Goal persistence, operation history, and backups preserve data without mutating journals. | [002](tasks/002-goal-persistence-and-backup.md) | Migration, operation-log, backup/restore, and rollback tests. |
| AC-05: Mobile UI renders service results accessibly and recovers from invalid account/storage states. | [003](tasks/003-goal-read-model-and-mobile-workflow.md) | Focused mobile tests, accessibility assertions, typecheck/lint. |
