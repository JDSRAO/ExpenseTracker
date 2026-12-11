# 001 — Extend Transaction Query and Filter Identity

## Goal

Extend the mobile transaction query so the Transactions screen can apply multi-select type and
category filters, one selected account, and an inclusive financial-date range using stable
identifiers.

## Scope

- Update the mobile query/read-model contract for:
  - zero or more transaction types;
  - zero or more category IDs;
  - zero or one account ID;
  - optional inclusive start and end financial dates.
- Keep search, direction, and sorting behavior available and preserve the no-filter result set.
- Match a transaction when any selected category ID appears in its splits.
- Match a selected account when it is involved in the transaction's postings, including either
  side where applicable.
- Keep display labels separate from filter identity. Retain the full set of IDs needed to match
  split categories and account postings.
- Keep archived-but-referenced accounts/categories available to historical transaction filtering.
- Update internal callers that construct an all-transactions query, including dashboard recent
  transactions and CSV export.
- Add deterministic tests for the query semantics and date boundaries.

## Dependencies and parallel work

- No prerequisites.
- Task 002 depends on this contract and its verified query behavior.
- Do not parallelize query-contract changes with the Transactions screen integration.

## Areas to inspect

- `apps/mobile/src/data/types.ts`
- `apps/mobile/src/data/query.ts`
- `apps/mobile/src/data/query.test.ts`
- `apps/mobile/src/data/sqliteRepository.ts`
- `apps/mobile/src/screens/TransactionsScreen.tsx`
- `docs/architecture.md` for the local financial-date contract

## Implementation outcomes

- Represent selected type/category values with typed stable identifiers or values; do not use
  rendered labels as identity.
- Represent account as an optional single selection.
- Compare inclusive `YYYY-MM-DD` date bounds against the transaction financial date without
  converting through UTC.
- Preserve workspace isolation and existing search, direction, and sorting semantics.
- Define an unfiltered query that preserves all currently visible transactions; update repository
  internal call sites to use it.
- Supply sufficient repository-backed filter values for the UI, including historical values
  referenced by transactions. Do not introduce accounting or monetary calculations.
- Keep the returned display view useful for rendering while ensuring query matching can inspect all
  relevant split-category/account IDs.

## Focused tests and verification

Add or update deterministic tests to prove:

- selecting multiple types or categories matches any selected value within that group;
- filters across groups combine with AND;
- a split transaction matches each category used by one of its splits;
- account matching works for each account involved in a transaction;
- start and end dates are inclusive, and transactions outside either bound are excluded;
- an absent date range and empty multi-select groups preserve all-time behavior;
- workspace isolation, search, direction, sorting, and input immutability remain unchanged.

Run:

- `pnpm --filter @expense/mobile test`
- `pnpm typecheck`

## Documentation

- No accounting, schema, migration, ADR, data-dictionary, or roadmap update is expected.
- Preserve the local financial-date behavior documented in `docs/architecture.md`.

## Completion criteria

- The query contract expresses the agreed multi-select, single-account, and date-range semantics.
- Repository-backed filtering uses stable IDs and handles split categories and participating
  accounts.
- All internal unfiltered-query callers compile and preserve their existing behavior.
- Focused deterministic tests and the listed checks pass.
