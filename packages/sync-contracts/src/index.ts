import type { SqliteDatabase } from "@expense/database/types.js";

export type SyncOperationKind = "UPSERT" | "TOMBSTONE" | "CORRECTION";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | { readonly [key: string]: JsonValue } | readonly JsonValue[];

export interface SyncOperation {
  readonly operationId: string;
  readonly idempotencyKey: string;
  readonly clientId: string;
  readonly workspaceId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly entitySchemaVersion: number;
  readonly kind: SyncOperationKind;
  readonly revision: number;
  readonly baseRevision: number;
  readonly occurredAt: string;
  readonly dependsOnOperationIds: readonly string[];
  readonly payload: JsonValue;
  readonly replacesOperationId?: string;
}

export interface SyncSnapshotRecord {
  readonly entityType: string;
  readonly entityId: string;
  readonly entitySchemaVersion: number;
  readonly revision: number;
  readonly deletedAt?: string;
  readonly payload: JsonValue;
}

export interface SyncSnapshot {
  readonly workspaceId: string;
  readonly schemaVersion: 1;
  readonly cursor: string;
  readonly generatedAt: string;
  readonly records: readonly SyncSnapshotRecord[];
}

export type RetryState =
  | { readonly status: "ready"; readonly attemptCount: 0 }
  | { readonly status: "retry"; readonly attemptCount: number; readonly retryAfter: string; readonly lastError: string }
  | { readonly status: "blocked"; readonly attemptCount: number; readonly reason: string };

export interface PendingSyncOperation {
  readonly operation: SyncOperation;
  readonly retry: RetryState;
  readonly enqueuedAt: string;
}

export type ConflictDisposition =
  | "SERVER_ACCEPTED"
  | "LOCAL_RETRY"
  | "MANUAL_REVIEW"
  | "CORRECTION_REQUIRED";

export interface SyncConflict {
  readonly operationId: string;
  readonly workspaceId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly localRevision: number;
  readonly serverRevision: number;
  readonly localOperation: SyncOperation;
  readonly serverOperation?: SyncOperation;
  readonly reason: "REVISION_MISMATCH" | "DEPENDENCY_MISSING" | "TOMBSTONE_CONFLICT" | "IMMUTABLE_LEDGER";
  readonly disposition: ConflictDisposition;
}

export interface SyncPushRequest {
  readonly clientId: string;
  readonly workspaceId: string;
  readonly operations: readonly SyncOperation[];
}

export interface SyncPushResult {
  readonly acknowledgedOperationIds: readonly string[];
  readonly conflicts: readonly SyncConflict[];
  readonly nextRetryAt?: string;
}

export interface SyncPullRequest {
  readonly clientId: string;
  readonly workspaceId: string;
  readonly cursor?: string;
  readonly limit: number;
}

export interface SyncPullResult {
  readonly workspaceId: string;
  readonly operations: readonly SyncOperation[];
  readonly cursor: string;
  readonly hasMore: boolean;
}

export interface SyncSnapshotRequest {
  readonly clientId: string;
  readonly workspaceId: string;
}

export interface SyncAdapter {
  readonly id: string;
  readonly available: boolean;
  push(request: SyncPushRequest): Promise<SyncPushResult>;
  pull(request: SyncPullRequest): Promise<SyncPullResult>;
  snapshot(request: SyncSnapshotRequest): Promise<SyncSnapshot>;
}

export interface SyncOperationLog {
  append(operation: SyncOperation): Promise<void>;
  find(operationId: string): Promise<SyncOperation | undefined>;
  listAfter(workspaceId: string, cursor: string | undefined, limit: number): Promise<readonly SyncOperation[]>;
}

export interface PendingSyncQueue {
  enqueue(operation: SyncOperation, enqueuedAt: string): Promise<PendingSyncOperation>;
  peek(workspaceId: string): Promise<readonly PendingSyncOperation[]>;
  acknowledge(workspaceId: string, operationIds: readonly string[]): Promise<void>;
  retry(workspaceId: string, operationId: string, at: string, error: string): Promise<void>;
  block(workspaceId: string, operationId: string, reason: string): Promise<void>;
}

