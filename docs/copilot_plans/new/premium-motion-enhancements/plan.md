**Status:** blocked

# Premium Motion Enhancements

## Goal

Add a cohesive, restrained native motion system across the Finora mobile experience while preserving
the existing transaction flow, financial data, navigation model, and accounting invariants.

## User value

Users receive clear feedback for actions and state changes, understand spatial relationships during
navigation and staged entry, and experience a calm premium product with one consistent motion
language. The result should feel authored and luxurious without making users wait or sacrificing
speed.

## Scope

- Define shared press, state, sheet, and reveal timings and easing in the shared UI package.
- Improve tab and workspace continuity.
- Add stage continuity to the existing Details / More details / Review / success flow.
- Improve report-filter, period, and budget-progress transitions.
- Add restrained transaction-list and toast feedback.
- Improve Savings/Debt tab and allocation-progress transitions.
- Add one cohesive transaction success confirmation moment.
- Preserve reduce-motion behavior and add meaningful non-spatial alternatives.

## Explicit exclusions

- No change to the transaction entry stages or confirmation policy.
- No change to financial calculations or exact minor-unit values.
- No database, migration, ledger, report parameter, or accounting behavior changes.
- No numbered or counted money animations.
- No parallax, particles, 3D effects, confetti, shaders, ambient loops, or repeated decorative
  entrance sequences.
- No custom navigation that replaces React Navigation or platform-native sheets.
- No new animation dependency unless the approved implementation cannot meet the behavior with the
  existing React Native Animated API.

## Assumptions

- The existing gold-and-charcoal Finora visual language remains authoritative.
- React Native `Animated`, `Pressable`, native navigation, and platform sheets remain the technical
  foundation.
- One shared easing and a small duration scale will be used across every surface.
- Motion is subordinate to data visibility and task completion.
- Reduce Motion is a real supported state, not a visual-only test toggle.

## Alternatives considered

1. **Screen-by-screen custom effects**
   Add independent animations in each screen.
   - Trade-off: Fast to start, but produces inconsistent timing and difficult maintenance.
2. **New Reanimated and gesture stack**
   Add a richer animation dependency across the app.
   - Trade-off: More expressive, but adds dependency, bundle, and native-build risk without evidence
     that the eight scoped effects require it.
3. **Shared native motion foundation**
   Establish a small shared system using React Native `Animated`, then apply it to existing screens.
   - Trade-off: Requires focused primitives and test-first work, but is the smallest coherent approach
     and matches the existing implementation.

Recommended: Shared native motion foundation.

## Current behavior

The shared UI package already defines press feedback and card entrance motion in
[components.tsx](../../../../packages/ui/src/components.tsx). It also owns the floating action
button and common controls. The app owns navigation and sheet orchestration in
[App.tsx](../../../../apps/mobile/src/App.tsx).

The existing staged transaction journey is implemented in
[FastEntryScreen.tsx](../../../../apps/mobile/src/screens/FastEntryScreen.tsx). Reports and filters
are in [ReportsScreen.tsx](../../../../apps/mobile/src/screens/ReportsScreen.tsx), budgets are in
[BudgetsScreen.tsx](../../../../apps/mobile/src/screens/BudgetsScreen.tsx), transaction rows use
[TransactionRow.tsx](../../../../apps/mobile/src/components/TransactionRow.tsx), and shared success
feedback is in [toast.tsx](../../../../packages/ui/src/toast.tsx). Goal tab and allocation surfaces
are in [GoalsScreen.tsx](../../../../apps/mobile/src/screens/GoalsScreen.tsx).

## Proposed architecture

- Add package-owned motion constants and Reduce Motion helpers in `@expense/ui`.
- Reuse existing `Animated` primitives and native drivers; do not animate layout-driving properties.
- Keep all financial values sourced from existing domain/report labels.
- Keep screen-specific state and orchestration in the mobile package.
- Add deterministic component and screen tests before implementation changes.
- Verify normal motion and Reduce Motion on a representative Android and iOS device/emulator path.

## UX direction

- **Shared system:** 100-120 ms immediate press feedback, 180-240 ms routine state changes,
  280-320 ms sheets/modals, and one natural deceleration easing curve.
- **Navigation:** selected tabs and workspace state change with restrained color/scale feedback;
  workspace-dependent content cross-fades where necessary.
