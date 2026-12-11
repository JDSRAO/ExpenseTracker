import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import type { Transaction } from "@expense/domain";
import { buildExpenseEntry } from "@expense/ledger";
import type { JournalBatch } from "@expense/ledger";
import {
  BackupValidationError,
  createSqliteRepository,
  IdempotencyConflictError,
  StorageError,
  type SqliteDatabase,
  type SqliteRunResult,
  type SqliteRow,
  type SqliteValue,
} from "../index.js";

class NodeSqliteAdapter implements SqliteDatabase {
  public readonly native = new DatabaseSync(":memory:");
  public failBefore: ((sql: string) => boolean) | undefined;

  public async execAsync(sql: string): Promise<void> {
    if (this.failBefore?.(sql) === true) throw new Error("injected crash");
    this.native.exec(sql);
  }

  public async runAsync(sql: string, params: readonly SqliteValue[] = []): Promise<SqliteRunResult> {
    if (this.failBefore?.(sql) === true) throw new Error("injected crash");
    const result = this.native.prepare(sql).run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  public async getAllAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params: readonly SqliteValue[] = [],
  ): Promise<readonly T[]> {
    return this.native.prepare(sql).all(...params) as T[];
  }

  public async getFirstAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params: readonly SqliteValue[] = [],
  ): Promise<T | null> {
    return (this.native.prepare(sql).get(...params) as T | undefined) ?? null;
  }

  public async withTransactionAsync<T>(task: () => Promise<T>): Promise<T> {
    this.native.exec("BEGIN");
    try {
      const result = await task();
      this.native.exec("COMMIT");
      return result;
    } catch (error) {
      this.native.exec("ROLLBACK");
      throw error;
    }
  }
}

const NOW = "2026-01-02T03:04:05.000Z";

function ids(): () => string {
  let value = 0;
  return () => {
    value += 1;
    return `00000000-0000-4000-8000-${value.toString().padStart(12, "0")}`;
  };
}

const open = () => {
  const sqlite = new NodeSqliteAdapter();
  const repository = createSqliteRepository(sqlite, {
    id: ids(),
    now: () => NOW,
    clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  });
  return { sqlite, repository };
};

async function fixture() {
  const database = open();
  const seed = await database.repository.createWorkspace({
    name: "Personal",
    reportingCurrency: "INR",
    locale: "en-IN",
    timeZone: "Asia/Kolkata",
  });
  const accounts = await database.repository.listAccounts(seed.workspace.id, true);
  return { ...database, ...seed, accounts };
}

function journalFixture(
  workspaceId: string,
  accounts: Awaited<ReturnType<Awaited<ReturnType<typeof fixture>>["repository"]["listAccounts"]>>,
  cashId: string,
  expenseId: string,
) {
  const entryId = ids();
  const entry = buildExpenseEntry(
    {
      workspaceId,
      reportingCurrency: "INR",
      financialDate: "2026-01-02",
      postedAt: NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      source: "test",
      id: entryId,
    },
    accounts,
    {
      transactionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      payingAccountId: cashId,
      memo: "Lunch",
      allocations: [{
        categoryAccountId: expenseId,
        amount: { amountMinor: 12300, currency: "INR", scale: 2 },
      }],
      rates: {},
    },
  );
  const durable = {
    createdAt: NOW,
    updatedAt: NOW,
    workspaceId,
    schemaVersion: 1,
    source: "test",
    sync: {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId: entryId(),
      status: "local-only" as const,
      dependsOnChangeIds: [],
    },
  };
  const transaction: Transaction = {
    ...durable,
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    type: "EXPENSE",
    financialDate: "2026-01-02",
    description: "Lunch",
    amount: { amountMinor: 12300, currency: "INR", scale: 2 },
    accountId: cashId,
    splits: [],
    journalEntryIds: [entry.id],
    idempotencyKey: "transaction:lunch",
  };
  const batch: JournalBatch = {
    ...durable,
    id: entryId(),
    transactionId: transaction.id,
    entries: [entry],
    idempotencyKey: "batch:lunch",
    sync: { ...durable.sync, changeId: entryId() },
  };
  return { transaction, batch };
}

