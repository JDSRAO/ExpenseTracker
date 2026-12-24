# Account management

**Status:** completed

## Goal and user value
Let users create, edit, inspect, and archive accounts while keeping balances and history authoritative in the ledger.

## Scope and exclusions
Include accessible account setup/lifecycle UI, validation, account history, and opening-balance handling. Exclude card statements and reconciliation workflows, which have separate plans.

## Current behavior and architecture
`packages/database/src/types.ts` exposes account create/update/archive operations. `apps/mobile/src/screens/AccountsScreen.tsx` currently displays balances and a summary but no management flow. Keep screens in `apps/mobile`; persist through `@expense/database`; post opening-balance changes through `@expense/ledger`.

## Flow, invariants, and risks
Create/edit validates name, type, classification, currency, and opening-balance date; archive confirms impact and retains financial history. Loading, empty, validation, success, and recoverable error states are required. Posted opening balances are immutable; corrections use reversal/replacement. Account type and classification determine ledger behavior and remain immutable after creation, as do currency and credit-card relationship. In the edit UI they are read-only text with a fixed-after-creation explanation, never dropdown options. Preserve offline operation and screen-reader labels. Risk: account type/classification mismatch.

## Decisions and acceptance
Use existing account repository methods and ledger builders; do not introduce a balance column. Confirm any unsupported account types rather than silently classifying them. Creation exposes the account type/classification/currency choices; editing exposes only the account name and fixed immutable values. Acceptance: account lifecycle works offline; balance/history remain ledger-derived; no posted rows are mutated.

## Tasks and dependencies
1. [001 - Account lifecycle](tasks/001-account-lifecycle.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Opening balances and verification](tasks/002-opening-balances-and-verification.md) — depends on [001 - Account lifecycle](tasks/001-account-lifecycle.md); prerequisite task files: [001 - Account lifecycle](tasks/001-account-lifecycle.md).


## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Account lifecycle works offline; balance/history remain ledger-derived; no posted rows are mutated. | [001 - Account lifecycle](tasks/001-account-lifecycle.md); [002 - Opening balances and verification](tasks/002-opening-balances-and-verification.md) | Verification sections: [001 - Account lifecycle verification](tasks/001-account-lifecycle.md#verification-and-docs); [002 - Opening balances and verification verification](tasks/002-opening-balances-and-verification.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
