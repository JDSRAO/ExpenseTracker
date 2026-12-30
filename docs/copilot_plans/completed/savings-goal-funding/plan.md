# Savings Goal Funding

**Status:** completed

## Goal and user value

Let users fund and track savings goals without confusing a planning earmark with a real account
balance. Add explicit funding actions for transferring or recording income, plus an allocation-only
action for reserving money already present in the linked asset account.

## Scope

- Add an `Add to goal` / `Fund goal` flow for savings goals.
- Support:
  - allocating existing funds already present in the linked asset account;
  - funding through an income transaction posted to the linked asset account;
  - funding through a same-currency transfer from another asset account.
- Add append-only funding history and correction-aware goal funding states.
- Add a compound database command that posts real ledger activity and updates goal allocation in
  one SQLite transaction.
- Show goal allocation, target remaining amount, ledger balance, shared earmarks, available
  capacity, shortfall, and funding history.
- Show compact goal visualizations in the Goals tab:
  - savings and debt target-progress bars;
  - a stacked shared-account allocation bar;
  - funding-history bars that keep income, transfer, and allocation-only earmarks separate;
  - debt ledger-balance trend when sufficient posted activity exists.
- Use text and accessible legends as the authoritative representation of every chart.
- Keep workspace-wide savings/debt analytics out of the MVP Reports screen; add a dedicated
  Goals report only after the funding and read-model contracts are stable.
- Preserve exact minor-unit arithmetic, immutable posted journals, stable IDs, operation-log
  records, idempotency, and backup/restore validation.

## Explicit exclusions

- Automatic sweeps or recurring goal funding.
- Goal-created recurring schedules or reminder-generated transactions.
- Investment or net-worth accounts.
- Automatic income categorization or account inference.
- Cross-currency goal funding in the MVP.
- Automatic shortfall resolution or allocation reassignment.
- Editing posted journals or silently editing funding history.
- Changes to debt-goal behavior.

## Assumptions and open questions

- One savings goal remains linked to one same-currency active asset account.
- An allocation is planning metadata, but compound funding is represented by real immutable
  transactions.
- Historical funding events are append-only. Goal progress uses the current active allocation,
  while reports may derive event history separately.
- Posted funding is corrected through the existing reversal/replacement policy. Corrections update
  derived funding status and shortfall, but do not rewrite historical records.
- The MVP supports same-currency income and transfers only. Cross-currency funding remains outside
  scope.
- Monthly contribution is only a derived estimate; it never posts or moves money.

## Current behavior and source of truth

The existing [accounting rules](../../../accounting-rules.md) define savings allocations as planning
metadata and require allocation increases to fit the fresh ledger-derived account balance.
[The completed savings/debt goal plan](../../completed/savings-debt-goals/plan.md) confirms that
existing goal CRUD does not post journals.

Current implementation:

- [domain models](../../../../packages/domain/src/models.ts) define `SavingsGoal` and `DebtGoal`.
- [database repository](../../../../packages/database/src/repository.ts) validates shared
  allocations inside SQLite transactions.
- [mobile goal types](../../../../apps/mobile/src/data/types.ts) carry balance and allocation
  coverage values.
- [Goals screen](../../../../apps/mobile/src/screens/GoalsScreen.tsx) combines goal creation,
  editing, allocation, and archive actions.
- [transfer builder](../../../../packages/ledger/src/builders.ts) provides balanced transfer batches.
- [Fast Entry repository](../../../../apps/mobile/src/data/sqliteRepository.ts) posts normal income
  and transfer transactions.

## Proposed architecture

Add domain funding contracts and append-only funding event types. Add migration 15 with:

- `goal_funding_events` for immutable funding and earmark lifecycle records;
- a unique idempotency key for compound and allocation-only operations;
- links to the goal, workspace, source/destination accounts, journal batch/transaction, and
  correction relationship where applicable;
- exact amount, currency, scale, financial date, UTC timestamps, archive state, and sync metadata.

The database owns compound writes. A funding command must validate references and exact limits,
build or accept a valid journal batch, post it through the existing ledger transaction boundary,
update the goal allocation, insert funding history and operation-log records, and commit once.

`@expense/mobile` composes the command and renders service results. React Native components must not
calculate money or build accounting journals.

## End-to-end UX

1. The user opens an active savings goal and chooses `Add to goal`.
2. The app offers `Allocate existing funds`, `Add income`, or `Transfer money`.
3. The review state shows the target remaining amount, current ledger balance, shared allocations,
   available earmark capacity, and the resulting allocation.
4. `Allocate existing funds` updates only planning metadata.
5. `Add income` creates an income transaction into the goal account and increases the allocation.
6. `Transfer money` creates a same-currency asset transfer and increases the allocation.
7. The database commits the journal and allocation together or rolls both back.
8. The success state links to the transaction and shows updated target progress.
9. Outflows after funding preserve allocation history and show a derived shortfall.
10. Archive releases the allocation and preserves all funding/transaction history.
11. The goals overview shows a compact target-progress bar and shortfall/target-reached status.
12. Shared-account goals show a stacked capacity bar for each goal, unallocated balance, and
    shortfall.
