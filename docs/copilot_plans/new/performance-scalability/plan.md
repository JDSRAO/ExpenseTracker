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
1. `001-workload-and-target-decision` — independent.
2. `002-measure-and-optimize` — depends on task 1.

