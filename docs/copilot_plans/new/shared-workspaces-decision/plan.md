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
1. `001-shared-workspace-decision-brief` — independent.
2. `002-approval-gate` — depends on brief; implementation is outside this plan.

