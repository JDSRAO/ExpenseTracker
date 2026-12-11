import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  Account,
  Category,
  Money,
  PaymentMode,
  Transaction,
  Workspace,
} from "@expense/domain";
import {
  SqliteExpenseRepository,
  type ExpenseRepository,
  type SqliteDatabase,
  type SqliteRow,
  type SqliteRunResult,
  type SqliteValue,
} from "@expense/database";
import { exportCsv } from "@expense/import-export";
import {
  buildExpenseEntry,
  buildIncomeEntry,
  type JournalBatch,
  type LedgerBuildContext,
} from "@expense/ledger";
import {
  generateAccountReport,
  generateCashFlowReport,
  generateCategoryReport,
  generateExpenseReport,
  generateMonthlyComparison,
  generateNetWorthReport,
  type ExecutableReportEnvelope,
  type ReportKind,
  type ReportingInput,
} from "@expense/reporting";
import type { SyncAdapter } from "@expense/sync-contracts";
import { currencyScale } from "@expense/validation";
import * as Crypto from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { formatMoney } from "./money";
import { queryTransactions } from "./query";
import { ALL_TRANSACTIONS_QUERY } from "./types";
import type {
  AccountView,
  BudgetView,
  DashboardView,
  EntryOptions,
  FinanceRepository,
  NewTransactionInput,
  ReportView,
  TransactionFilterOptions,
  TransactionView,
  WorkspaceView,
} from "./types";

class ExpoSqliteAdapter implements SqliteDatabase {
  public constructor(private readonly database: SQLiteDatabase) {}

  execAsync(sql: string): Promise<void> {
    return this.database.execAsync(sql);
  }

  async runAsync(sql: string, params: readonly SqliteValue[] = []): Promise<SqliteRunResult> {
    const result = await this.database.runAsync(sql, [...params]);
    return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
  }

  getAllAsync<T extends SqliteRow>(sql: string, params: readonly SqliteValue[] = []): Promise<readonly T[]> {
    return this.database.getAllAsync<T>(sql, [...params]);
  }

  async getFirstAsync<T extends SqliteRow>(sql: string, params: readonly SqliteValue[] = []): Promise<T | null> {
    return this.database.getFirstAsync<T>(sql, [...params]);
  }

  async withTransactionAsync<T>(task: () => Promise<T>): Promise<T> {
    let result: T | undefined;
    await this.database.withTransactionAsync(async () => {
      result = await task();
    });
    return result as T;
  }
}

async function openExpoSqliteDatabase(name = "expense-tracker.sqlite"): Promise<ExpoSqliteAdapter> {
  const module = await import("expo-sqlite");
  return new ExpoSqliteAdapter(await module.openDatabaseAsync(name));
}

const workspaceStorageKey = "@expense/local/active-workspace/v1";
const clientStorageKey = "@expense/local/client-id/v1";

type ReportSummary = Record<string, Money>;

function durable(
  workspaceId: string,
  id: string,
  timestamp: string,
  clientId: string,
  source: string,
  correlationId?: string,
) {
  return {
    id,
    workspaceId,
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 1,
    source,
    ...(correlationId === undefined ? {} : { correlationId }),
    sync: {
      revision: 0,
      originClientId: clientId,
      updatedByClientId: clientId,
      changeId: Crypto.randomUUID(),
      status: "local-only" as const,
      dependsOnChangeIds: [],
    },
  };
}

function workspaceView(workspace: Workspace): WorkspaceView {
  return {
    id: workspace.id,
    name: workspace.name,
    currency: workspace.reportingCurrency,
  };
}

function transactionType(type: Transaction["type"]): TransactionView["type"] {
  switch (type) {
    case "INCOME":
      return "income";
    case "EXPENSE":
      return "expense";
    case "TRANSFER":
      return "transfer";
    case "CARD_REPAYMENT":
      return "repayment";
    case "REFUND":
      return "refund";
    default:
      return "adjustment";
  }
}

function direction(type: Transaction["type"]): TransactionView["direction"] {
  if (type === "INCOME") return "in";
  if (type === "TRANSFER" || type === "ADJUSTMENT") return "neutral";
  return "out";
}

function reportParameters(workspace: Workspace, kind: ReportKind) {
  return {
    workspaceId: workspace.id,
    kind,
    dateRange: { preset: "ALL_TIME" as const },
    reportingCurrency: workspace.reportingCurrency,
  };
}

