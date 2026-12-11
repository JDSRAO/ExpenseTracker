# Card entry and history

**Status:** pending

**Plan:** [Basic card purchases and repayments](../plan.md)

## Goal and scope
Add mobile purchase and repayment workflows and expose their account history.

## Dependencies and files to inspect
Depends on `001-card-ledger-integration`. Inspect mobile fast entry, account selectors, detail screen, and repository view models.

**Prerequisite task files:** [001 - Card ledger integration](001-card-ledger-integration.md).

## Outcomes and invariants
Use explicit purchase/repayment choice, card liability and payment account, clear amount/date/category labels, validation, confirmation, and recoverable errors. Show outstanding liability without duplicating balance logic.

## Verification and docs
Add mobile tests for each direction and disabled reasons; run `pnpm --filter @expense/mobile test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`. Update card usage help.

## Completion criteria
Card purchases and repayments work offline, appear in history, and show correct ledger-derived liability.

