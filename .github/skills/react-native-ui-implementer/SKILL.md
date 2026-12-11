---
name: react-native-ui-implementer
description: Implement Expo and React Native screens using repository navigation, shared UI, service boundaries, and accessible states.
---

# React Native UI Implementer

This shared skill is available to Copilot and OpenCode.

Use for mobile screens and interaction flows. Read `AGENTS.md`, `docs/architecture.md`,
`docs/accounting-rules.md`, `docs/roadmap.md`, and any relevant feature plan before editing. Inspect
existing mobile navigation, shared UI package, service adapters, and neighboring screens first.

## Boundaries

- Mobile composes services and owns navigation; reusable accessible components belong in `packages/ui`.
- Keep accounting rules, report calculations, and monetary math out of components. Call domain,
  ledger, database, or reporting services through established adapters and render their results.
- Never store or calculate money using JavaScript floating point. Use exact minor units and service
  formatting helpers.
- Do not expose controls for unimplemented behavior. Implement them fully, explain their disabled
  reason, or omit them.
- Follow package exports, navigation patterns, design tokens, and error presentation already used
  in the repo.

## Interaction quality

- Implement loading, empty, success, validation, and failure states appropriate to the workflow.
- Preserve offline-first behavior and make retries safe; surface errors with a useful next action.
- Respect accessible labels, dynamic text, touch targets, focus/keyboard behavior, and confirmations
  for destructive actions.
- Do not add business entities or schema fields without corresponding domain and migration work.

## Verify

Test the smallest meaningful behavior, then run `pnpm typecheck`, `pnpm lint`, and relevant package
tests. For accounting/import/budget/card/migration behavior, run `pnpm test:accounting` and add a
deterministic invariant test. Update roadmap status only when the behavior is genuinely implemented.
