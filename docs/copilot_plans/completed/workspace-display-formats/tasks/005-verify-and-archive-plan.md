# 005 - Verify and archive plan

**Status:** done

Plan: [workspace-display-formats](../plan.md)

## Prerequisites

- [001 - Trace display paths and decide week boundary](001-trace-display-and-decide-week-boundary.md)
- [002 - Replace locale with display formats in the data layer](002-replace-locale-with-display-formats.md)
- [003 - Build the presets and the shared formatter](003-presets-and-shared-formatter.md)
- [004 - Formats settings UI](004-formats-settings-ui.md)

## Goal

Confirm every task and acceptance criterion is complete and verified, then archive the plan.

## Audit

1. Every task file in `tasks/` is `done`, and its verification passed.
2. `plan.md` is `completed`.
3. Acceptance criteria AC-B1 to AC-B8 each have passing evidence.
4. Run the full validation:

```powershell
pnpm test:accounting
pnpm typecheck
pnpm lint
```

5. Check that all links in `plan.md` and the task files resolve.

## Archive

Only if the audit passes, move the whole folder:

`docs/copilot_plans/new/workspace-display-formats/` → `docs/copilot_plans/completed/workspace-display-formats/`

Then update incoming relative links in other plans, and verify them. The link to `../workspace-currency-policy/plan.md` in `plan.md` must still resolve after the move.

If the audit fails, leave the plan in `new/` and report what is missing.

## Completion criteria

- [x] Audit passes.
- [x] Full validation passes.
- [x] Folder is moved to `completed/` and links resolve.

## Results

- Agent: none. This is validation and archive work with no matching implementation profile, so the orchestrator ran it directly.
- Audit: tasks 001–004 are `done`. Plan is `completed`. AC-B1 to AC-B8 evidence: AC-B1/B2 database tests (73/73) and migration 14; AC-B3 formatter tests; AC-B4/B7 mobile tests (37 files pass); AC-B5 import-export test (export-unchanged test passes); AC-B6 ledger tests (26/26); AC-B8 search finds no display-format `toLocale`/`locale` use in screens (remaining matches are collation and currency-name `Intl` lookups).
- Fix during validation: `packages/validation/src/records.test.ts` had an unused `_dateFormat` binding from task 002 that failed lint. It now uses a copy with `delete`. Validation tests 8/8, lint and typecheck pass.
- Validation (exact commands): `pnpm test:accounting` (ledger 26/26, database 73/73) pass; `pnpm typecheck` (9/9) pass; `pnpm lint` (9/9) exit 0; `pnpm --filter @expense/import-export test` pass; `pnpm --filter @expense/mobile test` 37 files pass; `pnpm --filter @expense/validation typecheck` exit 0.
- Documentation audit: updated `apps/mobile/README.md`, `docs/schema-and-migrations.md`, and `docs/data-dictionary.md`. ADRs under `docs/adrs/` are unmodified (`git status` shows no changes there). `docs/development.md` and `scripts/build-mobile-apk.mjs` show changes for Docker/Turbo cache work that is unrelated to this plan. They were left untouched.
- Archive: folder moved to `docs/copilot_plans/completed/workspace-display-formats/`. Outgoing links in `plan.md` rebased to `../workspace-currency-policy/plan.md`. Incoming link in `completed/workspace-currency-policy/plan.md` updated to `../workspace-display-formats/plan.md`.
- Open items carried forward (not blocking the archive): historical `locale` in operation-log entries and old backups; workspace `schemaVersion` is hard-coded to 1 while migration 14 writes records at schema 14, so older clients may not read them; `formatCalendarDate` accepts impossible dates such as 2026-02-30; transaction section titles now use numeric dates; the create-workspace flow does not show the number preset; the Sunday note uses the UTC date.
