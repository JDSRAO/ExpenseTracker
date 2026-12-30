# 0008: Planning allocations and compound funding

**Status:** Accepted.

A savings goal allocation is planning metadata, not a journal posting or a second account
balance. Allocation-only funding changes the current allocation and appends funding history; it
never creates ledger activity. Income and same-currency transfer funding modes are compound
operations that post the normal immutable journal transaction and update the goal allocation in
one SQLite transaction.

Consequences: `goal_funding_events` preserves append-only funding and correction-aware history,
while `journal_postings` remains the sole financial authority. Goal charts derive progress and
shared-account capacity from ledger balances plus planning allocations. Funding-history bars keep
income and transfer journals separate from allocation-only earmarks. The MVP Reports screen does not
add workspace-wide savings/debt analytics, and target dates are not forecasts or chart promises.
