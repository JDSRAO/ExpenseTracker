# 001 - Define navigation and report contracts

**Status:** pending

## Goal

Establish the navigation and presentation contracts needed before changing screens.

## Prerequisites

- [Main plan](../plan.md)
- No prerequisite task.

## Scope

Verify and document:

- five-tab route names and labels;
- new workspace-settings route shape;
- workspace-switch stale-state behavior;
- report chart presentation view model;
- exact text/table fallback requirements.

Do not move finance calculations into React Native.

## Outcomes

- Navigation types identify the workspace-settings route if a route is required.
- Report chart inputs are serializable and receive only reporting-package output.
- Filter and workspace context have explicit reset/refresh behavior.
- The core report chart set is explicit: Cash flow, Category, and Budget vs. actual.
- Later report kinds use existing `ReportKind` values and do not alter reporting-package contracts.

## Verification and docs

- Run `pnpm --filter @expense/mobile typecheck`.
- Run `pnpm --filter @expense/reporting test`.
- Update relevant navigation/report docs only if contracts change.

## Completion criteria

- Contracts are reviewed against existing routes and report kinds.
- No proposed contract introduces money calculation in mobile code.
- No workspace filter can leak into another workspace.
