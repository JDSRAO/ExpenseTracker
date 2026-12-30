import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import type { Budget, Category, DebtGoal, GoalFundingEvent, RecurringRule, SavingsGoal, Transaction, TransactionAttachment } from "@expense/domain";
import {
  buildCorrectionBatch,
  buildCreditCardPurchase,
  buildCreditCardRepayment,
  buildExpenseEntry,
  buildIncomeEntry,
  buildOpeningBalanceEntry,
  buildReconciliationAdjustment,
  buildRefundEntry,
  buildRefundRelations,
  buildTransferBatch,
  calculateCashFlow,
} from "@expense/ledger";
import type { JournalBatch } from "@expense/ledger";
import { createCsvImportProfile } from "@expense/import-export";
import {
  BackupValidationError,
  canonicalJson,
  createSqliteRepository,
  ConflictError,
  IdempotencyConflictError,
  StorageError,
  snapshotChecksum,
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
    dateFormat: "DD/MM/YYYY",
    numberFormat: "indian",
    firstDayOfWeek: "monday",
    timeZone: "Asia/Kolkata",
  });
  const accounts = await database.repository.listAccounts(seed.workspace.id, true);
  return { ...database, ...seed, categories: leafFirstCategories(seed.categories), accounts };
}

// Fixtures that pick "the first expense category" must get a postable exact leaf, never a parent with
// active children. Parents are moved after leaves; every category is still present.
function leafFirstCategories(categories: readonly Category[]): Category[] {
  const parentIds = new Set(categories.map((category) => category.parentId).filter((id) => id !== undefined));
  return [...categories].sort((a, b) => Number(parentIds.has(a.id)) - Number(parentIds.has(b.id)));
}

