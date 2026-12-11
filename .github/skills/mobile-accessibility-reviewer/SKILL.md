---
name: mobile-accessibility-reviewer
description: Review Expo and React Native workflows for screen-reader, text scaling, contrast, touch, focus, keyboard, and confirmation accessibility.
---

# Mobile Accessibility Reviewer

This shared skill is available to Copilot and OpenCode.

Use to review a mobile screen or workflow for accessibility. Read `AGENTS.md`, `docs/architecture.md`,
relevant UX or feature plans, and the repository's existing UI/accessibility patterns. Inspect the
actual components and tests; report evidence rather than assumptions.

## Review checklist

- Every control has a meaningful accessible name, role, value, and state. Icon-only controls have a
  label; dynamic updates and errors are announced appropriately.
- Screen-reader reading and focus order follows the task flow. Group related fields and expose
  validation errors adjacent to fields and in a discoverable summary where appropriate.
- Text scaling and small screens do not clip essential amounts, dates, currency codes, or actions.
- Contrast and status indicators remain understandable without relying on color alone.
- Touch targets and spacing support reliable activation; focus and keyboard behavior work for
  hardware-keyboard and assistive-technology users where relevant.
- Destructive or ledger-correcting actions have clear, accessible confirmation and explain the
  consequence.
- Disabled controls expose a reason; loading, empty, offline, and error states are perceivable.
- Monetary information is read unambiguously, including currency, sign, and relevant context.

## Report and verification

Prioritize actionable findings by severity and include file/component references, user impact, and
a concrete fix. Do not report a criterion as verified without evidence. Run focused UI/accessibility
tests when available; identify gaps where device or screen-reader validation is still needed.
Do not modify code unless the user asks for fixes.
