import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import type { Transaction } from "@expense/domain";
import {
  buildCreditCardPurchase,
  buildCreditCardRepayment,
  buildExpenseEntry,
  buildTransferBatch,
  calculateCashFlow,
} from "@expense/ledger";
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
  paymentModeId?: string,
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
  const split = {
    ...durable,
    id: entryId(),
    categoryId: expenseId,
    categoryType: "EXPENSE" as const,
    amount: { amountMinor: 12300, currency: "INR", scale: 2 },
  };
  const transaction: Transaction = {
    ...durable,
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    type: "EXPENSE",
    financialDate: "2026-01-02",
    description: "Lunch",
    amount: { amountMinor: 12300, currency: "INR", scale: 2 },
    accountId: cashId,
    splits: [split],
    ...(paymentModeId === undefined ? {} : { paymentModeId }),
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

function categoryRecord(
  id: string,
  workspaceId: string,
  name: string,
  type: "INCOME" | "EXPENSE" = "EXPENSE",
  parentId?: string,
) {
  const suffix = id.slice(-12);
  return {
    id,
    workspaceId,
    createdAt: NOW,
    updatedAt: NOW,
    schemaVersion: 1,
    source: "category-hierarchy-test",
    sync: {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId: `20000000-0000-4000-8000-${suffix}`,
      status: "local-only" as const,
      dependsOnChangeIds: [],
    },
    name,
    type,
    ...(parentId === undefined ? {} : { parentId }),
    active: true,
  };
}

describe("SqliteExpenseRepository", () => {
  it("migrates once and seeds exact ledger accounts, categories and payment modes", async () => {
    const data = await fixture();
    expect(await data.repository.getSchemaVersion()).toBe(5);
    expect(data.workspace.reportingCurrency).toBe("INR");
    expect(data.cashAccount.currency).toBe("INR");
    expect(data.categories).toHaveLength(10);
    expect(data.paymentModes).toHaveLength(8);
    for (const mode of data.paymentModes) {
      expect(mode).not.toHaveProperty("code");
    }
    for (const category of data.categories) {
      const ledgerAccount = await data.repository.getAccount(category.id);
      expect(ledgerAccount?.classification).toBe(category.type);
      expect(ledgerAccount?.currency).toBe("INR");
    }
    await data.repository.initialize();
    expect(await data.repository.getSchemaVersion()).toBe(5);
  });

  it("commits import audit rows atomically and retries without double posting", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const expenseFixture = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    const request = {
      batchId: "import-batch-1",
      workspaceId: data.workspace.id,
      source: "csv",
      mappings: [{ sourceColumn: "Date", target: "financialDate" }],
      rows: [{
        sourceRowNumber: 2,
        sourceRowId: "import-batch-1:row:2",
        fingerprint: "same-import-fingerprint",
        rawValues: { Date: "2026-01-02" },
        issues: [] as const,
        journalBatch: expenseFixture.batch,
        transaction: expenseFixture.transaction,
      }],
      maxRowsPerBatch: 100,
    };

    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO journal_postings");
    const failed = await data.repository.commitImportBatch(request);
    expect(failed.batch.status).toBe("failed");
    expect(failed.failedRows).toBe(1);
    expect(await data.repository.getJournalBatch(expenseFixture.batch.id)).toBeNull();

    data.sqlite.failBefore = undefined;
    const committed = await data.repository.commitImportBatch(request);
    expect(committed.batch.status).toBe("committed");
    expect(committed.importedRows).toBe(1);
    expect(committed.batch.retryCount).toBe(1);
    await expect(data.repository.commitImportBatch(request))
      .resolves.toMatchObject({ importedRows: 1, batch: { retryCount: 2 } });
    expect(await data.repository.getAccountBalance(data.cashAccount.id, "2026-01-02").then((balance) => balance.amountMinor))
      .toBe(-12300);

    const duplicateRequest = {
      ...request,
      batchId: "import-batch-2",
      rows: [{
        ...request.rows[0],
        sourceRowId: "import-batch-2:row:2",
        journalBatch: {
          ...expenseFixture.batch,
          id: "70000000-0000-4000-8000-000000000001",
          idempotencyKey: "batch:duplicate-attempt",
        },
      }],
    };
    const duplicate = await data.repository.commitImportBatch(duplicateRequest);
    expect(duplicate.duplicateRows).toBe(1);
    expect(duplicate.importedRows).toBe(0);
  });

  it("accounts for rejected, skipped and duplicate import rows", async () => {
    const data = await fixture();
    const request = {
      batchId: "import-summary",
      workspaceId: data.workspace.id,
      source: "csv",
      mappings: [],
      rows: [
        {
          sourceRowNumber: 2,
          sourceRowId: "import-summary:row:2",
          rawValues: { Amount: "NaN" },
          issues: [{ code: "INVALID_AMOUNT", message: "Invalid amount", severity: "error" as const }],
          outcome: "rejected" as const,
        },
        {
          sourceRowNumber: 3,
          sourceRowId: "import-summary:row:3",
          outcome: "skipped" as const,
        },
        {
          sourceRowNumber: 4,
          sourceRowId: "import-summary:row:4",
          fingerprint: "known-duplicate",
          issues: [{ code: "DUPLICATE", message: "Duplicate", severity: "warning" as const }],
          outcome: "duplicate" as const,
        },
      ],
    };
    const result = await data.repository.commitImportBatch(request);
    expect(result.rows).toHaveLength(3);
    expect(result.rejectedRows).toBe(1);
    expect(result.skippedRows).toBe(1);
    expect(result.duplicateRows).toBe(1);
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

  it("links credit cards and posts purchase and repayments with derived balances", async () => {
    const data = await fixture();
    const cardIds = ids();
    const expense = data.categories.find((category) => category.name === "Food & dining")!;
    const cardId = "60000000-0000-4000-8000-000000000001";
    const cardAccountId = "60000000-0000-4000-8000-000000000002";
    const accountSync = {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId: "60000000-0000-4000-8000-000000000003",
      status: "local-only" as const,
      dependsOnChangeIds: [],
    };
    const cardAccount = await data.repository.createAccount({
      id: cardAccountId,
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      name: "Everyday card",
      type: "CREDIT_CARD",
      classification: "LIABILITY",
      currency: "INR",
      scale: 2,
      active: true,
      creditCardId: cardId,
    });
    const card = await data.repository.createCreditCard({
      id: cardId,
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: { ...accountSync, changeId: "60000000-0000-4000-8000-000000000004" },
      name: "Everyday card",
      linkedLiabilityAccountId: cardAccount.id,
      issuer: "Test issuer",
      currency: "INR",
      creditLimit: { amountMinor: 5000000, currency: "INR", scale: 2 },
      billingCycleStartDay: 1,
      statementGenerationDay: 25,
      paymentDueDay: 5,
      minimumPayment: { basisPoints: 500 },
    });
    const accounts = await data.repository.listAccounts(data.workspace.id, true);
    const purchaseEntry = buildCreditCardPurchase(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-02",
        postedAt: NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "card-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "60000000-0000-4000-8000-000000000005",
        memo: "Groceries",
        cardLiabilityAccountId: cardAccount.id,
        expenseAllocations: [{
          categoryAccountId: expense.id,
          amount: { amountMinor: 12345, currency: "INR", scale: 2 },
        }],
        rates: {},
      },
    );
    const purchaseTransaction: Transaction = {
      id: "60000000-0000-4000-8000-000000000005",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      type: "EXPENSE",
      financialDate: "2026-01-02",
      description: "Groceries",
      amount: { amountMinor: 12345, currency: "INR", scale: 2 },
      accountId: cardAccount.id,
      splits: [{
        id: "60000000-0000-4000-8000-000000000006",
        workspaceId: data.workspace.id,
        createdAt: NOW,
        updatedAt: NOW,
        schemaVersion: 1,
        source: "card-test",
        sync: accountSync,
        categoryId: expense.id,
        categoryType: "EXPENSE",
        amount: { amountMinor: 12345, currency: "INR", scale: 2 },
      }],
      journalEntryIds: [purchaseEntry.id],
      idempotencyKey: "card-purchase:groceries",
    };
    const purchaseBatch: JournalBatch = {
      id: "60000000-0000-4000-8000-000000000007",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      transactionId: purchaseTransaction.id,
      entries: [purchaseEntry],
      idempotencyKey: "journal-batch:card-purchase",
    };
    await expect(data.repository.postJournalBatch(purchaseBatch, purchaseTransaction))
      .resolves.toMatchObject({ posted: true, duplicate: false });

    const cardBalance = await data.repository.getAccountBalance(cardAccount.id, "2026-01-02");
    expect(cardBalance.amountMinor).toBe(12345);
    expect(card.creditLimit.amountMinor - cardBalance.amountMinor).toBe(4987655);

    const partialEntry = buildCreditCardRepayment(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-03",
        postedAt: NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "card-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "60000000-0000-4000-8000-000000000008",
        memo: "Partial repayment",
        cardLiabilityAccountId: cardAccount.id,
        payingAccountId: data.cashAccount.id,
        amount: { amountMinor: 5000, currency: "INR", scale: 2 },
        rates: {},
        outstandingMinor: 12345,
        allowOverpayment: false,
      },
    );
    const partialTransaction: Transaction = {
      id: "60000000-0000-4000-8000-000000000008",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      type: "CARD_REPAYMENT",
      financialDate: "2026-01-03",
      description: "Partial repayment",
      amount: { amountMinor: 5000, currency: "INR", scale: 2 },
      accountId: data.cashAccount.id,
      splits: [],
      journalEntryIds: [partialEntry.id],
      idempotencyKey: "card-repayment:partial",
    };
    const partialBatch: JournalBatch = {
      id: "60000000-0000-4000-8000-000000000009",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      transactionId: partialTransaction.id,
      entries: [partialEntry],
      idempotencyKey: "journal-batch:card-repayment:partial",
    };
    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO journal_postings");
    await expect(data.repository.postJournalBatch(partialBatch, partialTransaction)).rejects.toBeInstanceOf(StorageError);
    expect(await data.repository.getJournalBatch(partialBatch.id)).toBeNull();
    data.sqlite.failBefore = undefined;
    await expect(data.repository.postJournalBatch(partialBatch, partialTransaction))
      .resolves.toMatchObject({ posted: true, duplicate: false });
    await expect(data.repository.postJournalBatch(partialBatch, partialTransaction))
      .resolves.toMatchObject({ posted: false, duplicate: true });
    expect((await data.repository.getAccountBalance(cardAccount.id, "2026-01-03")).amountMinor).toBe(7345);

    const fullEntry = buildCreditCardRepayment(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-04",
        postedAt: NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "card-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "60000000-0000-4000-8000-00000000000a",
        memo: "Full repayment",
        cardLiabilityAccountId: cardAccount.id,
        payingAccountId: data.cashAccount.id,
        amount: { amountMinor: 7345, currency: "INR", scale: 2 },
        rates: {},
        outstandingMinor: 7345,
        allowOverpayment: false,
      },
    );
    const fullTransaction: Transaction = {
      id: "60000000-0000-4000-8000-00000000000a",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      type: "CARD_REPAYMENT",
      financialDate: "2026-01-04",
      description: "Full repayment",
      amount: { amountMinor: 7345, currency: "INR", scale: 2 },
      accountId: data.cashAccount.id,
      splits: [],
      journalEntryIds: [fullEntry.id],
      idempotencyKey: "card-repayment:full",
    };
    const fullBatch: JournalBatch = {
      id: "60000000-0000-4000-8000-00000000000b",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "card-test",
      sync: accountSync,
      transactionId: fullTransaction.id,
      entries: [fullEntry],
      idempotencyKey: "journal-batch:card-repayment:full",
    };
    await data.repository.postJournalBatch(fullBatch, fullTransaction);
    expect((await data.repository.getAccountBalance(cardAccount.id, "2026-01-04")).amountMinor).toBe(0);
    expect((await data.repository.listTransactions(data.workspace.id))
      .filter((transaction) => transaction.type === "CARD_REPAYMENT")).toHaveLength(2);
    const cashFlow = calculateCashFlow(
      data.workspace.id,
      "INR",
      accounts,
      await data.repository.getJournalEntries(data.workspace.id),
    );
    expect(cashFlow.expenseMinor).toBe(12345);
  });

  it("persists stable split allocations atomically and retries idempotently", async () => {
    const data = await fixture();
    const expenses = data.categories.filter((category) => category.type === "EXPENSE");
    expect(expenses.length).toBeGreaterThanOrEqual(2);
    const entryId = ids();
    const entry = buildExpenseEntry(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-02",
        postedAt: NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "test",
        id: entryId,
      },
      data.accounts,
      {
        transactionId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        payingAccountId: data.cashAccount.id,
        memo: "Split lunch",
        amount: { amountMinor: 12300, currency: "INR", scale: 2 },
        allocations: [
          { categoryAccountId: expenses[0]!.id, amount: { amountMinor: 8000, currency: "INR", scale: 2 } },
          { categoryAccountId: expenses[1]!.id, amount: { amountMinor: 4300, currency: "INR", scale: 2 } },
        ],
        rates: {},
      },
    );
    const durable = {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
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
      type: "EXPENSE",
      financialDate: "2026-01-02",
      description: "Split lunch",
      amount: { amountMinor: 12300, currency: "INR", scale: 2 },
      accountId: data.cashAccount.id,
      splits: [
        { ...durable, id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", categoryId: expenses[0]!.id, categoryType: "EXPENSE", amount: { amountMinor: 8000, currency: "INR", scale: 2 } },
        { ...durable, id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", categoryId: expenses[1]!.id, categoryType: "EXPENSE", amount: { amountMinor: 4300, currency: "INR", scale: 2 } },
      ],
      journalEntryIds: [entry.id],
      idempotencyKey: "transaction:split-lunch",
    };
    const batch: JournalBatch = {
      ...durable,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      transactionId: transaction.id,
      entries: [entry],
      idempotencyKey: "batch:split-lunch",
      sync: { ...durable.sync, changeId: entryId() },
    };

    await expect(data.repository.postJournalBatch(batch, transaction)).resolves.toMatchObject({ posted: true });
    await expect(data.repository.postJournalBatch(batch, transaction)).resolves.toMatchObject({ duplicate: true });
    const stored = await data.repository.getTransaction(transaction.id);
    expect(stored?.splits.map((split) => [split.categoryId, split.amount.amountMinor])).toEqual([
      [expenses[0]!.id, 8000],
      [expenses[1]!.id, 4300],
    ]);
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

  it("posts a transfer and fee atomically and retries idempotently", async () => {
    const data = await fixture();
    const destination = await data.repository.createAccount({
      id: "50000000-0000-4000-8000-000000000001",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "transfer-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "50000000-0000-4000-8000-000000000002",
        status: "local-only",
        dependsOnChangeIds: [],
      },
      name: "Savings",
      type: "SAVINGS",
      classification: "ASSET",
      currency: "INR",
      scale: 2,
      active: true,
    });
    const accounts = await data.repository.listAccounts(data.workspace.id, true);
    const feeCategory = data.categories.find((category) => category.type === "EXPENSE")!;
    const transactionId = "50000000-0000-4000-8000-000000000003";
    const batch = buildTransferBatch({
      workspaceId: data.workspace.id,
      reportingCurrency: "INR",
      financialDate: "2026-01-02",
      postedAt: NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      source: "transfer-test",
      correlationId: transactionId,
      id: ids(),
    }, accounts, {
      transactionId,
      memo: "Cash to savings",
      sourceAccountId: data.cashAccount.id,
      destinationAccountId: destination.id,
      sourceAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      destinationAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      transferRate: { value: "1" },
      fee: {
        payingAccountId: data.cashAccount.id,
        expenseAccountId: feeCategory.id,
        amount: { amountMinor: 250, currency: "INR", scale: 2 },
        rates: { toReporting: { value: "1" } },
      },
    });
    const transaction: Transaction = {
      id: transactionId,
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "transfer-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "50000000-0000-4000-8000-000000000005",
        status: "local-only",
        dependsOnChangeIds: [],
      },
      type: "TRANSFER",
      financialDate: "2026-01-02",
      description: "Cash to savings",
      amount: { amountMinor: 10000, currency: "INR", scale: 2 },
      accountId: data.cashAccount.id,
      splits: [],
      journalEntryIds: batch.entries.map((entry) => entry.id),
      idempotencyKey: "transfer:test",
    };
    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO journal_postings");
    await expect(data.repository.postJournalBatch(batch, transaction)).rejects.toBeInstanceOf(StorageError);
    expect(await data.repository.getTransaction(transactionId)).toBeNull();
    expect(await data.repository.getJournalBatch(batch.id)).toBeNull();
    data.sqlite.failBefore = undefined;
    await expect(data.repository.postJournalBatch(batch, transaction)).resolves.toMatchObject({ posted: true });
    await expect(data.repository.postJournalBatch(batch, transaction)).resolves.toMatchObject({ duplicate: true });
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

  it("archives categories as tombstones while keeping transaction category history", async () => {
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
    await data.repository.archiveCategory(expense.id, "2026-01-03T00:00:00.000Z");
    expect((await data.repository.listAccounts(data.workspace.id))).not.toContainEqual(
      expect.objectContaining({ id: data.cashAccount.id }),
    );
    expect(await data.repository.listCategories(data.workspace.id)).not.toContainEqual(
      expect.objectContaining({ id: expense.id }),
    );
    expect(await data.repository.listCategories(data.workspace.id, true)).toContainEqual(
      expect.objectContaining({
        id: expense.id,
        archivedAt: "2026-01-03T00:00:00.000Z",
        active: false,
      }),
    );
    expect(await data.repository.getJournalEntries(data.workspace.id)).toEqual(
      postedEntriesBeforeArchive,
    );
    expect(await data.repository.listTransactions(data.workspace.id)).toContainEqual(
      expect.objectContaining({
        id: transaction.id,
        splits: [
          expect.objectContaining({
            categoryId: expense.id,
            categoryType: "EXPENSE",
          }),
        ],
      }),
    );
    const archived = await data.repository.getAccount(data.cashAccount.id);
    expect(archived?.archivedAt).toBe("2026-01-03T00:00:00.000Z");
    expect((await data.repository.listOperationLog(data.workspace.id)).at(-1)?.operation).toBe("ARCHIVE");
  });

  it("rejects self-parenting and incompatible or cross-workspace category parents", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const income = data.categories.find((category) => category.type === "INCOME")!;
    const secondWorkspace = await data.repository.createWorkspace({
      name: "Second",
      reportingCurrency: "INR",
      locale: "en-IN",
      timeZone: "Asia/Kolkata",
    });
    const otherWorkspaceCategory = secondWorkspace.categories.find(
      (category) => category.type === "EXPENSE",
    )!;

    await expect(data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000001",
      data.workspace.id,
      "Self parent",
      "EXPENSE",
      "10000000-0000-4000-8000-000000000001",
    ))).rejects.toThrow("own parent");
    await expect(data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000002",
      data.workspace.id,
      "Wrong type parent",
      "EXPENSE",
      income.id,
    ))).rejects.toThrow("same workspace and have the same type");
    await expect(data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000003",
      data.workspace.id,
      "Wrong workspace parent",
      "EXPENSE",
      otherWorkspaceCategory.id,
    ))).rejects.toThrow("same workspace and have the same type");

    const parent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000004",
      data.workspace.id,
      "Original parent",
      "EXPENSE",
      expense.id,
    ));
    const movable = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000008",
      data.workspace.id,
      "Movable category",
      "EXPENSE",
      expense.id,
    ));
    const invalidTypeParentUpdate = {
      ...movable,
      parentId: income.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: {
        ...movable.sync,
        revision: 1,
        changeId: "30000000-0000-4000-8000-000000000003",
      },
    };
    await expect(data.repository.updateCategory(invalidTypeParentUpdate))
      .rejects.toThrow("same workspace and have the same type");
    await expect(data.repository.updateCategory({
      ...invalidTypeParentUpdate,
      parentId: otherWorkspaceCategory.id,
      sync: {
        ...invalidTypeParentUpdate.sync,
        changeId: "30000000-0000-4000-8000-000000000004",
      },
    })).rejects.toThrow("same workspace and have the same type");

    const child = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000005",
      data.workspace.id,
      "Child",
      "EXPENSE",
      parent.id,
    ));
    const grandchild = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000006",
      data.workspace.id,
      "Grandchild",
      "EXPENSE",
      child.id,
    ));
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      await data.repository.listAccounts(data.workspace.id),
      data.cashAccount.id,
      grandchild.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    const replacementParent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000007",
      data.workspace.id,
      "Replacement parent",
      "EXPENSE",
      expense.id,
    ));

    await expect(data.repository.updateCategory({
      ...parent,
      parentId: grandchild.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: {
        ...parent.sync,
        revision: 1,
        changeId: "30000000-0000-4000-8000-000000000001",
      },
    })).rejects.toThrow("cycle or self-parent");

    await data.repository.updateCategory({
      ...child,
      parentId: replacementParent.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: {
        ...child.sync,
        revision: 1,
        changeId: "30000000-0000-4000-8000-000000000002",
      },
    });
    expect((await data.repository.getCategory(child.id))?.parentId).toBe(replacementParent.id);
    expect((await data.repository.getCategory(grandchild.id))?.parentId).toBe(child.id);
    expect((await data.repository.getTransaction(transaction.id))?.splits[0]?.categoryId)
      .toBe(grandchild.id);
  });

  it("blocks archiving while children are active, then preserves archived children without cascading", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const parent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000011",
      data.workspace.id,
      "Parent to archive",
      "EXPENSE",
      expense.id,
    ));
    const child = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000012",
      data.workspace.id,
      "Child to archive first",
      "EXPENSE",
      parent.id,
    ));
    const operationCountBefore = (await data.repository.listOperationLog(data.workspace.id)).length;

    await expect(data.repository.archiveCategory(parent.id, "2026-01-04T00:00:00.000Z"))
      .rejects.toThrow("Reparent or archive its children first");
    expect((await data.repository.getCategory(parent.id))?.archivedAt).toBeUndefined();
    expect((await data.repository.listOperationLog(data.workspace.id)).length).toBe(operationCountBefore);

    await data.repository.archiveCategory(child.id, "2026-01-03T00:00:00.000Z");
    await data.repository.archiveCategory(parent.id, "2026-01-04T00:00:00.000Z");
    expect((await data.repository.getCategory(parent.id))?.archivedAt).toBe("2026-01-04T00:00:00.000Z");
    expect((await data.repository.getCategory(child.id))?.archivedAt).toBe("2026-01-03T00:00:00.000Z");
    expect((await data.repository.getCategory(child.id))?.parentId).toBe(parent.id);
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

  it("creates a payment mode", async () => {
    const data = await fixture();
    const newMode = await data.repository.createPaymentMode({
      workspaceId: data.workspace.id,
      id: "00000000-0000-4000-8000-000000000001",
      name: "Test Mode",
      active: true,
      createdAt: "2026-01-02T03:04:05.000Z",
      updatedAt: "2026-01-02T03:04:05.000Z",
      schemaVersion: 1,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "00000000-0000-4000-8000-000000000001",
        dependsOnChangeIds: [],
        status: "local-only" as const,
      },
    });
    expect(newMode.name).toBe("Test Mode");
    expect(newMode).not.toHaveProperty("code");
    expect(newMode.active).toBe(true);
    expect(newMode.id).toBe("00000000-0000-4000-8000-000000000001");
    const allModes = await data.repository.listPaymentModes(data.workspace.id);
    expect(allModes).toContainEqual(
      expect.objectContaining({ id: "00000000-0000-4000-8000-000000000001", name: "Test Mode", active: true }),
    );
  });

  it("updates a payment mode", async () => {
    const data = await fixture();
    await data.repository.createPaymentMode({
      workspaceId: data.workspace.id,
      id: "00000000-0000-4000-8000-000000000002",
      name: "Updatable Mode",
      active: true,
      createdAt: "2026-01-02T03:04:05.000Z",
      updatedAt: "2026-01-02T03:04:05.000Z",
      schemaVersion: 1,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "00000000-0000-4000-8000-000000000002",
        dependsOnChangeIds: [],
        status: "local-only" as const,
      },
    });
    const updated = await data.repository.updatePaymentMode({
      id: "00000000-0000-4000-8000-000000000002",
      name: "Updated Mode",
      active: false,
    });
    expect(updated.name).toBe("Updated Mode");
    expect(updated.active).toBe(false);
    const allModes = await data.repository.listPaymentModes(data.workspace.id, true);
    expect(allModes).toContainEqual(
      expect.objectContaining({ id: "00000000-0000-4000-8000-000000000002", name: "Updated Mode", active: false }),
    );
    const activeModes = await data.repository.listPaymentModes(data.workspace.id);
    expect(activeModes).not.toContainEqual(
      expect.objectContaining({ id: "00000000-0000-4000-8000-000000000002" }),
    );
  });

  it("archives a payment mode and preserves historical transactions", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const modeToArchive = await data.repository.listPaymentModes(data.workspace.id);
    const cashMode = modeToArchive.find((m) => m.name === "Cash");
    expect(cashMode).toBeDefined();
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
      cashMode!.id,
    );
    await data.repository.postJournalBatch(batch, transaction);

    // Archive using the actual ID from the retrieved mode
    await data.repository.archivePaymentMode(cashMode.id);

    const archivedModes = await data.repository.listPaymentModes(data.workspace.id, true);
    expect(archivedModes).toContainEqual(
      expect.objectContaining({ id: cashMode.id, name: "Cash", active: false, archivedAt: expect.any(String) }),
    );
    const currentModes = await data.repository.listPaymentModes(data.workspace.id);
    expect(currentModes).not.toContainEqual(
      expect.objectContaining({ id: cashMode.id }),
    );

    // Historical transaction should retain the mode
    const transactions = await data.repository.listTransactions(data.workspace.id);
    const transactionWithArchivedMode = transactions.find(
      (t) => t.id === transaction.id,
    );
    expect(transactionWithArchivedMode?.paymentModeId).toBe(cashMode.id);
  });

  it("rejects inactive and stale payment mode IDs at the posting boundary", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const cashMode = (await data.repository.listPaymentModes(data.workspace.id))
      .find((mode) => mode.name === "Cash")!;

    await data.repository.updatePaymentMode({
      id: cashMode.id,
      active: false,
    });
    const inactiveFixture = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
      cashMode.id,
    );
    await expect(
      data.repository.postJournalBatch(inactiveFixture.batch, inactiveFixture.transaction),
    ).rejects.toThrow(
      "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
    );

    const staleFixture = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
      "00000000-0000-4000-8000-999999999999",
    );
    await expect(
      data.repository.postJournalBatch(staleFixture.batch, staleFixture.transaction),
    ).rejects.toThrow(
      "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
    );
  });

  it("rejects creating a payment mode with empty name", async () => {
    const data = await fixture();
    await expect(
      data.repository.createPaymentMode({
        workspaceId: data.workspace.id,
        id: "00000000-0000-4000-8000-000000000005",
        name: "",
        active: true,
        createdAt: "2026-01-02T03:04:05.000Z",
        updatedAt: "2026-01-02T03:04:05.000Z",
        schemaVersion: 1,
        source: "test",
        sync: {
          revision: 0,
          originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          changeId: "00000000-0000-4000-8000-000000000005",
          dependsOnChangeIds: [],
          status: "local-only" as const,
        },
      }),
    ).rejects.toThrow("Payment mode name is required");
  });

  it("rejects duplicate normalized active payment mode names", async () => {
    const data = await fixture();
    await expect(
      data.repository.createPaymentMode({
        workspaceId: data.workspace.id,
        id: "00000000-0000-4000-8000-000000000006",
        name: "  cAsH ",
        active: true,
        createdAt: "2026-01-02T03:04:05.000Z",
        updatedAt: "2026-01-02T03:04:05.000Z",
        schemaVersion: 1,
        source: "test",
        sync: {
          revision: 0,
          originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          changeId: "00000000-0000-4000-8000-000000000006",
          dependsOnChangeIds: [],
          status: "local-only" as const,
        },
      }),
    ).rejects.toThrow("Payment mode name must be unique");
  });

  it("migrates payment_modes to name-only records without losing identity or archive state", async () => {
    const data = await fixture();
    const mode = (await data.repository.listPaymentModes(data.workspace.id))
      .find((candidate) => candidate.name === "Cash")!;
    await data.repository.archivePaymentMode(mode.id, "2026-01-03T03:04:05.000Z");

    const columns = await data.sqlite.getAllAsync<{ name: string }>("PRAGMA table_info(payment_modes)");
    expect(columns.map((column) => column.name)).not.toContain("code");
    expect(await data.repository.getSchemaVersion()).toBe(5);

    const row = await data.sqlite.getFirstAsync<{
      id: string;
      workspace_id: string;
      archived_at: string;
      payload: string;
    }>("SELECT id, workspace_id, archived_at, payload FROM payment_modes WHERE id = ?", [mode.id]);
    expect(row?.id).toBe(mode.id);
    expect(row?.workspace_id).toBe(data.workspace.id);
    expect(row?.archived_at).toBe("2026-01-03T03:04:05.000Z");
    expect(JSON.parse(row!.payload)).not.toHaveProperty("code");
  });
});

afterEach(() => {
  // Native in-memory handles are collected after each test.
});
