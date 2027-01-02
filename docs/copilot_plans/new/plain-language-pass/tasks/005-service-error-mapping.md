# P0-005: Service error mapping

**Status:** pending

**Plan:** [Full plain-language pass](../plan.md)

## Goal and scope

Map service validation errors and API error responses to plain copy instead of exposing raw error codes.

## File references and current copy

| Location | Current copy | Plain copy |
|---|---|---|
| useRepositoryData.ts error handler | "VALIDATION_ERROR: Invalid input" | "Check your amount and try again." |
| useRepositoryData.ts error handler | "NETWORK_ERROR: Connection timed out" | "We couldn't reach our servers. Try again later." |
| useRepositoryData.ts error handler | "FORBIDDEN: You don't have permission" | "You don't have permission to do this." |
| Forms validation errors | "Error: validation failed" | "Check your input and try again." |
| Service timeout dialogs | "Timeout error" | "The request timed out. Try again." |

## Outcomes and invariants

- No service logic or API behavior is changed.
- Error recovery actions (retry, cancel, dismiss) remain the same.
- Error types are preserved internally; only the user-facing message changes.

## Verification and docs

- Run `pnpm --filter @expense/mobile test -- --grep "useRepositoryData"` — all tests pass.
- Run `pnpm typecheck` and `pnpm lint` — no new errors.
- Simulate each error type and confirm the plain copy is displayed (manual review).
- Verify that error IDs/codes are still logged internally (not affected by this change).

## Completion criteria

- All service error mappings produce the correct plain copy.
- No test failures introduced by the copy changes.
- Plan task marked `done`.