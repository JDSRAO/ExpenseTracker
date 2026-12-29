**Status:** pending

# 007 - Verify responsive and native behavior

[Back to plan](../plan.md)

## Goal

Verify the new Reports and Account analysis layouts across supported phone/tablet and theme modes.

## Dependencies

- [005 - Add report states and recovery](005-add-report-states-and-recovery.md)
- [006 - Add focused navigation and report tests](006-add-focused-navigation-and-report-tests.md)

## Scope

Verify narrow phones, wide phones/tablets, light/dark themes, large text, and native navigation
behavior. Use the repository's existing layout verification and, when available, device tooling.

## Outcomes

- The two tile columns reflow rather than clip or overflow.
- Bottom-tab labels remain readable and do not rely on color alone.
- Native safe areas and 44pt/48dp targets are preserved.
- Account segments remain usable at large text sizes.
- Report values and exact summaries remain readable.
- Back navigation and Android predictive Back behavior are preserved.

## Verification

Run available automated checks:

- `pnpm --filter @expense/mobile test -- src/layoutVerification.test.ts src/App.navigation.test.tsx`
- `pnpm --filter @expense/mobile build`

Where native hardware or simulators are available:

- Android phone in light/dark and 1.3 font scale.
- iPhone in light/dark and large Dynamic Type.
- Tablet layout with size-class-driven reflow.

## Completion criteria

- Automated layout tests pass.
- No clipped labels or chart values are found at supported widths.
- Screen-reader/focus order is confirmed or recorded as an explicit device gap.
- Native evidence states the device/platform tested; no simulator-only result is described as
  physical-device verification.
