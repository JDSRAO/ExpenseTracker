# Device journeys and CI

**Status:** pending

## Goal and scope
Implement repeatable on-device E2E coverage for completed MVP workflows.

## Dependencies and files to inspect
Depends on `001-e2e-tooling-and-journey-contract` and the feature workflows under test.

## Outcomes and invariants
Cover fresh DB launch, successful postings, filtering/history, network-disabled operation, cancellation/errors, retry/idempotency, and validated restore. Use isolated deterministic test data.

## Verification and docs
Add the approved E2E script and CI invocation; run it on supported configured platforms plus `pnpm test`, `pnpm typecheck`, and `pnpm lint`. Document device setup and limitations.

## Completion criteria
Critical mobile journeys are reproducibly verified on device, with no screenshot-only checks and no production data access.

