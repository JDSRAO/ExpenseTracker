# Navigation, workspace settings, and report visualization

**Status:** completed

## Goal

Simplify the mobile information architecture while preserving account and budget workflows:

- retain Overview, Transactions, Budgets, Accounts, and Reports as primary bottom tabs;
- make Budgets and Accounts monitoring-oriented screens with clear links to configuration;
- separate workspace finance configuration from app/device settings;
- add accessible chart views to Reports without moving accounting calculations into React Native.

## User value

Users can monitor their current finances quickly, manage workspace setup deliberately, and analyse periods and categories without cluttering the primary navigation.

## Scope

- Reuse the existing workspace header, tab navigator, Accounts, Budgets, Settings, and Reports routes.
- Add a dedicated workspace-settings route or a clearly scoped workspace-settings section reached from the workspace switcher.
- Move account and budget lifecycle entry points out of normal monitoring-card hierarchy and add explicit management links.
- Add chart/text views for reporting kinds already implemented by `@expense/reporting`.
- Preserve staged report filters, XLSX/PDF export, local-only behavior, and exact report summaries.
- Use existing `react-native-svg` support for the chart foundation; do not add a chart package in the first implementation.

## Explicit exclusions

- No new accounting formulas, ledger mutations, migrations, or durable entity types.
- No removal of the Accounts or Budgets tabs.
- No new live cloud synchronization or misleading sync controls.
- No chart-only presentation that lacks exact text or table fallback.
- No roadmap-status or completed-plan edits.

## Assumptions and open decisions

- The existing five-tab navigation remains the approved structure.
- Workspace settings applies only to the active selected workspace.
- App settings remains in `SettingsScreen`.
- `react-native-svg` is sufficient for the initial chart set.
- Core chart rollout is Cash flow, Category spending, and Budget vs. actual.
- Later rollout adds Monthly/yearly comparison, Account balances, Net worth, Payment modes, and Currency exposure.
- Cross-currency charts do not imply conversion unless the reporting service supplies a reporting-currency amount and approved rate context.

## Current behavior and source of truth

- [App navigation](../../../../apps/mobile/src/App.tsx) currently owns five bottom tabs.
- [Navigation types](../../../../apps/mobile/src/navigation/types.ts) define the tab and stack routes.
- [Workspace header](../../../../apps/mobile/src/components/WorkspaceHeader.tsx) switches workspaces and provides separate Workspace settings and app Settings entry points.
- [Accounts screen](../../../../apps/mobile/src/screens/AccountsScreen.tsx) combines ledger-derived account monitoring with add/edit/archival actions.
- [Budgets screen](../../../../apps/mobile/src/screens/BudgetsScreen.tsx) combines period monitoring with add/edit/archival actions.
- [Settings screen](../../../../apps/mobile/src/screens/SettingsScreen.tsx) contains app preferences and some financial setup entry points.
- [Reports screen](../../../../apps/mobile/src/screens/ReportsScreen.tsx) already supports report selection, staged filters, quick/advanced report groups, summaries, and export states.
- [Reporting report kinds](../../../../packages/ledger/src/reports.ts) are typed and include the proposed chart candidates.
- [Accounting rules](../../../accounting-rules.md) remain authoritative for money, currencies, balances, refunds, and budgets.
- [Architecture](../../../architecture.md) requires UI to render package-derived results and keep finance calculations outside React Native.

## Proposed architecture

Keep route ownership in the mobile package and aggregation in the reporting/ledger packages.

1. The workspace header selects the active workspace.
2. Workspace settings loads workspace-specific management options for that workspace.
3. Accounts and Budgets render ledger-derived balances/progress with management links.
4. Reports applies staged filters and requests existing report kinds.
5. Reusable mobile chart components render report rows and exact values.
6. Every chart view exposes a text/table summary and preserve existing export actions.

No durable schema or migration is expected. If implementation reveals missing report data, the owning task must extend the reporting contract rather than calculating or storing derived values in the mobile app.

## UX flow

### Workspace settings

1. Open Workspace settings from the workspace switcher.
2. Show the active workspace name.
3. Provide Accounts, Budgets, Categories, Payment modes, Recurring transactions, Reconciliation, Goals, and workspace switching/create options.
4. Continue into existing editors and return after save/cancel.
5. For archive or ledger-correcting actions, preserve existing confirmation and history-copy behavior.

