# Card statement contract

**Status:** pending

**Plan:** [Credit-card statements and reminders](../plan.md)

## Goal and scope
Add durable card-cycle/statement records and implement calculations using linked ledger postings.

## Dependencies and files to inspect
Depends on `basic-card-purchase-repayment`. Inspect `packages/domain/src/models.ts`, `packages/ledger/src/builders.ts`, migrations, card tests, and roadmap.

**Prerequisite task files:** [002 - Card entry and history](../../../completed/basic-card-purchase-repayment/tasks/002-card-entry-and-history.md).

## Outcomes and invariants
Define statement generation/cycle boundaries, immutable balance snapshot, minimum-payment rules, interest and late-fee entries. Resolve month-end and late-posting behavior before coding. Card balance remains ledger-derived.

## Verification and docs
Add deterministic cycle, immutability, interest/fee, and due-date tests. Run `pnpm test:accounting`, `pnpm --filter @expense/database test`, `pnpm typecheck`, and `pnpm lint`. Update schema/data dictionary and accounting docs.

## Completion criteria
Statement snapshot and calculation rules are documented and consistent with immutable postings.