export function validateSyncOperation(operation: SyncOperation): readonly string[] {
  const issues: string[] = [];
  for (const [field, value] of [
    ["operationId", operation.operationId],
    ["idempotencyKey", operation.idempotencyKey],
    ["clientId", operation.clientId],
    ["workspaceId", operation.workspaceId],
    ["entityType", operation.entityType],
    ["entityId", operation.entityId],
  ] as const) {
    if (!value.trim()) issues.push(`${field} is required`);
  }
  if (!Number.isSafeInteger(operation.entitySchemaVersion) || operation.entitySchemaVersion < 1) {
    issues.push("entitySchemaVersion must be a positive safe integer");
  }
  if (!Number.isSafeInteger(operation.revision) || operation.revision < 0 ||
    !Number.isSafeInteger(operation.baseRevision) || operation.baseRevision < 0) {
    issues.push("revision and baseRevision must be non-negative safe integers");
  }
  if (operation.baseRevision > operation.revision) issues.push("baseRevision cannot exceed revision");
  if (operation.baseRevision === operation.revision) issues.push("revision must advance for every operation");
  if (!Number.isFinite(Date.parse(operation.occurredAt)) ||
    !operation.occurredAt.endsWith("Z")) {
    issues.push("occurredAt must be an ISO timestamp with UTC designator");
  }
  if (new Set(operation.dependsOnOperationIds).size !== operation.dependsOnOperationIds.length) {
    issues.push("dependsOnOperationIds must not contain duplicates");
  }
  if (operation.kind !== "CORRECTION" && operation.replacesOperationId !== undefined) {
    issues.push("replacesOperationId is only valid for corrections");
  }
  if (operation.kind === "CORRECTION" && !operation.replacesOperationId?.trim()) {
    issues.push("corrections require replacesOperationId");
  }
  return issues;
}

export function assertSyncOperation(operation: SyncOperation): void {
  const issues = validateSyncOperation(operation);
  if (issues.length > 0) throw new Error(issues.join("; "));
}

const LEDGER_ENTITIES = new Set([
  "journal-entry",
  "journal-posting",
  "journal-batch",
  "transaction",
  "transaction-split",
]);

export function classifyConflict(
  operation: SyncOperation,
  serverRevision: number,
): SyncConflict {
  const immutableLedger = LEDGER_ENTITIES.has(operation.entityType);
  const reason = immutableLedger
    ? "IMMUTABLE_LEDGER"
    : operation.baseRevision !== serverRevision
      ? "REVISION_MISMATCH"
      : "DEPENDENCY_MISSING";
  const disposition: ConflictDisposition = immutableLedger
    ? "CORRECTION_REQUIRED"
    : "MANUAL_REVIEW";
  return {
    operationId: operation.operationId,
    workspaceId: operation.workspaceId,
    entityType: operation.entityType,
    entityId: operation.entityId,
    localRevision: operation.revision,
    serverRevision,
    localOperation: operation,
    reason,
    disposition,
  };
}

