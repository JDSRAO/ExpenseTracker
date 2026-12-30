# Goals tab redesign

**Status:** completed

## Goal and user value

Redesign the Goals tab into a concise, scannable list for savings and debt goals. Users should
quickly identify a goal, target, progress, remaining amount, and next available action, with all
detailed balances, funding history, and charts moved to a dedicated goal detail screen.

## Scope and exclusions

### In scope

- Recompose the existing [GoalsScreen](../../../../apps/mobile/src/screens/GoalsScreen.tsx) into
  compact savings and debt summary cards.
- Keep the existing Savings/Debt segmented choice and New Goal entry.
- Add a dedicated goal detail route for the full funding, allocation, ledger, and chart context.
- Preserve Add Funds, Edit, and Archive behavior while reducing list-card action density.
- Keep shared-account allocation capacity as one top-level section above the goal cards.
- Improve labels and accessible text so progress does not rely on color or accounting jargon.
- Add focused mobile tests for navigation, card copy, action availability, and edge states.

### Exclusions

- No ledger, domain, database, migration, or accounting-rule changes.
- No changes to savings earmark or debt progress calculations.
- No changes to Goal Editor or Goal Funding behavior.
- No bottom-navigation or workspace-header redesign.
- No new debt funding action.
- No roadmap status change until implementation verification and the archive task complete.

## Confirmed decisions and assumptions

- The Goals tab is the goal index, while the new detail screen is the goal detail workspace.
- Tapping the whole summary card or its “View goal details” affordance opens the detail route.
- Savings cards show goal name, exact target progress, remaining amount, and an Add Funds action.
- Debt cards show goal name, target-liability progress, remaining debt or target-reached status,
  and no new debt-payment action.
- Add Funds is the only primary card action. Edit and Archive move behind an accessible overflow
  menu or native action sheet.
- Edit and Archive remain direct navigations/actions inside the detail screen and/or overflow menu.
- The shared-account capacity summary remains above the goal cards and is not repeated in each card.
- A shortfall or archived-account condition may appear in a compact card status; full explanation
  stays on the detail screen.
- Existing exact `minor` fields and reporting labels come from the repository/read model; mobile
  components do not calculate money.

## Current behavior and source of truth

The current mobile implementation is in
[GoalsScreen.tsx](../../../../apps/mobile/src/screens/GoalsScreen.tsx). It renders complete savings
and debt information inside list cards, including funding history and monthly bars. The existing
dedicated [GoalEditorScreen](../../../../apps/mobile/src/screens/GoalEditorScreen.tsx) and
[GoalFundingScreen](../../../../apps/mobile/src/screens/GoalFundingScreen.tsx) already own editing and
funding flows. Navigation contracts are in
[navigation/types.ts](../../../../apps/mobile/src/navigation/types.ts), and the app stack is composed
in [App.tsx](../../../../apps/mobile/src/App.tsx).

Goal view data comes from `GoalsView` and repository read models. The authoritative finance rules
are in [accounting-rules.md](../../../accounting-rules.md), and package ownership is in
[architecture.md](../../../architecture.md). No UI calculation or schema change is required.

## Proposed architecture and data flow

Keep the existing `repository.goals(workspaceId)` read model as the source for both list and detail
views. The Goals tab will select and format already-derived labels and percentages for compact
presentation. The mobile app will not calculate minor units or derive accounting states.

Add a `GoalDetail` route to `RootStackParamList`, implemented in a focused
`GoalDetailScreen.tsx`. It receives `goalId` and `kind`, loads the existing goals read model, and
renders the information currently embedded in the savings/debt cards:

- account and target context
- ledger balance and allocations
- full progress
- shortfall explanation
- funding history
- monthly funding
- debt trend or insufficient-history state
- target date
- Edit, Add Funds when applicable, and Archive actions

The detail route can reuse repository data and existing card/chart presentation components, but
should not introduce a second read-model contract or duplicate funding calculations.

## End-to-end UX flow and states

1. The user opens Goals and sees the workspace header, Savings/Debt choice, New Goal action,
   shared-account capacity, and compact cards.
