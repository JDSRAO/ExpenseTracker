# Authentication

**Status:** planned

## Goal and user value
Provide secure identity for optional future cloud features without making login necessary for local finance.

## Scope and exclusions
Include provider decision, sign-in/out/session lifecycle, account recovery, and privacy documentation. Exclude implementing cloud sync or changing local-workspace ownership in this plan.

## Current behavior and architecture
The MVP is local-only; Phase 3 lists authentication as planned. No provider is named. Keep domain network-free and isolate authentication in app/service boundaries.

## Flow, invariants, and risks
Design opt-in sign-in, offline access, session expiration, sign-out, recovery, and clear local-data retention choices. Risk: tying local records to an identity without a migration/export path.

## Decisions and acceptance
Provider, identity model, and data retention on sign-out require approval through a decision/ADR task. Acceptance: core local workflows remain usable without authentication.

## Tasks and dependencies
1. [001 - Authentication decision](tasks/001-auth-provider-and-data-ownership-decision.md) — prerequisite; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Authentication integration](tasks/002-auth-integration-and-recovery.md) — blocked until [001 - Authentication decision](tasks/001-auth-provider-and-data-ownership-decision.md) is approved; prerequisite task files: [001 - Authentication decision](tasks/001-auth-provider-and-data-ownership-decision.md).
3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Authentication decision](tasks/001-auth-provider-and-data-ownership-decision.md) and [002 - Authentication integration](tasks/002-auth-integration-and-recovery.md).


## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Core local workflows remain usable without authentication. | [001 - Authentication decision](tasks/001-auth-provider-and-data-ownership-decision.md); [002 - Authentication integration](tasks/002-auth-integration-and-recovery.md) | Verification sections: [001 - Authentication decision verification](tasks/001-auth-provider-and-data-ownership-decision.md#verification-and-docs); [002 - Authentication integration verification](tasks/002-auth-integration-and-recovery.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
