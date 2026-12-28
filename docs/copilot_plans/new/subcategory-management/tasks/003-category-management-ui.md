# 003 - Rebuild category management UI

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Present editable parent, child, and standalone category states clearly on mobile.

## Dependencies

Depends on [001 - Define hierarchy contracts](001-hierarchy-contracts.md).

**Prerequisite task files:** [001 - Define hierarchy contracts](001-hierarchy-contracts.md).

## Scope

Update `apps/mobile/src/screens/CategoriesScreen.tsx` and category data helpers.

- Group parents and children.
- Label Parent and Leaf roles.
- Default Add Category to standalone.
- Add an explicit Subcategory choice and eligible parent picker.
- Exclude invalid parents and explain depth/type/archive constraints.
- Preserve fixed category type after creation.
- Add grouped, searchable presentation if the category count requires it.
- Preserve loading, empty, retry, validation, save, archive, and cancel states.
- Confirm reparent and archive consequences without cascade behavior.

## Test-first step

Update `apps/mobile/src/screens/CategoriesScreen.test.tsx` for:

- grouped parent/child rendering;
- standalone default;
- invalid parent choices;
- third-level submission rejection;
- archive/reparent recovery copy;
- 200% text and screen-reader labels where testable.

Run before implementation:

`pnpm --filter @expense/mobile test`

The test is expected to fail because the screen is flat and the standalone/subcategory choice is absent.

## Implementation outcomes

- Category cards are organized into parent and standalone groups.
- Parent selection is limited and self-explaining.
- Save and archive failures remain recoverable.
- Historical category IDs are unchanged.

## Verification and docs

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`
- `pnpm lint`
- Complete the UI/UX and mobile accessibility review for normal text, 200% text, narrow layout,
  TalkBack/VoiceOver, and archive/reparent focus recovery.

## Completion criteria

- Parent and standalone leaves are visually and semantically distinct.
- Invalid hierarchy choices are absent or disabled with explanation.
- No archive/reparent action cascades or silently rewrites data.
