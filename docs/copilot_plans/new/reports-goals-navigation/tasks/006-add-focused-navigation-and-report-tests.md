**Status:** pending

# 006 - Add focused navigation and report tests

[Back to plan](../plan.md)

## Goal

Protect the navigation and reporting behavior with focused deterministic tests.

## Dependencies

- [001 - Update navigation contracts](001-update-navigation-contracts.md)
- [002 - Build Reports landing layout](002-build-reports-landing-layout.md)
- [003 - Build Account analysis screen](003-build-account-analysis-screen.md)
- [004 - Link report management actions](004-link-report-management-actions.md)
- [005 - Add report states and recovery](005-add-report-states-and-recovery.md)

## Outcomes

- Navigation tests cover exactly five tabs and account analysis routes.
- Reports tests cover tile rendering, period/filter summaries, and direct report selection.
- Account analysis tests cover segmented views and management navigation.
- Workspace and archived-account tests prevent stale or misleading output.
- Layout tests continue to reject account-spending UI calculations and preserve bottom clearance.

## Verification

Run:

- `pnpm --filter @expense/mobile test -- src/App.navigation.test.tsx src/layoutVerification.test.ts`
- `pnpm --filter @expense/mobile test -- src/screens/ReportsScreen.test.tsx src/screens/AccountAnalysisScreen.test.tsx src/screens/WorkspaceSettingsScreen.test.tsx`
- `pnpm --filter @expense/reporting test`
- `pnpm test:accounting`
- `pnpm typecheck`
- `pnpm lint`

No accounting behavior is expected to change, but `pnpm test:accounting` remains required because
the plan touches reporting and account navigation surfaces that derive from ledger data.
