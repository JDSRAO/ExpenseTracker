# Performance and scalability

**Status:** planned

## Goal and user value
Keep local entry, reports, imports, and data recovery responsive as user data grows.

## Scope and exclusions
Include representative workload definition, measurement, targeted query/index/serialization improvements, and regression checks. Exclude speculative caching or remote scaling work without measurements.

## Current behavior and architecture
SQLite and report services are local; roadmap lists performance/scalability as Phase 3. No numeric dataset targets or latency thresholds were confirmed.

## Risks and open questions
Choose representative transaction/journal/import volumes, device classes, and target latency before claiming success. Any cache must be checked against ledger source of truth.

## Acceptance
Approved targets are measured reproducibly; changes improve measured bottlenecks and preserve exact results, migrations, and recovery.

## Tasks and dependencies
1. [001 - Workload and target decision](tasks/001-workload-and-target-decision.md) — independent; prerequisite task files: none (independent of other planned tasks); any external approval or policy gate remains as stated.
2. [002 - Measure and optimize](tasks/002-measure-and-optimize.md) — depends on [001 - Workload and target decision](tasks/001-workload-and-target-decision.md); prerequisite task files: [001 - Workload and target decision](tasks/001-workload-and-target-decision.md).


3. [003 - Complete and archive plan](tasks/003-complete-and-archive-plan.md) — final status audit and archive gate; depends on [001 - Workload and target decision](tasks/001-workload-and-target-decision.md) and [002 - Measure and optimize](tasks/002-measure-and-optimize.md).

## Acceptance-criteria traceability

| Criterion | Task(s) | Verification |
| --- | --- | --- |
| AC-01: Approved targets are measured reproducibly; changes improve measured bottlenecks and preserve exact results, migrations, and recovery. | [001 - Workload and target decision](tasks/001-workload-and-target-decision.md); [002 - Measure and optimize](tasks/002-measure-and-optimize.md) | Verification sections: [001 - Workload and target decision verification](tasks/001-workload-and-target-decision.md#verification-and-docs); [002 - Measure and optimize verification](tasks/002-measure-and-optimize.md#verification-and-docs). |

## Review checklist

- [x] Scope, exclusions, assumptions, and open decisions are visible.
- [x] Acceptance criteria map to task files and their verification steps.
- [x] Task links resolve, dependencies agree, and the task graph is acyclic.
- [x] Risks and recovery concerns are visible; unresolved decisions remain explicit.
