# Account management

**Status:** planned

## Goal and user value
Let users create, edit, inspect, and archive accounts while keeping balances and history authoritative in the ledger.

## Scope and exclusions
Include accessible account setup/lifecycle UI, validation, account history, and opening-balance handling. Exclude card statements and reconciliation workflows, which have separate plans.

## Current behavior and architecture
`packages/database/src/types.ts` exposes account create/update/archive operations. `apps/mobile/src/screens/AccountsScreen.tsx` currently displays balances and a summary but no management flow. Keep screens in `apps/mobile`; persist through `@expense/database`; post opening-balance changes through `@expense/ledger`.

## Flow, invariants, and risks
Create/edit validates name, type, classification, currency, and opening-balance date; archive confirms impact and retains financial history. Loading, empty, validation, success, and recoverable error states are required. Posted opening balances are immutable; corrections use reversal/replacement. Preserve offline operation and screen-reader labels. Risk: account type/classification mismatch.

## Decisions and acceptance
Use existing account repository methods and ledger builders; do not introduce a balance column. Confirm any unsupported account types rather than silently classifying them. Acceptance: account lifecycle works offline; balance/history remain ledger-derived; no posted rows are mutated.

## Tasks and dependencies
1. `001-account-lifecycle` — independent.
2. `002-opening-balances-and-verification` — depends on task 1.