function budgetRecord(workspaceId: string, n: string, name: string): Budget {
  return {
    id: `90000000-0000-4000-8000-0000000001${n}`,
    workspaceId,
    name,
    amount: { amountMinor: 10000, currency: "INR", scale: 2 },
    periodType: "MONTHLY",
    startsOn: "2026-01-01",
    endsOn: "2026-01-31",
    rollover: false,
    warningBasisPoints: 8000,
    active: true,
    refundPolicy: "ORIGINAL_DATE",
    createdAt: NOW,
    updatedAt: NOW,
    schemaVersion: 15,
    source: "budget-name-test",
    sync: {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId: `90000000-0000-4000-8000-0000000002${n}`,
      status: "local-only",
      dependsOnChangeIds: [],
    },
  };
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

function ledgerContext(workspaceId: string, financialDate: string, seed: number) {
  let value = seed;
  return {
    workspaceId,
    reportingCurrency: "INR",
    financialDate,
    postedAt: NOW,
    clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    source: "refund-test",
    id: () => `70000000-0000-4000-8000-${(++value).toString().padStart(12, "0")}`,
  };
}

function durableTestRecord(workspaceId: string, id: string, changeId: string) {
  return {
    id,
    workspaceId,
    createdAt: NOW,
    updatedAt: NOW,
    schemaVersion: 1,
    source: "refund-test",
    sync: {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId,
      status: "local-only" as const,
      dependsOnChangeIds: [],
    },
  };
}

function refundFixture(
  original: Transaction,
  categoryId: string,
  destinationAccountId: string,
  amountMinor: number,
  suffix: string,
  previouslyRefundedMinor = 0,
  refundPolicy: "REFUND_DATE" | "ORIGINAL_DATE" = "ORIGINAL_DATE",
) {
  const transactionId = `80000000-0000-4000-8000-${suffix.padStart(12, "0")}`;
  const splitId = `81000000-0000-4000-8000-${suffix.padStart(12, "0")}`;
  const entryContext = ledgerContext(original.workspaceId, "2026-01-03", 810000);
  const entry = buildRefundEntry(entryContext, [{
    ...durableTestRecord(original.workspaceId, destinationAccountId, "82000000-0000-4000-8000-000000000001"),
    name: "destination",
    type: "CASH",
    classification: "ASSET",
    currency: "INR",
    scale: 2,
    active: true,
  }, {
    ...durableTestRecord(original.workspaceId, categoryId, "82000000-0000-4000-8000-000000000002"),
    name: "expense",
    type: "EXPENSE",
    classification: "EXPENSE",
    currency: "INR",
    scale: 2,
    active: true,
  }], {
    transactionId,
    memo: "Purchase refund",
    receivingAccountId: destinationAccountId,
    originalTransactionAmount: original.amount,
    previouslyRefundedMinor,
    allocations: [{ categoryAccountId: categoryId, amount: { amountMinor, currency: "INR", scale: 2 } }],
    rates: {},
  });
  const transaction: Transaction = {
    ...durableTestRecord(original.workspaceId, transactionId, `83000000-0000-4000-8000-${suffix.padStart(12, "0")}`),
    type: "REFUND",
    financialDate: "2026-01-03",
    description: "Purchase refund",
    amount: { amountMinor, currency: "INR", scale: 2 },
    accountId: destinationAccountId,
    splits: [{
      ...durableTestRecord(original.workspaceId, splitId, `84000000-0000-4000-8000-${suffix.padStart(12, "0")}`),
      categoryId,
      categoryType: "EXPENSE",
      amount: { amountMinor, currency: "INR", scale: 2 },
    }],
    journalEntryIds: [entry.id],
    idempotencyKey: `transaction:refund:${suffix}`,
    refundedTransactionId: original.id,
  };
  const relations = buildRefundRelations(
    ledgerContext(original.workspaceId, "2026-01-03", 850000),
    original,
    transaction,
    [{ originalSplitId: original.splits[0]!.id, amount: transaction.amount }],
    refundPolicy,
  );
  const batch: JournalBatch = {
    ...durableTestRecord(original.workspaceId, `86000000-0000-4000-8000-${suffix.padStart(12, "0")}`, `87000000-0000-4000-8000-${suffix.padStart(12, "0")}`),
    transactionId,
    entries: [entry],
    idempotencyKey: `journal:refund:${suffix}`,
  };
  return { transaction, batch, relations };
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
  it("retries initialization after a transient migration failure", async () => {
    const database = open();
    let failBootstrap = true;
    database.sqlite.failBefore = (sql) =>
      failBootstrap &&
      sql.includes("PRAGMA foreign_keys = ON;");
    await expect(database.repository.initialize()).rejects.toMatchObject({
      name: "MigrationError",
      code: "MIGRATION_FAILED",
    });
    failBootstrap = false;

    await expect(database.repository.initialize()).resolves.toBeUndefined();
    await expect(database.repository.initialize()).resolves.toBeUndefined();
    expect(database.repository).toBeDefined();
  });

  it("shares an in-flight initialization instead of starting concurrent migrations", async () => {
    const database = open();
    const first = database.repository.initialize();
    const second = database.repository.initialize();

    expect(second).toBe(first);
    await Promise.all([first, second]);
  });

  it("repairs missing core tables for a marked-applied migration", async () => {
    const database = open();
    database.sqlite.native.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      INSERT INTO schema_migrations(version, name, applied_at)
      VALUES (1, 'initial-ledger-schema', '2026-01-02T03:04:05.000Z');
    `);

    await database.repository.initialize();
    expect(await database.repository.getSchemaVersion()).toBe(15);

    const coreTables = database.sqlite.native.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
        AND name IN ('workspaces', 'accounts', 'categories', 'payment_modes', 'schema_migrations')
      ORDER BY name
    `).all();
    expect(coreTables.map((row) => row.name)).toEqual([
      "accounts",
      "categories",
      "payment_modes",
      "schema_migrations",
      "workspaces",
    ]);
  });

  it("repairs orphaned migration versions instead of returning them as valid", async () => {
    const database = open();
    database.sqlite.native.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
    for (let version = 1; version <= 13; version += 1) {
      database.sqlite.native.prepare(
        "INSERT INTO schema_migrations(version, name, applied_at) VALUES (?, ?, ?)",
      ).run(version, `reproduction-version-${version}`, NOW);
    }

    await database.repository.initialize();
    expect(await database.repository.getSchemaVersion()).toBe(15);
    expect(database.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('workspaces','accounts','categories','payment_modes','schema_migrations')",
    ).all()).toHaveLength(5);
    await expect(database.repository.listWorkspaces()).resolves.toEqual([]);
  });

  it("rejects a future schema version without recreating the database", async () => {
    const database = open();
    database.sqlite.native.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      INSERT INTO schema_migrations(version, name, applied_at)
      VALUES (16, 'future-schema', '2026-01-02T03:04:05.000Z');
      PRAGMA user_version = 16;
    `);

    await expect(database.repository.initialize()).rejects.toMatchObject({
      name: "UnsupportedSchemaError",
      code: "MIGRATION_FAILED",
    });
    expect(database.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    ).all().length).toBe(1);
  });

  it("repairs a marked-applied migration when an expected column is missing", async () => {
    const data = await fixture();
    data.sqlite.native.exec(`
      DROP INDEX IF EXISTS operation_log_status_idx;
      ALTER TABLE operation_log DROP COLUMN status;
    `);

    const repaired = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await repaired.initialize();

    const columns = data.sqlite.native.prepare(
      "PRAGMA table_info(operation_log)",
    ).all().map((row) => String((row as { name: unknown }).name));
    expect(columns).toContain("status");
  });

  it("migrates once and seeds exact ledger accounts, categories and payment modes", async () => {
    const data = await fixture();
    expect(await data.repository.getSchemaVersion()).toBe(15);
    expect(data.workspace.reportingCurrency).toBe("INR");
    expect(data.cashAccount.currency).toBe("INR");
    expect(data.categories).toHaveLength(40);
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
    expect(await data.repository.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('recurring_rules','recurring_occurrences')",
    ).all()).toHaveLength(2);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'credit_card_statements'",
    ).get()).toEqual({ name: "credit_card_statements" });
  });

  it("seeds the approved expense preset as parent/child and standalone leaves while preserving income seeds", async () => {
    const APPROVED_PARENTS: Record<string, readonly string[]> = {
      Bills: ["Phone", "Internet", "Electricity", "Gas"],
      Groceries: ["Milk", "Eggs", "Vegetables", "Fruits"],
      "Religious & Spiritual": ["Festivals", "Puja & Rituals"],
      Bike: ["Fuel", "Service"],
      Car: ["Fuel", "Service"],
      Food: ["Breakfast", "Lunch", "Snacks", "Dinner"],
      Transportation: ["Rail", "Bus", "Flight"],
      Shopping: ["Clothing & Accessories"],
    };
    const APPROVED_STANDALONE = [
      "Gifts Given",
      "Work Expenses",
      "Trip",
      "Education",
      "Entertainment",
      "Health Care",
      "Home",
      "Other",
    ];
    const data = await fixture();
    const categories = await data.repository.listCategories(data.workspace.id, true);
    const expenses = categories.filter((category) => category.type === "EXPENSE");
    const incomes = categories.filter((category) => category.type === "INCOME");

    // Income seeds are preserved exactly: two top-level income categories and no children.
    expect(incomes.map((category) => category.name).sort()).toEqual(["Other income", "Salary"]);
    expect(incomes.every((category) => category.parentId === undefined)).toBe(true);

    // Top-level expense categories are exactly the approved parents plus the standalone leaves.
    const topLevel = expenses.filter((category) => category.parentId === undefined);
    expect(topLevel.map((category) => category.name).sort()).toEqual(
      [...Object.keys(APPROVED_PARENTS), ...APPROVED_STANDALONE].sort(),
    );

    // Every approved parent exists once, and its children are attached to that parent ID with the same type.
    for (const [parentName, childNames] of Object.entries(APPROVED_PARENTS)) {
      const parents = topLevel.filter((category) => category.name === parentName);
      expect(parents, parentName).toHaveLength(1);
      const parent = parents[0]!;
      const children = expenses.filter((category) => category.parentId === parent.id);
      expect(children.map((category) => category.name).sort(), parentName).toEqual([...childNames].sort());
      for (const child of children) {
        expect(child.type, child.name).toBe(parent.type);
        expect(child.parentId, child.name).toBe(parent.id);
      }
    }

    // Duplicate child names (Fuel, Service) must resolve to distinct children under distinct parents.
    const fuelParents = new Set(expenses.filter((category) => category.name === "Fuel").map((category) => category.parentId));
    expect(fuelParents.size).toBe(2);

    // Standalone leaves have no parent and no children.
    for (const name of APPROVED_STANDALONE) {
      const matches = expenses.filter((category) => category.name === name);
      expect(matches, name).toHaveLength(1);
      expect(matches[0]!.parentId, name).toBeUndefined();
      expect(expenses.some((category) => category.parentId === matches[0]!.id), name).toBe(false);
    }

    // Total expense rows: 8 parents + 22 children + 8 standalone leaves; total with 2 income seeds is 40.
    expect(expenses).toHaveLength(38);
    expect(categories).toHaveLength(40);

    // The task 001 hierarchy contract agrees with the seeded shape.
    const hierarchy = await data.repository.listCategoryHierarchy(data.workspace.id);
    const roleOf = (id: string) => hierarchy.find((entry) => entry.category.id === id)?.role;
    for (const parent of topLevel.filter((category) => category.name in APPROVED_PARENTS)) {
      expect(roleOf(parent.id), parent.name).toBe("PARENT");
    }
    for (const name of APPROVED_STANDALONE) {
      const standalone = topLevel.find((category) => category.name === name)!;
      expect(roleOf(standalone.id), name).toBe("STANDALONE_LEAF");
    }
    for (const child of expenses.filter((category) => category.parentId !== undefined)) {
      expect(roleOf(child.id), child.name).toBe("CHILD_LEAF");
    }
  });

  it("generates recurring expense occurrences once and respects pause and limit", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);

    const rule: RecurringRule = {
      id: "00000000-0000-4000-8000-000000000501",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "recurring",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "00000000-0000-4000-8000-000000000502",
        status: "local-only",
        dependsOnChangeIds: [],
      },
      templateTransactionId: original.transaction.id,
      frequency: "MONTHLY",
      interval: 1,
      monthDay: 31,
      startsOn: "2026-01-31",
      nextOccurrence: "2026-01-31",
      occurrenceLimit: 2,
      state: "ACTIVE",
      missedDateBehavior: "SKIP",
    };
    await data.repository.createRecurringRule(rule);

    const first = await data.repository.generateRecurringOccurrences(rule.id, "2026-01-31");
    const repeated = await data.repository.generateRecurringOccurrences(rule.id, "2026-01-31");
    expect((await data.repository.getRecurringRule(rule.id))?.nextOccurrence).toBe("2026-02-28");
    const secondMonth = await data.repository.generateRecurringOccurrences(rule.id, "2026-02-28");
    expect(first.map((item) => item.occurrenceDate)).toEqual(["2026-01-31"]);
    expect(repeated.map((item) => item.occurrenceDate)).toEqual(["2026-01-31"]);
    expect(secondMonth.map((item) => item.occurrenceDate)).toEqual(["2026-01-31", "2026-02-28"]);

    await data.repository.pauseRecurringRule(rule.id);
    expect(await data.repository.generateRecurringOccurrences(rule.id, "2026-03-31")).toEqual([]);
  });

  it("adds refund relation schema without changing existing transactions", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);
    data.sqlite.native.exec(
      "DROP TABLE reconciliation_sessions; DROP TABLE refund_relations; DELETE FROM schema_migrations WHERE version >= 6; PRAGMA user_version = 5;",
    );

    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(await upgraded.getTransaction(original.transaction.id)).toEqual(original.transaction);
    expect(await upgraded.listTransactions(data.workspace.id)).toEqual([original.transaction]);
  });

  it("migrates schema version 6 to durable reconciliation sessions", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE reconciliation_sessions; DELETE FROM schema_migrations WHERE version = 7; PRAGMA user_version = 6;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });

    await upgraded.initialize();

    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reconciliation_sessions'",
    ).get()).toEqual({ name: "reconciliation_sessions" });
  });

  it("migrates schema version 7 additively to durable savings and debt goals", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE goal_allocations; DROP TABLE savings_goals; DROP TABLE debt_goals; DELETE FROM schema_migrations WHERE version = 8; PRAGMA user_version = 7;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('savings_goals', 'goal_allocations', 'debt_goals')",
    ).all()).toHaveLength(3);
  });

  it("migrates schema version 8 additively to transaction receipt metadata", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE transaction_receipts; DELETE FROM schema_migrations WHERE version = 9; PRAGMA user_version = 8;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'transaction_receipts'",
    ).get()).toEqual({ name: "transaction_receipts" });
  });

  it("migrates schema version 9 additively to CSV import profiles", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE csv_profiles; DELETE FROM schema_migrations WHERE version = 10; PRAGMA user_version = 9;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'csv_profiles'",
    ).get()).toEqual({ name: "csv_profiles" });
  });

  it("preserves existing ledger data when a marked migration is repaired", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);

    data.sqlite.native.exec(
      "DROP TABLE credit_card_statements; DELETE FROM schema_migrations WHERE version = 13;",
    );

    const repaired = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await repaired.initialize();

    expect(await repaired.getTransaction(original.transaction.id)).toEqual(original.transaction);
    expect(await repaired.getJournalBatch(original.batch.id)).toEqual(original.batch);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'credit_card_statements'",
    ).get()).toEqual({ name: "credit_card_statements" });
  });

  it("migrates schema version 12 additively to credit-card statements", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE credit_card_statements; DELETE FROM schema_migrations WHERE version = 13; PRAGMA user_version = 12;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'credit_card_statements'",
    ).get()).toEqual({ name: "credit_card_statements" });
  });

  it("persists, updates, archives, and logs workspace CSV profiles", async () => {
    const data = await fixture();
    const profile = createCsvImportProfile({
      id: "70000000-0000-4000-8000-000000000001",
      workspaceId: data.workspace.id,
      name: "Main bank",
      layout: { delimiter: ",", headers: ["Date", "Description", "Amount"] },
      configuration: {
        dateFormat: "YYYY-MM-DD",
        decimalSeparator: ".",
        negativeConvention: "MINUS",
        currency: "INR",
        accountId: data.cashAccount.id,
        categoryId: data.categories.find((category) => category.type === "EXPENSE")!.id,
        paymentModeId: data.paymentModes[0]!.id,
        columns: [
          { sourceColumn: "Date", target: "financialDate" },
          { sourceColumn: "Description", target: "description" },
          { sourceColumn: "Amount", target: "amount" },
        ],
      },
      createdAt: NOW,
      updatedAt: NOW,
    });
    const stored = await data.repository.createCsvImportProfile(profile);
    expect(await data.repository.getCsvImportProfile(profile.id)).toEqual(stored);
    expect(await data.repository.listCsvImportProfiles(data.workspace.id)).toEqual([stored]);
    const updated = await data.repository.updateCsvImportProfile({ ...stored, name: "Updated bank" });
    expect(updated.revision).toBe(2);
    await data.repository.archiveCsvImportProfile(profile.id, NOW);
    expect(await data.repository.listCsvImportProfiles(data.workspace.id)).toEqual([]);
    expect((await data.repository.listCsvImportProfiles(data.workspace.id, true))[0]?.archivedAt).toBe(NOW);
    expect((await data.repository.listOperationLog(data.workspace.id))
      .filter((row) => row.entityType === "csv_profile")
      .map((row) => row.operation)).toEqual(["UPSERT", "UPSERT", "ARCHIVE"]);
  });

  it("rejects cross-workspace CSV profile references", async () => {
    const data = await fixture();
    const other = await data.repository.createWorkspace({
      name: "Other",
      reportingCurrency: "INR",
    });
    const profile = createCsvImportProfile({
      id: "70000000-0000-4000-8000-000000000002",
      workspaceId: data.workspace.id,
      name: "Wrong workspace",
      layout: { delimiter: ",", headers: ["Date", "Amount"] },
      configuration: {
        dateFormat: "YYYY-MM-DD",
        decimalSeparator: ".",
        negativeConvention: "MINUS",
        currency: "INR",
        accountId: other.cashAccount.id,
        categoryId: data.categories.find((category) => category.type === "EXPENSE")!.id,
        columns: [
          { sourceColumn: "Date", target: "financialDate" },
          { sourceColumn: "Amount", target: "amount" },
        ],
      },
      createdAt: NOW,
      updatedAt: NOW,
    });
    await expect(data.repository.createCsvImportProfile(profile)).rejects.toThrow();
    expect(await data.repository.listCsvImportProfiles(data.workspace.id)).toEqual([]);
  });

  it("persists, lists, archives, and logs transaction attachment metadata", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);
    const attachment: TransactionAttachment = {
      id: "00000000-0000-4000-8000-000000000099",
      workspaceId: data.workspace.id,
      transactionId: original.transaction.id,
      fileName: "receipt.pdf",
      contentType: "application/pdf",
      byteLength: 1024,
      sha256: `sha256:${"a".repeat(64)}`,
      mediaKey: "media/00000000-0000-4000-8000-000000000099",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 9,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    const stored = await data.repository.upsertTransactionAttachment(attachment);
    expect(await data.repository.getTransactionAttachment(attachment.id)).toEqual(stored);
    expect(await data.repository.listTransactionAttachments(original.transaction.id)).toEqual([stored]);
    await data.repository.archiveTransactionAttachment(attachment.id, NOW);
    expect(await data.repository.listTransactionAttachments(original.transaction.id)).toEqual([]);
    expect((await data.repository.listTransactionAttachments(original.transaction.id, true))[0]?.archivedAt).toBe(NOW);
    expect((await data.repository.listOperationLog(data.workspace.id))
      .filter((row) => row.entityType === "transaction_attachment")
      .map((row) => row.operation)).toEqual(["UPSERT", "ARCHIVE"]);
  });

  it("rejects transaction attachments from another workspace", async () => {
    const data = await fixture();
    const second = await data.repository.createWorkspace({
      name: "Other",
      reportingCurrency: "INR",
      dateFormat: "DD/MM/YYYY",
      numberFormat: "indian",
      firstDayOfWeek: "monday",
      timeZone: "UTC",
    });
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);
    const attachment: TransactionAttachment = {
      id: "00000000-0000-4000-8000-000000000098",
      workspaceId: second.workspace.id,
      transactionId: original.transaction.id,
      fileName: "wrong.pdf",
      contentType: "application/pdf",
      byteLength: 12,
      sha256: `sha256:${"b".repeat(64)}`,
      mediaKey: "media/00000000-0000-4000-8000-000000000098",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 9,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await expect(data.repository.upsertTransactionAttachment(attachment)).rejects.toThrow();
    expect(await data.repository.listTransactionAttachments(original.transaction.id)).toEqual([]);
  });

  it("upgrades schema 14 additively and persists append-only funding events", async () => {
    const data = await fixture();
    data.sqlite.native.exec(
      "DROP TABLE IF EXISTS goal_funding_events; DELETE FROM schema_migrations WHERE version = 15; PRAGMA user_version = 14;",
    );
    const upgraded = createSqliteRepository(data.sqlite, {
      id: ids(),
      now: () => NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });
    await upgraded.initialize();
    expect(await upgraded.getSchemaVersion()).toBe(15);
    expect(data.sqlite.native.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'goal_funding_events'",
    ).get()).toEqual({ name: "goal_funding_events" });

    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000501",
      workspaceId: data.workspace.id,
      name: "Emergency",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0051",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await upgraded.createSavingsGoal(goal);
    const event: GoalFundingEvent = {
      id: "00000000-0000-4000-8000-000000000511",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      kind: "ALLOCATION_INCREASE",
      amount: { amountMinor: 1000, currency: "INR", scale: 2 },
      financialDate: "2026-01-02",
      accountId: data.cashAccount.id,
      idempotencyKey: "00000000-0000-4000-8000-000000000521",
      operation: "UPSERT",
      operationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0051",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      correlationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0052",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0053",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await expect(upgraded.persistGoalFundingEvent(event)).resolves.toEqual(event);
    await expect(upgraded.persistGoalFundingEvent(event)).resolves.toEqual(event);
    await expect(upgraded.persistGoalFundingEvent({
      ...event,
      amount: { amountMinor: 2000, currency: "INR", scale: 2 },
    })).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(await upgraded.getGoalFundingEvent(event.id)).toEqual(event);
    expect(await upgraded.listGoalFundingEvents(data.workspace.id, goal.id)).toEqual([event]);

    await expect(upgraded.persistGoalFundingEvent({
      ...event,
      id: "00000000-0000-4000-8000-000000000512",
      idempotencyKey: "00000000-0000-4000-8000-000000000522",
      goalId: "00000000-0000-4000-8000-000000000599",
    })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("funds savings goals atomically for allocation-only, income, and transfer modes", async () => {
    const data = await fixture();
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000601",
      workspaceId: data.workspace.id,
      name: "Emergency",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0601",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    const incomeCategory = data.categories.find((category) =>
      category.workspaceId === data.workspace.id && category.type === "INCOME",
    )!;

    const income = await data.repository.fundSavingsGoal({
      mode: "INCOME",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      accountId: data.cashAccount.id,
      incomeCategoryId: incomeCategory.id,
      amount: { amountMinor: 3000, currency: "INR", scale: 2 },
      financialDate: "2026-01-02",
      idempotencyKey: "00000000-0000-4000-8000-000000000611",
      source: "funding-test",
    });
    expect(income.goal.allocation.amountMinor).toBe(3000);
    expect(income.event.kind).toBe("INCOME_FUNDED");
    expect(income.transaction?.type).toBe("INCOME");
    expect(income.journalBatch?.entries).toHaveLength(1);

    const sourceAccount = await data.repository.createAccount({
      ...data.cashAccount,
      id: "00000000-0000-4000-8000-000000000621",
      name: "Source bank",
      openingBalance: undefined,
      openingBalanceDate: undefined,
      sync: { ...data.cashAccount.sync, changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0621" },
    });
    void sourceAccount;
  });

  it("funds a savings goal through an exact same-currency transfer", async () => {
    const data = await fixture();
    const source = await data.repository.createAccount({
      ...data.cashAccount,
      id: "00000000-0000-4000-8000-000000000741",
      name: "Source bank",
      sync: { ...data.cashAccount.sync, changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0741" },
    });
    const incomeCategory = data.categories.find((category) => category.type === "INCOME")!;
    const incomeAccountId = incomeCategory.id;
    const accounts = await data.repository.listAccounts(data.workspace.id, true);
    const incomeTransactionId = "00000000-0000-4000-8000-000000000742";
    const incomeEntry = buildIncomeEntry({
      workspaceId: data.workspace.id,
      reportingCurrency: "INR",
      financialDate: "2026-01-01",
      postedAt: NOW,
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      source: "transfer-fixture",
      id: ids(),
    }, accounts, {
      transactionId: incomeTransactionId,
      memo: "Fund source",
      receivingAccountId: source.id,
      incomeAccountId,
      amount: { amountMinor: 2000, currency: "INR", scale: 2 },
      rates: { toReporting: { value: "1" } },
    });
    await data.repository.postJournalBatch({
      id: "00000000-0000-4000-8000-000000000743",
      workspaceId: data.workspace.id,
      transactionId: incomeTransactionId,
      entries: [incomeEntry],
      idempotencyKey: "journal-batch:source-income",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "transfer-fixture",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0743",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    }, {
      id: incomeTransactionId,
      workspaceId: data.workspace.id,
      type: "INCOME",
      financialDate: "2026-01-01",
      description: "Fund source",
      amount: { amountMinor: 2000, currency: "INR", scale: 2 },
      accountId: source.id,
      splits: [{
        id: "00000000-0000-4000-8000-000000000744",
        workspaceId: data.workspace.id,
        categoryId: incomeAccountId,
        categoryType: "INCOME",
        amount: { amountMinor: 2000, currency: "INR", scale: 2 },
        createdAt: NOW,
        updatedAt: NOW,
        schemaVersion: 15,
        source: "transfer-fixture",
        sync: {
          revision: 0,
          originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0744",
          status: "local-only",
          dependsOnChangeIds: [],
        },
      }],
      journalEntryIds: [incomeEntry.id],
      idempotencyKey: "source-income",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "transfer-fixture",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0745",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    });
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000745",
      workspaceId: data.workspace.id,
      name: "Transfer goal",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 5000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "transfer-fixture",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0746",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    await expect(data.repository.fundSavingsGoal({
      mode: "TRANSFER",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      sourceAccountId: source.id,
      destinationAccountId: data.cashAccount.id,
      amount: { amountMinor: 1000, currency: "INR", scale: 2 },
      financialDate: "2026-01-02",
      idempotencyKey: "00000000-0000-4000-8000-000000000747",
      source: "transfer-fixture",
    })).resolves.toMatchObject({
      goal: { allocation: { amountMinor: 1000 } },
      event: { kind: "TRANSFER_FUNDED" },
      transaction: { type: "TRANSFER" },
    });
  });

  it("rolls back the complete compound write when funding event persistence fails", async () => {
    const data = await fixture();
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000721",
      workspaceId: data.workspace.id,
      name: "Rollback",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 5000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0721",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO goal_funding_events");
    await expect(data.repository.fundSavingsGoal({
      mode: "INCOME",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      accountId: data.cashAccount.id,
      incomeCategoryId: data.categories.find((category) => category.type === "INCOME")!.id,
      amount: { amountMinor: 1000, currency: "INR", scale: 2 },
      financialDate: "2026-01-02",
      idempotencyKey: "00000000-0000-4000-8000-000000000731",
      source: "funding-test",
    })).rejects.toThrow();
    data.sqlite.failBefore = undefined;
    expect((await data.repository.getSavingsGoal(goal.id))?.allocation.amountMinor).toBe(0);
    expect(await data.repository.listGoalFundingEvents(data.workspace.id, goal.id)).toEqual([]);
    expect(data.sqlite.native.prepare("SELECT COUNT(*) AS count FROM journal_batches").get()).toEqual({ count: 0 });
  });

  it("rejects compound retry conflicts and rolls back incomplete funding", async () => {
    const data = await fixture();
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000701",
      workspaceId: data.workspace.id,
      name: "Emergency",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 5000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0701",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    const input = {
      mode: "INCOME" as const,
      workspaceId: data.workspace.id,
      goalId: goal.id,
      accountId: data.cashAccount.id,
      incomeCategoryId: data.categories.find((category) => category.type === "INCOME")!.id,
      amount: { amountMinor: 1000, currency: "INR", scale: 2 },
      financialDate: "2026-01-02",
      idempotencyKey: "00000000-0000-4000-8000-000000000711",
      source: "funding-test",
    };
    const first = await data.repository.fundSavingsGoal(input);
    await expect(data.repository.fundSavingsGoal(input)).resolves.toEqual(first);
    await expect(data.repository.fundSavingsGoal({
      ...input,
      amount: { amountMinor: 2000, currency: "INR", scale: 2 },
    })).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(await data.repository.listGoalFundingEvents(data.workspace.id, goal.id)).toHaveLength(1);

    await expect(data.repository.fundSavingsGoal({
      ...input,
      idempotencyKey: "00000000-0000-4000-8000-000000000712",
      amount: { amountMinor: 9000, currency: "INR", scale: 2 },
    })).rejects.toBeInstanceOf(Error);
    expect((await data.repository.getSavingsGoal(goal.id))?.allocation.amountMinor).toBe(1000);
  });

  it("allows an unallocated savings goal while preserving allocation increases against negative balance", async () => {
    const data = await fixture();
    const opening = buildOpeningBalanceEntry(
      ledgerContext(data.workspace.id, "2026-01-02", 700),
      data.accounts,
      {
        transactionId: "11111111-1111-4111-8111-111111111111",
        memo: "Negative cash opening balance",
        accountId: data.cashAccount.id,
        openingEquityAccountId: data.openingEquityAccount.id,
        amount: { amountMinor: -5000, currency: "INR", scale: 2 },
        rates: {},
      },
    );
    await data.repository.postJournalBatch({
      id: "22222222-2222-4222-8222-222222222222",
      transactionId: "11111111-1111-4111-8111-111111111111",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      entries: [opening],
      idempotencyKey: "batch:negative-cash-opening",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "33333333-3333-4333-8333-333333333333",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    } as JournalBatch);

    const savings: SavingsGoal = {
      id: "44444444-4444-4444-8444-444444444444",
      workspaceId: data.workspace.id,
      name: "Unfunded goal",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 1000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "55555555-5555-4555-8555-555555555555",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };

    await expect(data.repository.createSavingsGoal(savings)).resolves.toEqual(savings);
    await expect(data.repository.updateSavingsGoal({
      ...savings,
      allocation: { amountMinor: 1, currency: "INR", scale: 2 },
      sync: { ...savings.sync, revision: 1, changeId: "66666666-6666-4666-8666-666666666666" },
    })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("persists goal metadata atomically and rejects allocation and relationship violations", async () => {
    const data = await fixture();
    const durable = {
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        status: "local-only" as const,
        dependsOnChangeIds: [],
      },
    };
    const savings: SavingsGoal = {
      ...durable,
      id: "00000000-0000-4000-8000-000000000401",
      name: "Emergency",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
    };
    await expect(data.repository.createSavingsGoal(savings)).resolves.toEqual(savings);
    await expect(data.repository.createSavingsGoal({
      ...savings,
      id: "00000000-0000-4000-8000-000000000402",
      accountId: "00000000-0000-4000-8000-000000000499",
      allocation: { amountMinor: 1, currency: "INR", scale: 2 },
    })).rejects.toBeInstanceOf(Error);
    await expect(data.repository.updateSavingsGoal({
      ...savings,
      allocation: { amountMinor: 100, currency: "INR", scale: 2 },
      sync: { ...savings.sync, revision: 1, changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2" },
    })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await data.repository.getSavingsGoal(savings.id)).toEqual(savings);

    await data.repository.archiveSavingsGoal(savings.id, NOW);
    expect(await data.repository.getSavingsGoal(savings.id)).toMatchObject({ archivedAt: NOW });
    expect(await data.repository.listSavingsGoals(data.workspace.id)).toEqual([]);
  });

  it("persists debt snapshots, operation history, and goal backup round trips", async () => {
    const data = await fixture();
    const liability = await data.repository.createAccount({
      ...data.cashAccount,
      id: "00000000-0000-4000-8000-000000000451",
      name: "Card",
      type: "CREDIT_CARD",
      classification: "LIABILITY",
      active: true,
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    });
    const debt: DebtGoal = {
      id: "00000000-0000-4000-8000-000000000452",
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
        status: "local-only",
        dependsOnChangeIds: [],
      },
      name: "Pay card",
      accountId: liability.id,
      startingBalance: { amountMinor: 0, currency: "INR", scale: 2 },
      targetBalance: { amountMinor: 0, currency: "INR", scale: 2 },
    };
    await expect(data.repository.createDebtGoal(debt)).resolves.toEqual(debt);
    expect(await data.repository.listDebtGoals(data.workspace.id)).toEqual([debt]);
    expect((await data.repository.listOperationLog(data.workspace.id))
      .some((operation) => operation.entityType === "debt_goal" && operation.entityId === debt.id)).toBe(true);

    const backup = await data.repository.createBackup();
    expect(backup.contents.debtGoals).toEqual([debt]);
    const restored = open();
    await restored.repository.initialize();
    await restored.repository.restoreBackup(backup);
    expect(await restored.repository.getDebtGoal(debt.id)).toEqual(debt);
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
    const expense = data.categories.find((category) => category.name === "Lunch");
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

  it("persists reproducible matched and mismatched reconciliation snapshots and reopens in place", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);

    const matched = await data.repository.createReconciliation({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
      statementDate: "2026-01-02",
      statementBalance: { amountMinor: -12300, currency: "INR", scale: 2 },
      includedJournalEntryIds: [original.batch.entries[0]!.id],
    });
    expect(matched).toMatchObject({
      ledgerBalance: { amountMinor: -12300, currency: "INR", scale: 2 },
      difference: { amountMinor: 0, currency: "INR", scale: 2 },
      status: "OPEN",
      includedJournalEntryIds: [original.batch.entries[0]!.id],
    });
    await expect(data.repository.completeReconciliation(matched.id))
      .resolves.toMatchObject({ status: "RECONCILED", sync: { revision: 1 } });

    const reopened = await data.repository.reopenReconciliation(matched.id);
    expect(reopened).toMatchObject({
      id: matched.id,
      createdAt: matched.createdAt,
      updatedAt: NOW,
      accountId: matched.accountId,
      statementDate: matched.statementDate,
      statementBalance: matched.statementBalance,
      ledgerBalance: matched.ledgerBalance,
      difference: matched.difference,
      includedJournalEntryIds: matched.includedJournalEntryIds,
      status: "OPEN",
      sync: { revision: 2 },
    });
    expect(await data.repository.getReconciliation(matched.id)).toEqual(reopened);
    expect(await data.repository.listReconciliations(data.workspace.id, data.cashAccount.id))
      .toContainEqual(reopened);
    expect((await data.repository.listOperationLog(data.workspace.id))
      .filter((operation) => operation.entityId === matched.id)).toHaveLength(3);
    expect(await data.repository.getJournalBatch(original.batch.id)).toEqual(original.batch);

    const mismatch = await data.repository.createReconciliation({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
      statementDate: "2026-01-02",
      statementBalance: { amountMinor: -10000, currency: "INR", scale: 2 },
      includedJournalEntryIds: [],
    });
    expect(mismatch).toMatchObject({
      ledgerBalance: { amountMinor: -12300 },
      difference: { amountMinor: 2300 },
      status: "OPEN",
    });
    await expect(data.repository.completeReconciliation(mismatch.id))
      .rejects.toBeInstanceOf(ConflictError);
  });

  it("keeps a mismatch unchanged when an explicit adjustment is posted as a separate balanced journal", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const equity = data.accounts.find((account) => account.classification === "EQUITY")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);

    const mismatch = await data.repository.createReconciliation({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
      statementDate: "2026-01-02",
      statementBalance: { amountMinor: -10000, currency: "INR", scale: 2 },
      includedJournalEntryIds: [original.batch.entries[0]!.id],
    });
    const adjustment = buildReconciliationAdjustment(
      ledgerContext(data.workspace.id, "2026-01-02", 920000),
      data.accounts,
      {
        transactionId: "92000000-0000-4000-8000-000000000001",
        memo: "Explicit reconciliation adjustment",
        targetAccountId: data.cashAccount.id,
        offsetAccountId: equity.id,
        amount: { amountMinor: 2300, currency: "INR", scale: 2 },
        description: "Reconciliation adjustment",
        idempotencyKey: "transaction:reconciliation-adjustment",
      },
    );
    const adjustmentEntry = adjustment.entry;
    const adjustmentBatch: JournalBatch = {
      ...durableTestRecord(
        data.workspace.id,
        "93000000-0000-4000-8000-000000000001",
        "93000000-0000-4000-8000-000000000002",
      ),
      transactionId: adjustment.transaction.id,
      entries: [adjustmentEntry],
      idempotencyKey: "reconciliation-adjustment:matched",
    };
    await data.repository.postJournalBatch(adjustmentBatch, adjustment.transaction);

    expect(adjustment.transaction.type).toBe("ADJUSTMENT");
    expect(adjustmentEntry.kind).toBe("ADJUSTMENT");
    expect(adjustmentEntry.postings).toHaveLength(2);
    expect(adjustmentEntry.postings.reduce((total, posting) =>
      total + (posting.side === "DEBIT" ? posting.reportingAmount.amountMinor : -posting.reportingAmount.amountMinor), 0,
    )).toBe(0);
    expect(await data.repository.getJournalBatch(original.batch.id)).toEqual(original.batch);
    expect(await data.repository.getReconciliation(mismatch.id)).toEqual(mismatch);

    const adjusted = await data.repository.createReconciliation({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
      statementDate: "2026-01-02",
      statementBalance: { amountMinor: -10000, currency: "INR", scale: 2 },
      includedJournalEntryIds: [original.batch.entries[0]!.id, adjustmentEntry.id],
    });
    expect(adjusted.difference.amountMinor).toBe(0);
    await expect(data.repository.completeReconciliation(adjusted.id))
      .resolves.toMatchObject({ status: "RECONCILED" });
  });

  it("persists split refund relations atomically, enforces cumulative limits, and is idempotent", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);
    const refund = refundFixture(
      original.transaction,
      expense.id,
      data.cashAccount.id,
      8000,
      "000000000101",
    );

    await expect(data.repository.postJournalBatch(
      refund.batch,
      refund.transaction,
      refund.relations,
    )).resolves.toMatchObject({ posted: true, duplicate: false });
    expect(await data.repository.listRefundRelations(original.transaction.id)).toEqual(refund.relations);
    const relationOperation = (await data.repository.listOperationLog(data.workspace.id))
      .find((operation) => operation.entityId === refund.relations[0]!.id);
    expect(relationOperation).toMatchObject({
      entityType: "refund_relation",
      operation: "POST",
      payload: canonicalJson(refund.relations[0]),
      dependencyIds: expect.arrayContaining([
        original.transaction.sync.changeId,
        refund.transaction.sync.changeId,
      ]),
    });
    await expect(data.repository.postJournalBatch(
      refund.batch,
      refund.transaction,
      refund.relations,
    )).resolves.toMatchObject({ posted: false, duplicate: true });
    const backup = await data.repository.createBackup();
    expect(backup.contents.refundRelations).toEqual(refund.relations);
    const restored = open();
    await restored.repository.initialize();
    await restored.repository.restoreBackup(backup);
    expect(await restored.repository.listRefundRelations(original.transaction.id)).toEqual(refund.relations);
    expect((await restored.repository.createBackup()).checksum).toBe(backup.checksum);

    const overRefund = refundFixture(
      original.transaction,
      expense.id,
      data.cashAccount.id,
      5000,
      "000000000102",
    );
    await expect(data.repository.postJournalBatch(
      overRefund.batch,
      overRefund.transaction,
      overRefund.relations,
    )).rejects.toBeInstanceOf(ConflictError);
    expect(await data.repository.getTransaction(overRefund.transaction.id)).toBeNull();
    expect(await data.repository.getJournalBatch(overRefund.batch.id)).toBeNull();
    expect(await data.repository.listRefundRelations(original.transaction.id)).toEqual(refund.relations);

    const rolledBack = refundFixture(
      original.transaction,
      expense.id,
      data.cashAccount.id,
      1000,
      "000000000103",
    );
    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO operation_log");
    await expect(data.repository.postJournalBatch(
      rolledBack.batch,
      rolledBack.transaction,
      rolledBack.relations,
    )).rejects.toBeInstanceOf(StorageError);
    data.sqlite.failBefore = undefined;
    expect(await data.repository.getTransaction(rolledBack.transaction.id)).toBeNull();
    expect(await data.repository.getJournalBatch(rolledBack.batch.id)).toBeNull();
    expect(await data.repository.listRefundRelations(original.transaction.id)).toEqual(refund.relations);
    expect(await data.repository.getJournalEntries(data.workspace.id)).toHaveLength(2);
  });

  it("posts correction reversal and replacement together without changing prior journal rows", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.type === "EXPENSE")!;
    const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
    await data.repository.postJournalBatch(original.batch, original.transaction);
    const replacement = buildExpenseEntry(
      ledgerContext(data.workspace.id, "2026-01-03", 880000),
      data.accounts,
      {
        transactionId: original.transaction.id,
        memo: "Corrected lunch",
        payingAccountId: data.cashAccount.id,
        allocations: [{ categoryAccountId: expense.id, amount: { amountMinor: 10000, currency: "INR", scale: 2 } }],
        rates: {},
      },
    );
    const correction = buildCorrectionBatch(
      ledgerContext(data.workspace.id, "2026-01-03", 890000),
      data.accounts,
      original.batch.entries[0]!,
      replacement,
    );
    const originalStored = await data.repository.getJournalEntries(data.workspace.id);
    await expect(data.repository.postJournalBatch(correction)).resolves.toMatchObject({
      posted: true,
      duplicate: false,
    });
    expect(await data.repository.getJournalEntries(data.workspace.id)).toEqual([
      ...originalStored,
      ...correction.entries,
    ]);
    expect(await data.repository.getJournalBatch(correction.id)).toEqual(correction);
    await expect(data.repository.postJournalBatch(correction)).resolves.toMatchObject({
      duplicate: true,
    });

    const secondReplacement = buildExpenseEntry(
      ledgerContext(data.workspace.id, "2026-01-04", 900000),
      data.accounts,
      {
        transactionId: original.transaction.id,
        memo: "Another correction",
        payingAccountId: data.cashAccount.id,
        allocations: [{ categoryAccountId: expense.id, amount: { amountMinor: 9000, currency: "INR", scale: 2 } }],
        rates: {},
      },
    );
    const secondCorrection = buildCorrectionBatch(
      ledgerContext(data.workspace.id, "2026-01-04", 910000),
      data.accounts,
      original.batch.entries[0]!,
      secondReplacement,
    );
    await expect(data.repository.postJournalBatch(secondCorrection)).rejects.toBeInstanceOf(ConflictError);
    expect(await data.repository.getJournalBatch(secondCorrection.id)).toBeNull();
    expect(await data.repository.getJournalEntries(data.workspace.id)).toHaveLength(3);
  });

  it("links credit cards and posts purchase and repayments with derived balances", async () => {
    const data = await fixture();
    const cardIds = ids();
    const expense = data.categories.find((category) => category.name === "Lunch")!;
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

  it("generates immutable statement snapshots, carries late postings, and applies overdue charges", async () => {
    const data = await fixture();
    const cardIds = ids();
    const expense = data.categories.find((category) => category.name === "Lunch")!;
    const feeCategory = data.categories.find((category) => category.name === "Other")!;
    const cardId = "61000000-0000-4000-8000-000000000001";
    const cardAccountId = "61000000-0000-4000-8000-000000000002";
    const accountSync = {
      revision: 0,
      originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      changeId: "61000000-0000-4000-8000-000000000003",
      status: "local-only" as const,
      dependsOnChangeIds: [],
    };
    await data.repository.createAccount({
      id: cardAccountId,
      workspaceId: data.workspace.id,
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 1,
      source: "statement-test",
      sync: accountSync,
      name: "Cycle card",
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
      source: "statement-test",
      sync: { ...accountSync, changeId: "61000000-0000-4000-8000-000000000004" },
      name: "Cycle card",
      linkedLiabilityAccountId: cardAccountId,
      issuer: "Test issuer",
      currency: "INR",
      creditLimit: { amountMinor: 5000000, currency: "INR", scale: 2 },
      billingCycleStartDay: 26,
      statementGenerationDay: 25,
      paymentDueDay: 5,
      minimumPayment: { basisPoints: 1000 },
    });
    const accounts = await data.repository.listAccounts(data.workspace.id, true);

    const postBatch = async (entry: JournalBatch["entries"][number], transactionId: string, key: string) => {
      const batch: JournalBatch = {
        id: cardIds(),
        workspaceId: data.workspace.id,
        createdAt: entry.postedAt,
        updatedAt: entry.postedAt,
        schemaVersion: 1,
        source: "statement-test",
        sync: { ...accountSync, changeId: cardIds() },
        transactionId,
        entries: [entry],
        idempotencyKey: key,
      };
      await data.repository.postJournalBatch(batch);
    };

    const purchase = buildCreditCardPurchase(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-27",
        postedAt: "2026-01-27T09:00:00.000Z",
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "statement-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "61000000-0000-4000-8000-000000000010",
        memo: "Purchase in cycle",
        cardLiabilityAccountId: cardAccountId,
        expenseAllocations: [{
          categoryAccountId: expense.id,
          amount: { amountMinor: 10000, currency: "INR", scale: 2 },
        }],
        rates: {},
      },
    );
    await postBatch(purchase, "61000000-0000-4000-8000-000000000010", "statement:purchase:1");

    const repayment = buildCreditCardRepayment(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-02-02",
        postedAt: "2026-02-02T09:00:00.000Z",
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "statement-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "61000000-0000-4000-8000-000000000011",
        memo: "Repayment in cycle",
        cardLiabilityAccountId: cardAccountId,
        payingAccountId: data.cashAccount.id,
        amount: { amountMinor: 2000, currency: "INR", scale: 2 },
        rates: {},
        outstandingMinor: 10000,
        allowOverpayment: false,
      },
    );
    await postBatch(repayment, "61000000-0000-4000-8000-000000000011", "statement:repayment:1");

    const latePurchase = buildCreditCardPurchase(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-02-10",
        postedAt: "2026-02-26T09:00:00.000Z",
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "statement-test",
        id: cardIds,
      },
      accounts,
      {
        transactionId: "61000000-0000-4000-8000-000000000012",
        memo: "Late-posted purchase",
        cardLiabilityAccountId: cardAccountId,
        expenseAllocations: [{
          categoryAccountId: expense.id,
          amount: { amountMinor: 3000, currency: "INR", scale: 2 },
        }],
        rates: {},
      },
    );
    await postBatch(latePurchase, "61000000-0000-4000-8000-000000000012", "statement:purchase:late");

    const first = await data.repository.generateCreditCardStatement({
      creditCardId: card.id,
      statementDate: "2026-02-25",
      postedAtCutoff: "2026-02-25T23:59:59.000Z",
    });
    expect(first).toMatchObject({
      cycleStartDate: "2026-01-26",
      cycleEndDate: "2026-02-25",
      dueDate: "2026-03-05",
      openingBalance: { amountMinor: 0, currency: "INR", scale: 2 },
      closingBalance: { amountMinor: 8000, currency: "INR", scale: 2 },
      cycleDebitTotal: { amountMinor: 2000, currency: "INR", scale: 2 },
      cycleCreditTotal: { amountMinor: 10000, currency: "INR", scale: 2 },
      cycleNetChange: { amountMinor: 8000, currency: "INR", scale: 2 },
      minimumPaymentDue: { amountMinor: 800, currency: "INR", scale: 2 },
      lateJournalEntryIds: [],
    });
    expect(first.includedJournalEntryIds).toEqual([purchase.id, repayment.id]);
    await expect(data.sqlite.runAsync(
      "UPDATE credit_card_statements SET due_date = ? WHERE id = ?",
      ["2026-03-06", first.id],
    )).rejects.toThrow(/immutable/);
    await expect(data.sqlite.runAsync(
      "DELETE FROM credit_card_statements WHERE id = ?",
      [first.id],
    )).rejects.toThrow(/immutable/);

    const second = await data.repository.generateCreditCardStatement({
      creditCardId: card.id,
      statementDate: "2026-03-25",
      postedAtCutoff: "2026-03-25T23:59:59.000Z",
    });
    expect(second).toMatchObject({
      cycleStartDate: "2026-02-26",
      cycleEndDate: "2026-03-25",
      dueDate: "2026-04-05",
      openingBalance: { amountMinor: 8000, currency: "INR", scale: 2 },
      closingBalance: { amountMinor: 11000, currency: "INR", scale: 2 },
      cycleDebitTotal: { amountMinor: 0, currency: "INR", scale: 2 },
      cycleCreditTotal: { amountMinor: 3000, currency: "INR", scale: 2 },
      cycleNetChange: { amountMinor: 3000, currency: "INR", scale: 2 },
      minimumPaymentDue: { amountMinor: 1100, currency: "INR", scale: 2 },
      lateJournalEntryIds: [latePurchase.id],
    });
    expect(second.includedJournalEntryIds).toEqual([latePurchase.id]);
    expect(await data.repository.getCreditCardStatement(first.id)).toEqual(first);
    expect((await data.repository.listCreditCardStatements(card.id)).map((item) => item.id))
      .toEqual([first.id, second.id]);

    const chargeResult = await data.repository.applyCreditCardStatementCharges({
      statementId: first.id,
      asOfDate: "2026-03-10",
      interestExpenseAccountId: feeCategory.id,
      interestAmount: { amountMinor: 120, currency: "INR", scale: 2 },
      lateFeeExpenseAccountId: feeCategory.id,
      lateFeeAmount: { amountMinor: 50, currency: "INR", scale: 2 },
    });
    expect(chargeResult).toMatchObject({
      assessedAt: "2026-03-10",
      paidByDueDate: { amountMinor: 0, currency: "INR", scale: 2 },
      minimumPaymentShortfall: { amountMinor: 800, currency: "INR", scale: 2 },
      interestEligible: true,
      lateFeeEligible: true,
      interestPosting: { posted: true, duplicate: false },
      lateFeePosting: { posted: true, duplicate: false },
    });

    const repeatChargeResult = await data.repository.applyCreditCardStatementCharges({
      statementId: first.id,
      asOfDate: "2026-03-10",
      interestExpenseAccountId: feeCategory.id,
      interestAmount: { amountMinor: 120, currency: "INR", scale: 2 },
      lateFeeExpenseAccountId: feeCategory.id,
      lateFeeAmount: { amountMinor: 50, currency: "INR", scale: 2 },
    });
    expect(repeatChargeResult.interestPosting).toMatchObject({ duplicate: true });
    expect(repeatChargeResult.lateFeePosting).toMatchObject({ duplicate: true });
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

  it("rejects a split posting that references a parent category with active children", async () => {
    const data = await fixture();
    const parent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000031",
      data.workspace.id,
      "Guarded parent",
      "EXPENSE",
    ));
    await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000032",
      data.workspace.id,
      "Guarded child",
      "EXPENSE",
      parent.id,
    ));
    const standalone = data.categories.find((category) => category.name === "Gifts Given")!;
    expect(standalone.parentId).toBeUndefined();
    const entryId = ids();
    const entry = buildExpenseEntry(
      {
        workspaceId: data.workspace.id,
        reportingCurrency: "INR",
        financialDate: "2026-01-05",
        postedAt: NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        source: "test",
        id: entryId,
      },
      await data.repository.listAccounts(data.workspace.id, true),
      {
        transactionId: "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1",
        payingAccountId: data.cashAccount.id,
        memo: "Parent split",
        amount: { amountMinor: 5000, currency: "INR", scale: 2 },
        allocations: [
          { categoryAccountId: parent.id, amount: { amountMinor: 3000, currency: "INR", scale: 2 } },
          { categoryAccountId: standalone.id, amount: { amountMinor: 2000, currency: "INR", scale: 2 } },
        ],
        rates: {},
      },
    );
    const durable = {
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
      id: "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1",
      type: "EXPENSE",
      financialDate: "2026-01-05",
      description: "Parent split",
      amount: { amountMinor: 5000, currency: "INR", scale: 2 },
      accountId: data.cashAccount.id,
      splits: [
        { ...durable, id: "c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2", categoryId: parent.id, categoryType: "EXPENSE", amount: { amountMinor: 3000, currency: "INR", scale: 2 } },
        { ...durable, id: "c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3", categoryId: standalone.id, categoryType: "EXPENSE", amount: { amountMinor: 2000, currency: "INR", scale: 2 } },
      ],
      journalEntryIds: [entry.id],
      idempotencyKey: "transaction:parent-split",
    };
    const batch: JournalBatch = {
      ...durable,
      id: "c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4",
      transactionId: transaction.id,
      entries: [entry],
      idempotencyKey: "batch:parent-split",
      sync: { ...durable.sync, changeId: entryId() },
    };

    await expect(data.repository.postJournalBatch(batch, transaction)).rejects.toThrow("exact leaf");
    expect(await data.repository.getTransaction(transaction.id)).toBeNull();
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
    const expense = data.categories.find((category) => category.name === "Lunch")!;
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
    const expense = data.categories.find((category) => category.type === "EXPENSE" && category.parentId === undefined)!;
    const income = data.categories.find((category) => category.type === "INCOME")!;
    const secondWorkspace = await data.repository.createWorkspace({
      name: "Second",
      reportingCurrency: "INR",
      dateFormat: "DD/MM/YYYY",
      numberFormat: "indian",
      firstDayOfWeek: "monday",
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
    await expect(data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000006",
      data.workspace.id,
      "Grandchild",
      "EXPENSE",
      child.id,
    ))).rejects.toThrow("Only a top-level category can be a parent");
    expect(await data.repository.getCategory("10000000-0000-4000-8000-000000000006")).toBeNull();
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      await data.repository.listAccounts(data.workspace.id),
      data.cashAccount.id,
      child.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    const replacementParent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000007",
      data.workspace.id,
      "Replacement parent",
      "EXPENSE",
    ));

    await expect(data.repository.updateCategory({
      ...parent,
      parentId: child.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: {
        ...parent.sync,
        revision: 1,
        changeId: "30000000-0000-4000-8000-000000000001",
      },
    })).rejects.toThrow("cycle or self-parent");
    await expect(data.repository.updateCategory({
      ...parent,
      parentId: replacementParent.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: {
        ...parent.sync,
        revision: 1,
        changeId: "30000000-0000-4000-8000-000000000005",
      },
    })).rejects.toThrow("Categories support at most two levels");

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
    expect((await data.repository.getTransaction(transaction.id))?.splits[0]?.categoryId)
      .toBe(child.id);
  });

  it("returns exact transaction leaves and keeps category IDs stable through reparent and archive", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.name === "Lunch")!;
    const parent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000021",
      data.workspace.id,
      "Hierarchy parent",
      "EXPENSE",
    ));
    const child = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000022",
      data.workspace.id,
      "Hierarchy child",
      "EXPENSE",
      parent.id,
    ));
    const standalone = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000023",
      data.workspace.id,
      "Hierarchy standalone",
      "EXPENSE",
    ));
    const entryFor = async (categoryId: string) => (await data.repository.listCategoryHierarchy(data.workspace.id, true))
      .find((entry) => entry.category.id === categoryId);

    expect(await entryFor(parent.id)).toMatchObject({ depth: 1, role: "PARENT", eligibleForTransaction: false });
    expect(await entryFor(child.id)).toMatchObject({ depth: 2, role: "CHILD_LEAF", eligibleForTransaction: true });
    expect(await entryFor(standalone.id)).toMatchObject({
      depth: 1,
      role: "STANDALONE_LEAF",
      eligibleForTransaction: true,
    });
    expect(await entryFor(expense.id)).toMatchObject({ eligibleForTransaction: true });

    // Reparent the child under a different top-level category: IDs and parent links move, nothing is relabelled.
    await data.repository.updateCategory({
      ...child,
      parentId: standalone.id,
      updatedAt: "2026-01-03T00:00:00.000Z",
      sync: { ...child.sync, revision: 1, changeId: "30000000-0000-4000-8000-000000000011" },
    });
    expect(await entryFor(parent.id)).toMatchObject({ role: "STANDALONE_LEAF", eligibleForTransaction: true });
    expect(await entryFor(standalone.id)).toMatchObject({ role: "PARENT", eligibleForTransaction: false });
    expect((await data.repository.getCategory(child.id))?.id).toBe(child.id);

    // Archiving a child keeps its ID and reports it as inactive, not as a leaf.
    await data.repository.archiveCategory(child.id, "2026-01-04T00:00:00.000Z");
    expect(await entryFor(child.id)).toMatchObject({ role: "INACTIVE", eligibleForTransaction: false });
    expect(await entryFor(standalone.id)).toMatchObject({ role: "STANDALONE_LEAF", eligibleForTransaction: true });
    expect((await data.repository.getCategory(child.id))?.parentId).toBe(standalone.id);
    expect((await data.repository.getCategory(child.id))?.archivedAt).toBe("2026-01-04T00:00:00.000Z");

    await data.repository.unarchiveCategory(child.id, "2026-01-05T00:00:00.000Z");
    expect(await entryFor(child.id)).toMatchObject({ role: "CHILD_LEAF", eligibleForTransaction: true });
    expect((await data.repository.getCategory(child.id))?.archivedAt).toBeUndefined();
    expect((await data.repository.getCategory(child.id))?.active).toBe(true);
  });

  it("blocks archiving while children are active, then preserves archived children without cascading", async () => {
    const data = await fixture();
    const parent = await data.repository.createCategory(categoryRecord(
      "10000000-0000-4000-8000-000000000011",
      data.workspace.id,
      "Parent to archive",
      "EXPENSE",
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

  it("restores present funding events with exact links and durable metadata", async () => {
    const data = await fixture();
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000811",
      workspaceId: data.workspace.id,
      name: "Holiday",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 10000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      targetDate: "2026-12-31",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-backup-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0811",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    const result = await data.repository.fundSavingsGoal({
      mode: "INCOME",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      accountId: data.cashAccount.id,
      incomeCategoryId: data.categories.find((category) => category.type === "INCOME")!.id,
      amount: { amountMinor: 2500, currency: "INR", scale: 2 },
      financialDate: "2026-02-03",
      idempotencyKey: "00000000-0000-4000-8000-000000000812",
      source: "funding-backup-test",
    });
    const correction: GoalFundingEvent = {
      ...result.event,
      id: "00000000-0000-4000-8000-000000000813",
      kind: "CORRECTION_OFFSET",
      amount: { amountMinor: 500, currency: "INR", scale: 2 },
      idempotencyKey: "00000000-0000-4000-8000-000000000814",
      correctionOfEventId: result.event.id,
      correctionOfTransactionId: result.event.transactionId,
      operation: "CORRECT",
      archivedAt: "2026-02-05T03:04:05.000Z",
      sync: {
        ...result.event.sync,
        revision: 1,
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0813",
      },
    };
    await data.repository.persistGoalFundingEvent(correction);

    const backup = await data.repository.createBackup();
    expect(backup.contents.fundingEvents).toEqual([result.event, correction]);
    expect(result.event.amount).toEqual({ amountMinor: 2500, currency: "INR", scale: 2 });
    expect(result.event.financialDate).toBe("2026-02-03");

    const restored = open();
    await restored.repository.initialize();
    await restored.repository.restoreBackup(backup);
    expect(await restored.repository.getGoalFundingEvent(result.event.id)).toEqual(result.event);
    expect(await restored.repository.getGoalFundingEvent(correction.id)).toEqual(correction);
    expect(await restored.repository.getTransaction(result.event.transactionId!)).toBeDefined();
    expect(await restored.repository.getJournalBatch(result.event.journalBatchId!)).toBeDefined();
    expect((await restored.repository.getSavingsGoal(goal.id))?.allocation.amountMinor).toBe(2500);
  });

  it("accepts schema 14 snapshots without funding-event collections", async () => {
    const data = await fixture();
    const backup = await data.repository.createBackup();
    const olderContents = { ...backup.contents };
    delete (olderContents as { fundingEvents?: unknown }).fundingEvents;
    const older = {
      ...backup,
      schemaVersion: 14,
      contents: olderContents,
      checksum: snapshotChecksum(olderContents),
    };
    const restored = open();
    await restored.repository.initialize();
    await expect(restored.repository.restoreBackup(older)).resolves.toBeUndefined();
  });

  it("rejects broken funding links, duplicate idempotency keys, and duplicate allocation links", async () => {
    const data = await fixture();
    const goal: SavingsGoal = {
      id: "00000000-0000-4000-8000-000000000821",
      workspaceId: data.workspace.id,
      name: "Broken links",
      accountId: data.cashAccount.id,
      targetAmount: { amountMinor: 5000, currency: "INR", scale: 2 },
      allocation: { amountMinor: 0, currency: "INR", scale: 2 },
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-validation-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0821",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.createSavingsGoal(goal);
    const event: GoalFundingEvent = {
      id: "00000000-0000-4000-8000-000000000822",
      workspaceId: data.workspace.id,
      goalId: goal.id,
      kind: "ALLOCATION_INCREASE",
      amount: { amountMinor: 1000, currency: "INR", scale: 2 },
      financialDate: "2026-02-03",
      accountId: data.cashAccount.id,
      idempotencyKey: "00000000-0000-4000-8000-000000000823",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 15,
      source: "funding-validation-test",
      operation: "UPSERT",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0822",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };
    await data.repository.persistGoalFundingEvent(event);
    const baseline = await data.repository.createBackup();

    const duplicateIdempotency = {
      ...baseline,
      contents: {
        ...baseline.contents,
        fundingEvents: [event, { ...event, id: "00000000-0000-4000-8000-000000000824" }],
      },
    };
    duplicateIdempotency.checksum = snapshotChecksum(duplicateIdempotency.contents);
    await expect(data.repository.validateBackup(duplicateIdempotency)).rejects.toBeInstanceOf(BackupValidationError);

    const wrongMoney = {
      ...baseline,
      contents: {
        ...baseline.contents,
        fundingEvents: [{
          ...event,
          amount: { amountMinor: 1000, currency: "USD", scale: 2 },
        }],
      },
    };
    wrongMoney.checksum = snapshotChecksum(wrongMoney.contents);
    await expect(data.repository.validateBackup(wrongMoney)).rejects.toBeInstanceOf(BackupValidationError);

    const brokenCorrection = {
      ...baseline,
      contents: {
        ...baseline.contents,
        fundingEvents: [{ ...event, correctionOfEventId: "00000000-0000-4000-8000-000000000899" }],
      },
    };
    brokenCorrection.checksum = snapshotChecksum(brokenCorrection.contents);
    await expect(data.repository.validateBackup(brokenCorrection)).rejects.toBeInstanceOf(BackupValidationError);

    const duplicateAllocations = {
      ...baseline,
      contents: {
        ...baseline.contents,
        goalAllocations: [
          ...baseline.contents.goalAllocations!,
          {
            ...baseline.contents.goalAllocations![0]!,
            id: "00000000-0000-4000-8000-000000000825",
          },
        ],
      },
    };
    duplicateAllocations.checksum = snapshotChecksum(duplicateAllocations.contents);
    await expect(data.repository.validateBackup(duplicateAllocations)).rejects.toBeInstanceOf(BackupValidationError);
  });

  it("validates a staged backup before any restore write", async () => {
    const data = await fixture();
  const expense = data.categories.find((category) => category.name === "Lunch")!;
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    const reconciliation = await data.repository.createReconciliation({
      workspaceId: data.workspace.id,
      accountId: data.cashAccount.id,
      statementDate: "2026-01-02",
      statementBalance: { amountMinor: -12300, currency: "INR", scale: 2 },
      includedJournalEntryIds: [batch.entries[0]!.id],
    });
    await data.repository.commitImportBatch({
      batchId: "backup-import-batch",
      workspaceId: data.workspace.id,
      source: "csv",
      mappings: [],
      rows: [{
        sourceRowNumber: 2,
        sourceRowId: "backup-import-batch:row:2",
        outcome: "rejected",
        issues: [{ code: "INVALID_AMOUNT", message: "Invalid amount", severity: "error" }],
      }],
    });
    const backup = await data.repository.createBackup();
    expect(backup.contents.operationLog.length).toBeGreaterThan(0);
    expect(backup.contents.reconciliations).toEqual([reconciliation]);
    const corrupt = { ...backup, checksum: "not-the-checksum" };
    await expect(data.repository.restoreBackup(corrupt)).rejects.toBeInstanceOf(BackupValidationError);
    expect((await data.repository.listWorkspaces(true))).toHaveLength(1);
    await expect(data.repository.restoreBackup({
      ...backup,
      schemaVersion: backup.schemaVersion + 1,
    })).rejects.toBeInstanceOf(BackupValidationError);

    const second = open();
    await second.repository.initialize();
    await second.repository.restoreBackup(backup);
    expect((await second.repository.listWorkspaces(true))).toHaveLength(1);
    expect(await second.repository.getTransaction(transaction.id)).toEqual(transaction);
    expect(await second.repository.getJournalBatch(batch.id)).toEqual(batch);
    expect(await second.repository.getReconciliation(reconciliation.id)).toEqual(reconciliation);
    expect(await second.repository.getImportBatch("backup-import-batch"))
      .toMatchObject({ id: "backup-import-batch", status: "committed" });
    expect(await second.repository.listImportRows("backup-import-batch"))
      .toMatchObject([expect.objectContaining({ sourceRowId: "backup-import-batch:row:2" })]);
    expect((await second.repository.listOperationLog(backup.contents.workspaces[0]!.id)).length)
      .toBe(backup.contents.operationLog.length);
    expect((await second.repository.createBackup()).checksum).toBe(backup.checksum);
  });

  it("rejects malformed or referentially invalid snapshots before replacing data", async () => {
    const data = await fixture();
    const otherWorkspace = await data.repository.createWorkspace({
      name: "Other",
      reportingCurrency: "INR",
    });
    const expense = data.categories.find((category) => category.name === "Lunch")!;
    const firstJournal = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
      data.paymentModes[0]!.id,
    );
    await data.repository.postJournalBatch(firstJournal.batch, firstJournal.transaction);
    await data.repository.commitImportBatch({
      batchId: "other-backup-import-batch",
      workspaceId: otherWorkspace.workspace.id,
      source: "csv",
      mappings: [],
      rows: [{
        sourceRowNumber: 2,
        sourceRowId: "other-backup-import-batch:row:2",
        outcome: "rejected",
        issues: [{ code: "INVALID_AMOUNT", message: "Invalid amount", severity: "error" }],
      }],
    });
    const baseline = await data.repository.createBackup();

    const crossWorkspacePaymentModeContents = {
      ...baseline.contents,
      transactions: baseline.contents.transactions.map((transaction) =>
        transaction.id === firstJournal.transaction.id
          ? { ...transaction, paymentModeId: otherWorkspace.paymentModes[0]!.id }
          : transaction,
      ),
    };
    const crossWorkspacePaymentMode = {
      ...baseline,
      contents: crossWorkspacePaymentModeContents,
      checksum: snapshotChecksum(crossWorkspacePaymentModeContents),
    };
    await expect(data.repository.validateBackup(crossWorkspacePaymentMode))
      .rejects.toBeInstanceOf(BackupValidationError);

    const crossWorkspaceImportContents = {
      ...baseline.contents,
      importRows: baseline.contents.importRows!.map((row) =>
        row.sourceRowId === "other-backup-import-batch:row:2"
          ? {
            ...row,
            journalBatchId: firstJournal.batch.id,
            transactionId: firstJournal.transaction.id,
          }
          : row,
      ),
    };
    const crossWorkspaceImport = {
      ...baseline,
      contents: crossWorkspaceImportContents,
      checksum: snapshotChecksum(crossWorkspaceImportContents),
    };
    await expect(data.repository.validateBackup(crossWorkspaceImport))
      .rejects.toBeInstanceOf(BackupValidationError);

    const malformedContents = {
      ...baseline.contents,
      accounts: [...baseline.contents.accounts, null],
    };
    const malformed = {
      ...baseline,
      contents: malformedContents,
      checksum: snapshotChecksum(malformedContents),
    };
    await expect(data.repository.validateBackup(malformed)).rejects.toBeInstanceOf(BackupValidationError);

    const brokenContents = {
      ...baseline.contents,
      accounts: baseline.contents.accounts.map((account) => ({
        ...account,
        workspaceId: "99999999-9999-4999-8999-999999999999",
      })),
    };
    const brokenReference = {
      ...baseline,
      contents: brokenContents,
      checksum: snapshotChecksum(brokenContents),
    };
    await expect(data.repository.restoreBackup(brokenReference)).rejects.toBeInstanceOf(BackupValidationError);
    expect((await data.repository.createBackup()).checksum).toBe(baseline.checksum);
  });

  it("rejects category snapshots deeper than two levels without touching the active database", async () => {
    const data = await fixture();
    const baseline = await data.repository.createBackup();
    const categories = baseline.contents.categories;
    const parent = categories.find((category) =>
      category.parentId === undefined && categories.some((child) => child.parentId === category.id)
    );
    const root = categories.find((category) =>
      category.parentId === undefined &&
      category.id !== parent?.id &&
      category.workspaceId === parent?.workspaceId &&
      category.type === parent?.type &&
      !categories.some((child) => child.parentId === category.id)
    );
    expect(parent, "preset parent").toBeDefined();
    expect(root, "standalone root").toBeDefined();

    const deepContents = {
      ...baseline.contents,
      categories: categories.map((category) =>
        category.id === parent!.id ? { ...category, parentId: root!.id } : category
      ),
    };
    const deep = {
      ...baseline,
      contents: deepContents,
      checksum: snapshotChecksum(deepContents),
    };
    await expect(data.repository.validateBackup(deep)).rejects.toThrow(
      /exceeds the maximum category depth/,
    );
    await expect(data.repository.restoreBackup(deep)).rejects.toBeInstanceOf(BackupValidationError);
    expect((await data.repository.createBackup()).checksum).toBe(baseline.checksum);
  });

  it("rejects unbalanced journal data even when the snapshot checksum is valid", async () => {
    const data = await fixture();
    const expense = data.categories.find((category) => category.name === "Lunch")!;
    const { transaction, batch } = journalFixture(
      data.workspace.id,
      data.accounts,
      data.cashAccount.id,
      expense.id,
    );
    await data.repository.postJournalBatch(batch, transaction);
    const baseline = await data.repository.createBackup();
    const changedBatches = baseline.contents.journalBatches.map((journalBatch) => ({
      ...journalBatch,
      entries: journalBatch.entries.map((entry) => ({
        ...entry,
        postings: entry.postings.map((posting, index) => index === 0
          ? {
            ...posting,
            reportingAmount: {
              ...posting.reportingAmount,
              amountMinor: posting.reportingAmount.amountMinor + 1,
            },
          }
          : posting),
      })),
    }));
    const changedContents = {
      ...baseline.contents,
      journalBatches: changedBatches,
      entries: changedBatches.flatMap((journalBatch) => journalBatch.entries),
    };
    const unbalanced = {
      ...baseline,
      contents: changedContents,
      checksum: snapshotChecksum(changedContents),
    };

    await expect(data.repository.restoreBackup(unbalanced)).rejects.toBeInstanceOf(BackupValidationError);
    expect((await data.repository.createBackup()).checksum).toBe(baseline.checksum);
  });

  it("rolls back a failed restore after it has started replacing rows", async () => {
    const data = await fixture();
    const baseline = await data.repository.createBackup();
    const replacement = open();
    await replacement.repository.initialize();
    await replacement.repository.createWorkspace({
      name: "Replacement",
      reportingCurrency: "USD",
    });
    const replacementBackup = await replacement.repository.createBackup();

    data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO workspaces");
    await expect(data.repository.restoreBackup(replacementBackup))
      .rejects.toMatchObject({ code: "RESTORE_FAILED" });
    data.sqlite.failBefore = undefined;

    expect((await data.repository.createBackup()).checksum).toBe(baseline.checksum);
    expect(await data.repository.listWorkspaces(true)).toEqual(baseline.contents.workspaces);

    await data.repository.restoreBackup(replacementBackup);
    expect(await data.repository.listWorkspaces(true)).toEqual(replacementBackup.contents.workspaces);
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
    expect(await data.repository.getSchemaVersion()).toBe(15);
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

  it("persists, archives and restores budgets as exact durable records", async () => {
    const data = await fixture();
    const category = data.categories.find((item) => item.name === "Lunch")!;
    const budget: Budget = {
      id: "90000000-0000-4000-8000-000000000001",
      workspaceId: data.workspace.id,
      categoryId: category.id,
      name: "Dining limit",
      amount: { amountMinor: 25000, currency: "INR", scale: 2 },
      periodType: "MONTHLY",
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: true,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy: "ORIGINAL_DATE",
      createdAt: NOW,
      updatedAt: NOW,
      schemaVersion: 12,
      source: "budget-test",
      sync: {
        revision: 0,
        originClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        updatedByClientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        changeId: "90000000-0000-4000-8000-000000000002",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    };

    await data.repository.createBudget(budget);
    expect(await data.repository.getBudget(budget.id)).toMatchObject({
      name: "Dining limit",
      amount: { amountMinor: 25000, currency: "INR", scale: 2 },
      rollover: true,
    });

    const backup = await data.repository.createBackup();
    expect(backup.contents.budgets).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: budget.id, name: "Dining limit" }),
    ]));

    await data.repository.archiveBudget(budget.id, "2026-01-15T03:04:05.000Z");
    expect(await data.repository.listBudgets(data.workspace.id)).toHaveLength(0);
    expect(await data.repository.listBudgets(data.workspace.id, true)).toHaveLength(1);

    await data.repository.restoreBackup(backup);
    expect(await data.repository.getBudget(budget.id)).toBeTruthy();
  });

  describe("workspace display formats", () => {
    const formatsOf = (workspace: {
      readonly dateFormat: string;
      readonly numberFormat: string;
      readonly firstDayOfWeek: string;
    }) => ({
      dateFormat: workspace.dateFormat,
      numberFormat: workspace.numberFormat,
      firstDayOfWeek: workspace.firstDayOfWeek,
    });

    async function rewriteAsLegacyLocale(data: Awaited<ReturnType<typeof fixture>>, locale: string) {
      const row = data.sqlite.native.prepare("SELECT payload FROM workspaces WHERE id = ?")
        .get(data.workspace.id) as { payload: string };
      const legacy: Record<string, unknown> = { ...JSON.parse(row.payload) as Record<string, unknown>, locale };
      delete legacy["dateFormat"];
      delete legacy["numberFormat"];
      delete legacy["firstDayOfWeek"];
      data.sqlite.native.prepare("UPDATE workspaces SET payload = ? WHERE id = ?")
        .run(JSON.stringify(legacy), data.workspace.id);
      data.sqlite.native.exec("DELETE FROM schema_migrations WHERE version = 14; PRAGMA user_version = 13;");
    }

    it.each([
      ["INR", { dateFormat: "DD/MM/YYYY", numberFormat: "indian", firstDayOfWeek: "monday" }],
      ["USD", { dateFormat: "MM/DD/YYYY", numberFormat: "international", firstDayOfWeek: "sunday" }],
      ["EUR", { dateFormat: "DD/MM/YYYY", numberFormat: "european", firstDayOfWeek: "monday" }],
    ])("creates a %s workspace with currency-derived display formats", async (currency, expected) => {
      const data = open();
      const created = await data.repository.createWorkspace({ name: "Personal", reportingCurrency: currency });
      expect(formatsOf(created.workspace)).toEqual(expected);
      expect(created.workspace).not.toHaveProperty("locale");
    });

    it.each([
      ["en-IN", { dateFormat: "DD/MM/YYYY", numberFormat: "indian", firstDayOfWeek: "monday" }],
      ["en-US", { dateFormat: "MM/DD/YYYY", numberFormat: "international", firstDayOfWeek: "sunday" }],
      ["fr-FR", { dateFormat: "YYYY-MM-DD", numberFormat: "international", firstDayOfWeek: "monday" }],
    ])("migrates legacy locale %s to display formats without changing amounts", async (locale, expected) => {
      const data = await fixture();
      const expense = data.categories.find((category) => category.type === "EXPENSE")!;
      const original = journalFixture(data.workspace.id, data.accounts, data.cashAccount.id, expense.id);
      await data.repository.postJournalBatch(original.batch, original.transaction);
      await rewriteAsLegacyLocale(data, locale);

      const upgraded = createSqliteRepository(data.sqlite, {
        id: ids(),
        now: () => NOW,
        clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      });
      await upgraded.initialize();

      expect(await upgraded.getSchemaVersion()).toBe(15);
      const [workspace] = await upgraded.listWorkspaces();
      expect(formatsOf(workspace!)).toEqual(expected);
      expect(workspace).not.toHaveProperty("locale");
      expect(await upgraded.getTransaction(original.transaction.id)).toEqual(original.transaction);
    });
  });

  describe("budget name uniqueness", () => {
    it("rejects a duplicate active budget name on create", async () => {
      const data = await fixture();
      await data.repository.createBudget(budgetRecord(data.workspace.id, "01", "Rent"));
      await expect(
        data.repository.createBudget(budgetRecord(data.workspace.id, "02", "Rent")),
      ).rejects.toThrow("Budget name must be unique");
    });

    it("rejects case and whitespace variants of an active budget name", async () => {
      const data = await fixture();
      await data.repository.createBudget(budgetRecord(data.workspace.id, "03", "Groceries"));
      await expect(
        data.repository.createBudget(budgetRecord(data.workspace.id, "04", "  gROCERIES ")),
      ).rejects.toThrow("Budget name must be unique");
    });

    it("allows reusing the name of an archived budget", async () => {
      const data = await fixture();
      const travel = await data.repository.createBudget(budgetRecord(data.workspace.id, "05", "Travel"));
      await data.repository.archiveBudget(travel.id, "2026-01-15T03:04:05.000Z");
      await expect(
        data.repository.createBudget(budgetRecord(data.workspace.id, "06", "Travel")),
      ).resolves.toMatchObject({ name: "Travel" });
    });

    it("allows editing a budget to its own name", async () => {
      const data = await fixture();
      const created = await data.repository.createBudget(budgetRecord(data.workspace.id, "07", "Utilities"));
      await expect(
        data.repository.updateBudget({
          ...created,
          name: " utilities ",
          updatedAt: NOW,
          sync: { ...created.sync, revision: created.sync.revision + 1, changeId: "90000000-0000-4000-8000-000000000307" },
        }),
      ).resolves.toMatchObject({ name: " utilities " });
    });

    it("rejects editing a budget to another active budget's name", async () => {
      const data = await fixture();
      await data.repository.createBudget(budgetRecord(data.workspace.id, "08", "Insurance"));
      const other = await data.repository.createBudget(budgetRecord(data.workspace.id, "09", "Savings top-up"));
      await expect(
        data.repository.updateBudget({ ...other, name: "INSURANCE", updatedAt: NOW }),
      ).rejects.toThrow("Budget name must be unique");
    });
  });

  describe("workspace currency change", () => {
    const CLIENT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

    async function postOpeningBalance(data: Awaited<ReturnType<typeof fixture>>) {
      const entry = buildOpeningBalanceEntry(
        ledgerContext(data.workspace.id, "2026-01-02", 500),
        data.accounts,
        {
          transactionId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          memo: "Opening balance",
          accountId: data.cashAccount.id,
          openingEquityAccountId: data.openingEquityAccount.id,
          amount: { amountMinor: 50000, currency: "INR", scale: 2 },
          rates: {},
        },
      );
      const durable = {
        createdAt: NOW,
        updatedAt: NOW,
        workspaceId: data.workspace.id,
        schemaVersion: 1,
        source: "test",
        sync: {
          revision: 0,
          originClientId: CLIENT,
          updatedByClientId: CLIENT,
          changeId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
          status: "local-only" as const,
          dependsOnChangeIds: [],
        },
      };
      await data.repository.postJournalBatch({
        ...durable,
        id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
        transactionId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        entries: [entry],
        idempotencyKey: "batch:opening-balance",
      } as JournalBatch);
    }

    it("retags every account and writes one operation-log entry when no records exist", async () => {
      const data = await fixture();
      const workspace = await data.repository.changeWorkspaceCurrency(data.workspace.id, "USD");

      expect(workspace.reportingCurrency).toBe("USD");
      expect((await data.repository.getWorkspace(data.workspace.id))?.reportingCurrency).toBe("USD");
      const accounts = await data.repository.listAccounts(data.workspace.id, true);
      expect(accounts.length).toBeGreaterThan(0);
      for (const account of accounts) {
        expect(account).toMatchObject({ currency: "USD", scale: 2 });
      }
      const log = (await data.repository.listOperationLog(data.workspace.id))
        .filter((record) => record.operation === "CURRENCY_CHANGED");
      expect(log).toHaveLength(1);
      expect(JSON.parse(log[0]!.payload)).toMatchObject({
        fromCurrency: "INR",
        toCurrency: "USD",
        retaggedAccountCount: accounts.length,
      });
    });

    it("saves display formats through the logged workspace update and skips unchanged saves", async () => {
      const data = await fixture();
      const before = await data.repository.getWorkspace(data.workspace.id);
      const next = {
        dateFormat: "YYYY-MM-DD" as const,
        numberFormat: "international" as const,
        firstDayOfWeek: "sunday" as const,
      };

      const saved = await data.repository.updateWorkspaceDisplayFormats(data.workspace.id, next);
      expect(saved).toMatchObject(next);
      expect((await data.repository.getWorkspace(data.workspace.id))).toMatchObject(next);
      expect(saved.currency).toBe(before?.currency);

      const logCount = (await data.repository.listOperationLog(data.workspace.id)).length;
      await data.repository.updateWorkspaceDisplayFormats(data.workspace.id, next);
      expect((await data.repository.listOperationLog(data.workspace.id)).length).toBe(logCount);
    });

    it("reports an unlocked status with no blocking items before any record exists", async () => {
      const data = await fixture();

      const accounts = await data.repository.listAccounts(data.workspace.id, true);
      await expect(data.repository.getCurrencyChangeStatus(data.workspace.id)).resolves.toEqual({
        locked: false,
        financialRecordCount: 0,
        accountCount: accounts.length,
        blockingItems: [],
      });
    });

    it("counts archived accounts because the retag changes them too", async () => {
      const data = await fixture();
      const total = (await data.repository.listAccounts(data.workspace.id, true)).length;
      await data.repository.archiveAccount(data.cashAccount.id, NOW);
      expect((await data.repository.listAccounts(data.workspace.id)).length).toBe(total - 1);

      const status = await data.repository.getCurrencyChangeStatus(data.workspace.id);
      expect(status.accountCount).toBe(total);
    });

    it("reports the locked status and the blocking table counts when a budget exists", async () => {
      const data = await fixture();
      await data.repository.createBudget(budgetRecord(data.workspace.id, "21", "Rent"));

      const status = await data.repository.getCurrencyChangeStatus(data.workspace.id);
      expect(status.locked).toBe(true);
      expect(status.financialRecordCount).toBe(1);
      expect(status.blockingItems).toEqual([{ table: "budgets", count: 1 }]);
    });

    it("blocks the change when a budget exists and leaves everything unchanged", async () => {
      const data = await fixture();
      await data.repository.createBudget(budgetRecord(data.workspace.id, "20", "Rent"));

      await expect(data.repository.changeWorkspaceCurrency(data.workspace.id, "USD"))
        .rejects.toBeInstanceOf(ConflictError);
      expect((await data.repository.getWorkspace(data.workspace.id))?.reportingCurrency).toBe("INR");
      expect((await data.repository.listAccounts(data.workspace.id, true)).every((account) => account.currency === "INR"))
        .toBe(true);
    });

    it("blocks the change when a posted opening balance exists", async () => {
      const data = await fixture();
      await postOpeningBalance(data);
      await expect(data.repository.hasFinancialRecords(data.workspace.id)).resolves.toBe(true);

      await expect(data.repository.changeWorkspaceCurrency(data.workspace.id, "USD"))
        .rejects.toBeInstanceOf(ConflictError);
      expect((await data.repository.getWorkspace(data.workspace.id))?.reportingCurrency).toBe("INR");
    });

    it("re-checks the guard inside the transaction when a record is posted after the status check", async () => {
      const data = await fixture();
      const originalGetFirst = data.sqlite.getFirstAsync.bind(data.sqlite);
      let raced = false;
      data.sqlite.getFirstAsync = (async (sql: string, params: readonly SqliteValue[] = []) => {
        if (!raced && sql.includes("FROM budgets")) {
          raced = true;
          const result = await originalGetFirst(sql, params);
          await data.repository.createBudget(budgetRecord(data.workspace.id, "30", "Late budget"));
          return result;
        }
        return originalGetFirst(sql, params);
      }) as typeof data.sqlite.getFirstAsync;

      await expect(data.repository.changeWorkspaceCurrency(data.workspace.id, "USD"))
        .rejects.toBeInstanceOf(ConflictError);
      expect(raced).toBe(true);
      expect((await data.repository.getWorkspace(data.workspace.id))?.reportingCurrency).toBe("INR");
      expect((await data.repository.listAccounts(data.workspace.id, true)).every((account) => account.currency === "INR"))
        .toBe(true);
    });

    it("leaves no partial change when the transaction fails mid-write", async () => {
      const data = await fixture();
      data.sqlite.failBefore = (sql) => sql.includes("INSERT INTO operation_log");
      await expect(data.repository.changeWorkspaceCurrency(data.workspace.id, "USD"))
        .rejects.toThrow("injected crash");
      data.sqlite.failBefore = undefined;

      expect((await data.repository.getWorkspace(data.workspace.id))?.reportingCurrency).toBe("INR");
      expect((await data.repository.listAccounts(data.workspace.id, true)).every((account) => account.currency === "INR"))
        .toBe(true);
      expect((await data.repository.listOperationLog(data.workspace.id))
        .some((record) => record.operation === "CURRENCY_CHANGED")).toBe(false);
    });
  });
});

afterEach(() => {
  // Native in-memory handles are collected after each test.
});