2. The Savings/Debt choice changes the list and preserves the existing empty states.
3. A savings card shows name, target amount and progress, remaining amount, Add Funds, and overflow.
4. Tapping the card or “View goal details” opens the goal detail screen.
5. Add Funds opens the existing funding route.
6. Edit opens the existing editor route.
7. Archive remains destructive and uses an accessible confirmation that explains the allocation,
   journal, and history behavior.
8. Archived accounts show a compact unavailable status on the card and a recovery explanation on
   detail. No Add Funds button is shown when funding is unavailable.
9. Loading, repository error, no goals, no account, insufficient debt history, and target-reached
   states retain explicit recovery or explanatory copy.

## Risks and failure recovery

- Nested Pressable actions can make card taps ambiguous. Define the card surface and overflow
  button as separate accessible controls.
- Native overflow behavior differs from Android/iOS. Use `Alert.alert` where it is already a
  stable repository pattern or a native action sheet component if confirmed as reusable.
- Card copy may overuse jargon. Keep exact financial meaning in detail and use plain list labels.
- Dynamic text and 44–48 dp targets can increase card height. Preserve hierarchy and wrap safely.
- Existing tests and mocks must be updated so they continue to verify the same business behavior.
- No database or accounting behavior is expected to change; if a detail implementation requires
  a new derived value, it must be exposed by the existing read-model boundary rather than
  calculated in React Native.

## Ordered tasks and dependencies

1. [001 - Add goal-tab test coverage](tasks/001-add-goal-tab-test-coverage.md) — test-first
   contract for compact cards and detail navigation.
2. [002 - Add goal detail route](tasks/002-add-goal-detail-route.md) — depends on task 001; adds the
   navigation shell and moves existing detail content.
3. [003 - Redesign savings goal cards](tasks/003-redesign-savings-goal-cards.md) — depends on task
   001 and the route from task 002; creates the concise savings list.
4. [004 - Redesign debt goal cards](tasks/004-redesign-debt-goal-cards.md) — depends on task 001
   and the route from task 002; creates the concise debt list.
5. [005 - Consolidate capacity and accessibility states](tasks/005-consolidate-capacity-and-states.md)
   — depends on tasks 002–004; makes the overview, status, and touch behavior coherent.
6. [006 - Verify UX and update documentation](tasks/006-verify-goals-redesign.md) — depends on
   tasks 001–005; runs tests and documentation checks.
7. [007 - Complete and archive plan](tasks/007-complete-and-archive-plan.md) — depends on every
   preceding task; is the final status and archive gate.

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: The Goals tab is concise and shows name, target, graph, remaining amount, and primary action. | [001](tasks/001-add-goal-tab-test-coverage.md), [003](tasks/003-redesign-savings-goal-cards.md), [004](tasks/004-redesign-debt-goal-cards.md) | Focused GoalsScreen tests assert compact copy and navigation. |
| AC-02: Tapping a goal opens a dedicated detail screen containing the existing full context. | [001](tasks/001-add-goal-tab-test-coverage.md), [002](tasks/002-add-goal-detail-route.md) | Navigation tests cover each goal kind and detail route parameters. |
| AC-03: Edit, Archive, and Add Funds actions retain existing behavior and confirmations. | [001](tasks/001-add-goal-tab-test-coverage.md), [002](tasks/002-add-goal-detail-route.md), [003](tasks/003-redesign-savings-goal-cards.md) | Mobile tests verify navigation and archive confirmation. |
| AC-04: Shared-account capacity is consolidated and shortfalls/archived accounts are clear. | [005](tasks/005-consolidate-capacity-and-states.md) | Tests cover allocation summary and unavailable states. |
| AC-05: Accessibility, dynamic text, loading, empty, error, and no-data states remain usable. | [005](tasks/005-consolidate-capacity-and-states.md), [006](tasks/006-verify-goals-redesign.md) | Mobile tests, lint/typecheck, native layout review. |
| AC-06: Existing exact-money and accounting behavior remains unchanged. | [006](tasks/006-verify-goals-redesign.md) | `pnpm test:accounting`, mobile tests, typecheck, lint, and accounting invariant review. |
