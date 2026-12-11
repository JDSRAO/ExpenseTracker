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
1. `001-payment-mode-ui` — independent.
2. `002-entry-integration-and-verification` — depends on task 1.

