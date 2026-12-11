# Recurrence policy and service

**Status:** pending

## Goal and scope
Resolve the schedule behavior and implement deterministic next-occurrence/generation contracts.

## Dependencies and files to inspect
No feature-plan dependency; build on transaction entry and ledger builders. Inspect `RecurringRule`, validation, package boundaries, and migration guide.

## Outcomes and invariants
Obtain approval for supported transaction types, missed-date default, month-end rule, timezone source, and end-count semantics before coding. Add additive persistence and calendar-safe idempotent generation with provenance.

## Verification and docs
Test daily/weekly/monthly/yearly, leap/month-end, DST, pause/end, duplicate run, and missed dates. Run relevant package tests, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update schema/recurrence guide.

## Completion criteria
Policy is recorded and repeated generation cannot produce duplicate transactions or mutate history.

