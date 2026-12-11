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
1. `001-e2e-tooling-and-journey-contract` — independent discovery.
2. `002-device-journeys-and-ci` — depends on task 1 and target feature flows.