function highlights(
  report: ExecutableReportEnvelope<ReportSummary>,
): readonly string[] {
  return Object.entries(report.summary).map(
    ([label, amount]) =>
      `${label.replace(/([a-z])([A-Z])/g, "$1 $2")}: ${formatMoney(amount.amountMinor, amount.currency, amount.scale)}`,
  );
}

export const localOnlySyncAdapter: SyncAdapter = {
  id: "local-only",
  available: false,
  async push() {
    throw new Error("Cloud synchronization is not part of the local-only MVP.");
  },
  async pull() {
    throw new Error("Cloud synchronization is not part of the local-only MVP.");
  },
  async snapshot() {
    throw new Error("Cloud synchronization is not part of the local-only MVP.");
  },
};

export class SqliteFinanceRepository implements FinanceRepository {
  private initialization: Promise<void> | undefined;
  private repository: ExpenseRepository | undefined;
  private selectedWorkspaceId = "";
  private clientId = "";

  initialize(): Promise<void> {
    this.initialization ??= this.initializeInternal();
    return this.initialization;
  }

  private async initializeInternal(): Promise<void> {
    const storedClientId = await AsyncStorage.getItem(clientStorageKey);
    this.clientId = storedClientId ?? Crypto.randomUUID();
    if (storedClientId === null) {
      await AsyncStorage.setItem(clientStorageKey, this.clientId);
    }
    this.repository = new SqliteExpenseRepository(
      await openExpoSqliteDatabase(),
      {
        id: () => Crypto.randomUUID(),
        now: () => new Date().toISOString(),
        clientId: this.clientId,
      },
    );
    await this.repository.initialize();
    let workspaces = await this.repository.listWorkspaces();
    if (workspaces.length === 0) {
      const seeded = await this.repository.createWorkspace({
        name: "Personal",
        reportingCurrency: "INR",
        locale: "en-IN",
        timeZone: "UTC",
      });
      workspaces = [seeded.workspace];
    }
    const storedSelection = await AsyncStorage.getItem(workspaceStorageKey);
    this.selectedWorkspaceId =
      workspaces.find((workspace) => workspace.id === storedSelection)?.id ??
      workspaces[0]!.id;
    await AsyncStorage.setItem(workspaceStorageKey, this.selectedWorkspaceId);
  }

  private async expenseRepository(): Promise<ExpenseRepository> {
    await this.initialize();
    if (this.repository === undefined)
      throw new Error("Local database is unavailable.");
    return this.repository;
  }

  async workspaces(): Promise<readonly WorkspaceView[]> {
    return (await (await this.expenseRepository()).listWorkspaces()).map(
      workspaceView,
    );
  }

  async activeWorkspaceId(): Promise<string> {
    await this.initialize();
    return this.selectedWorkspaceId;
  }

  async selectWorkspace(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    if ((await repository.getWorkspace(id)) === null) {
      throw new Error("Workspace could not be found.");
    }
    this.selectedWorkspaceId = id;
    await AsyncStorage.setItem(workspaceStorageKey, id);
  }

  async createWorkspace(name: string): Promise<WorkspaceView> {
    const trimmed = name.trim();
    if (trimmed.length === 0) throw new Error("Workspace name is required.");
    const repository = await this.expenseRepository();
    const seeded = await repository.createWorkspace({
      name: trimmed,
      reportingCurrency: "INR",
      locale: "en-IN",
      timeZone: "UTC",
    });
    await this.selectWorkspace(seeded.workspace.id);
    return workspaceView(seeded.workspace);
  }

  async entryOptions(workspaceId: string): Promise<EntryOptions> {
    const repository = await this.expenseRepository();
    const [accounts, categories, paymentModes] = await Promise.all([
      repository.listAccounts(workspaceId),
      repository.listCategories(workspaceId),
      repository.listPaymentModes(workspaceId),
    ]);
    return {
      accounts: accounts
        .filter(
          (account) =>
            account.classification === "ASSET" ||
            account.classification === "LIABILITY",
        )
        .map(({ id, name }) => ({ id, name })),
      incomeCategories: categories
        .filter((category) => category.type === "INCOME")
        .map(({ id, name }) => ({ id, name })),
      expenseCategories: categories
        .filter((category) => category.type === "EXPENSE")
        .map(({ id, name }) => ({ id, name })),
      paymentModes: paymentModes.map(({ id, name }) => ({ id, name })),
    };
  }

