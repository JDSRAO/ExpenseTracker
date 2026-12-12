# Shared-workspaces decision

**Status:** planned

## Goal and user value
Resolve whether shared workspaces belong in the product and, only if approved, define safe ownership and collaboration boundaries.

## Scope and exclusions
This plan produces a decision brief and architecture recommendation only. It does not implement sharing, roles, permissions, or collaboration.

## Current behavior and architecture
MVP is single-user with independent local workspaces. MVP and roadmap explicitly defer shared workspaces as a separate product decision.

## Risks and open questions
Assess ownership, membership, invitations, access revocation, privacy, concurrent ledger corrections, audit attribution, offline conflict handling, and account recovery. Do not assume shared financial responsibility or merge ledgers.

## Acceptance
Deliver a documented go/no-go decision with approved scope and security/accounting constraints. If approved, create a separate implementation plan; no product code or roadmap status changes in this plan.

## Tasks and dependencies
1. [001 - Shared workspace decision brief](tasks/001-shared-workspace-decision-brief.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Shared workspace approval gate](tasks/002-approval-gate.md) — depends on brief; implementation is outside this plan; prerequisite task files: [001 - Shared workspace decision brief](tasks/001-shared-workspace-decision-brief.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Shared workspace decision brief](tasks/001-shared-workspace-decision-brief.md) and [002 - Shared workspace approval gate](tasks/002-approval-gate.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: A documented go/no-go decision records approved scope and security/accounting constraints; any approved implementation is planned separately. | [001 - Shared workspace decision brief](tasks/001-shared-workspace-decision-brief.md); [002 - Shared workspace approval gate](tasks/002-approval-gate.md) | Verification sections: [001 - Shared workspace decision brief verification](tasks/001-shared-workspace-decision-brief.md#verification-and-docs); [002 - Shared workspace approval gate verification](tasks/002-approval-gate.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
