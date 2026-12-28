import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError } from "@expense/database";
import { SqliteFinanceRepository } from "./sqliteRepository";

vi.mock("expo-crypto", () => ({ randomUUID: () => randomUUID() }));

vi.mock("@react-native-async-storage/async-storage", () => {
  const values = new Map<string, string>();
  return {
    default: {
      getItem: async (key: string) => values.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        values.set(key, value);
      },
    },
  };
});

vi.mock("expo-sqlite", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  type Value = string | number | bigint | null;

  function adapter(db: InstanceType<typeof DatabaseSync>) {
    return {
      async execAsync(sql: string) {
        db.exec(sql);
      },
      async runAsync(sql: string, params: readonly Value[] = []) {
        const result = db.prepare(sql).run(...params);
        return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
      },
      async getAllAsync(sql: string, params: readonly Value[] = []) {
        return db.prepare(sql).all(...params);
      },
      async getFirstAsync(sql: string, params: readonly Value[] = []) {
        return db.prepare(sql).get(...params) ?? null;
      },
      async withTransactionAsync(task: () => Promise<unknown>) {
        db.exec("BEGIN");
        try {
          const result = await task();
          db.exec("COMMIT");
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    };
  }

  return {
    openDatabaseAsync: async () => adapter(new DatabaseSync(":memory:")),
  };
});

async function openRepository() {
  const repository = new SqliteFinanceRepository();
  await repository.initialize();
  return repository;
}

describe("SqliteFinanceRepository workspace currency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a workspace in the requested reporting currency and defaults to INR", async () => {
    const repository = await openRepository();

    const usd = await repository.createWorkspace("Travel", "USD");
    const defaulted = await repository.createWorkspace("Home");

    expect(usd.currency).toBe("USD");
    expect(defaulted.currency).toBe("INR");
  });

  it("rejects an unsupported currency code without creating a workspace", async () => {
    const repository = await openRepository();
    const before = (await repository.workspaces()).length;

    await expect(repository.createWorkspace("Travel", "ZZZ")).rejects.toThrow();
    expect((await repository.workspaces()).length).toBe(before);
  });

  it("reports the locked status with a count when a budget exists", async () => {
    const repository = await openRepository();
    const workspaceId = await repository.activeWorkspaceId();

    await expect(repository.getCurrencyChangeStatus(workspaceId)).resolves.toMatchObject({
      locked: false,
      financialRecordCount: 0,
    });

    await repository.createBudget({
      workspaceId,
      name: "Rent",
      amount: { amountMinor: 100000, currency: "INR", scale: 2 },
      periodType: "CUSTOM",
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      rollover: false,
      warningBasisPoints: 8000,
      refundPolicy: "ORIGINAL_DATE",
    });

    const status = await repository.getCurrencyChangeStatus(workspaceId);
    expect(status.locked).toBe(true);
    expect(status.financialRecordCount).toBe(1);
    expect(status.blockingItems).toEqual([{ table: "budgets", count: 1 }]);
  });

  it("changes an unlocked workspace currency and rejects the change once it is locked", async () => {
    const repository = await openRepository();
    const workspaceId = await repository.activeWorkspaceId();

    const changed = await repository.changeWorkspaceCurrency(workspaceId, "USD");
    expect(changed).toMatchObject({ id: workspaceId, currency: "USD" });

    await repository.createBudget({
      workspaceId,
      name: "Groceries",
      amount: { amountMinor: 50000, currency: "USD", scale: 2 },
      periodType: "CUSTOM",
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      rollover: false,
      warningBasisPoints: 8000,
      refundPolicy: "ORIGINAL_DATE",
    });

    await expect(repository.changeWorkspaceCurrency(workspaceId, "EUR")).rejects.toBeInstanceOf(ConflictError);
    const [workspace] = (await repository.workspaces()).filter((item) => item.id === workspaceId);
    expect(workspace?.currency).toBe("USD");
  });
});
