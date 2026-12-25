# 007 - Update relevant documentation

**Status:** pending

Back to [plan](../plan.md).

## Prerequisites

- [001 - Extract workspace switcher sheet](001-extract-workspace-switcher-sheet.md)
- [002 - Reorder tabs and remove Overview](002-reorder-tabs-and-remove-overview.md)
- [003 - Add Workspace tab](003-add-workspace-tab.md)
- [004 - Relocate available-to-spend hero to Budgets](004-relocate-available-to-spend.md)
- [005 - Add FAB to primary tabs](005-add-fab-to-primary-tabs.md)
- [006 - Update tests and docs](006-update-tests-and-docs.md): documentation is written against the final, tested behavior.

## Goal

Find every current document that describes the navigation, tabs, FABs, or the available-to-spend hero, and update it to match the shipped behavior. Historical records are not rewritten.

## Scope

Update these as current guidance:

- [apps/mobile/README.md](../../../../../apps/mobile/README.md): tab list, initial route, and any screen descriptions.
- [docs/report-definitions.md](../../../../../docs/report-definitions.md) around line 66: remove the statement that Overview and Reports share a reporting service, and describe Reports as the home screen with its period filter.

Review, then update if it describes the current navigation:

- Search `README.md`, `docs/**/*.md` (excluding `docs/copilot_plans/completed/`), and `apps/mobile/**/*.md` for `Overview`, `Dashboard`, `Fast Entry` FAB, and tab names.
- Any user-facing help or onboarding text in `apps/mobile/src` that names the tabs (for example, an empty-state message pointing to Overview).

Do not edit, and instead report to the user for a decision:

- [docs/roadmap.md](../../../../../docs/roadmap.md) (lines referencing Overview). Roadmap status changes require explicit approval, so list the proposed edits in the completion report rather than applying them.
- [docs/mobile-ui-ux-audit-2026-12-23.md](../../../../../docs/mobile-ui-ux-audit-2026-12-23.md). It is a dated audit record; leave it unchanged.
- Anything under `docs/copilot_plans/completed/`.

## Invariants

- Documentation describes only behavior that exists after tasks 001–006. Do not document planned behavior as shipped.
- Documentation contains no money calculations or formulas beyond what the repository already defines.

## Verification

- Search for stale references: `Select-String` is not required; use the grep tool over `README.md`, `docs`, and `apps/mobile` excluding `completed`, then confirm each remaining match is intentional (historical or roadmap).
- Confirm every relative Markdown link in edited files resolves.
- `pnpm --filter @expense/mobile lint` is not required for Markdown-only edits; run it only if a code comment or string in `apps/mobile/src` changed.

## Completion criteria

- Each document in the Scope list is updated or confirmed accurate, with the reason recorded in the completion report.
- The list of roadmap and audit items needing a decision is reported to the user.
- Task status changed to `done` in this file and in the plan.
