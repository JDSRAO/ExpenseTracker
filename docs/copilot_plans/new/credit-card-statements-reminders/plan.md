# Credit-card statements and reminders

**Status:** planned

## Goal and user value
Help users understand statement balances, due dates, minimum payments, interest, and fees.

## Scope and exclusions
Include card metadata, immutable statement snapshots, due/minimum calculation, interest/fee posting, local reminders, and history. Exclude remote notification services.

## Current behavior and architecture
Domain has a basic `CreditCard`; ledger builders support interest/fees; Phase 2 roadmap marks statement/reminder UX planned. Extend database schema additively and derive liability from postings.

## Flow, invariants, and risks
Set billing dates/limit/minimum policy, generate and review statement snapshot, show upcoming due and reminder state, record interest/fees as expenses. Handle month-end dates, schedule permissions, and denied notifications explicitly.

## Decisions and acceptance
No duplicate mutable card balance. Confirm reminder timing and statement snapshot semantics before implementation. Acceptance: old snapshots are immutable and all charges reconcile to linked liability.

## Tasks and dependencies
1. `001-card-statement-contract` — depends on basic card purchase/repayment.
2. `002-statement-reminder-ux` — depends on task 1 and approved reminder policy.