  async transactionFilterOptions(
    workspaceId: string,
  ): Promise<TransactionFilterOptions> {
    const repository = await this.expenseRepository();
    const [accounts, categories] = await Promise.all([
      repository.listAccounts(workspaceId, true),
      repository.listCategories(workspaceId, true),
    ]);
    return {
      accounts: accounts
        .filter(
          (account) =>
            account.classification === "ASSET" ||
            account.classification === "LIABILITY",
        )
        .map(({ id, name }) => ({ id, name })),
      categories: categories.map(({ id, name }) => ({ id, name })),
    };
  }

  private async persistedTransactions(workspaceId: string): Promise<{
    transactions: readonly Transaction[];
    accounts: readonly Account[];
    entries: Awaited<ReturnType<ExpenseRepository["getJournalEntries"]>>;
    categories: readonly Category[];
    paymentModes: readonly PaymentMode[];
  }> {
    const repository = await this.expenseRepository();
    const [entries, accounts, categories, paymentModes] = await Promise.all([
      repository.getJournalEntries(workspaceId),
      repository.listAccounts(workspaceId, true),
      repository.listCategories(workspaceId, true),
      repository.listPaymentModes(workspaceId, true),
    ]);
    const transactions = await repository.listTransactions(workspaceId);
    return { transactions, accounts, entries, categories, paymentModes };
  }

  private transactionView(
    transaction: Transaction,
    accounts: readonly Account[],
    entries: Awaited<ReturnType<ExpenseRepository["getJournalEntries"]>>,
    categories: readonly Category[],
    paymentModes: readonly PaymentMode[],
  ): TransactionView {
    const account = accounts.find((item) => item.id === transaction.accountId);
    const categoryIds = new Set(
      transaction.splits.map((split) => split.categoryId),
    );
    const accountIds = new Set<string>();
    if (transaction.accountId !== undefined) accountIds.add(transaction.accountId);
    if (transaction.destinationAccountId !== undefined)
      accountIds.add(transaction.destinationAccountId);
    for (const entry of entries) {
      if (entry.transactionId !== transaction.id) continue;
      for (const posting of entry.postings) accountIds.add(posting.accountId);
    }
    const categoryNames = categories
      .filter((category) => categoryIds.has(category.id))
      .map((category) => category.name);
    const paymentMode = paymentModes.find(
      (item) => item.id === transaction.paymentModeId,
    );
    return {
      id: transaction.id,
      workspaceId: transaction.workspaceId,
      date: transaction.financialDate,
      merchant: transaction.description,
      note: transaction.notes ?? "",
      category: categoryNames.join(" + ") || "Uncategorised",
      categoryIds: [...categoryIds],
      account: account?.name ?? "Unknown account",
      accountIds: [...accountIds],
      paymentMode: paymentMode?.name ?? "Not set",
      type: transactionType(transaction.type),
      amountLabel: formatMoney(
        transaction.amount.amountMinor,
        transaction.amount.currency,
        transaction.amount.scale,
      ),
      direction: direction(transaction.type),
      status: "posted",
    };
  }

  async transactions(
    workspaceId: string,
    query: Parameters<FinanceRepository["transactions"]>[1],
  ): Promise<readonly TransactionView[]> {
    const data = await this.persistedTransactions(workspaceId);
    return queryTransactions(
      data.transactions.map((transaction) =>
        this.transactionView(
          transaction,
          data.accounts,
          data.entries,
          data.categories,
          data.paymentModes,
        ),
      ),
      workspaceId,
      query,
    );
  }

  async transaction(
    workspaceId: string,
    id: string,
  ): Promise<TransactionView | null> {
    const repository = await this.expenseRepository();
    const transaction = await repository.getTransaction(id);
    if (transaction === null || transaction.workspaceId !== workspaceId)
      return null;
    const [accounts, entries, categories, paymentModes] = await Promise.all([
      repository.listAccounts(workspaceId, true),
      repository.getJournalEntries(workspaceId),
      repository.listCategories(workspaceId, true),
      repository.listPaymentModes(workspaceId, true),
    ]);
    return this.transactionView(
      transaction,
      accounts,
      entries,
      categories,
      paymentModes,
    );
  }

