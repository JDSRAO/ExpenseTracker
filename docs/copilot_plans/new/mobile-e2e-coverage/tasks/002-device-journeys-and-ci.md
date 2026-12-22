# Device journeys and CI

**Status:** pending

**Plan:** [Mobile end-to-end coverage](../plan.md)

## Goal and scope
Implement repeatable on-device E2E coverage for completed MVP workflows.

## Dependencies and files to inspect
Depends on `001-e2e-tooling-and-journey-contract` and the feature workflows under test.

**Prerequisite task files:** [001 - E2E tooling and journeys](001-e2e-tooling-and-journey-contract.md); [002 - Opening balances and verification](../../../completed/account-management/tasks/002-opening-balances-and-verification.md); [002 - Transfer UI](../../../completed/transfers-fees-fx/tasks/002-transfer-ui-and-validation.md); [002 - Refund and correction UI](../../../completed/refunds-corrections/tasks/002-refund-correction-ui-and-verification.md); [002 - Card entry and history](../../../completed/basic-card-purchase-repayment/tasks/002-card-entry-and-history.md); [002 - Guided mobile import](../../../completed/guided-csv-import/tasks/002-guided-mobile-import.md); [002 - Settings backup and restore](../../../completed/backup-restore-workflow/tasks/002-settings-flow-and-restore-tests.md). Every external prerequisite must have persisted status `done` before its journey is included.

## Outcomes and invariants
Cover fresh DB launch, successful postings, filtering/history, network-disabled operation, cancellation/errors, retry/idempotency, and validated restore. Use isolated deterministic test data.

## Verification and docs
Add the approved E2E script and CI invocation; run it on supported configured platforms plus `pnpm test`, `pnpm typecheck`, and `pnpm lint`. Document device setup and limitations.

## Completion criteria
Critical mobile journeys are reproducibly verified on device, with no screenshot-only checks and no production data access.