- **Fast Entry:** retain the existing stages and controls; preserve the amount visually, animate
  stage relationship and validation in place, and give successful posting a short confirmation.
- **Reports and budgets:** cross-fade loaded values after filter/period changes and animate only
  progress bars whose reported value changes.
- **Transactions:** cross-fade only affected/search-filtered rows, with no full-list stagger.
- **Toast:** short slide/fade entrance and faster exit with a visible status cue.
- **Goals:** tab switching is calm and allocation bars update in place.
- **Focal success:** one brief confirmation tied to Confirm and post, followed by the existing
  return navigation.

## Accessibility

- Preserve 44 pt iOS / 48 dp Android targets and platform Back/edge gestures.
- Preserve screen-reader labels, live regions, reading order, and focus behavior.
- Reduce Motion removes spatial movement and repeated effects while retaining opacity, color, or
  status feedback that confirms an action.
- Text scaling must not clip or overlap animated content.
- Motion must not hide loading, empty, error, or recovery states.

## Risks

- Repeated remounts can replay card or success entrances.
- Rapid tab, filter, workspace, or stage changes can interrupt an animation.
- Native `Animated` timing can differ across low-end Android and iOS hardware.
- Excessive list or report animation can obscure exact financial values.
- Broader test mocks may not represent native animation APIs exactly.

## Task list

1. [001 - Shared motion foundation](tasks/001-shared-motion-foundation.md)
2. [002 - Tab and workspace continuity](tasks/002-tab-and-workspace-continuity.md)
3. [003 - Fast Entry motion](tasks/003-fast-entry-motion.md)
4. [004 - Report and budget transitions](tasks/004-report-and-budget-transitions.md)
5. [005 - Transaction and toast feedback](tasks/005-transaction-and-toast-feedback.md)
6. [006 - Goals and focal success](tasks/006-goals-and-focal-success.md)
7. [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md)

## Dependencies

- Task 002 depends on 001 for shared timing and Reduce Motion helpers.
- Task 003 depends on 001 for stage and feedback primitives.
- Task 004 depends on 001 for routine state and progress timing.
- Task 005 depends on 001 for shared feedback and toast behavior.
- Task 006 depends on 001 and 003 for shared feedback and success-state behavior.
- Task 007 depends on all implementation tasks and required verification.

## Acceptance criteria

- **AC1:** Shared motion constants and Reduce Motion behavior are available from `@expense/ui`.
- **AC2:** Tabs and workspace switching have clear, consistent continuity without delaying content.
- **AC3:** Fast Entry preserves every existing stage and action while improving stage, validation,
  saving, and success feedback.
- **AC4:** Reports and budgets cross-fade or progress reported values without counting or changing
  exact money.
- **AC5:** Transaction filtering and success toast feedback are restrained and interruption-safe.
- **AC6:** Goal tabs and allocation bars, plus the final posting success state, are calm and
  meaningful.
- **AC7:** Normal and Reduce Motion paths remain accessible and readable across light/dark themes.
- **AC8:** Existing financial behavior remains unchanged and the mobile/UI verification passes.

## Traceability

| Acceptance criterion | Task | Verification |
| --- | --- | --- |
| AC1 | [001 - Shared motion foundation](tasks/001-shared-motion-foundation.md) | Shared UI tests, typecheck, lint |
| AC2 | [002 - Tab and workspace continuity](tasks/002-tab-and-workspace-continuity.md) | Navigation tests and device screenshots |
| AC3 | [003 - Fast Entry motion](tasks/003-fast-entry-motion.md) | Fast Entry tests and staged-flow verification |
| AC4 | [004 - Report and budget transitions](tasks/004-report-and-budget-transitions.md) | Report/budget tests and rendered-state verification |
| AC5 | [005 - Transaction and toast feedback](tasks/005-transaction-and-toast-feedback.md) | Transaction/toast tests and narrow-layout verification |
| AC6 | [006 - Goals and focal success](tasks/006-goals-and-focal-success.md) | Goal tests and success-flow verification |
| AC7 | [001 - Shared motion foundation](tasks/001-shared-motion-foundation.md), [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md) | Reduced-motion, dark/light, and text-scale checks |
| AC8 | [002 - Tab and workspace continuity](tasks/002-tab-and-workspace-continuity.md) through [007 - Verify and archive plan](tasks/007-verify-and-archive-plan.md) | Mobile/UI suites, typecheck, lint, and accounting tests only if accounting files are touched |
