**Status:** pending

# 001 - Define State Contract

[Back to plan](../plan.md)

## Goal

Define the smallest shared presentation contract for loading, empty, unavailable, saving, success,
and partial-success states.

## Prerequisites

- None.

## Files and packages to inspect

- [useRepositoryData.ts](../../../../../apps/mobile/src/hooks/useRepositoryData.ts)
- [components.tsx](../../../../../packages/ui/src/components.tsx)
- [toast.tsx](../../../../../packages/ui/src/toast.tsx)
- Existing recovery types in [database](../../../../../packages/database/src)

## Outcomes

- Document state meanings and copy rules.
- Reuse existing `RecoveryInfo` retryability rather than adding a new repository contract.
- Separate empty data from unavailable data.
- Define when mutation operations may expose saving, success, failure, and partial success.
- Keep exact financial values outside the presentation contract.

## Verification

- Contract review against representative repository and mutation screens.
- No source implementation is changed in this task.

## Completion criteria

- State names, meanings, actions, and copy conventions are unambiguous.
- No accounting, database, or navigation behavior is included in the contract.
