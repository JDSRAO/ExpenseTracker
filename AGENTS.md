# Agent guide

## Source of truth

The accounting rules in `docs/accounting-rules.md` and the package boundaries in
`docs/architecture.md` are authoritative. `docs/copilot_plans/new/MVP.MD` is the product request and
roadmap source.

## Workflow

1. Identify the owning package; do not duplicate domain calculations in the mobile app.
2. Add or update deterministic tests before changing an accounting behavior.
3. Keep durable schema changes additive and represented by a numbered migration.
4. Run `pnpm typecheck`, `pnpm lint`, and the narrowest relevant test command.
5. Update ADRs and user documentation for changed accounting assumptions.

## Common tasks

- **Add a transaction type:** domain + ledger builder + SQLite repository + focused invariant tests +
  UI/report adapter.
- **Add a report:** serializable report parameters, report function, ledger fixtures, and export
  adapter; do not query mutable balances.
- **Change SQLite:** append a migration, test upgrade from the prior schema, then update the schema
  guide/data dictionary.
- **Add a future sync entity:** define operation and conflict semantics in `sync-contracts`; do not
  import networking into domain packages.

## Never

- Calculate money in UI code or with floating-point arithmetic.
- Mutate posted journal entries or postings.
- infer currencies, exchange rates, or accounts during imports.
- reset, recreate, or silently discard a production database.

## Task-specific AI skills and agents

Reusable task guidance lives in `.github/skills/`. OpenCode agent profiles are in
`.opencode/agents/`, and Copilot agent profiles are in `.github/agents/`; corresponding profiles
share the same skill and purpose. See [docs/ai-workflows.md](docs/ai-workflows.md) for the catalog
and usage. The planner's shared skill writes newly approved plans to
`docs/copilot_plans/new/<plan-folder>/plan.md`, with task files in the same folder's `tasks/`
directory. Every new plan ends with a task that verifies all plan/task statuses and required
verification before moving the complete folder to
`docs/copilot_plans/completed/<plan-folder>/`. Existing plans under
`docs/copilot_plans/features/` are legacy plans, not the destination for new plans. Planning
remains approval-gated and does not include product-code or roadmap edits.
