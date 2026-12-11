# Statement and reminder UX

**Status:** pending

**Plan:** [Credit-card statements and reminders](../plan.md)

## Goal and scope
Expose statements, upcoming dues, repayment history, and local reminders.

## Dependencies and files to inspect
Depends on `001-card-statement-contract` and approved notification timing. Inspect mobile navigation, card screens, and accessibility patterns.

**Prerequisite task files:** [001 - Card statement contract](001-card-statement-contract.md).

## Outcomes and invariants
Display statement amount/date, due date, minimum payment, remaining liability, loading/empty/error states, and reminder permission/disabled reasons. Never promise a notification when permission or platform scheduling is unavailable.

## Verification and docs
Add mobile tests for snapshots and reminder states; run `pnpm --filter @expense/mobile test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update card user guide.

## Completion criteria
Users can review immutable statements and understand upcoming dues and reminder status.

