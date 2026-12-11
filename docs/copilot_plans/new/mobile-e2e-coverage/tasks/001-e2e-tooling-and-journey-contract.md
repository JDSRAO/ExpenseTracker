# E2E tooling and journeys

**Status:** pending

**Plan:** [Mobile end-to-end coverage](../plan.md)

## Goal and scope
Select device E2E tooling and define observable critical user journeys.

## Dependencies and files to inspect
No feature-plan dependency for discovery. Inspect Expo scripts/config, test dependencies, repository CI, and current mobile test conventions.

**Prerequisite task files:** None (independent of other planned tasks); any external approval or policy gate remains as stated above.

## Outcomes and invariants
Compare supported Android/iOS options, local/CI feasibility, deterministic data setup, cleanup, and failure diagnostics. Define journeys and ledger assertions; do not use screenshots as sole evidence.

## Verification and docs
Record chosen tool and exact proposed command in a test guide. Add dependency only after approval.

## Completion criteria
Approved test strategy and journey list with repeatable setup/cleanup and measurable assertions.

