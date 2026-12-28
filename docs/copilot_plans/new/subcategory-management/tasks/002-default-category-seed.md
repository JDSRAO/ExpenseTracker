# 002 - Add default category seed

**Status:** pending

**Plan:** [Subcategory management](../plan.md)

## Goal

Replace the generic seeded expense categories with the approved parent/leaf preset.

## Dependencies

No prerequisites, but use the Category contract defined by task 001.

**Prerequisite task files:** None.

## Scope

Update workspace/category seeding in the database package.

Seed these parents and children:

- Bills: Phone, Internet, Electricity, Gas
- Groceries: Milk, Eggs, Vegetables, Fruits
- Religious & Spiritual: Festivals, Puja & Rituals
- Bike: Fuel, Service
- Car: Fuel, Service
- Food: Breakfast, Lunch, Snacks, Dinner
- Transportation: Rail, Bus, Flight
- Shopping: Clothing & Accessories

Seed these standalone leaves:

- Gifts Given
- Work Expenses
- Trip
- Education
- Entertainment
- Health Care
- Home
- Other

Preserve existing seeded income categories.

## Test-first step

Update `packages/database/src/__tests__/repository.test.ts` to verify parent IDs, child names,
same-type relationships, and standalone leaves.

Run before implementation:

`pnpm --filter @expense/database test`

The test is expected to fail because the generic expense seed is still present.

## Implementation outcomes

- New workspaces receive the complete approved preset.
- Child categories are attached to their parent.
- Standalone categories have no parent.
- Existing users are not migrated or rewritten.

## Verification and docs

- `pnpm --filter @expense/database test`
- `pnpm typecheck`
- `pnpm lint`
- Update category documentation and default-category examples.

## Completion criteria

- Every approved parent/child relation is present.
- Every standalone leaf has no parent.
- Seed data has one expense/income type only for its intended role.