  async addTransaction(input: NewTransactionInput): Promise<TransactionView> {
    const repository = await this.expenseRepository();
    const [workspace, accounts, categories, paymentModes] = await Promise.all([
      repository.getWorkspace(input.workspaceId),
      repository.listAccounts(input.workspaceId, true),
      repository.listCategories(input.workspaceId, true),
      repository.listPaymentModes(input.workspaceId, true),
    ]);
    if (workspace === null) throw new Error("Workspace could not be found.");
    const payingAccount = accounts.find(
      (account) => account.id === input.accountId,
    );
    const category = categories.find((item) => item.id === input.categoryId);
    if (payingAccount === undefined)
      throw new Error("Choose an available account.");
    if (category === undefined)
      throw new Error("Choose an available category.");
    if (!paymentModes.some((item) => item.id === input.paymentModeId)) {
      throw new Error("Choose an available payment mode.");
    }
    const timestamp = new Date().toISOString();
    const transactionId = Crypto.randomUUID();
    const batchId = Crypto.randomUUID();
    const amount: Money = {
      amountMinor: input.amountMinor,
      currency: input.currency,
      scale: input.scale,
    };
    const context: LedgerBuildContext = {
      workspaceId: input.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: input.date,
      postedAt: timestamp,
      clientId: this.clientId,
      source: "mobile-fast-entry",
      correlationId: transactionId,
      id: () => Crypto.randomUUID(),
    };
    const memo = input.merchant.trim();
    if (memo.length === 0) throw new Error("Description is required.");
    if (
      input.amountMinor <= 0 ||
      !Number.isSafeInteger(input.amountMinor) ||
      input.currency !== workspace.reportingCurrency ||
      input.scale !== currencyScale(input.currency)
    ) {
      throw new Error("Enter a valid amount in the workspace currency.");
    }
    const entry =
      input.type === "income"
        ? buildIncomeEntry(context, accounts, {
            transactionId,
            memo,
            receivingAccountId: input.accountId,
            incomeAccountId: category.id,
            amount,
            rates: {},
          })
        : buildExpenseEntry(context, accounts, {
            transactionId,
            memo,
            payingAccountId: input.accountId,
            allocations: [{ categoryAccountId: category.id, amount, memo }],
            rates: {},
          });
    const split = {
      ...durable(
        input.workspaceId,
        Crypto.randomUUID(),
        timestamp,
        this.clientId,
        "mobile-fast-entry",
        transactionId,
      ),
      categoryId: category.id,
      categoryType: category.type,
      amount,
      ...(input.note.trim() ? { note: input.note.trim() } : {}),
    };
    const transaction: Transaction = {
      ...durable(
        input.workspaceId,
        transactionId,
        timestamp,
        this.clientId,
        "mobile-fast-entry",
        batchId,
      ),
      type: input.type === "income" ? "INCOME" : "EXPENSE",
      financialDate: input.date,
      description: memo,
      ...(input.note.trim() ? { notes: input.note.trim() } : {}),
      amount,
      paymentModeId: input.paymentModeId,
      accountId: input.accountId,
      splits: [split],
      journalEntryIds: [entry.id],
      idempotencyKey: `fast-entry:${transactionId}`,
    };
    const batch: JournalBatch = {
      ...durable(
        input.workspaceId,
        batchId,
        timestamp,
        this.clientId,
        "mobile-fast-entry",
        transactionId,
      ),
      transactionId,
      entries: [entry],
      idempotencyKey: transaction.idempotencyKey,
    };
    await repository.postJournalBatch(batch, transaction);
    return this.transactionView(
      transaction,
      accounts,
      [entry],
      categories,
      paymentModes,
    );
  }

  private async reportInput(workspaceId: string): Promise<{
    workspace: Workspace;
    input: ReportingInput;
  }> {
    const repository = await this.expenseRepository();
    const [workspace, persisted] = await Promise.all([
      repository.getWorkspace(workspaceId),
      this.persistedTransactions(workspaceId),
    ]);
    if (workspace === null) throw new Error("Workspace could not be found.");
    const now = new Date();
    return {
      workspace,
      input: {
        entries: persisted.entries,
        accounts: persisted.accounts,
        transactions: persisted.transactions,
        asOf: now.toISOString().slice(0, 10),
        generatedAt: now.toISOString(),
      },
    };
  }

