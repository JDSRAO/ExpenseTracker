# Recurring mobile flow

**Status:** pending

**Plan:** [Recurring transactions](../plan.md)

## Goal and scope
Add accessible rule creation, preview, pause/resume/end, and generated-history review.

## Dependencies and files to inspect
Depends on `001-recurrence-policy-and-service`. Inspect mobile entry/detail screens, navigation, and date picker helpers.

**Prerequisite task files:** [001 - Recurrence policy and service](001-recurrence-policy-and-service.md).

## Outcomes and invariants
Show next occurrences, end conditions, timezone/local date, missed-date policy, generation status, and actionable errors. Require confirmation before ending a rule; historical generated records remain immutable.

## Verification and docs
Add mobile tests for preview, invalid dates, permission-free offline operation, and failed
generation. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/domain test`,
`pnpm --filter @expense/ledger test`, `pnpm --filter @expense/database test`,
`pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Rules can be managed offline and generated activity is traceable to its source rule.

