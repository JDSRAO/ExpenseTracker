# Recurrence policy and service

**Status:** pending

**Plan:** [Recurring transactions](../plan.md)

## Goal and scope
Resolve the schedule behavior and implement deterministic next-occurrence/generation contracts.

## Dependencies and files to inspect
No feature-plan dependency; build on transaction entry and ledger builders. Inspect `RecurringRule`, validation, package boundaries, and migration guide.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Obtain approval for supported transaction types, missed-date default, month-end rule, timezone source, and end-count semantics before coding. Add additive persistence and calendar-safe idempotent generation with provenance.

## Verification and docs
Test daily/weekly/monthly/yearly, leap/month-end, DST, pause/end, duplicate run, and missed dates.
Run `pnpm --filter @expense/domain test`, `pnpm --filter @expense/ledger test`,
`pnpm --filter @expense/database test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.
Update schema/recurrence guide.

## Completion criteria
Policy is recorded and repeated generation cannot produce duplicate transactions or mutate history.

