# 006 - Update reminder documentation

**Status:** pending

[Back to plan](../plan.md)

## Dependencies

- [005 - Add reminder tests](005-add-reminder-tests.md)

## Goal

Document reminder behavior and deferred Phase 2 scope.

## Scope

Update relevant mobile documentation and [roadmap.md](../../../../roadmap.md):

- Add a Phase 2 daily expense reminder row marked planned.
- Add the approved MVP exclusions as deferred Phase 2 capabilities.
- Explain that reminder preferences are device-local and excluded from backup/restore.
- Explain permission, denial, unsupported, and scheduling-failure behavior.
- Do not mark implementation complete until this plan is implemented and archived.

## Verification and docs

Exact command:

- `pnpm --filter @expense/mobile test`

Documentation-only verification is repository link and roadmap consistency review.

## Completion criteria

- Roadmap scope and plan status agree.
- User-facing Settings behavior is documented.
- Phase 2 exclusions are visible and not silently implemented.
