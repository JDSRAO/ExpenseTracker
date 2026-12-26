# 001 - Enforce Budget Name Uniqueness

**Status:** pending

Back to [plan](../plan.md). Prerequisites: none.

## Goal

Reject a budget whose name matches an active budget in the same workspace, ignoring case and
surrounding whitespace, on create and on edit.

## Scope

- [repository.ts](../../../../../packages/database/src/repository.ts): `createBudget` (around line
  703) and the matching update path.
- [models.ts](../../../../../packages/domain/src/models.ts): `Budget` (line 173).
- A numbered migration only if the lookup needs an indexed column.

## Implementation

- Follow the payment-mode precedent in `repository.ts` (around lines 396–408): list the workspace's
  budgets, skip archived ones, compare trimmed and lowercased names in memory, and throw
  `ConflictError` naming the field.
- Apply the check in `createBudget` and in `updateBudget`. On update, exclude the budget's own id.
- No schema change or migration. The name stays in `payload`.
- Record in the task result that the in-memory approach was chosen over `json_extract`.

## Tests

- `pnpm --filter @expense/database test`: duplicate rejected on create; case and whitespace variants
  rejected; archived match allowed; edit to own name allowed; edit to another active name rejected.

## Completion criteria

- [ ] Duplicate rule enforced on create and edit.
- [ ] Tests above pass.
- [ ] `pnpm --filter @expense/database test` passes.