export function operationsInDependencyOrder(
  operations: readonly SyncOperation[],
  knownOperationIds: ReadonlySet<string> = new Set<string>(),
): readonly SyncOperation[] {
  const operationIds = operations.map((operation) => operation.operationId);
  const idempotencyKeys = operations.map((operation) => operation.idempotencyKey);
  if (new Set(operationIds).size !== operationIds.length) {
    throw new Error("Push request contains duplicate operation IDs");
  }
  if (new Set(idempotencyKeys).size !== idempotencyKeys.length) {
    throw new Error("Push request contains duplicate operation idempotency keys");
  }
  const byId = new Map(operations.map((operation) => [operation.operationId, operation]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const result: SyncOperation[] = [];
  const visit = (operation: SyncOperation): void => {
    if (visited.has(operation.operationId)) return;
    if (visiting.has(operation.operationId)) throw new Error("Sync operation dependency cycle");
    visiting.add(operation.operationId);
    for (const dependency of operation.dependsOnOperationIds) {
      const parent = byId.get(dependency);
      if (parent !== undefined) visit(parent);
      else if (!knownOperationIds.has(dependency)) {
        throw new Error(`Missing sync operation dependency ${dependency} for ${operation.operationId}`);
      }
    }
    visiting.delete(operation.operationId);
    visited.add(operation.operationId);
    result.push(operation);
  };
  operations.forEach(visit);
  return result;
}

export class DisabledSyncAdapter implements SyncAdapter {
  public readonly id = "disabled";
  public readonly available = false;

  public async push(request: SyncPushRequest): Promise<SyncPushResult> {
    void request;
    throw new Error("Sync is disabled; operations remain queued locally");
  }

  public async pull(request: SyncPullRequest): Promise<SyncPullResult> {
    return {
      workspaceId: request.workspaceId,
      operations: [],
      cursor: request.cursor ?? "",
      hasMore: false,
    };
  }

  public async snapshot(request: SyncSnapshotRequest): Promise<SyncSnapshot> {
    return {
      workspaceId: request.workspaceId,
      schemaVersion: 1,
      cursor: "",
      generatedAt: new Date(0).toISOString(),
      records: [],
    };
  }
}

export class InMemorySyncQueue implements PendingSyncQueue {
  private readonly records = new Map<string, PendingSyncOperation>();

  public async enqueue(operation: SyncOperation, enqueuedAt: string): Promise<PendingSyncOperation> {
    assertSyncOperation(operation);
    const existing = this.records.get(operation.operationId);
    if (existing !== undefined) {
      if (existing.operation.idempotencyKey !== operation.idempotencyKey) {
        throw new Error("Sync operation ID was reused with another idempotency key");
      }
      return existing;
    }
    const pending: PendingSyncOperation = {
      operation,
      retry: { status: "ready", attemptCount: 0 },
      enqueuedAt,
    };
    this.records.set(operation.operationId, pending);
    return pending;
  }

  public async peek(workspaceId: string): Promise<readonly PendingSyncOperation[]> {
    return [...this.records.values()]
      .filter((item) => item.operation.workspaceId === workspaceId && item.retry.status !== "blocked")
      .map((item) => structuredClone(item))
      .sort((left, right) => left.enqueuedAt.localeCompare(right.enqueuedAt));
  }

  public async acknowledge(workspaceId: string, operationIds: readonly string[]): Promise<void> {
    for (const operationId of operationIds) {
      const item = this.records.get(operationId);
      if (item?.operation.workspaceId === workspaceId) this.records.delete(operationId);
    }
  }

  public async retry(
    workspaceId: string,
    operationId: string,
    at: string,
    error: string,
  ): Promise<void> {
    const item = this.records.get(operationId);
    if (item === undefined || item.operation.workspaceId !== workspaceId) return;
    const count = "attemptCount" in item.retry ? item.retry.attemptCount + 1 : 1;
    this.records.set(operationId, {
      ...item,
      retry: { status: "retry", attemptCount: count, retryAfter: at, lastError: error },
    });
  }

  public async block(workspaceId: string, operationId: string, reason: string): Promise<void> {
    const item = this.records.get(operationId);
    if (item === undefined || item.operation.workspaceId !== workspaceId) return;
    const count = item.retry.attemptCount;
    this.records.set(operationId, {
      ...item,
      retry: { status: "blocked", attemptCount: count, reason },
    });
  }
}

export class InMemorySyncAdapter implements SyncAdapter {
  public readonly id = "memory";
  public readonly available = true;
  private readonly operations: SyncOperation[] = [];

  public async push(request: SyncPushRequest): Promise<SyncPushResult> {
    const conflicts: SyncConflict[] = [];
    const acknowledged: string[] = [];
    const knownIds = new Set(this.operations.map((item) => item.operationId));
    for (const operation of operationsInDependencyOrder(request.operations, knownIds)) {
      assertSyncOperation(operation);
      if (operation.clientId !== request.clientId || operation.workspaceId !== request.workspaceId) {
        throw new Error("Every pushed operation must match the request client and workspace");
      }
      const duplicateId = this.operations.find((item) => item.operationId === operation.operationId);
      if (duplicateId !== undefined &&
        duplicateId.idempotencyKey !== operation.idempotencyKey) {
        throw new Error("Sync operation ID was reused with another idempotency key");
      }
      const duplicate = this.operations.find((item) =>
        item.idempotencyKey === operation.idempotencyKey);
      if (duplicate !== undefined) {
        acknowledged.push(operation.operationId);
        continue;
      }
      const current = this.operations
        .filter((item) => item.workspaceId === operation.workspaceId &&
          item.entityType === operation.entityType && item.entityId === operation.entityId)
        .at(-1);
      if (current !== undefined && current.revision >= operation.baseRevision) {
        if (LEDGER_ENTITIES.has(operation.entityType) || current.revision !== operation.baseRevision) {
          conflicts.push(classifyConflict(operation, current.revision));
          continue;
        }
      }
      this.operations.push(structuredClone(operation));
      acknowledged.push(operation.operationId);
    }
    return { acknowledgedOperationIds: acknowledged, conflicts };
  }

  public async pull(request: SyncPullRequest): Promise<SyncPullResult> {
    const start = request.cursor === undefined ? 0 : Number(request.cursor);
    if (!Number.isSafeInteger(start) || start < 0) throw new Error("Pull cursor is invalid");
    const workspaceOperations = this.operations.filter((item) =>
      item.workspaceId === request.workspaceId);
    const end = Math.min(start + Math.max(1, request.limit), workspaceOperations.length);
    return {
      workspaceId: request.workspaceId,
      operations: structuredClone(workspaceOperations.slice(start, end)),
      cursor: String(end),
      hasMore: end < workspaceOperations.length,
    };
  }

  public async snapshot(request: SyncSnapshotRequest): Promise<SyncSnapshot> {
    const latest = new Map<string, SyncOperation>();
    for (const operation of this.operations) {
      if (operation.workspaceId === request.workspaceId) {
        latest.set(`${operation.entityType}:${operation.entityId}`, operation);
      }
    }
    return {
      workspaceId: request.workspaceId,
      schemaVersion: 1,
      cursor: String(this.operations.filter((item) =>
        item.workspaceId === request.workspaceId).length),
      generatedAt: new Date(0).toISOString(),
      records: [...latest.values()].map((operation): SyncSnapshotRecord => ({
        entityType: operation.entityType,
        entityId: operation.entityId,
        entitySchemaVersion: operation.entitySchemaVersion,
        revision: operation.revision,
        ...(operation.kind === "TOMBSTONE"
          ? { deletedAt: operation.occurredAt }
          : {}),
        payload: structuredClone(operation.payload),
      })),
    };
  }
}

/**
 * SQLite-backed implementation of the `PendingSyncQueue` interface.
 * Uses the `operation_log` table with status/retry/block state columns
 * added in migration v3.
 */
export class SQLiteSyncQueue implements PendingSyncQueue {
  constructor(private readonly database: SqliteDatabase) {}

  public async enqueue(operation: SyncOperation, enqueuedAt: string): Promise<PendingSyncOperation> {
    assertSyncOperation(operation);
    // Check for existing operation with same idempotency key (duplicate detection)
    const existing = await this.database.getFirstAsync<PendingSyncOperation>(
      `SELECT operation, retry, enqueuedAt FROM operation_log WHERE id = ?`,
      [operation.operationId],
    );
    if (existing !== undefined && existing.operation.idempotencyKey === operation.idempotencyKey) {
      // Update existing record's status back to ready if it was blocked/retry
      await this.database.runAsync(
        `UPDATE operation_log SET status = 'ready', attempt_count = 0, retry_after = NULL, last_error = NULL, block_reason = NULL WHERE id = ?`,
        [operation.operationId],
      );
      // Return the existing pending operation with updated fields
      return {
        operation: existing.operation,
        retry: { status: "ready", attemptCount: 0 },
        enqueuedAt: existing.enqueuedAt,
      };
    }
    // Insert new operation with status 'ready'
    await this.database.runAsync(
      `INSERT INTO operation_log (id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at, status, attempt_count, retry_after, last_error, block_reason, enqueued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 0, NULL, NULL, NULL, ?)`,
      [
        operation.operationId,
        operation.workspaceId,
        operation.entityType,
        operation.entityId,
        operation.kind,
        operation.revision,
        JSON.stringify(operation.dependsOnOperationIds),
        JSON.stringify(operation.payload),
        enqueuedAt,
      ],
    );
    return {
      operation,
      retry: { status: "ready", attemptCount: 0 },
      enqueuedAt,
    };
  }

  public async peek(workspaceId: string): Promise<readonly PendingSyncOperation[]> {
    const rows = await this.database.getAllAsync<{
      operation: string;
      retry: string;
      enqueuedAt: string;
    }>(`
      SELECT operation_log.id, operation_log.workspace_id, operation_log.entity_type, operation_log.entity_id,
             operation_log.operation, operation_log.revision, operation_log.dependency_ids,
             operation_log.payload, operation_log.created_at,
             operation_log.status, operation_log.attempt_count, operation_log.retry_after,
             operation_log.last_error, operation_log.block_reason, operation_log.enqueued_at
      FROM operation_log WHERE workspace_id = ? AND status != 'blocked'
      ORDER BY operation_log.created_at, operation_log.id
    `, [workspaceId]);
    return rows.map((row) => ({
      operation: JSON.parse(row.operation),
      retry: JSON.parse(row.retry),
      enqueuedAt: row.enqueuedAt,
    }));
  }

  public async acknowledge(workspaceId: string, operationIds: readonly string[]): Promise<void> {
    for (const operationId of operationIds) {
      await this.database.runAsync(
        `DELETE FROM operation_log WHERE id = ? AND workspace_id = ?`,
        [operationId, workspaceId],
      );
    }
  }

  public async retry(
    workspaceId: string,
    operationId: string,
    at: string,
    error: string,
  ): Promise<void> {
    await this.database.runAsync(
      `UPDATE operation_log SET status = 'retry', attempt_count = attempt_count + 1, retry_after = ?, last_error = ? WHERE id = ? AND workspace_id = ?`,
      [at, error, operationId, workspaceId],
    );
  }

  public async block(workspaceId: string, operationId: string, reason: string): Promise<void> {
    await this.database.runAsync(
      `UPDATE operation_log SET status = 'blocked', block_reason = ? WHERE id = ? AND workspace_id = ?`,
      [reason, operationId, workspaceId],
    );
  }
}

