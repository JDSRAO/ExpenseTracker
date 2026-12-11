# Authentication

**Status:** planned

## Goal and user value
Provide secure identity for optional future cloud features without making login necessary for local finance.

## Scope and exclusions
Include provider decision, sign-in/out/session lifecycle, account recovery, and privacy documentation. Exclude implementing cloud sync or changing local-workspace ownership in this plan.

## Current behavior and architecture
The MVP is local-only; Phase 3 lists authentication as planned. No provider is named. Keep domain network-free and isolate authentication in app/service boundaries.

## Flow, invariants, and risks
Design opt-in sign-in, offline access, session expiration, sign-out, recovery, and clear local-data retention choices. Risk: tying local records to an identity without a migration/export path.

## Decisions and acceptance
Provider, identity model, and data retention on sign-out require approval through a decision/ADR task. Acceptance: core local workflows remain usable without authentication.

## Tasks and dependencies
1. `001-auth-provider-and-data-ownership-decision` — prerequisite.
2. `002-auth-integration-and-recovery` — blocked until task 1 is approved.