  async dashboard(workspaceId: string): Promise<DashboardView> {
    const { workspace, input } = await this.reportInput(workspaceId);
    const cashFlow = generateCashFlowReport(
      reportParameters(workspace, "CASH_FLOW"),
      input,
    );
    const netWorth = generateNetWorthReport(
      reportParameters(workspace, "NET_WORTH"),
      input,
    );
    const categories = generateExpenseReport(
      reportParameters(workspace, "EXPENSES"),
      input,
    );
    const cardAccountIds = input.accounts
      .filter(
        (account) =>
          account.workspaceId === workspaceId && account.type === "CREDIT_CARD",
      )
      .map((account) => account.id);
    const cards = generateAccountReport(
      {
        ...reportParameters(workspace, "ACCOUNT_BALANCE"),
        accountIds: cardAccountIds,
      },
      input,
    );
    const monthly = generateMonthlyComparison(
      reportParameters(workspace, "MONTHLY_COMPARISON"),
      input,
    );
    const recent = (
      await this.transactions(workspaceId, {
        ...ALL_TRANSACTIONS_QUERY,
        sort: "newest",
      })
    ).slice(0, 5);
    const zero = formatMoney(
      0,
      workspace.reportingCurrency,
      currencyScale(workspace.reportingCurrency),
    );
    return {
      incomeLabel: formatMoney(
        cashFlow.summary.income?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      expensesLabel: formatMoney(
        cashFlow.summary.expenses?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      netCashFlowLabel: formatMoney(
        cashFlow.summary.netCashFlow?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      netWorthLabel: formatMoney(
        netWorth.summary.netWorth?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      assetLabel: formatMoney(
        netWorth.summary.assets?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      liabilityLabel: formatMoney(
        netWorth.summary.liabilities?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      cardOutstandingLabel: formatMoney(
        cards.summary.total?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
      ),
      remainingBudgetLabel: zero,
      categorySpending: categories.rows.map((row) => ({
        name: row.label,
        amountLabel: formatMoney(
          row.amount.converted.amountMinor,
          row.amount.converted.currency,
          row.amount.converted.scale,
        ),
      })),
      trend: monthly.rows.map((row) => ({
        month: row.label,
        incomeLabel: "Net",
        expenseLabel: formatMoney(
          row.amount.converted.amountMinor,
          row.amount.converted.currency,
          row.amount.converted.scale,
        ),
        netMinor: row.amount.converted.amountMinor,
      })),
      recentTransactions: recent,
    };
  }

  async accounts(workspaceId: string): Promise<readonly AccountView[]> {
    const repository = await this.expenseRepository();
    const accounts = await repository.listAccounts(workspaceId);
    const asOf = new Date().toISOString().slice(0, 10);
    return Promise.all(
      accounts
        .filter(
          (account) =>
            account.classification === "ASSET" ||
            account.classification === "LIABILITY",
        )
        .map(async (account): Promise<AccountView> => {
          const balance = await repository.getAccountBalance(account.id, asOf);
          return {
            id: account.id,
            name: account.name,
            type: account.type.toLowerCase().replaceAll("_", " "),
            classification:
              account.classification === "ASSET" ? "asset" : "liability",
            balanceLabel: formatMoney(
              balance.amountMinor,
              balance.currency,
              currencyScale(balance.currency),
            ),
            availableCreditLabel: null,
            archived: account.active === false,
          };
        }),
    );
  }

  async budgets(): Promise<readonly BudgetView[]> {
    return [];
  }

  async reports(workspaceId: string): Promise<readonly ReportView[]> {
    const { workspace, input } = await this.reportInput(workspaceId);
    const reports = [
      {
        id: "cash-flow",
        name: "Cash flow",
        description: "Ledger-derived income, expenses, and net cash flow.",
        report: generateCashFlowReport(
          reportParameters(workspace, "CASH_FLOW"),
          input,
        ),
      },
      {
        id: "categories",
        name: "Categories",
        description: "Income and expense allocation by category.",
        report: generateCategoryReport(
          reportParameters(workspace, "CATEGORY"),
          input,
        ),
      },
      {
        id: "accounts",
        name: "Account balances",
        description: "Balances calculated from immutable posted activity.",
        report: generateAccountReport(
          reportParameters(workspace, "ACCOUNT_BALANCE"),
          input,
        ),
      },
      {
        id: "net-worth",
        name: "Net worth",
        description: "Ledger-derived assets less liabilities.",
        report: generateNetWorthReport(
          reportParameters(workspace, "NET_WORTH"),
          input,
        ),
      },
    ];
    return reports.map(({ id, name, description, report }) => ({
      id,
      name,
      description,
      status: report.empty
        ? ("requires-data" as const)
        : ("available" as const),
      highlights: highlights(report),
    }));
  }

  async exportTransactionsCsv(workspaceId: string): Promise<string> {
    const rows = await this.transactions(workspaceId, {
      ...ALL_TRANSACTIONS_QUERY,
      sort: "oldest",
    });
    return exportCsv(
      [
        "financial_date",
        "description",
        "type",
        "category",
        "account",
        "payment_mode",
        "amount",
        "notes",
      ],
      rows.map((row) => [
        row.date,
        row.merchant,
        row.type,
        row.category,
        row.account,
        row.paymentMode,
        row.amountLabel,
        row.note,
      ]),
    );
  }
}
