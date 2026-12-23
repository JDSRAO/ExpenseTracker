# Saved CSV import profiles

**Status:** completed

## Goal and user value

Make repeat imports faster by letting users reuse an explicitly confirmed CSV layout and import configuration.

## Scope and exclusions

Save workspace-scoped column mappings, delimiter, date and number conventions, explicit currency, account, category, and optional payment-mode selections. A profile can suggest settings only; every import still requires preview, row validation, duplicate review, and confirmation.

Exclude bank connectivity, credential storage, automatic classification/posting, inferred currency or exchange rates, and replacing the planned bank-specific adapters.

## Assumptions and open questions

- Profile matching uses a stable normalized header/layout fingerprint, not a bank name or file contents that could expose transaction data.
- Profile account/category/payment IDs are explicit workspace identities; archived or unavailable references require user correction.
- Profiles may be edited or archived without changing prior import batches or row audits.
- Existing snapshots remain restorable; choose a backward-compatible profile snapshot representation.

## Current behavior and source of truth

Guided import is implemented in `apps/mobile/src/screens/GuidedCsvImportScreen.tsx`; pure parsing and mapping contracts are in `packages/import-export/src/index.ts`; durable import audit and backup types are in `packages/database/src/types.ts` and `packages/database/src/repository.ts`. The current importer asks users to map/configure each batch, and no reusable profile entity exists.

## Proposed architecture and data flow

Define pure, deterministic profile matching and validation in `@expense/import-export`; persist durable workspace-scoped profiles through `@expense/database` with migration, revision/operation-log metadata, and snapshot validation; surface selection, edit, stale-reference recovery, and confirmation in mobile import. Reuse the existing guided import path for all parsing and posting.

## End-to-end flow and states

1. User chooses a CSV and the importer recognizes an exact supported profile layout or offers to start without one.
2. The selected profile fills mapping/configuration controls as editable suggestions.
3. Stale selections or changed columns are called out; the user corrects them before preview.
4. The existing row validation, duplicate decisions, confirmation, durable audit, retry, and summary flow remains authoritative.
5. User can save or update a profile only through explicit confirmation. Load/save errors leave import available through manual configuration.

## Risks and verification

Prevent a profile from silently applying to a different layout or workspace. Never put raw transaction rows in a profile. Include profile validation, revision, backup/restore, and no-network tests. Preserve exact amounts and existing import audit/idempotency.

## Ordered tasks and dependencies

1. [001 - Define profile contract and matching](tasks/001-profile-contract-and-matching.md) — independent; pure contract must precede persistence and UI.
2. [002 - Persist profiles and extend backup](tasks/002-profile-persistence-and-backup.md) — depends on task 001 for its stable profile shape and validation rules.
3. [003 - Integrate profiles into guided import](tasks/003-guided-import-profile-ui.md) — depends on tasks 001 and 002.
4. [004 - Complete and archive plan](tasks/004-complete-and-archive-plan.md) — depends on tasks 001–003.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Profile matching is deterministic, workspace-scoped, and never classifies/posts rows. | [001](tasks/001-profile-contract-and-matching.md), [003](tasks/003-guided-import-profile-ui.md) | Contract tests and UI tests verify suggestions require review. |
| AC-02: Stale or changed references require correction before preview/commit. | [001](tasks/001-profile-contract-and-matching.md), [003](tasks/003-guided-import-profile-ui.md) | Tests cover changed headers, archived IDs, and manual recovery. |
| AC-03: Profiles survive restart and backup/restore without altering import audit history. | [002](tasks/002-profile-persistence-and-backup.md) | Database migration and snapshot round-trip/rollback tests. |
| AC-04: Existing import validation, duplicate, retry, and confirmation behavior remains intact. | [003](tasks/003-guided-import-profile-ui.md) | Existing and focused mobile/import/database/accounting tests pass. |