describe("SqliteExpenseRepository", () => {
  it("migrates once and seeds exact ledger accounts, categories and payment modes", async () => {
    const data = await fixture();
    expect(await data.repository.getSchemaVersion()).toBe(1);
    expect(data.workspace.reportingCurrency).toBe("INR");
    expect(data.cashAccount.currency).toBe("INR");
    expect(data.categories).toHaveLength(10);
    expect(data.paymentModes).toHaveLength(8);
    for (const category of data.categories) {
      const ledgerAccount = await data.repository.getAccount(category.id);
      expect(ledgerAccount?.classification).toBe(category.type);
      expect(ledgerAccount?.currency).toBe("INR");
    }
    await data.repository.initialize();
    expect(await data.repository.getSchemaVersion()).toBe(1);
  });

  it("posts transaction and batch atomically and derives account state from postings", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.name === "Food & dining");
    expect(expense).toBeDefined();
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense!.id,
    );
    expect(await data.repository.postJournalBatch(batch, transaction)).toMatchObject({
      posted: true,
      duplicate: false,
    });
    const balance = await data.repository.getAccountBalance(data.cashAccount.id, "2026-01-02");
    expect(balance.amountMinor).toBe(-12300);
    expect(await data.repository.listTransactions(data.workspace.id)).toEqual([transaction]);
    expect(await data.repository.listTransactions(data.workspace.id, "2026-01-03")).toEqual([]);
    expect(await data.repository.listTransactions(data.workspace.id, "2026-01-02", "2026-01-02"))
      .toEqual([transaction]);
    expect(await data.repository.getAccountActivity({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
    })).toHaveLength(1);
    expect(await data.repository.postJournalBatch(batch, transaction)).toMatchObject({
      posted: false,
      duplicate: true,
    });
    await expect(data.repository.postJournalBatch({ ...batch, entries: [] }, transaction))
      .rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it("rolls back a crashed posting and can safely retry", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO journal_postings");
    await expect(data.repository.postJournalBatch(batch, transaction)).rejects.toBeInstanceOf(StorageError);
    expect(await data.repository.getJournalBatch(batch.id)).toBeNull();
    expect(await data.repository.getTransaction(transaction.id)).toBeNull();
    data.sqlite.failBefore = undefined;
    await expect(data.repository.postJournalBatch(batch, transaction)).resolves.toMatchObject({ posted: true });
  });

  it("rejects mutations of posted journals", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    await expect(data.sqlite.runAsync(
      "UPDATE journal_postings SET account_amount_minor = 0 WHERE id = ?",
      [batch.entries[0]!.postings[0]!.id],
    )).rejects.toThrow("immutable");
  });

  it("archives records as tombstones without deleting ledger history", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    const postedEntriesBeforeArchive = await data.repository.getJournalEntries(
      data.workspace.id,
    );

    await data.repository.archiveAccount(data.cashAccount.id, "2026-01-03T00:00:00.000Z");
    expect((await data.repository.listAccounts(data.workspace.id))).not.toContainEqual(
      expect.objectContaining({ id: data.cashAccount.id }),
    );
    expect(await data.repository.getJournalEntries(data.workspace.id)).toEqual(
      postedEntriesBeforeArchive,
    );
    const archived = await data.repository.getAccount(data.cashAccount.id);
    expect(archived?.archivedAt).toBe("2026-01-03T00:00:00.000Z");
    expect((await data.repository.listOperationLog(data.workspace.id)).at(-1)?.operation).toBe("ARCHIVE");
  });

  it("validates a staged backup before any restore write", async () => {
    const data = await fixture();
    const backup = await data.repository.createBackup();
    expect(backup.contents.operationLog.length).toBeGreaterThan(0);
    const corrupt = { ...backup, checksum: "not-the-checksum" };
    await expect(data.repository.restoreBackup(corrupt)).rejects.toBeInstanceOf(BackupValidationError);
    expect((await data.repository.listWorkspaces(true))).toHaveLength(1);

    const second = open();
    await second.repository.initialize();
    await second.repository.restoreBackup(backup);
    expect((await second.repository.listWorkspaces(true))).toHaveLength(1);
    expect((await second.repository.listOperationLog(backup.contents.workspaces[0]!.id)).length)
      .toBe(backup.contents.operationLog.length);
  });
});

afterEach(() => {
  // Native in-memory handles are collected after each test.
});
