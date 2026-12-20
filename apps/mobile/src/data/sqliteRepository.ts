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
  type ImportCommitRequest,
  type ImportCommitResult,
  type ImportCommitRow,
} from "@expense/database";
import {
  createImportCommitRequest,
  exportCsv,
  validateCsvImport,
  type CsvImportConfiguration,
  type CsvParseResult,
  type ImportAuditContext,
  type ImportDuplicateDecision,
  type ImportValidationSummary,
  type ValidatedImportRow,
} from "@expense/import-export";
import {
  activeOpeningBalanceEntries,
  buildCorrectionBatch,
  buildCreditCardPurchase,
  buildCreditCardRepayment,
  buildExpenseEntry,
  buildIncomeEntry,
  buildOpeningBalanceEntry,
  buildTransferBatch,
  calculateAccountBalance,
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
import {
  assertCategory,
  assertFinancialDate,
  currencyScale,
  parseExactExchangeRate,
} from "@expense/validation";
import * as Crypto from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { formatMoney } from "./money";
import { validateAccountDetails } from "./accounts";
import { queryTransactions } from "./query";
import { ALL_TRANSACTIONS_QUERY } from "./types";
import type {
  AccountView,
  AccountActivityView,
  BudgetView,
  CategoryView,
  DashboardView,
  EntryOptions,
  FinanceRepository,
  NewAccountInput,
  NewCategoryInput,
  NewPaymentModeInput,
  NewTransactionInput,
  PaymentModeView,
  ReportView,
  SetOpeningBalanceInput,
  TransactionFilterOptions,
  TransactionView,
  UpdateAccountInput,
  UpdateCategoryInput,
  UpdatePaymentModeInput,
  WorkspaceView,
} from "./types";

function stableUuid(key: string): string {
  let hashA = 0x811c9dc5;
  let hashB = 0x9e3779b9;
  for (let index = 0; index < key.length; index += 1) {
    const code = key.charCodeAt(index);
    hashA = Math.imul(hashA ^ code, 0x01000193) >>> 0;
    hashB = Math.imul(hashB ^ code, 0x85ebca6b) >>> 0;
  }
  const hex = (value: number) => value.toString(16).padStart(8, "0");
  return `${hex(hashA).slice(0, 8)}-${hex(hashB).slice(0, 4)}-4${hex(hashA ^ hashB).slice(1, 4)}-8${hex(hashA + hashB).slice(1, 4)}-${hex(hashA).padEnd(12, "0").slice(0, 12)}`;
}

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
  if (type === "TRANSFER" || type === "ADJUSTMENT" || type === "CARD_REPAYMENT") return "neutral";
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

function validAccountDetails(
  input: Pick<
    NewAccountInput,
    "name" | "type" | "classification" | "currency"
  >,
) {
  const result = validateAccountDetails(input);
  if (!result.valid) {
    throw new Error(
      Object.values(result.errors).find((message) => message !== undefined) ??
        "Account details are invalid.",
    );
  }
  return result.value;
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
    const accountOptions = await Promise.all(
      accounts
        .filter(
          (account) =>
            account.classification === "ASSET" ||
            account.classification === "LIABILITY",
        )
        .map(async ({ id, name, currency, scale, classification, type }) => {
          if (classification !== "LIABILITY" || type !== "CREDIT_CARD") {
            return {
              id,
              name,
              currency,
              scale,
              classification,
              accountType: type as "CASH" | "SAVINGS" | "CURRENT" | "DIGITAL_WALLET" | "CREDIT_CARD" | "CUSTOM",
            };
          }
          const balance = await repository.getAccountBalance(id, new Date().toISOString().slice(0, 10));
          return {
            id,
            name,
            currency,
            scale,
            classification,
            accountType: type,
            outstandingMinor: balance.amountMinor,
            outstandingLabel: formatMoney(
              balance.amountMinor,
              balance.currency,
              currencyScale(balance.currency),
            ),
          };
        }),
    );
    return {
      accounts: accountOptions,
      incomeCategories: categories
        .filter((category) => category.type === "INCOME")
        .map(({ id, name }) => ({ id, name })),
      expenseCategories: categories
        .filter((category) => category.type === "EXPENSE")
        .map(({ id, name }) => ({ id, name })),
      paymentModes: paymentModes
        .filter((mode) => mode.active && mode.archivedAt === undefined)
        .map(({ id, name, active }) => ({ id, name, active })),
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
    const destinationAccount = accounts.find(
      (item) => item.id === transaction.destinationAccountId,
    );
    let destinationAmountLabel: string | undefined;
    let feeAmountLabel: string | undefined;
    if (transaction.type === "TRANSFER") {
      for (const entry of entries) {
        if (entry.transactionId !== transaction.id) continue;
        if (entry.kind === "TRANSFER") {
          const destinationPosting = entry.postings.find(
            (posting) =>
              posting.accountId === transaction.destinationAccountId &&
              posting.side === "DEBIT",
          );
          if (destinationPosting) {
            destinationAmountLabel = formatMoney(
              destinationPosting.accountAmount.amountMinor,
              destinationPosting.accountAmount.currency,
              destinationPosting.accountAmount.scale,
            );
          }
        }
        if (entry.kind === "TRANSFER_FEE") {
          const feePosting = entry.postings.find(
            (posting) => posting.side === "DEBIT",
          );
          if (feePosting) {
            feeAmountLabel = formatMoney(
              feePosting.accountAmount.amountMinor,
              feePosting.accountAmount.currency,
              feePosting.accountAmount.scale,
            );
          }
        }
      }
    }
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
      ...(destinationAccount ? { destinationAccount: destinationAccount.name } : {}),
      ...(destinationAmountLabel ? { destinationAmountLabel } : {}),
      ...(feeAmountLabel ? { feeAmountLabel } : {}),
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
    const timestamp = new Date().toISOString();

    if (input.type === "transfer") {
      const source = accounts.find((account) => account.id === input.sourceAccountId);
      const destination = accounts.find((account) => account.id === input.destinationAccountId);
      if (source === undefined || destination === undefined)
        throw new Error("Choose available source and destination accounts.");
      if (source.id === destination.id)
        throw new Error("Source and destination accounts must be different.");
      if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0)
        throw new Error("Enter a valid positive source amount.");
      if (
        input.currency !== source.currency ||
        input.scale !== source.scale ||
        input.scale !== currencyScale(source.currency)
      )
        throw new Error("Source amount currency and scale must match the source account.");

      const destinationAmountMinor =
        input.destinationAmountMinor === undefined
          ? (source.currency === destination.currency ? input.amountMinor : undefined)
          : input.destinationAmountMinor;
      if (
        destinationAmountMinor === undefined ||
        !Number.isSafeInteger(destinationAmountMinor) ||
        destinationAmountMinor <= 0
      )
        throw new Error("Enter a valid positive destination amount.");

      let transferRate;
      if (source.currency === destination.currency) {
        if (destinationAmountMinor !== input.amountMinor)
          throw new Error("Source and destination amounts must match for a same-currency transfer.");
      } else {
        if (!input.transferRate)
          throw new Error("An explicit exchange rate is required for cross-currency transfers.");
        transferRate = parseExactExchangeRate(input.transferRate);
      }
      const memo = input.merchant.trim();
      if (memo.length === 0) throw new Error("Description is required.");

      const idempotencyKey =
        input.idempotencyKey?.trim() ||
        `transfer:${input.workspaceId}:${source.id}:${destination.id}:${input.amountMinor}:${destinationAmountMinor}:${input.date}:${memo}:${input.transferRate ?? "1"}:${input.feeAmountMinor ?? "0"}:${input.feePayingAccountId ?? ""}:${input.feeExpenseAccountId ?? ""}`;
      const transferIdentity = stableUuid(idempotencyKey);
      const transactionId = transferIdentity;
      const batchId = stableUuid(`${idempotencyKey}:batch`);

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
      const sourceAmount: Money = {
        amountMinor: input.amountMinor,
        currency: source.currency,
        scale: source.scale,
      };
      const destinationAmount: Money = {
        amountMinor: destinationAmountMinor,
        currency: destination.currency,
        scale: destination.scale,
      };
      const fee =
        input.feeAmountMinor === undefined
          ? undefined
          : (() => {
              if (!Number.isSafeInteger(input.feeAmountMinor) || input.feeAmountMinor <= 0)
                throw new Error("Enter a valid positive transfer fee.");
              const feePaying = accounts.find((account) => account.id === input.feePayingAccountId);
              const feeExpense = categories.find((category) => category.id === input.feeExpenseAccountId);
              if (feePaying === undefined || feePaying.id !== source.id)
                throw new Error("The fee must be paid by the source account.");
              if (feeExpense === undefined || feeExpense.type !== "EXPENSE")
                throw new Error("Choose an available expense category for the transfer fee.");
              return {
                payingAccountId: feePaying.id,
                expenseAccountId: feeExpense.id,
                amount: {
                  amountMinor: input.feeAmountMinor,
                  currency: feePaying.currency,
                  scale: feePaying.scale,
                },
                rates:
                  feePaying.currency === workspace.reportingCurrency
                    ? { toReporting: { value: "1" } }
                    : input.sourceReportingRate
                      ? { toReporting: parseExactExchangeRate(input.sourceReportingRate) }
                      : {},
              };
            })();

      const batch = buildTransferBatch(context, accounts, {
        transactionId,
        memo,
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        sourceAmount,
        destinationAmount,
        transferRate:
          transferRate ??
          (source.currency === destination.currency ? { value: "1" } : parseExactExchangeRate("1")),
        ...(input.sourceReportingRate
          ? { sourceReportingRate: parseExactExchangeRate(input.sourceReportingRate) }
          : {}),
        ...(input.destinationReportingRate
          ? { destinationReportingRate: parseExactExchangeRate(input.destinationReportingRate) }
          : {}),
        ...(input.fxLossAccountId ? { fxLossAccountId: input.fxLossAccountId } : {}),
        ...(input.fxGainAccountId ? { fxGainAccountId: input.fxGainAccountId } : {}),
        ...(fee ? { fee } : {}),
      });
      const transaction: Transaction = {
        ...durable(
          input.workspaceId,
          transactionId,
          timestamp,
          this.clientId,
          "mobile-fast-entry",
          batchId,
        ),
        type: "TRANSFER",
        financialDate: input.date,
        description: memo,
        ...(input.note.trim() ? { notes: input.note.trim() } : {}),
        amount: sourceAmount,
        accountId: source.id,
        destinationAccountId: destination.id,
        splits: [],
        journalEntryIds: batch.entries.map((entry) => entry.id),
        idempotencyKey,
      };
      await repository.postJournalBatch(batch, transaction);
      return this.transactionView(
        transaction,
        accounts,
        [...batch.entries],
        categories,
        paymentModes,
      );
    }

    if (input.type === "card-purchase" || input.type === "card-repayment") {
      if (
        input.amountMinor <= 0 ||
        !Number.isSafeInteger(input.amountMinor) ||
        input.currency !== workspace.reportingCurrency ||
        input.scale !== currencyScale(input.currency)
      ) {
        throw new Error("Enter a valid positive amount in the workspace currency.");
      }
      const memo = input.merchant.trim();
      if (memo.length === 0) throw new Error("Description is required.");

      const card = accounts.find(
        (account) =>
          account.id === (input.cardLiabilityAccountId ?? input.accountId) &&
          account.classification === "LIABILITY" &&
          account.type === "CREDIT_CARD" &&
          account.currency === input.currency &&
          account.archivedAt === undefined &&
          account.active,
      );
      if (card === undefined) {
        throw new Error("Choose an available credit-card liability.");
      }

      const idempotencyKey =
        input.idempotencyKey?.trim() ||
        `card-${input.type}:${input.workspaceId}:${card.id}:${input.accountId}:${input.date}:${input.amountMinor}:${input.currency}:${JSON.stringify((input.splits ?? []).map((split) => [split.categoryId, split.amountMinor]))}:${memo}`;
      const transactionId = stableUuid(idempotencyKey);
      const batchId = stableUuid(`${idempotencyKey}:batch`);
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

      if (input.type === "card-purchase") {
        if (input.splits === undefined || input.splits.length === 0) {
          throw new Error("Choose an expense category for the card purchase.");
        }
        let total = 0n;
        const allocations = input.splits.map((split) => {
          if (!Number.isSafeInteger(split.amountMinor) || split.amountMinor <= 0) {
            throw new Error("Each category allocation must be a positive exact-minor amount.");
          }
          const category = categories.find((item) => item.id === split.categoryId);
          if (category === undefined || category.type !== "EXPENSE") {
            throw new Error("Choose an available expense category.");
          }
          total += BigInt(split.amountMinor);
          return {
            categoryAccountId: category.id,
            amount: {
              amountMinor: split.amountMinor,
              currency: input.currency,
              scale: input.scale,
            },
            ...(split.note?.trim() ? { memo: split.note.trim() } : {}),
          };
        });
        if (total !== BigInt(input.amountMinor)) {
          throw new Error("Category allocations must equal the transaction amount.");
        }

        const entry = buildCreditCardPurchase(context, accounts, {
          transactionId,
          memo,
          cardLiabilityAccountId: card.id,
          expenseAllocations: allocations,
          rates: {},
        });
        const transaction: Transaction = {
          ...durable(input.workspaceId, transactionId, timestamp, this.clientId, "mobile-fast-entry", batchId),
          type: "EXPENSE",
          financialDate: input.date,
          description: memo,
          ...(input.note.trim() ? { notes: input.note.trim() } : {}),
          amount: { amountMinor: input.amountMinor, currency: input.currency, scale: input.scale },
          accountId: card.id,
          splits: input.splits.map((split, index) => ({
            ...durable(
              input.workspaceId,
              stableUuid(`${idempotencyKey}:split:${index}:${split.categoryId}`),
              timestamp,
              this.clientId,
              "mobile-fast-entry",
              transactionId,
            ),
            categoryId: split.categoryId,
            categoryType: "EXPENSE",
            amount: { amountMinor: split.amountMinor, currency: input.currency, scale: input.scale },
            ...(split.note?.trim() ? { note: split.note.trim() } : {}),
          })),
          journalEntryIds: [entry.id],
          idempotencyKey,
        };
        const batch: JournalBatch = {
          ...durable(input.workspaceId, batchId, timestamp, this.clientId, "mobile-fast-entry", transactionId),
          transactionId,
          entries: [entry],
          idempotencyKey,
        };
        await repository.postJournalBatch(batch, transaction);
        return this.transactionView(transaction, accounts, [entry], categories, paymentModes);
      }

      const paying = accounts.find(
        (account) =>
          account.id === input.accountId &&
          account.classification === "ASSET" &&
          account.currency === input.currency &&
          account.archivedAt === undefined &&
          account.active,
      );
      if (paying === undefined) {
        throw new Error("Choose an available asset account to fund the repayment.");
      }
      const outstanding = await repository.getAccountBalance(card.id, input.date);
      if (outstanding.amountMinor < 0) {
        throw new Error("This card has no positive outstanding liability.");
      }
      if (input.amountMinor > outstanding.amountMinor) {
        throw new Error("Card repayment exceeds the ledger-derived outstanding balance.");
      }
      const entry = buildCreditCardRepayment(context, accounts, {
        transactionId,
        memo,
        cardLiabilityAccountId: card.id,
        payingAccountId: paying.id,
        amount: { amountMinor: input.amountMinor, currency: input.currency, scale: input.scale },
        rates: {},
        outstandingMinor: outstanding.amountMinor,
        allowOverpayment: false,
      });
      const transaction: Transaction = {
        ...durable(input.workspaceId, transactionId, timestamp, this.clientId, "mobile-fast-entry", batchId),
        type: "CARD_REPAYMENT",
        financialDate: input.date,
        description: memo,
        ...(input.note.trim() ? { notes: input.note.trim() } : {}),
        amount: { amountMinor: input.amountMinor, currency: input.currency, scale: input.scale },
        accountId: paying.id,
        splits: [],
        journalEntryIds: [entry.id],
        idempotencyKey,
      };
      const batch: JournalBatch = {
        ...durable(input.workspaceId, batchId, timestamp, this.clientId, "mobile-fast-entry", transactionId),
        transactionId,
        entries: [entry],
        idempotencyKey,
      };
      await repository.postJournalBatch(batch, transaction);
      return this.transactionView(transaction, accounts, [entry], categories, paymentModes);
    }

    const payingAccount = accounts.find(
      (account) => account.id === input.accountId,
    );
    if (payingAccount === undefined)
      throw new Error("Choose an available account.");
    if (
      !paymentModes.some(
        (item) =>
          item.id === input.paymentModeId &&
          item.active &&
          item.archivedAt === undefined,
      )
    ) {
      throw new Error(
        "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
      );
    }
    const amount: Money = {
      amountMinor: input.amountMinor,
      currency: input.currency,
      scale: input.scale,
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
    const splitInputs = input.splits ?? input.allocations;
    const allocationsInput =
      splitInputs === undefined
        ? [{ categoryId: input.categoryId, amountMinor: input.amountMinor }]
        : [...splitInputs];
    if (allocationsInput.length === 0)
      throw new Error("At least one category allocation is required.");

    let allocationTotal = 0n;
    const allocationDetails = allocationsInput.map((allocation) => {
      if (!Number.isSafeInteger(allocation.amountMinor) || allocation.amountMinor <= 0)
        throw new Error("Each category allocation must be a positive exact-minor amount.");
      const allocatedCategory = categories.find((item) => item.id === allocation.categoryId);
      if (allocatedCategory === undefined)
        throw new Error("Choose an available category.");
      const expectedType = input.type === "income" ? "INCOME" : "EXPENSE";
      if (allocatedCategory.type !== expectedType)
        throw new Error(`All category allocations must be ${expectedType}.`);
      allocationTotal += BigInt(allocation.amountMinor);
      return {
        category: allocatedCategory,
        amountMinor: allocation.amountMinor,
        note: allocation.note,
      };
    });
    if (allocationTotal !== BigInt(input.amountMinor))
      throw new Error("Category allocations must equal the transaction amount.");

    const idempotencyKey =
      input.idempotencyKey?.trim() ||
      `fast-entry:${input.workspaceId}:${input.type}:${input.accountId}:${input.date}:${input.amountMinor}:${input.currency}:${JSON.stringify(allocationsInput.map((allocation) => [allocation.categoryId, allocation.amountMinor]))}:${input.paymentModeId}:${memo}`;
    const transactionId = stableUuid(idempotencyKey);
    const batchId = stableUuid(`${idempotencyKey}:batch`);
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
    const entry =
      input.type === "income"
        ? buildIncomeEntry(context, accounts, {
            transactionId,
            memo,
            receivingAccountId: input.accountId,
            amount,
            allocations: allocationDetails.map((allocation) => ({
              categoryAccountId: allocation.category.id,
              amount: {
                amountMinor: allocation.amountMinor,
                currency: input.currency,
                scale: input.scale,
              },
              ...(allocation.note?.trim() ? { memo: allocation.note.trim() } : {}),
            })),
            rates: {},
          })
        : buildExpenseEntry(context, accounts, {
            transactionId,
            memo,
            payingAccountId: input.accountId,
            amount,
            allocations: allocationDetails.map((allocation) => ({
              categoryAccountId: allocation.category.id,
              amount: {
                amountMinor: allocation.amountMinor,
                currency: input.currency,
                scale: input.scale,
              },
              ...(allocation.note?.trim() ? { memo: allocation.note.trim() } : {}),
            })),
            rates: {},
          });
    const splits = allocationDetails.map((allocation, index) => ({
      ...durable(
        input.workspaceId,
        stableUuid(`${idempotencyKey}:split:${index}:${allocation.category.id}`),
        timestamp,
        this.clientId,
        "mobile-fast-entry",
        transactionId,
      ),
      categoryId: allocation.category.id,
      categoryType: allocation.category.type,
      amount: {
        amountMinor: allocation.amountMinor,
        currency: input.currency,
        scale: input.scale,
      },
      ...(allocation.note?.trim()
        ? { note: allocation.note.trim() }
        : input.note.trim()
          ? { note: input.note.trim() }
          : {}),
    }));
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
      splits,
      journalEntryIds: [entry.id],
      idempotencyKey,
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
    const [accounts, cards] = await Promise.all([
      repository.listAccounts(workspaceId),
      repository.listCreditCards(workspaceId),
    ]);
    const cardByAccountId = new Map(
      cards.map((card) => [card.linkedLiabilityAccountId, card]),
    );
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
          const card = cardByAccountId.get(account.id);
          const availableMinor =
            card === undefined
              ? null
              : Math.max(
                  0,
                  card.creditLimit.amountMinor -
                    Math.max(0, balance.amountMinor),
                );
          return {
            id: account.id,
            name: account.name,
            type: account.type,
            classification: account.classification,
            currency: account.currency,
            balanceLabel: formatMoney(
              balance.amountMinor,
              balance.currency,
              currencyScale(balance.currency),
            ),
            availableCreditLabel:
              card === undefined || availableMinor === null
                ? null
                : `Available credit: ${formatMoney(
                    availableMinor,
                    card.currency,
                    currencyScale(card.currency),
                  )}`,
            archived: account.active === false,
          };
        }),
    );
  }

  async accountActivity(accountId: string): Promise<readonly AccountActivityView[]> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(accountId);
    if (account === null) throw new Error("This account is no longer available.");
    const entries = await repository.getJournalEntries(account.workspaceId);
    return entries
      .flatMap((entry) => {
        if (!entry.postings.some((posting) => posting.accountId === account.id)) {
          return [];
        }
        const balance = calculateAccountBalance(
          account,
          [entry],
          entry.financialDate,
        );
        const relationLabel =
          entry.reversesJournalEntryId !== undefined
            ? `Reverses entry ${entry.reversesJournalEntryId}`
            : entry.correctsJournalEntryId !== undefined
              ? `Corrects entry ${entry.correctsJournalEntryId}`
              : null;
        return [{
          entryId: entry.id,
          transactionId: entry.transactionId,
          financialDate: entry.financialDate,
          postedAt: entry.postedAt,
          kind: entry.kind,
          amountLabel: formatMoney(
            balance.amountMinor,
            balance.currency,
            account.scale,
          ),
          memo:
            entry.postings.find((posting) => posting.accountId === account.id)
              ?.memo ?? "",
          relationLabel,
        }];
      })
      .sort((left, right) =>
        right.financialDate.localeCompare(left.financialDate) ||
        right.postedAt.localeCompare(left.postedAt),
      );
  }

  async setOpeningBalance(input: SetOpeningBalanceInput): Promise<void> {
    assertFinancialDate(input.financialDate, "opening balance date");
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor === 0) {
      throw new Error("Enter a non-zero opening balance in minor currency units.");
    }

    const repository = await this.expenseRepository();
    const account = await repository.getAccount(input.accountId);
    if (account === null || account.active === false) {
      throw new Error("This account is no longer available. Refresh and try again.");
    }
    if (account.classification !== "ASSET" && account.classification !== "LIABILITY") {
      throw new Error("Opening balances are supported only for asset and liability accounts.");
    }

    const workspace = await repository.getWorkspace(account.workspaceId);
    if (workspace === null) throw new Error("The account workspace is unavailable.");
    const allAccounts = await repository.listAccounts(account.workspaceId, true);
    const equityAccounts = allAccounts.filter(
      (item) =>
        item.classification === "EQUITY" &&
        item.type === "EQUITY" &&
        item.active !== false,
    );
    if (equityAccounts.length !== 1) {
      throw new Error("A single active opening-equity account is required.");
    }
    const equity = equityAccounts[0]!;
    if (
      account.currency !== equity.currency ||
      account.currency !== workspace.reportingCurrency
    ) {
      throw new Error(
        "Opening balances currently require the account, opening-equity, and workspace currencies to match.",
      );
    }

    const entries = await repository.getJournalEntries(account.workspaceId);
    const currentEntries = activeOpeningBalanceEntries(entries, account.id);
    if (currentEntries.length > 1) {
      throw new Error(
        "More than one opening balance is active. Review account history before correcting it.",
      );
    }

    const timestamp = new Date().toISOString();
    const current = currentEntries[0];
    const transactionId = current?.transactionId ?? Crypto.randomUUID();
    const source = "mobile-opening-balance";
    const context: LedgerBuildContext = {
      workspaceId: account.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: input.financialDate,
      postedAt: timestamp,
      clientId: this.clientId,
      source,
      correlationId: current?.correlationId ?? transactionId,
      id: () => Crypto.randomUUID(),
    };
    const replacement = buildOpeningBalanceEntry(context, allAccounts, {
      transactionId,
      memo: "Opening balance",
      accountId: account.id,
      openingEquityAccountId: equity.id,
      amount: {
        amountMinor: input.amountMinor,
        currency: account.currency,
        scale: account.scale,
      },
      rates: {},
    });

    let batch: JournalBatch;
    if (current !== undefined) {
      batch = buildCorrectionBatch(context, allAccounts, current, replacement);
    } else {
      const batchId = Crypto.randomUUID();
      batch = {
        ...durable(
          account.workspaceId,
          batchId,
          timestamp,
          this.clientId,
          source,
          transactionId,
        ),
        transactionId,
        entries: [replacement],
        idempotencyKey: `opening-balance:${account.id}:${replacement.id}`,
      };
    }
    await repository.postJournalBatch(batch);
  }

  async createAccount(input: NewAccountInput): Promise<void> {
    const details = validAccountDetails(input);
    const repository = await this.expenseRepository();
    const timestamp = new Date().toISOString();
    const account: Account = {
      ...durable(
        input.workspaceId,
        Crypto.randomUUID(),
        timestamp,
        this.clientId,
        "mobile-account-management",
      ),
      name: details.name,
      type: details.type,
      classification: details.classification,
      currency: details.currency,
      scale: details.scale,
      active: true,
    };
    await repository.createAccount(account);
  }

  async updateAccount(input: UpdateAccountInput): Promise<void> {
    const details = validAccountDetails(input);
    const repository = await this.expenseRepository();
    const current = await repository.getAccount(input.id);
    if (current === null || current.active === false) {
      throw new Error("This account is no longer available. Refresh and try again.");
    }
    if (current.currency !== details.currency) {
      throw new Error("Account currency cannot be changed after creation.");
    }
    if (current.classification !== details.classification) {
      throw new Error("Account classification cannot be changed after creation.");
    }

    const timestamp = new Date().toISOString();
    await repository.updateAccount({
      ...current,
      name: details.name,
      type: details.type,
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    });
  }

  async archiveAccount(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveAccount(id, new Date().toISOString());
  }

  async categories(workspaceId: string): Promise<readonly CategoryView[]> {
    const repository = await this.expenseRepository();
    const categories = await repository.listCategories(workspaceId, true);
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      type: category.type,
      ...(category.parentId === undefined
        ? {}
        : { parentId: category.parentId }),
      ...(category.color === undefined ? {} : { color: category.color }),
      ...(category.icon === undefined ? {} : { icon: category.icon }),
      active: category.active,
      archived: category.archivedAt !== undefined,
    }));
  }

  async createCategory(input: NewCategoryInput): Promise<void> {
    const repository = await this.expenseRepository();
    const timestamp = new Date().toISOString();
    const category: Category = {
      ...durable(
        input.workspaceId,
        Crypto.randomUUID(),
        timestamp,
        this.clientId,
        "mobile-category-management",
      ),
      name: input.name.trim(),
      type: input.type,
      ...(input.parentId === undefined || input.parentId === ""
        ? {}
        : { parentId: input.parentId }),
      ...(input.color === undefined ? {} : { color: input.color }),
      ...(input.icon === undefined ? {} : { icon: input.icon }),
      active: input.active,
    };
    assertCategory(category);
    await repository.createCategory(category);
  }

  async updateCategory(input: UpdateCategoryInput): Promise<void> {
    const repository = await this.expenseRepository();
    const current = await repository.getCategory(input.id);
    if (current === null || current.archivedAt !== undefined) {
      throw new Error(
        "This category is no longer available. Refresh and try again.",
      );
    }
    if (current.type !== input.type) {
      throw new Error(
        "Category type cannot be changed after creation, to preserve history.",
      );
    }

    const timestamp = new Date().toISOString();
    const {
      parentId: previousParentId,
      color: previousColor,
      icon: previousIcon,
      ...currentWithoutPresentation
    } = current;
    void previousParentId;
    void previousColor;
    void previousIcon;
    const category: Category = {
      ...currentWithoutPresentation,
      name: input.name.trim(),
      ...(input.parentId === "" ? {} : { parentId: input.parentId }),
      color: input.color,
      icon: input.icon,
      active: input.active,
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    };
    assertCategory(category);
    await repository.updateCategory(category);
  }

  async archiveCategory(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveCategory(id, new Date().toISOString());
  }

  async paymentModes(workspaceId: string): Promise<readonly PaymentModeView[]> {
    const repository = await this.expenseRepository();
    const modes = await repository.listPaymentModes(workspaceId, true);
    return modes.map((mode) => ({
      id: mode.id,
      name: mode.name,
      active: mode.active,
      archived: mode.archivedAt !== undefined,
    }));
  }

  async createPaymentMode(input: NewPaymentModeInput): Promise<void> {
    const name = input.name.trim();
    if (name.length === 0) throw new Error("Payment mode name is required.");
    const repository = await this.expenseRepository();
    const timestamp = new Date().toISOString();
    const existing = await repository.listPaymentModes(input.workspaceId, true);
    const activeModes = existing.filter(
      (mode) => mode.active && mode.archivedAt === undefined,
    );
    if (
      activeModes.some(
        (mode) => mode.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      throw new Error("A payment mode with this name already exists.");
    }
    const mode: PaymentMode = {
      ...durable(
        input.workspaceId,
        Crypto.randomUUID(),
        timestamp,
        this.clientId,
        "mobile-payment-mode-management",
      ),
      name,
      active: input.active,
    };
    await repository.createPaymentMode(mode);
  }

  async updatePaymentMode(input: UpdatePaymentModeInput): Promise<void> {
    const name = input.name.trim();
    if (name.length === 0) throw new Error("Payment mode name is required.");
    const repository = await this.expenseRepository();
    const current = await repository.getPaymentMode(input.id);
    if (current === null || current.archivedAt !== undefined) {
      throw new Error("This payment mode is no longer available. Refresh and try again.");
    }
    const existing = await repository.listPaymentModes(current.workspaceId, true);
    const duplicateName = existing.some(
      (mode) =>
        mode.id !== input.id &&
        mode.active &&
        mode.archivedAt === undefined &&
        mode.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (duplicateName) throw new Error("A payment mode with this name already exists.");
    const timestamp = new Date().toISOString();
    await repository.updatePaymentMode({
      ...current,
      name,
      active: input.active,
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    });
  }

  async archivePaymentMode(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archivePaymentMode(id, new Date().toISOString());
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

  async commitCsvImport(input: {
    readonly csv: CsvParseResult;
    readonly summary: ImportValidationSummary;
    readonly configuration: CsvImportConfiguration;
    readonly context: ImportAuditContext;
    readonly duplicateDecisions: Readonly<Record<string, ImportDuplicateDecision>>;
  }): Promise<ImportCommitResult> {
    const repository = await this.expenseRepository();
    const [workspace, accounts, categories, paymentModes] = await Promise.all([
      repository.getWorkspace(input.context.workspaceId),
      repository.listAccounts(input.context.workspaceId, true),
      repository.listCategories(input.context.workspaceId, true),
      repository.listPaymentModes(input.context.workspaceId, true),
    ]);
    if (workspace === null) throw new Error("Workspace could not be found.");

    const timestamp = new Date().toISOString();
    const buildPreparedRow = (row: ValidatedImportRow) => {
      const account = accounts.find((item) => item.id === row.accountId);
      const category = categories.find((item) => item.id === row.categoryId);
      if (account === undefined || !account.active)
        throw new Error(`Account is unavailable for row ${row.sourceRowNumber}.`);
      if (category === undefined || !category.active)
        throw new Error(`Category is unavailable for row ${row.sourceRowNumber}.`);
      if (row.amount.currency !== account.currency)
        throw new Error(`Row ${row.sourceRowNumber} currency must match the selected account currency.`);
      if (!Number.isSafeInteger(row.amount.amountMinor) || row.amount.amountMinor === 0)
        throw new Error(`Row ${row.sourceRowNumber} has an invalid amount.`);

      const positive = row.amount.amountMinor > 0;
      if (positive && category.type !== "INCOME")
        throw new Error(`Row ${row.sourceRowNumber} has a positive amount but an expense category.`);
      if (!positive && category.type !== "EXPENSE")
        throw new Error(`Row ${row.sourceRowNumber} has a negative amount but an income category.`);

      if (row.paymentModeId !== undefined &&
        !paymentModes.some((item) => item.id === row.paymentModeId && item.active))
        throw new Error(`Payment mode is unavailable for row ${row.sourceRowNumber}.`);

      const transactionId = stableUuid(row.sourceRowId);
      const batchId = stableUuid(`${row.sourceRowId}:batch`);
      const idempotencyKey = `csv-import:${row.sourceRowId}`;
      const amountMinor = Math.abs(row.amount.amountMinor);
      const amount: Money = {
        amountMinor,
        currency: row.amount.currency,
        scale: row.amount.scale,
      };
      const context: LedgerBuildContext = {
        workspaceId: input.context.workspaceId,
        reportingCurrency: workspace.reportingCurrency,
        financialDate: row.financialDate,
        postedAt: timestamp,
        clientId: this.clientId,
        source: "mobile-csv-import",
        correlationId: transactionId,
        id: () => Crypto.randomUUID(),
      };
      const entry = positive
        ? buildIncomeEntry(context, accounts, {
            transactionId,
            memo: row.description,
            receivingAccountId: account.id,
            amount,
            allocations: [{
              categoryAccountId: category.id,
              amount,
            }],
            rates: {},
          })
        : buildExpenseEntry(context, accounts, {
            transactionId,
            memo: row.description,
            payingAccountId: account.id,
            amount,
            allocations: [{
              categoryAccountId: category.id,
              amount,
            }],
            rates: {},
          });
      const transaction: Transaction = {
        ...durable(
          input.context.workspaceId,
          transactionId,
          timestamp,
          this.clientId,
          "mobile-csv-import",
          batchId,
        ),
        type: positive ? "INCOME" : "EXPENSE",
        financialDate: row.financialDate,
        description: row.description,
        amount,
        ...(row.paymentModeId === undefined ? {} : { paymentModeId: row.paymentModeId }),
        accountId: account.id,
        splits: [{
          ...durable(
            input.context.workspaceId,
            stableUuid(`${row.sourceRowId}:split:${category.id}`),
            timestamp,
            this.clientId,
            "mobile-csv-import",
            transactionId,
          ),
          categoryId: category.id,
          categoryType: category.type,
          amount,
        }],
        journalEntryIds: [entry.id],
        idempotencyKey,
      };
      const batch: JournalBatch = {
        ...durable(
          input.context.workspaceId,
          batchId,
          timestamp,
          this.clientId,
          "mobile-csv-import",
          transactionId,
        ),
        transactionId,
        entries: [entry],
        idempotencyKey,
      };
      return { transaction, journalBatch: batch };
    };

    const request = createImportCommitRequest(
      input.summary,
      input.context,
      input.configuration,
    );
    const preparedRows: ImportCommitRow[] = [];

    for (const row of input.summary.validRows) {
      try {
        const prepared = buildPreparedRow(row);
        preparedRows.push({
          sourceRowNumber: row.sourceRowNumber,
          sourceRowId: row.sourceRowId,
          fingerprint: row.duplicateFingerprint,
          duplicateDecision: input.duplicateDecisions["*"] ?? "SKIP",
          transaction: prepared.transaction,
          journalBatch: prepared.journalBatch,
        });
      } catch (cause) {
        preparedRows.push({
          sourceRowNumber: row.sourceRowNumber,
          sourceRowId: row.sourceRowId,
          fingerprint: row.duplicateFingerprint,
          rawValues: {},
          issues: [{
            code: "ROW_NOT_POSTABLE",
            message: cause instanceof Error ? cause.message : "Row could not be prepared",
            severity: "error",
          }],
          outcome: "rejected",
        });
      }
    }

    for (const row of input.summary.rejectedRows) {
      preparedRows.push({
        sourceRowNumber: row.sourceRowNumber,
        sourceRowId: row.sourceRowId,
        rawValues: row.rawValues,
        issues: row.issues,
        outcome: "rejected",
      });
    }

    for (const row of input.summary.duplicateRows) {
      const decision = input.duplicateDecisions[row.sourceRowId] ?? "SKIP";
      if (decision === "IMPORT_AS_NEW") {
        const index = input.csv.rowNumbers.indexOf(row.sourceRowNumber);
        if (index >= 0) {
          const isolated = {
            headers: input.csv.headers,
            rows: [input.csv.rows[index]!],
            rowNumbers: [row.sourceRowNumber],
            delimiter: input.csv.delimiter,
            bomRemoved: input.csv.bomRemoved,
          };
          const isolatedSummary = validateCsvImport(
            isolated,
            input.configuration,
            input.context,
          );
          const candidate = isolatedSummary.validRows[0];
          if (candidate !== undefined) {
            try {
              const prepared = buildPreparedRow(candidate);
              preparedRows.push({
                sourceRowNumber: candidate.sourceRowNumber,
                sourceRowId: candidate.sourceRowId,
                fingerprint: candidate.duplicateFingerprint,
                rawValues: row.rawValues,
                duplicateDecision: "IMPORT_AS_NEW",
                transaction: prepared.transaction,
                journalBatch: prepared.journalBatch,
              });
              continue;
            } catch (cause) {
              preparedRows.push({
                sourceRowNumber: row.sourceRowNumber,
                sourceRowId: row.sourceRowId,
                rawValues: row.rawValues,
                issues: [{
                  code: "ROW_NOT_POSTABLE",
                  message: cause instanceof Error ? cause.message : "Duplicate could not be imported",
                  severity: "error",
                }],
                outcome: "rejected",
              });
              continue;
            }
          }
        }
      }
      preparedRows.push({
        sourceRowNumber: row.sourceRowNumber,
        sourceRowId: row.sourceRowId,
        rawValues: row.rawValues,
        issues: row.issues,
        outcome: "duplicate",
        duplicateDecision: decision,
      });
    }

    const commitRequest: ImportCommitRequest = {
      batchId: input.summary.batchId,
      workspaceId: input.context.workspaceId,
      source: input.context.source,
      mappings: request.mappings.map((mapping) =>
        "sourceColumn" in mapping
          ? {
              sourceColumn: mapping.sourceColumn,
              target: mapping.target,
              ...("value" in mapping && typeof mapping.value === "string"
                ? { value: mapping.value }
                : {}),
            }
          : {
              sourceColumn: "",
              target: mapping.target,
              value: mapping.value,
            },
      ),
      rows: preparedRows,
      maxRowsPerBatch: 100,
    };
    if (commitRequest.rows.length > 100) {
      throw new Error("CSV batches are limited to 100 source rows. Split the file and retry.");
    }
    return repository.commitImportBatch(commitRequest);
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