13. Goal detail shows funding history by month and the source kind without presenting earmarks as
    ledger transactions.
14. Debt detail shows current ledger liability against the starting and target values when posted
    debt activity exists.

## Critical states

- source and destination accounts unavailable or archived;
- insufficient source ledger balance;
- insufficient available earmark capacity;
- allocation would exceed target;
- cross-currency selection;
- negative account balance;
- existing shortfall;
- idempotent retry;
- conflicting retry payload;
- storage/migration failure;
- journal correction or replacement;
- no active savings goals.

## Risks

- Compound operations can partially post if journal and metadata writes are separated.
- A funding event can become a misleading copied balance.
- Earmarks and transactions can be double-counted as progress.
- Retry can duplicate journals or allocation events.
- Restores can create broken links or missing funding history.
- UI copy may imply that earmarking alone moved money.
- Cross-currency adds reporting and exchange semantics not required in MVP.
- Charts may imply that planning allocations are account balances or that target-date estimates
  are guaranteed outcomes.
- Small charts may hide exact values or rely on color alone for status.

Mitigation is one database transaction, append-only event history, exact minor units, idempotency,
fresh ledger-derived balance checks, and service-owned read models.

## Accessibility

- Every money action has a visible, complete review state.
- Labels distinguish `Ledger balance`, `Allocated`, `Remaining target`, `Available to earmark`,
  and `Shortfall`.
- Destructive/archive actions name the object and confirm that money will not move.
- Errors announce the reason and next action.
- Saving, success, and retry states remain perceivable and do not rely on color.
- Goal and account charts provide exact text values and accessible legends.
- Progress bars expose percentage or exact target values in accessible labels.
- Stacked allocation bars distinguish each goal, unallocated capacity, and shortfall.
- Funding charts do not merge allocation-only earmarks with real income or transfer money.
- Dynamic Type, narrow widths, long goal names, zero funding, and no-data states remain readable.

## Ordered tasks and dependencies

1. [001 - Define funding contracts](tasks/001-funding-contracts.md) - independent; establishes exact
   domain types and invariant ownership.
2. [002 - Add funding schema and persistence](tasks/002-funding-schema-and-persistence.md) - depends
   on task 001 for validated event and command contracts.
3. [003 - Implement compound funding command](tasks/003-compound-funding-command.md) - depends on
   tasks 001 and 002; requires persistence and migration before atomic writes.
4. [004 - Build goal funding UI and history](tasks/004-goal-funding-ui.md) - depends on task 003 for
   mobile repository operations and read models.
5. [005 - Update backup, reports, and documentation](tasks/005-funding-backup-docs.md) - depends on
   tasks 002 and 003; report/history rules require the durable contract.
6. [006 - Complete verification](tasks/006-funding-verification.md) - depends on tasks 001-005;
   final accounting, mobile, and workspace verification must pass.
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md) - depends on every
   preceding task and must verify all statuses and required verification before archive.

## Acceptance criteria

| ID | Criterion | Tasks | Verification |
| --- | --- | --- | --- |
| AC-01 | Allocating existing funds changes planning metadata only and cannot exceed target or shared-account capacity. | [001](tasks/001-funding-contracts.md), [002](tasks/002-funding-schema-and-persistence.md), [003](tasks/003-compound-funding-command.md) | Deterministic domain/database invariant tests. |
| AC-02 | Income and same-currency transfer funding post one balanced transaction and update allocation atomically. | [001](tasks/001-funding-contracts.md), [003](tasks/003-compound-funding-command.md) | Accounting and database tests prove rollback and journal invariants. |
| AC-03 | Funding retries are idempotent and conflicting retries are rejected. | [002](tasks/002-funding-schema-and-persistence.md), [003](tasks/003-compound-funding-command.md) | Repository tests repeat the same operation key and conflicting payload. |
| AC-04 | Goal cards and history distinguish real balances, allocations, funding, shortfalls, and target progress. | [004](tasks/004-goal-funding-ui.md) | Focused mobile tests assert copy and derived states. |
| AC-05 | Backups preserve funding events and reject broken goal, account, transaction, or journal links. | [005](tasks/005-funding-backup-docs.md) | Migration/backup tests include upgrade and restore validation. |
| AC-06 | Posted funding remains immutable and correction-aware. | [003](tasks/003-compound-funding-command.md), [005](tasks/005-funding-backup-docs.md) | Reversal/replacement and correction fixture tests. |
| AC-07 | The full change passes relevant accounting, database, mobile, typecheck, and lint verification. | [006](tasks/006-funding-verification.md) | Exact repository commands listed in the verification task. |
| AC-08 | Goals show usable target progress and shared-account/funding visuals without conflating earmarks with ledger money. | [004](tasks/004-goal-funding-ui.md) | Focused mobile tests cover exact labels, accessible legends, empty/single/multi-goal states, and debt trend fallbacks. |

