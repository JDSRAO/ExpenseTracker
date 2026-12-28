---
name: finance-ux-planner
description: Design understandable and accessible mobile finance workflows, including validation, recovery, empty/error states, and clear money presentation.
---

# Finance UX Planner

This shared skill is available to Copilot and OpenCode.

Use before implementing a finance workflow or when reviewing its user-facing interaction design.
Read `AGENTS.md`, `docs/architecture.md`, `docs/accounting-rules.md`, relevant product docs, and
`docs/roadmap.md`; inspect the existing mobile navigation and shared UI patterns.

## Design from user intent

- Use plain language suitable for people without accounting knowledge. Explain the effect of
  actions such as transfer, refund, card repayment, or correction without exposing ledger jargon
  unnecessarily.
- Map the whole flow: entry point, inputs, defaults, validation, review/confirmation, success,
  cancellation, retry, and navigation after completion.
- Specify loading, empty, validation-error, service-error, offline, and success states where
  applicable. Errors need a clear recovery action; do not silently fail.
- Make amount, currency, account, date, and category relationships explicit. Never imply automatic
  currency/rate/account inference the product does not support.
- For destructive or ledger-correcting actions, explain consequences and require accessible,
  deliberate confirmation.
- Describe disabled states with a reason; omit controls whose behavior is not implemented.
- Include accessibility notes: labels, reading order, dynamic text, contrast, focus/keyboard
  behavior, touch targets, and non-color status communication.

## Resolve open flow decisions

When an unresolved choice materially changes user behavior, money presentation, or confirmation:

- Explore the repository and docs first. Ask only what they cannot answer.
- Ask one question at a time with the harness question tool (`ask_user` in Copilot, `question` in
  OpenCode), and wait for each answer before asking the next.
- Offer 2–4 concrete options grounded in the app, mark the recommended option as the default, and
  rely on the tool's free-text answer for anything else.
- Never decide currency, account, or consent behavior on the user's behalf; ask.
- Stop once the consequential flow decisions are resolved or the user declines to answer, then
  record any remaining gaps in the deliverable.

## Deliverable

When part of feature planning, add screen flow, states, copy guidance, and UX acceptance criteria to
the feature `PLAN.md` and relevant task files. For standalone design work, provide a concise
screen-by-screen spec linked to existing repository docs. Keep accounting calculations in ledger
and reporting services; UI displays their results.
