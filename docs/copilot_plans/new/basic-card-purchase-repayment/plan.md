# Basic card purchases and repayments

**Status:** planned

## Goal and user value
Record card purchases and repayments against a linked liability without charging expenses twice.

## Scope and exclusions
Include card-account selection, purchase/repayment entry, history, and basic outstanding/available credit. Exclude statements, due reminders, interest, and late-fee UI.

## Current behavior and architecture
Ledger builders support card purchase and repayment; domain has `CreditCard`. Mobile fast entry is income/expense only and no card workflow is present. Reuse `@expense/ledger` and SQLite repository; do not copy card balances.

## Flow, invariants, and risks
Purchases select expense allocations and linked liability; repayments select funding account and amount. Validate available card and supported outstanding limit. Risk: card/account relationship drift or duplicate expense on repayment.

## Decisions and acceptance
Card state derives from linked liability postings. Preserve partial repayment and correction semantics. Acceptance: purchase increases liability/expense; repayment reduces liability and is excluded from expense/budget.

## Tasks and dependencies
1. `001-card-ledger-integration` — depends on account management.
2. `002-card-entry-and-history` — depends on task 1.

