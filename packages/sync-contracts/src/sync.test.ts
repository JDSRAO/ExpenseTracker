import { describe, expect, it } from "vitest";
import {
  classifyConflict,
  DisabledSyncAdapter,
  InMemorySyncAdapter,
  InMemorySyncQueue,
  operationsInDependencyOrder,
  type SyncOperation,
} from "./index.js";

const timestamp = "2026-01-01T00:00:00.000Z";
const operation = (overrides: Partial<SyncOperation> = {}): SyncOperation => ({
  operationId: "operation-1",
  idempotencyKey: "idempotency-1",
  clientId: "client-1",
  workspaceId: "workspace-1",
  entityType: "account",
  entityId: "account-1",
  entitySchemaVersion: 1,
  kind: "UPSERT",
  revision: 1,
  baseRevision: 0,
  occurredAt: timestamp,
  dependsOnOperationIds: [],
  payload: { name: "Cash" },
  ...overrides,
});

describe("sync contracts", () => {
  it("keeps disabled sync local while exposing pull and bootstrap shapes", async () => {
    const adapter = new DisabledSyncAdapter();
    await expect(adapter.push({ clientId: "client-1", workspaceId: "workspace-1", operations: [] }))
      .rejects.toThrow(/disabled/i);
    await expect(adapter.pull({ clientId: "client-1", workspaceId: "workspace-1", limit: 20 }))
      .resolves.toMatchObject({ operations: [], hasMore: false });
    expect((await adapter.snapshot({ clientId: "client-1", workspaceId: "workspace-1" })).records)
      .toEqual([]);
  });

  it("provides idempotent pending queue retry and acknowledgement semantics", async () => {
    const queue = new InMemorySyncQueue();
    const value = operation();
    expect(await queue.enqueue(value, timestamp)).toEqual(await queue.enqueue(value, timestamp));
    await queue.retry("workspace-1", value.operationId, "2026-01-02T00:00:00.000Z", "offline");
    expect((await queue.peek("workspace-1"))[0]?.retry)
      .toMatchObject({ status: "retry", attemptCount: 1 });
    await queue.acknowledge("workspace-1", [value.operationId]);
    expect(await queue.peek("workspace-1")).toEqual([]);
  });

  it("orders dependencies and pushes snapshots idempotently", async () => {
    const parent = operation();
    const child = operation({
      operationId: "operation-2",
      idempotencyKey: "idempotency-2",
      entityId: "account-2",
      dependsOnOperationIds: [parent.operationId],
    });
    expect(operationsInDependencyOrder([child, parent]).map((item) => item.operationId))
      .toEqual(["operation-1", "operation-2"]);
    const adapter = new InMemorySyncAdapter();
    const result = await adapter.push({
      clientId: "client-1", workspaceId: "workspace-1", operations: [child, parent],
    });
    expect(result.acknowledgedOperationIds).toHaveLength(2);
    expect((await adapter.push({
      clientId: "client-1", workspaceId: "workspace-1", operations: [parent],
    })).acknowledgedOperationIds).toEqual(["operation-1"]);
    expect((await adapter.snapshot({ clientId: "client-1", workspaceId: "workspace-1" }))
      .records).toHaveLength(2);
  });

  it("never overwrites posted finance data from a timestamp race", () => {
    const conflict = classifyConflict(operation({
      entityType: "journal-entry",
      entityId: "entry-1",
    }), 4);
    expect(conflict.reason).toBe("IMMUTABLE_LEDGER");
    expect(conflict.disposition).toBe("CORRECTION_REQUIRED");
  });
});
