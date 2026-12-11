# Transfer UI

**Status:** pending

**Plan:** [Transfers, fees, and foreign currency](../plan.md)

## Goal and scope
Add a mobile transfer flow that makes currency and fee consequences clear before posting.

## Dependencies and files to inspect
Depends on `001-transfer-persistence-and-rates`. Inspect mobile navigation, `FastEntryScreen.tsx`, account selectors, and transaction history/detail.

**Prerequisite task files:** [001 - Transfer persistence and rates](001-transfer-persistence-and-rates.md).

## Outcomes and invariants
Provide source/destination, amount, optional rate/destination amount, optional fee, preview, confirmation, validation, empty/error/success states, and accessible descriptions. Explain why same-account or incomplete FX input cannot continue.

## Verification and docs
Add mobile tests and verify report/history output. Run `pnpm --filter @expense/mobile test`, `pnpm --filter @expense/reporting test`, `pnpm test:accounting`, `pnpm typecheck`, and `pnpm lint`.

## Completion criteria
Valid transfers post offline and appear in account history without changing income/expense totals.

