# Payment mode management

**Status:** planned

## Goal and user value
Let users maintain payment modes without conflating how a payment was made with the account or ledger classification.

## Scope and exclusions
Include seeded modes, custom modes, create/edit/archive, and entry-option behavior. Exclude payment processing and account classification changes.

## Current behavior and architecture
Payment mode CRUD is declared in `packages/database/src/types.ts` and seeded in the local repository. There is no dedicated mobile management flow. Compose UI over repository methods; transaction selection consumes active modes.

## Flow, invariants, and risks
Validate unique usable names/codes and preserve inactive modes in transaction history. New entries must not select inactive modes. Offer loading, empty, confirmation, and error states. Risk: a mode must never change accounting postings.

## Decisions and acceptance
Keep modes independent from accounts, currencies, and ledger rules. Acceptance: custom modes are manageable offline, existing transactions retain their mode, and mode selection has no accounting effect.

## Tasks and dependencies
1. [001 - Payment mode UI](tasks/001-payment-mode-ui.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Entry integration](tasks/002-entry-integration-and-verification.md) — depends on [001 - Payment mode UI](tasks/001-payment-mode-ui.md); prerequisite task files: [001 - Payment mode UI](tasks/001-payment-mode-ui.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Payment mode UI](tasks/001-payment-mode-ui.md) and [002 - Entry integration](tasks/002-entry-integration-and-verification.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Custom modes are manageable offline, existing transactions retain their mode, and mode selection has no accounting effect. | [001 - Payment mode UI](tasks/001-payment-mode-ui.md); [002 - Entry integration](tasks/002-entry-integration-and-verification.md) | Verification sections: [001 - Payment mode UI verification](tasks/001-payment-mode-ui.md#verification-and-docs); [002 - Entry integration verification](tasks/002-entry-integration-and-verification.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