### Accounts

- Default to ledger-derived assets, liabilities, card outstanding, available credit, account activity, reconciliation, and card history.
- Place account lifecycle actions behind “Manage accounts.”
- Empty state explains that no accounts exist and opens account management.

### Budgets

- Default to the active calendar period.
- Show overall/category spent, limit, remaining, rollover, warning, and exceeded states.
- Place creation/edit/archive behind “Manage budgets.”
- Empty state explains that no budget exists and opens budget management.

### Reports

- Preserve Quick reports and advanced reports disclosure.
- Show active period and filters.
- Add a chart/text mode without losing exact local summary rows.
- Preserve staged Filter Apply/Cancel behavior.
- Preserve loading, empty, requires-data, export, platform-unavailable, cancellation, and retry states.

## Risks and recovery

- **Navigation density:** five tabs must remain readable on narrow screens and with dynamic text.
- **Configuration discovery:** workspace settings must be explicit and active-workspace scoped.
- **Chart overload:** ship reports in phases and keep a text/table alternative.
- **Stale state:** switching workspaces must invalidate or reset report/filter state and not reuse another workspace’s selections.
- **Currency ambiguity:** show exact currency context and never combine currencies or invent conversion.
- **Status misunderstanding:** communicate budget and account states through text, not color alone.
- **Chart package risk:** use existing SVG support before introducing a third-party dependency.

## Feature-level acceptance criteria

- **AC-1:** Existing five bottom tabs remain present and usable.
- **AC-2:** Workspace settings are visibly separate from app settings and identify the active workspace.
- **AC-3:** Accounts and Budgets are monitoring-oriented and expose lifecycle actions through clear management links.
- **AC-4:** Account and budget empty states provide a working next action.
- **AC-5:** Reports retain existing filters, quick/advanced choices, exports, and recovery states.
- **AC-6:** Chart views use report-package values and mobile code performs no money, currency, or classification calculation.
- **AC-7:** Every chart has exact-value text/table fallback and is usable with dynamic text and screen readers.
- **AC-8:** Mobile, reporting, typecheck, lint, and accounting verification pass.

## Ordered tasks

1. [001 - Define navigation and report contracts](tasks/001-navigation-report-contracts.md) — no prerequisites.
2. [002 - Add workspace settings](tasks/002-workspace-settings.md) — depends on 001.
3. [003 - Refocus account and budget monitoring](tasks/003-monitoring-screens.md) — depends on 001 and can run after 002 routes exist.
4. [004 - Build accessible report presentation](tasks/004-accessible-report-presentation.md) — depends on 001.
5. [005 - Add phased report charts](tasks/005-phased-report-charts.md) — depends on 004 and 001.
6. [006 - Add navigation and interaction verification](tasks/006-navigation-interaction-tests.md) — depends on 002, 003, and 005.
7. [007 - Complete verification and archive](tasks/007-verify-and-archive.md) — final gate; depends on every preceding task.

Safe parallel groups:

- Tasks 002 and 003 may start after 001.
- Task 004 may start after 001 and proceed independently of 002 and 003.
- Task 005 starts after 004.
- Task 006 follows 002, 003, and 005.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-1, AC-2 | [002](tasks/002-workspace-settings.md), [006](tasks/006-navigation-interaction-tests.md) | Navigation tests and workspace-route verification |
| AC-3, AC-4 | [003](tasks/003-monitoring-screens.md), [006](tasks/006-navigation-interaction-tests.md) | Mobile monitoring/empty-state tests |
| AC-5 | [005](tasks/005-phased-report-charts.md), [006](tasks/006-navigation-interaction-tests.md) | Reports interaction and export tests |
| AC-6, AC-7 | [004](tasks/004-accessible-report-presentation.md), [005](tasks/005-phased-report-charts.md), [006](tasks/006-navigation-interaction-tests.md) | Mobile text/chart and accessibility tests |
| AC-8 | [006](tasks/006-navigation-interaction-tests.md), [007](tasks/007-verify-and-archive.md) | `pnpm test:accounting`, mobile/reporting tests, `pnpm typecheck`, and `pnpm lint` |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Task dependencies cover navigation, settings, monitoring, reports, tests, and archive.
- [x] Acceptance criteria map to tasks and verification commands.
- [x] Accounting invariants and existing report contracts remain authoritative.
- [x] Risks and recovery states are identified.
