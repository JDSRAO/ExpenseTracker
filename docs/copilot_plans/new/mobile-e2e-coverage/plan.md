# Mobile end-to-end coverage

**Status:** planned

## Goal and user value
Prove critical offline workflows work on a fresh mobile database beyond unit/component tests.

## Scope and exclusions
Include a repository-compatible device E2E approach and journeys for entry, account history, transfer/refund/card/import/backup as implemented, plus crash/retry recovery. Exclude screenshot-only acceptance.

## Current behavior and architecture
Roadmap says deterministic database tests exist while device E2E tests remain planned. Repository scripts include Vitest and Expo build, but no confirmed E2E command.

## Risks and decisions
Select Android/iOS test tooling and CI/device availability after inspecting current dependencies. Tests must use deterministic fixtures and a disposable test database, never production data.

## Acceptance
Document repeatable E2E setup/commands; critical journeys assert persisted ledger outcomes and failure recovery on fresh databases.

## Tasks and dependencies
1. [001 - E2E tooling and journeys](tasks/001-e2e-tooling-and-journey-contract.md) — independent discovery; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Device journeys and CI](tasks/002-device-journeys-and-ci.md) — depends on task 001 and the implemented feature flows included in the E2E scope. Each linked external task must be `done`; validate only journeys whose feature prerequisites are complete: [001 - E2E tooling and journeys](tasks/001-e2e-tooling-and-journey-contract.md), [002 - Opening balances and verification](../../completed/account-management/tasks/002-opening-balances-and-verification.md), [002 - Transfer UI](../../completed/transfers-fees-fx/tasks/002-transfer-ui-and-validation.md), [002 - Refund and correction UI](../../completed/refunds-corrections/tasks/002-refund-correction-ui-and-verification.md), [002 - Card entry and history](../../completed/basic-card-purchase-repayment/tasks/002-card-entry-and-history.md), [002 - Guided mobile import](../../completed/guided-csv-import/tasks/002-guided-mobile-import.md), [002 - Settings backup and restore](../../completed/backup-restore-workflow/tasks/002-settings-flow-and-restore-tests.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - E2E tooling and journeys](tasks/001-e2e-tooling-and-journey-contract.md) and [002 - Device journeys and CI](tasks/002-device-journeys-and-ci.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Repeatable E2E setup/commands are documented; critical journeys assert persisted ledger outcomes and failure recovery on fresh databases. | [001 - E2E tooling and journeys](tasks/001-e2e-tooling-and-journey-contract.md); [002 - Device journeys and CI](tasks/002-device-journeys-and-ci.md) | Verification sections: [001 - E2E tooling and journeys verification](tasks/001-e2e-tooling-and-journey-contract.md#verification-and-docs); [002 - Device journeys and CI verification](tasks/002-device-journeys-and-ci.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
