import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  Account,
  Budget,
  Category,
  CompoundGoalFundingInput,
  DateFormat,
  DebtGoal,
  FirstDayOfWeek,
  Money,
  NumberFormatPreset,
  PaymentMode,
  Reconciliation,
  RefundRelation,
  RecurringOccurrence,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionAttachment,
  Workspace,
} from "@expense/domain";
import { defaultWorkspaceDisplayFormats, describeCategoryHierarchy } from "@expense/domain";
import {
  DatabaseError,
  StorageError,
  SqliteExpenseRepository,
  type BackupSnapshot,
  type CurrencyChangeStatus,
  type ExpenseRepository,
  type SqliteDatabase,
  type SqliteRow,
  type SqliteRunResult,
  type SqliteValue,
  type ImportCommitRequest,
  type ImportCommitResult,
  type ImportCommitRow,
  type NewReconciliation,
  type GoalFundingResult,
} from "@expense/database";
import {
  createImportCommitRequest,
  exportCsv,
  validateCsvImport,
  type CsvImportProfile,
  type CsvImportConfiguration,
  type CsvParseResult,
  type ImportAuditContext,
  type ImportDuplicateDecision,
  type ImportValidationSummary,
  type ValidatedImportRow,
} from "@expense/import-export";
import {
  activeOpeningBalanceEntries,
  buildReconciliationAdjustment,
  buildCreditCardPurchase,
  buildCorrectionBatch,
  buildCreditCardRepayment,
  buildExpenseEntry,
  buildIncomeEntry,
  buildOpeningBalanceEntry,
  buildRefundEntry,
  buildRefundRelations,
  buildTransferBatch,
  calculateAccountBalance,
  calculateBudget,
  calculateBudgetActualForRange,
  calculateReconciliation,
  resolveBudgetPeriod,
  type JournalBatch,
  type LedgerBuildContext,
} from "@expense/ledger";
import {
  calculateDebtGoalProgressReadModel,
  calculateSavingsGoalAllocationReadModel,
  generateAccountReport,
  generateCashFlowReport,
  generateExpenseReport,
  generateBudgetActualReport,
  generateReport,
  generateSourceAccountExpenseReport,
  generateMonthlyComparison,
  generateNetWorthReport,
  type ExecutableReportEnvelope,
  type DateRange,
  type ReportKind,
  type ReportParameters,
  type ReportingInput,
} from "@expense/reporting";
import type { SyncAdapter } from "@expense/sync-contracts";
import {
  assertCategory,
  assertCurrencyCode,
  assertFinancialDate,
  currencyScale,
  parseExactExchangeRate,
} from "@expense/validation";
import * as Crypto from "expo-crypto";
import type { SQLiteDatabase } from "expo-sqlite";
import { formatMoney, formatMoneyInput, parseExactMoney } from "./money";
import { validateAccountDetails } from "./accounts";
import {
  categoryReferences,
  entryCategoryOptions,
  filterCategoryOptions,
} from "./categories";
import { queryTransactions } from "./query";
import { ALL_TRANSACTIONS_QUERY } from "./types";
import { resolveMobilePeriod } from "./period";
import type {
  AccountView,
  AccountActivityView,
  OpeningEquityAccountView,
  BudgetView,
  CategoryView,
  CreditCardRepaymentHistoryView,
  CreditCardStatementsView,
  CreditCardStatementView,
  CorrectTransactionInput,
  DashboardView,
  EntryOption,
  EntryOptions,
  FinanceRepository,
  MobilePeriod,
  NewAccountInput,
  NewBudgetInput,
  NewCategoryInput,
  NewDebtGoalInput,
  NewPaymentModeInput,
  NewReconciliationInput,
  NewRecurringRuleInput,
  NewSavingsGoalInput,
  NewTransactionInput,
  PaymentModeView,
  PostRefundInput,
  ReportView,
  ReportRequest,
  SourceAccountExpenseReport,
  RefundDestinationView,
  RefundPolicy,
  ReconciliationAdjustmentInput,
  ReconciliationOffsetAccountView,
  ReconciliationPreviewInput,
  ReconciliationPreviewView,
  ReconciliationSessionView,
  RecurringOccurrenceView,
  RecurringRuleView,
  GoalsView,
  DebtGoalView,
  SavingsGoalView,
  GoalFundingHistoryView,
  GoalMonthlyFundingView,
  TransactionDetailView,
  SetOpeningBalanceInput,
  TransactionFilterOptions,
  TransactionView,
  UpdateAccountInput,
  UpdateBudgetInput,
  UpdateCategoryInput,
  UpdateDebtGoalInput,
  UpdatePaymentModeInput,
  UpdateRecurringRuleInput,
  UpdateSavingsGoalInput,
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

function reconciliationDifferenceExplanation(
  differenceMinor: number,
  differenceLabel: string,
): string {
  if (differenceMinor > 0) {
    return `The statement balance is ${differenceLabel} higher than the ledger balance.`;
  }
  if (differenceMinor < 0) {
    return `The statement balance is ${differenceLabel} lower than the ledger balance.`;
  }
  return "The statement balance matches the ledger balance.";
}

function financialDateToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function minimumPaymentStatusLabel(
  shortfallMinor: number,
  shortfallLabel: string,
  dueDate: string,
  asOfDate: string,
): string {
  if (shortfallMinor <= 0) {
    return "Minimum payment met for this statement.";
  }
  if (asOfDate > dueDate) {
    return `Minimum payment is overdue by ${shortfallLabel}.`;
  }
  return `${shortfallLabel} remains before the due date (${dueDate}).`;
}

function chargeEligibilityLabel(
  eligible: boolean,
  kind: "interest" | "late fee",
): string {
  if (eligible) {
    return `${kind[0]!.toUpperCase()}${kind.slice(1)} may be posted because the minimum-payment shortfall is overdue.`;
  }
  return `${kind[0]!.toUpperCase()}${kind.slice(1)} is not eligible as of today.`;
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
  try {
    const module = await import("expo-sqlite");
    return new ExpoSqliteAdapter(await module.openDatabaseAsync(name));
  } catch (cause) {
    throw new StorageError("The local SQLite database could not be opened", {
      cause,
    });
  }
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
    dateFormat: workspace.dateFormat,
    numberFormat: workspace.numberFormat,
    firstDayOfWeek: workspace.firstDayOfWeek,
  };
}

async function workspaceNumberFormat(
  repository: ExpenseRepository,
  workspaceId: string,
): Promise<NumberFormatPreset> {
  const workspace = await repository.getWorkspace(workspaceId);
  return workspace?.numberFormat ?? "international";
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

function reportParameters(
  workspace: Workspace,
  kind: ReportKind,
  dateRange: DateRange = { preset: "ALL_TIME" },
) {
  return {
    workspaceId: workspace.id,
    kind,
    dateRange,
    reportingCurrency: workspace.reportingCurrency,
    refundPolicy: "ORIGINAL_DATE" as const,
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
  numberFormat: NumberFormatPreset,
): readonly string[] {
  return Object.entries(report.summary).map(
    ([label, amount]) =>
      `${label.replace(/([a-z])([A-Z])/g, "$1 $2")}: ${formatMoney(amount.amountMinor, amount.currency, amount.scale, numberFormat)}`,
  );
}

async function recurringRuleView(
  repository: ExpenseRepository,
  rule: RecurringRule,
): Promise<RecurringRuleView> {
  const template = await repository.getTransaction(rule.templateTransactionId);
  return {
    id: rule.id,
    templateTransactionId: rule.templateTransactionId,
    templateLabel: template?.description ?? "Unavailable template",
    frequency: rule.frequency,
    interval: rule.interval,
    weekdays: rule.weekdays ?? [],
    monthDay: rule.monthDay ?? null,
    startsOn: rule.startsOn,
    endsOn: rule.endsOn ?? null,
    occurrenceLimit: rule.occurrenceLimit ?? null,
    state: rule.state,
    nextOccurrence: rule.nextOccurrence ?? null,
    missedDateBehavior: "SKIP",
  };
}

function recurringOccurrenceView(
  occurrence: RecurringOccurrence,
): RecurringOccurrenceView {
  return {
    id: occurrence.id,
    ruleId: occurrence.ruleId,
    occurrenceDate: occurrence.occurrenceDate,
    transactionId: occurrence.transactionId ?? null,
    journalBatchId: occurrence.journalBatchId ?? null,
    status: occurrence.status,
  };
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
    if (this.initialization === undefined) {
      const initialization = this.initializeInternal();
      this.initialization = initialization;
      void initialization.catch(() => {
        if (this.initialization === initialization) {
          this.initialization = undefined;
        }
      });
    }
    return this.initialization;
  }

  private async initializeInternal(): Promise<void> {
    try {
      if (this.clientId === "") {
        const storedClientId = await AsyncStorage.getItem(clientStorageKey);
        this.clientId = storedClientId ?? Crypto.randomUUID();
        if (storedClientId === null) {
          await AsyncStorage.setItem(clientStorageKey, this.clientId);
        }
      }
      if (this.repository === undefined) {
        this.repository = new SqliteExpenseRepository(
          await openExpoSqliteDatabase(),
          {
            id: () => Crypto.randomUUID(),
            now: () => new Date().toISOString(),
            clientId: this.clientId,
          },
        );
      }
      await this.repository.initialize();
      let workspaces = await this.repository.listWorkspaces();
      if (workspaces.length === 0) {
        const seeded = await this.repository.createWorkspace({
          name: "Personal",
          reportingCurrency: "INR",
          ...defaultWorkspaceDisplayFormats("INR"),
          timeZone: "UTC",
        });
        workspaces = [seeded.workspace];
      }
      const storedSelection = await AsyncStorage.getItem(workspaceStorageKey);
      this.selectedWorkspaceId =
        workspaces.find((workspace) => workspace.id === storedSelection)?.id ??
        workspaces[0]!.id;
      await AsyncStorage.setItem(workspaceStorageKey, this.selectedWorkspaceId);
    } catch (cause) {
      if (cause instanceof DatabaseError) throw cause;
      throw new StorageError("The local workspace could not be opened", {
        cause,
      });
    }
  }

  private async expenseRepository(): Promise<ExpenseRepository> {
    await this.initialize();
    if (this.repository === undefined)
      throw new Error("Local database is unavailable.");
    return this.repository;
  }

  async createBackup(): Promise<BackupSnapshot> {
    return (await this.expenseRepository()).createBackup();
  }

  async validateBackup(snapshot: unknown): Promise<BackupSnapshot> {
    return (await this.expenseRepository()).validateBackup(snapshot);
  }

  async restoreBackup(snapshot: unknown): Promise<void> {
    await (await this.expenseRepository()).restoreBackup(snapshot);
  }

  async listTransactionAttachments(
    transactionId: string,
  ): Promise<readonly TransactionAttachment[]> {
    return (await this.expenseRepository()).listTransactionAttachments(transactionId);
  }

  async upsertTransactionAttachment(
    attachment: TransactionAttachment,
  ): Promise<TransactionAttachment> {
    return (await this.expenseRepository()).upsertTransactionAttachment(attachment);
  }

  async archiveTransactionAttachment(id: string): Promise<void> {
    await (await this.expenseRepository()).archiveTransactionAttachment(id);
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

  async createWorkspace(
    name: string,
    reportingCurrency = "INR",
  ): Promise<WorkspaceView> {
    const trimmed = name.trim();
    if (trimmed.length === 0) throw new Error("Workspace name is required.");
    assertCurrencyCode(reportingCurrency, "reportingCurrency");
    const repository = await this.expenseRepository();
    const seeded = await repository.createWorkspace({
      name: trimmed,
      reportingCurrency,
      ...defaultWorkspaceDisplayFormats(reportingCurrency),
      timeZone: "UTC",
    });
    await this.selectWorkspace(seeded.workspace.id);
    return workspaceView(seeded.workspace);
  }

  async getCurrencyChangeStatus(workspaceId: string): Promise<CurrencyChangeStatus> {
    return (await this.expenseRepository()).getCurrencyChangeStatus(workspaceId);
  }

  async changeWorkspaceCurrency(
    workspaceId: string,
    currency: string,
  ): Promise<WorkspaceView> {
    assertCurrencyCode(currency, "currency");
    const repository = await this.expenseRepository();
    return workspaceView(
      await repository.changeWorkspaceCurrency(workspaceId, currency),
    );
  }

  async updateWorkspaceDisplayFormats(
    workspaceId: string,
    formats: {
      dateFormat: DateFormat;
      numberFormat: NumberFormatPreset;
      firstDayOfWeek: FirstDayOfWeek;
    },
  ): Promise<WorkspaceView> {
    const repository = await this.expenseRepository();
    return workspaceView(
      await repository.updateWorkspaceDisplayFormats(workspaceId, formats),
    );
  }

  async entryOptions(workspaceId: string): Promise<EntryOptions> {
    const repository = await this.expenseRepository();
    const numberFormat = await workspaceNumberFormat(repository, workspaceId);
    const [accounts, categories, paymentModes] = await Promise.all([
      repository.listAccounts(workspaceId),
      this.categories(workspaceId),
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
              numberFormat,
            ),
          };
        }),
    );
    return {
      accounts: accountOptions,
      incomeCategories: entryCategoryOptions(categories, "INCOME"),
      expenseCategories: entryCategoryOptions(categories, "EXPENSE"),
      categoryReferences: categoryReferences(categories),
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
      this.categories(workspaceId),
    ]);
    return {
      accounts: accounts
        .filter(
          (account) =>
            account.classification === "ASSET" ||
            account.classification === "LIABILITY",
        )
        .map(({ id, name }) => ({ id, name })),
      categories: filterCategoryOptions(categories),
      categoryReferences: categoryReferences(categories),
    };
  }

  private async persistedTransactions(workspaceId: string): Promise<{
    transactions: readonly Transaction[];
    accounts: readonly Account[];
    entries: Awaited<ReturnType<ExpenseRepository["getJournalEntries"]>>;
    categories: readonly Category[];
    paymentModes: readonly PaymentMode[];
    numberFormat: NumberFormatPreset;
  }> {
    const repository = await this.expenseRepository();
    const [entries, accounts, categories, paymentModes, numberFormat] = await Promise.all([
      repository.getJournalEntries(workspaceId),
      repository.listAccounts(workspaceId, true),
      repository.listCategories(workspaceId, true),
      repository.listPaymentModes(workspaceId, true),
      workspaceNumberFormat(repository, workspaceId),
    ]);
    const transactions = await repository.listTransactions(workspaceId);
    return { transactions, accounts, entries, categories, paymentModes, numberFormat };
  }

  private transactionView(
    transaction: Transaction,
    accounts: readonly Account[],
    entries: Awaited<ReturnType<ExpenseRepository["getJournalEntries"]>>,
    categories: readonly Category[],
    paymentModes: readonly PaymentMode[],
    numberFormat: NumberFormatPreset,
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
              numberFormat,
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
              numberFormat,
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
        numberFormat,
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
          data.numberFormat,
        ),
      ),
      workspaceId,
      query,
    );
  }

  async transaction(
    workspaceId: string,
    id: string,
  ): Promise<TransactionDetailView | null> {
    const repository = await this.expenseRepository();
    const transaction = await repository.getTransaction(id);
    if (transaction === null || transaction.workspaceId !== workspaceId)
      return null;
    const [persisted, refundRelations, attachments] = await Promise.all([
      this.persistedTransactions(workspaceId),
      repository.listRefundRelations(),
      repository.listTransactionAttachments(id),
    ]);
    return this.transactionDetailView(
      transaction,
      persisted,
      refundRelations,
      attachments,
    );
  }

  private transactionDetailView(
    transaction: Transaction,
    persisted: Awaited<ReturnType<SqliteFinanceRepository["persistedTransactions"]>>,
    allRefundRelations: readonly RefundRelation[],
    attachments: readonly TransactionAttachment[],
  ): TransactionDetailView {
    const view = this.transactionView(
      transaction,
      persisted.accounts,
      persisted.entries,
      persisted.categories,
      persisted.paymentModes,
      persisted.numberFormat,
    );
    const originalRelations = allRefundRelations.filter(
      (relation) => relation.originalTransactionId === transaction.id,
    );
    const refundedBySplit = new Map<string, bigint>();
    let refundedTotal = 0n;
    for (const relation of originalRelations) {
      const amount = BigInt(relation.amount.amountMinor);
      refundedTotal += amount;
      refundedBySplit.set(
        relation.originalSplitId,
        (refundedBySplit.get(relation.originalSplitId) ?? 0n) + amount,
      );
    }

    const refundAllocations = transaction.type === "EXPENSE"
      ? transaction.splits
          .filter((split) => split.categoryType === "EXPENSE")
          .map((split) => {
            const alreadyRefunded = refundedBySplit.get(split.id) ?? 0n;
            const remaining = BigInt(split.amount.amountMinor) - alreadyRefunded;
            const categoryName =
              persisted.categories.find((category) => category.id === split.categoryId)?.name ??
              "Unavailable category";
            return {
              originalSplitId: split.id,
              categoryId: split.categoryId,
              categoryName,
              originalAmountMinor: split.amount.amountMinor,
              originalAmountLabel: formatMoney(
                split.amount.amountMinor,
                split.amount.currency,
                split.amount.scale,
                persisted.numberFormat,
              ),
              refundedToDateMinor: Number(alreadyRefunded),
              refundedToDateLabel: formatMoney(
                Number(alreadyRefunded),
                split.amount.currency,
                split.amount.scale,
                persisted.numberFormat,
              ),
              remainingMinor: Number(remaining),
              remainingLabel: formatMoney(
                Number(remaining),
                split.amount.currency,
                split.amount.scale,
                persisted.numberFormat,
              ),
            };
          })
      : [];
    const hasCorrection = persisted.entries.some(
      (entry) =>
        entry.transactionId === transaction.id &&
        (entry.kind === "CORRECTION" || entry.kind === "REVERSAL"),
    );
    const hasRefunds = originalRelations.length > 0;
    const originalAccount = persisted.accounts.find(
      (account) => account.id === transaction.accountId,
    );
    const isCardPurchase =
      persisted.entries.some(
        (entry) =>
          entry.transactionId === transaction.id &&
          entry.kind === "CARD_PURCHASE",
      ) ||
      (originalAccount?.classification === "LIABILITY" &&
        originalAccount.type === "CREDIT_CARD");
    const refundDestinations: RefundDestinationView[] = persisted.accounts
      .filter(
        (account) =>
          account.active &&
          account.archivedAt === undefined &&
          account.currency === transaction.amount.currency &&
          (account.classification === "ASSET" ||
            (isCardPurchase &&
              account.id === transaction.accountId &&
              account.classification === "LIABILITY" &&
              account.type === "CREDIT_CARD")),
      )
      .map((account) => ({
        id: account.id,
        name:
          account.classification === "ASSET"
            ? `${account.name} — bank/cash deposit`
            : `${account.name} — issuer credit`,
        currency: account.currency,
        scale: account.scale,
        classification: account.classification,
        accountType: account.type as NonNullable<EntryOption["accountType"]>,
        destinationType:
          account.classification === "ASSET" ? "asset-deposit" : "card-credit",
      }));

    const refundTotalsByTransaction = new Map<string, bigint>();
    const refundPolicies = new Map<string, RefundPolicy>();
    for (const relation of originalRelations) {
      refundTotalsByTransaction.set(
        relation.refundTransactionId,
        (refundTotalsByTransaction.get(relation.refundTransactionId) ?? 0n) +
          BigInt(relation.amount.amountMinor),
      );
      refundPolicies.set(relation.refundTransactionId, relation.refundPolicy);
    }
    const relatedRefunds = [...refundTotalsByTransaction].flatMap(
      ([refundId, amount]) => {
        const refund = persisted.transactions.find((item) => item.id === refundId);
        if (refund === undefined) return [];
        const destination = persisted.accounts.find(
          (account) => account.id === refund.accountId,
        );
        const relationPolicy = refundPolicies.get(refundId) ?? "ORIGINAL_DATE";
        return [{
          id: refund.id,
          financialDate: refund.financialDate,
          amountLabel: formatMoney(
            Number(amount),
            refund.amount.currency,
            refund.amount.scale,
            persisted.numberFormat,
          ),
          destinationLabel: destination?.name ?? "Unavailable destination",
          policyLabel:
            relationPolicy === "ORIGINAL_DATE"
              ? "Attributed to original transaction date"
              : "Attributed to refund date",
        }];
      },
    );
    const originalTransaction =
      transaction.refundedTransactionId === undefined
        ? undefined
        : persisted.transactions.find(
            (item) => item.id === transaction.refundedTransactionId,
          );
    const relatedEntries = persisted.entries
      .filter((entry) => entry.transactionId === transaction.id)
      .sort((left, right) => left.postedAt.localeCompare(right.postedAt));
    const journalHistory = relatedEntries.map((entry) => {
      const originalEntryId =
        entry.kind === "REVERSAL"
          ? entry.reversesJournalEntryId
          : entry.kind === "CORRECTION"
            ? entry.correctsJournalEntryId
            : undefined;
      const originalEntry = relatedEntries.find(
        (candidate) => candidate.id === originalEntryId,
      );
      const relationshipLabel =
        entry.kind === "REVERSAL"
          ? `Reversal of ${originalEntry?.kind.toLowerCase() ?? "posted"} entry`
          : entry.kind === "CORRECTION"
            ? `Replacement for ${originalEntry?.kind.toLowerCase() ?? "posted"} entry`
            : "Original posted entry";
      const memo = entry.postings
        .map((posting) => {
          const accountName =
            persisted.accounts.find((account) => account.id === posting.accountId)
              ?.name ?? "Unavailable account";
          const memo = posting.memo ? `${posting.memo} — ` : "";
          return `${memo}${posting.side.toLowerCase()} ${accountName}: ${formatMoney(
            posting.accountAmount.amountMinor,
            posting.accountAmount.currency,
            posting.accountAmount.scale,
            persisted.numberFormat,
          )}`;
        })
        .join(" · ");
      return {
        id: entry.id,
        kind: entry.kind,
        financialDate: entry.financialDate,
        relationshipLabel,
        memo,
      };
    });

    const correctionCategoryType =
      transaction.type === "INCOME" ? "INCOME" : "EXPENSE";
    const correctionCategories = persisted.categories
      .filter(
        (category) =>
          category.active &&
          category.archivedAt === undefined &&
          category.type === correctionCategoryType,
      )
      .map(({ id, name }) => ({ id, name }));
    const correctionAccounts = persisted.accounts
      .filter(
        (account) =>
          account.active &&
          account.archivedAt === undefined &&
          account.currency === transaction.amount.currency &&
          (transaction.type === "INCOME"
            ? account.classification === "ASSET"
            : account.classification === "ASSET" ||
              (account.classification === "LIABILITY" &&
                account.type === "CREDIT_CARD")),
      )
      .map((account) => ({
        id: account.id,
        name:
          account.classification === "ASSET"
            ? `${account.name} — asset`
            : `${account.name} — card liability`,
        currency: account.currency,
        scale: account.scale,
        classification: account.classification,
        accountType: account.type as NonNullable<EntryOption["accountType"]>,
      }));
    const eligibleJournalEntries = relatedEntries.filter((entry) =>
      transaction.type === "INCOME"
        ? entry.kind === "INCOME"
        : entry.kind === "EXPENSE" || entry.kind === "CARD_PURCHASE",
    );
    let correctionUnavailableReason = "";
    if (transaction.type !== "INCOME" && transaction.type !== "EXPENSE") {
      correctionUnavailableReason =
        "This correction flow supports posted income and expense transactions only.";
    } else if (transaction.splits.length !== 1) {
      correctionUnavailableReason =
        "This correction flow currently supports transactions with one category split.";
    } else if (hasRefunds) {
      correctionUnavailableReason =
        "This transaction has refunds. Correcting it could change their original allocation.";
    } else if (hasCorrection) {
      correctionUnavailableReason =
        "A posted entry can be corrected only once. Its reversal and replacement remain in history.";
    } else if (eligibleJournalEntries.length !== 1) {
      correctionUnavailableReason =
        "The original posted journal entry is unavailable for correction.";
    } else if (
      correctionCategories.length === 0 ||
      correctionAccounts.length === 0
    ) {
      correctionUnavailableReason =
        "No active compatible category or account is available for a replacement.";
    }

    const relatedOriginal =
      originalTransaction === undefined
        ? undefined
        : {
            id: originalTransaction.id,
            description: originalTransaction.description,
            amountLabel: formatMoney(
              originalTransaction.amount.amountMinor,
              originalTransaction.amount.currency,
              originalTransaction.amount.scale,
              persisted.numberFormat,
            ),
          };
    const refundedMinor = Number(refundedTotal);
    const remainingRefundableMinor =
      transaction.type === "EXPENSE"
        ? Number(BigInt(transaction.amount.amountMinor) - refundedTotal)
        : 0;
    const refundUnavailableReason =
      transaction.type !== "EXPENSE"
        ? "Only posted purchase expenses can be refunded here."
        : hasCorrection
          ? "This transaction has a correction, so refunding its original allocation is unavailable."
          : remainingRefundableMinor <= 0
            ? "This purchase has been fully refunded."
            : refundDestinations.length === 0
              ? "No active same-currency destination is available. Add or restore an asset account and try again."
              : "";

    return {
      ...view,
      originalType: view.type,
      attachments,
      amountMinor: transaction.amount.amountMinor,
      currency: transaction.amount.currency,
      scale: transaction.amount.scale,
      ...(transaction.accountId === undefined
        ? {}
        : { repeatAccountId: transaction.accountId }),
      ...(transaction.paymentModeId === undefined
        ? {}
        : { repeatPaymentModeId: transaction.paymentModeId }),
      repeatSplits: transaction.splits.map((split) => ({
        categoryId: split.categoryId,
        amountMinor: split.amount.amountMinor,
        ...(split.note === undefined ? {} : { note: split.note }),
      })),
      amountInput: formatMoneyInput(
        transaction.amount.amountMinor,
        transaction.amount.scale,
      ),
      refundedToDateMinor: refundedMinor,
      refundedToDateLabel: formatMoney(
        refundedMinor,
        transaction.amount.currency,
        transaction.amount.scale,
        persisted.numberFormat,
      ),
      remainingRefundableMinor,
      remainingRefundableLabel: formatMoney(
        remainingRefundableMinor,
        transaction.amount.currency,
        transaction.amount.scale,
        persisted.numberFormat,
      ),
      refundAllocations,
      refundDestinations,
      canRefund:
        refundUnavailableReason.length === 0 &&
        refundAllocations.some((allocation) => allocation.remainingMinor > 0),
      refundUnavailableReason,
      relatedRefunds,
      ...(relatedOriginal === undefined ? {} : { refundOf: relatedOriginal }),
      canCorrect: correctionUnavailableReason.length === 0,
      correctionUnavailableReason,
      correctionAmountInput: formatMoneyInput(
        transaction.amount.amountMinor,
        transaction.amount.scale,
      ),
      correctionCategoryId: correctionCategories.some(
        (category) => category.id === transaction.splits[0]?.categoryId,
      )
        ? transaction.splits[0]?.categoryId ?? ""
        : correctionCategories[0]?.id ?? "",
      correctionAccountId: correctionAccounts.some(
        (account) => account.id === transaction.accountId,
      )
        ? transaction.accountId ?? ""
        : correctionAccounts[0]?.id ?? "",
      correctionCategories,
      correctionAccounts,
      journalHistory,
    };
  }

  async postRefund(input: PostRefundInput): Promise<void> {
    const repository = await this.expenseRepository();
    const original = await repository.getTransaction(input.originalTransactionId);
    if (
      original === null ||
      original.workspaceId !== this.selectedWorkspaceId ||
      original.type !== "EXPENSE"
    ) {
      throw new Error("This purchase is no longer available for a refund. Refresh and try again.");
    }
    assertFinancialDate(input.financialDate);
    if (input.refundPolicy !== "ORIGINAL_DATE" && input.refundPolicy !== "REFUND_DATE") {
      throw new Error("Choose a supported refund reporting policy.");
    }
    const split = original.splits.find(
      (candidate) => candidate.id === input.originalSplitId,
    );
    if (split === undefined || split.categoryType !== "EXPENSE") {
      throw new Error("Choose an eligible original expense category.");
    }
    const amount = parseExactMoney(
      input.amount,
      original.amount.currency,
      original.amount.scale,
    );
    const [accounts, categories, entries, relations, numberFormat] = await Promise.all([
      repository.listAccounts(original.workspaceId),
      repository.listCategories(original.workspaceId, true),
      repository.getJournalEntries(original.workspaceId),
      repository.listRefundRelations(original.id),
      workspaceNumberFormat(repository, original.workspaceId),
    ]);
    const idempotencyKey = [
      "refund",
      original.workspaceId,
      original.id,
      split.id,
      input.destinationAccountId,
      amount.amountMinor,
      input.financialDate,
      input.refundPolicy,
    ].join(":");
    const refundId = stableUuid(idempotencyKey);
    const existing = await repository.getTransaction(refundId);
    if (existing !== null) {
      const existingRelations = relations.filter(
        (relation) => relation.refundTransactionId === refundId,
      );
      if (
        existing.type === "REFUND" &&
        existing.refundedTransactionId === original.id &&
        existing.accountId === input.destinationAccountId &&
        existing.amount.amountMinor === amount.amountMinor &&
        existing.financialDate === input.financialDate &&
        existingRelations.length === 1 &&
        existingRelations[0]?.originalSplitId === split.id &&
        existingRelations[0]?.refundPolicy === input.refundPolicy
      ) {
        return;
      }
      throw new Error("A conflicting refund already exists. Refresh transaction history before retrying.");
    }
    const category = categories.find(
      (candidate) =>
        candidate.id === split.categoryId &&
        candidate.type === "EXPENSE",
    );
    if (
      entries.some(
        (entry) =>
          entry.transactionId === original.id &&
          (entry.kind === "CORRECTION" || entry.kind === "REVERSAL"),
      )
    ) {
      throw new Error(
        "This transaction has been corrected. Its original allocation cannot be refunded.",
      );
    }
    const alreadyRefundedForSplit = relations
      .filter((relation) => relation.originalSplitId === split.id)
      .reduce((sum, relation) => sum + BigInt(relation.amount.amountMinor), 0n);
    const remainingForSplit =
      BigInt(split.amount.amountMinor) - alreadyRefundedForSplit;
    if (BigInt(amount.amountMinor) > remainingForSplit) {
      const remainingLabel = formatMoney(
        Number(remainingForSplit),
        split.amount.currency,
        split.amount.scale,
        numberFormat,
      );
      throw new Error(
        `Refund exceeds the remaining amount for ${category?.name ?? "this category"} (${remainingLabel}). Reduce the amount or choose another eligible split.`,
      );
    }
    const originalAccount = accounts.find(
      (account) => account.id === original.accountId,
    );
    const isCardPurchase =
      entries.some(
        (entry) =>
          entry.transactionId === original.id &&
          entry.kind === "CARD_PURCHASE",
      ) ||
      (originalAccount?.classification === "LIABILITY" &&
        originalAccount.type === "CREDIT_CARD");
    const destination = accounts.find(
      (account) => account.id === input.destinationAccountId,
    );
    if (
      destination === undefined ||
      !destination.active ||
      destination.currency !== original.amount.currency ||
      (destination.classification !== "ASSET" &&
        !(
          isCardPurchase &&
          destination.id === original.accountId &&
          destination.classification === "LIABILITY" &&
          destination.type === "CREDIT_CARD"
        ))
    ) {
      throw new Error(
        "Choose an active same-currency asset account, or the original card liability for an issuer credit.",
      );
    }
    if (category === undefined) {
      throw new Error(
        "The original expense category is unavailable. Restore it or review this transaction before refunding.",
      );
    }
    const workspace = await repository.getWorkspace(original.workspaceId);
    if (workspace === null) throw new Error("The transaction workspace is unavailable.");

    const timestamp = new Date().toISOString();
    let generatedId = 0;
    const context: LedgerBuildContext = {
      workspaceId: original.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: input.financialDate,
      postedAt: timestamp,
      clientId: this.clientId,
      source: "mobile-refund",
      correlationId: refundId,
      id: () => stableUuid(`${idempotencyKey}:record:${generatedId++}`),
    };
    const refundAmount: Money = {
      amountMinor: amount.amountMinor,
      currency: amount.currency,
      scale: amount.scale,
    };
    const refundEntry = buildRefundEntry(context, accounts, {
      transactionId: refundId,
      memo: `Refund: ${original.description}`,
      receivingAccountId: destination.id,
      originalTransactionAmount: original.amount,
      previouslyRefundedMinor: Number(
        relations.reduce(
          (sum, relation) => sum + BigInt(relation.amount.amountMinor),
          0n,
        ),
      ),
      allocations: [{
        categoryAccountId: category.id,
        amount: refundAmount,
        memo: `Refund: ${category.name}`,
      }],
      rates: {},
      originalKind: "EXPENSE",
    });
    const refundSplitId = stableUuid(`${idempotencyKey}:split`);
    const refundTransaction: Transaction = {
      ...durable(
        original.workspaceId,
        refundId,
        timestamp,
        this.clientId,
        "mobile-refund",
        refundId,
      ),
      type: "REFUND",
      financialDate: input.financialDate,
      description: `Refund: ${original.description}`,
      amount: refundAmount,
      accountId: destination.id,
      splits: [{
        ...durable(
          original.workspaceId,
          refundSplitId,
          timestamp,
          this.clientId,
          "mobile-refund",
          refundId,
        ),
        categoryId: split.categoryId,
        categoryType: "EXPENSE",
        amount: refundAmount,
      }],
      journalEntryIds: [refundEntry.id],
      idempotencyKey,
      refundedTransactionId: original.id,
    };
    const refundRelations = buildRefundRelations(
      context,
      original,
      refundTransaction,
      [{ originalSplitId: split.id, amount: refundAmount }],
      input.refundPolicy,
      relations,
    );
    const batchId = stableUuid(`${idempotencyKey}:batch`);
    const batch: JournalBatch = {
      ...durable(
        original.workspaceId,
        batchId,
        timestamp,
        this.clientId,
        "mobile-refund",
        refundId,
      ),
      transactionId: refundId,
      entries: [refundEntry],
      idempotencyKey,
    };
    await repository.postJournalBatch(batch, refundTransaction, refundRelations);
  }

  async correctTransaction(input: CorrectTransactionInput): Promise<void> {
    const repository = await this.expenseRepository();
    const original = await repository.getTransaction(input.transactionId);
    if (
      original === null ||
      original.workspaceId !== this.selectedWorkspaceId ||
      (original.type !== "INCOME" && original.type !== "EXPENSE")
    ) {
      throw new Error("This transaction is not available for correction.");
    }
    assertFinancialDate(input.financialDate);
    if (original.splits.length !== 1) {
      throw new Error(
        "This correction flow currently supports transactions with one category split.",
      );
    }
    const amount = parseExactMoney(
      input.amount,
      original.amount.currency,
      original.amount.scale,
    );
    const description = input.description.trim();
    if (!description) throw new Error("Description is required for the replacement.");
    const [accounts, categories, entries, relations, workspace] = await Promise.all([
      repository.listAccounts(original.workspaceId),
      repository.listCategories(original.workspaceId),
      repository.getJournalEntries(original.workspaceId),
      repository.listRefundRelations(original.id),
      repository.getWorkspace(original.workspaceId),
    ]);
    if (relations.length > 0) {
      throw new Error(
        "This transaction has refunds. Correcting it could change their original allocation.",
      );
    }
    if (workspace === null) throw new Error("The transaction workspace is unavailable.");
    const category = categories.find(
      (candidate) =>
        candidate.id === input.categoryId &&
        candidate.active &&
        candidate.archivedAt === undefined &&
        candidate.type === (original.type === "INCOME" ? "INCOME" : "EXPENSE"),
    );
    if (category === undefined) {
      throw new Error("Choose an active category with the transaction's original type.");
    }
    const account = accounts.find((candidate) => candidate.id === input.accountId);
    if (
      account === undefined ||
      !account.active ||
      account.currency !== original.amount.currency ||
      (original.type === "INCOME"
        ? account.classification !== "ASSET"
        : account.classification !== "ASSET" &&
          !(
            account.classification === "LIABILITY" &&
            account.type === "CREDIT_CARD"
          ))
    ) {
      throw new Error("Choose an active compatible account for the replacement.");
    }
    const originalEntry = entries.find(
      (entry) =>
        entry.transactionId === original.id &&
        (original.type === "INCOME"
          ? entry.kind === "INCOME"
          : entry.kind === "EXPENSE" || entry.kind === "CARD_PURCHASE"),
    );
    if (originalEntry === undefined) {
      throw new Error("The original posted journal entry is unavailable for correction.");
    }

    const correctionKey = [
      "correction",
      original.workspaceId,
      original.id,
      originalEntry.id,
      input.financialDate,
      amount.amountMinor,
      category.id,
      account.id,
      description,
    ].join(":");
    let generatedId = 0;
    const timestamp = new Date().toISOString();
    const context: LedgerBuildContext = {
      workspaceId: original.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: input.financialDate,
      postedAt: timestamp,
      clientId: this.clientId,
      source: "mobile-transaction-correction",
      correlationId: original.id,
      id: () => stableUuid(`${correctionKey}:record:${generatedId++}`),
    };
    const replacementAmount: Money = {
      amountMinor: amount.amountMinor,
      currency: amount.currency,
      scale: amount.scale,
    };
    const replacement =
      original.type === "INCOME"
        ? buildIncomeEntry(context, accounts, {
            transactionId: original.id,
            memo: description,
            receivingAccountId: account.id,
            amount: replacementAmount,
            allocations: [{
              categoryAccountId: category.id,
              amount: replacementAmount,
            }],
            rates: {},
          })
        : account.classification === "LIABILITY"
          ? buildCreditCardPurchase(context, accounts, {
              transactionId: original.id,
              memo: description,
              cardLiabilityAccountId: account.id,
              expenseAllocations: [{
                categoryAccountId: category.id,
                amount: replacementAmount,
              }],
              rates: {},
            })
          : buildExpenseEntry(context, accounts, {
              transactionId: original.id,
              memo: description,
              payingAccountId: account.id,
              amount: replacementAmount,
              allocations: [{
                categoryAccountId: category.id,
                amount: replacementAmount,
              }],
              rates: {},
            });
    const batch = buildCorrectionBatch(context, accounts, originalEntry, replacement);
    const existingBatch = await repository.getJournalBatch(batch.id);
    if (existingBatch !== null) {
      if (existingBatch.idempotencyKey === batch.idempotencyKey) return;
      throw new Error("A conflicting correction already exists. Refresh transaction history before retrying.");
    }
    const hasBeenCorrected = entries.some(
      (entry) =>
        entry.kind === "REVERSAL" &&
        entry.reversesJournalEntryId === originalEntry.id,
    );
    if (hasBeenCorrected) {
      throw new Error(
        "A posted entry can be corrected only once. Its reversal and replacement remain in history.",
      );
    }
    await repository.postJournalBatch(batch);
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
        workspace.numberFormat,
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
        return this.transactionView(transaction, accounts, [entry], categories, paymentModes, workspace.numberFormat);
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
      return this.transactionView(transaction, accounts, [entry], categories, paymentModes, workspace.numberFormat);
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
      workspace.numberFormat,
    );
  }

  private async reportInput(workspaceId: string): Promise<{
    workspace: Workspace;
    input: ReportingInput;
  }> {
    const repository = await this.expenseRepository();
    const [
      workspace,
      persisted,
      refundRelations,
      budgets,
      creditCards,
      paymentModes,
    ] = await Promise.all([
      repository.getWorkspace(workspaceId),
      this.persistedTransactions(workspaceId),
      repository.listRefundRelations(),
      repository.listBudgets(workspaceId),
      repository.listCreditCards(workspaceId),
      repository.listPaymentModes(workspaceId, true),
    ]);
    if (workspace === null) throw new Error("Workspace could not be found.");
    const workspaceTransactionIds = new Set(
      persisted.transactions.map((transaction) => transaction.id),
    );
    const now = new Date();
    return {
      workspace,
      input: {
        entries: persisted.entries,
        accounts: persisted.accounts,
        transactions: persisted.transactions,
        budgets,
        creditCards,
        paymentModes: new Map(
          paymentModes.map((mode) => [mode.id, mode.name]),
        ),
        refundRelations: refundRelations.filter(
          (relation) =>
            workspaceTransactionIds.has(relation.originalTransactionId) &&
            workspaceTransactionIds.has(relation.refundTransactionId),
        ),
        asOf: now.toISOString().slice(0, 10),
        generatedAt: now.toISOString(),
      },
    };
  }

  async goals(workspaceId: string): Promise<GoalsView> {
    const repository = await this.expenseRepository();
    const asOf = new Date().toISOString().slice(0, 10);
    const [accounts, savingsGoals, debtGoals, entries, numberFormat, fundingEvents] = await Promise.all([
      repository.listAccounts(workspaceId, true),
      repository.listSavingsGoals(workspaceId, true),
      repository.listDebtGoals(workspaceId, true),
      repository.getJournalEntries(workspaceId),
      workspaceNumberFormat(repository, workspaceId),
      repository.listGoalFundingEvents(workspaceId),
    ]);
    const accountById = new Map(accounts.map((account) => [account.id, account]));
    const savings = savingsGoals.map((goal): SavingsGoalView => {
      const account = accountById.get(goal.accountId);
      if (account === undefined) {
        throw new Error(`The savings goal account is unavailable: ${goal.name}`);
      }
      const coverage = calculateSavingsGoalAllocationReadModel(
        account,
        savingsGoals,
        entries,
        asOf,
      );
      const remainingMinor = Math.max(0, goal.targetAmount.amountMinor - goal.allocation.amountMinor);
      const progressPercent = goal.targetAmount.amountMinor > 0
        ? Math.min(100, Math.round((goal.allocation.amountMinor * 100) / goal.targetAmount.amountMinor))
        : 0;
      const goalEvents = fundingEvents.filter((event) => event.goalId === goal.id);
      const history: readonly GoalFundingHistoryView[] = goalEvents.map((event) => {
        const sourceKind =
          event.kind === "INCOME_FUNDED" ? "income"
          : event.kind === "TRANSFER_FUNDED" ? "transfer"
          : "existing-funds earmark";
        const account = event.accountId ? accountById.get(event.accountId) : undefined;
        return {
          id: event.id,
          sourceKind,
          amountLabel: formatMoney(event.amount.amountMinor, event.amount.currency, event.amount.scale, numberFormat),
          financialDate: event.financialDate,
          ...(event.transactionId ? { transactionId: event.transactionId } : {}),
          stateLabel: event.kind === "ARCHIVE_RELEASE" ? "ARCHIVED" : event.correctionOfEventId ? "CORRECTED" : "FUNDED",
          ...(account ? { accountLabel: account.name } : {}),
        };
      });
      const monthKeys = Array.from(new Set(goalEvents.map((event) => event.financialDate.slice(0, 7)))).sort();
      const monthlyFunding: readonly GoalMonthlyFundingView[] = monthKeys.map((month) => {
        const monthEvents = goalEvents.filter((event) => event.financialDate.startsWith(month));
        const sumKind = (kind: typeof goalEvents[number]["kind"]) => monthEvents
          .filter((event) => event.kind === kind)
          .reduce((sum, event) => sum + event.amount.amountMinor, 0);
        const incomeMinor = sumKind("INCOME_FUNDED");
        const transferMinor = sumKind("TRANSFER_FUNDED");
        const existingFundsMinor = sumKind("ALLOCATION_INCREASE");
        const maximumMinor = Math.max(incomeMinor, transferMinor, existingFundsMinor, 1);
        return {
          month,
          incomeLabel: formatMoney(incomeMinor, account.currency, account.scale, numberFormat),
          transferLabel: formatMoney(transferMinor, account.currency, account.scale, numberFormat),
          existingFundsLabel: formatMoney(existingFundsMinor, account.currency, account.scale, numberFormat),
          incomeMinor,
          transferMinor,
          existingFundsMinor,
          incomePercent: Math.round((incomeMinor * 100) / maximumMinor),
          transferPercent: Math.round((transferMinor * 100) / maximumMinor),
          existingFundsPercent: Math.round((existingFundsMinor * 100) / maximumMinor),
        };
      });
      const derivedState = !account.active
        ? "ACCOUNT_ARCHIVED"
        : coverage.shortfallMinor > 0
          ? "SHORTFALL"
          : goal.allocation.amountMinor >= goal.targetAmount.amountMinor
            ? "TARGET_REACHED"
            : "ON_TRACK";
      return {
        id: goal.id,
        name: goal.name,
        accountId: account.id,
        accountName: account.name,
        accountCurrency: account.currency,
        targetAmountLabel: formatMoney(goal.targetAmount.amountMinor, goal.targetAmount.currency, goal.targetAmount.scale, numberFormat),
        allocationLabel: formatMoney(goal.allocation.amountMinor, goal.allocation.currency, goal.allocation.scale, numberFormat),
        targetAmountMinor: goal.targetAmount.amountMinor,
        allocationMinor: goal.allocation.amountMinor,
        targetDate: goal.targetDate ?? null,
        archived: goal.archivedAt !== undefined,
        ledgerBalanceLabel: formatMoney(coverage.ledgerBalanceMinor, coverage.currency, coverage.scale, numberFormat),
        allocatedTotalLabel: formatMoney(coverage.allocatedMinor, coverage.currency, coverage.scale, numberFormat),
        availableForIncreaseLabel: formatMoney(coverage.availableForIncreaseMinor, coverage.currency, coverage.scale, numberFormat),
        shortfallLabel: coverage.shortfallMinor > 0
          ? formatMoney(coverage.shortfallMinor, coverage.currency, coverage.scale, numberFormat)
          : null,
        accountArchived: !account.active,
        targetRemainingLabel: formatMoney(remainingMinor, goal.targetAmount.currency, goal.targetAmount.scale, numberFormat),
        targetProgressPercent: progressPercent,
        targetProgressLabel: `${progressPercent}% funded`,
        derivedState,
        fundingHistory: history,
        monthlyFunding,
      };
    });
    const debts = debtGoals.map((goal): DebtGoalView => {
      const account = accountById.get(goal.accountId);
      if (account === undefined) {
        throw new Error(`The debt goal account is unavailable: ${goal.name}`);
      }
      const progress = calculateDebtGoalProgressReadModel(goal, account, entries, asOf);
      const accountActivity = entries.filter((entry) =>
        JSON.stringify(entry).includes(goal.accountId),
      );
      const trendMaximumMinor = Math.max(
        progress.startingBalanceMinor,
        progress.currentBalanceMinor,
        progress.targetBalanceMinor,
        1,
      );
      const debtTrend = accountActivity.length >= 2
        ? [
            {
              label: "Starting",
              balanceLabel: formatMoney(progress.startingBalanceMinor, progress.currency, progress.scale, numberFormat),
              balancePercent: Math.round((progress.startingBalanceMinor * 100) / trendMaximumMinor),
            },
            {
              label: "Current",
              balanceLabel: formatMoney(progress.currentBalanceMinor, progress.currency, progress.scale, numberFormat),
              balancePercent: Math.round((progress.currentBalanceMinor * 100) / trendMaximumMinor),
            },
            {
              label: "Target",
              balanceLabel: formatMoney(progress.targetBalanceMinor, progress.currency, progress.scale, numberFormat),
              balancePercent: Math.round((progress.targetBalanceMinor * 100) / trendMaximumMinor),
            },
          ]
        : [];
      return {
        id: goal.id,
        name: goal.name,
        accountId: account.id,
        accountName: account.name,
        accountCurrency: account.currency,
        startingBalanceLabel: formatMoney(progress.startingBalanceMinor, progress.currency, progress.scale, numberFormat),
        startingBalanceMinor: progress.startingBalanceMinor,
        targetBalanceLabel: formatMoney(progress.targetBalanceMinor, progress.currency, progress.scale, numberFormat),
        targetBalanceMinor: progress.targetBalanceMinor,
        currentBalanceLabel: formatMoney(progress.currentBalanceMinor, progress.currency, progress.scale, numberFormat),
        remainingLabel: formatMoney(progress.remainingMinor, progress.currency, progress.scale, numberFormat),
        netLiabilityChangeLabel: formatMoney(progress.netLiabilityChangeMinor, progress.currency, progress.scale, numberFormat),
        netLiabilityChangeMinor: progress.netLiabilityChangeMinor,
        debtRegressed: progress.netLiabilityChangeMinor > 0,
        targetReached: progress.targetReached,
        targetProgressPercent: progress.targetReached
          ? 100
          : progress.startingBalanceMinor > progress.targetBalanceMinor
            ? Math.min(
                100,
                Math.max(
                  0,
                  Math.round(
                    ((progress.startingBalanceMinor - progress.currentBalanceMinor) * 100)
                      / (progress.startingBalanceMinor - progress.targetBalanceMinor),
                  ),
                ),
              )
            : 0,
        targetProgressLabel: progress.targetReached
          ? "Debt target reached"
          : "Debt target progress",
        balanceState: progress.balanceState,
        targetDate: goal.targetDate ?? null,
        archived: goal.archivedAt !== undefined,
        accountArchived: !account.active,
        debtTrend,
        debtTrendState: debtTrend.length > 0 ? "AVAILABLE" : "INSUFFICIENT_HISTORY",
      };
    });
    return {
      savingsGoals: savings,
      debtGoals: debts,
      assetAccounts: await Promise.all(
        accounts
          .filter((account) => account.active && account.classification === "ASSET")
          .map(async (account): Promise<EntryOption> => {
            const balance = await repository.getAccountBalance(account.id, asOf);
            const coverage = calculateSavingsGoalAllocationReadModel(
              account,
              savingsGoals,
              entries,
              asOf,
            );
            const ledgerCapacityMinor = Math.max(coverage.ledgerBalanceMinor, 0);
            const activeAllocationMinor = Math.min(coverage.allocatedMinor, ledgerCapacityMinor);
            const shortfallMinor = Math.max(coverage.allocatedMinor - ledgerCapacityMinor, 0);
            const stackMaximumMinor = Math.max(ledgerCapacityMinor, coverage.allocatedMinor, 1);
            return {
              id: account.id,
              name: account.name,
              active: true,
              currency: account.currency,
              scale: account.scale,
              classification: account.classification,
              accountType: account.type as "CASH" | "SAVINGS" | "CURRENT" | "DIGITAL_WALLET" | "CREDIT_CARD" | "CUSTOM",
              outstandingMinor: balance.amountMinor,
              outstandingLabel: formatMoney(balance.amountMinor, balance.currency, account.scale, numberFormat),
              savingsAllocatedLabel: formatMoney(coverage.allocatedMinor, coverage.currency, coverage.scale, numberFormat),
              savingsAllocatedMinor: coverage.allocatedMinor,
              savingsShortfallMinor: shortfallMinor,
              savingsAvailableForIncreaseMinor: coverage.availableForIncreaseMinor,
              savingsAvailableForIncreaseLabel: formatMoney(coverage.availableForIncreaseMinor, coverage.currency, coverage.scale, numberFormat),
              savingsStackAllocatedPercent: Math.round((activeAllocationMinor * 100) / stackMaximumMinor),
              savingsStackUnallocatedPercent: Math.round((Math.max(ledgerCapacityMinor - activeAllocationMinor, 0) * 100) / stackMaximumMinor),
              savingsStackShortfallPercent: Math.round((shortfallMinor * 100) / stackMaximumMinor),
            };
          }),
      ),
      liabilityAccounts: await Promise.all(
        accounts
          .filter((account) => account.active && account.classification === "LIABILITY")
          .map(async (account): Promise<EntryOption> => {
            const balance = await repository.getAccountBalance(account.id, asOf);
            return {
              id: account.id,
              name: account.name,
              active: true,
              currency: account.currency,
              scale: account.scale,
              classification: account.classification,
              accountType: account.type as "CASH" | "SAVINGS" | "CURRENT" | "DIGITAL_WALLET" | "CREDIT_CARD" | "CUSTOM",
              outstandingMinor: balance.amountMinor,
              outstandingLabel: formatMoney(balance.amountMinor, balance.currency, account.scale, numberFormat),
            };
          }),
      ),
    };
  }

  async createSavingsGoal(input: NewSavingsGoalInput): Promise<SavingsGoalView> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(input.accountId);
    if (account === null || !account.active || account.classification !== "ASSET") {
      throw new Error("Choose an available asset account.");
    }
    if (input.targetAmount.currency !== account.currency || input.allocation.currency !== account.currency ||
        input.targetAmount.scale !== account.scale || input.allocation.scale !== account.scale) {
      throw new Error("Goal amounts must use the account currency.");
    }
    const timestamp = new Date().toISOString();
    const goal: SavingsGoal = {
      ...durable(input.workspaceId, Crypto.randomUUID(), timestamp, this.clientId, "mobile-goals"),
      name: input.name,
      accountId: input.accountId,
      targetAmount: input.targetAmount,
      allocation: input.allocation,
      ...(input.targetDate === undefined ? {} : { targetDate: input.targetDate }),
    };
    await repository.createSavingsGoal(goal);
    return (await this.goals(input.workspaceId)).savingsGoals.find((item) => item.id === goal.id) as SavingsGoalView;
  }

  async updateSavingsGoal(input: UpdateSavingsGoalInput): Promise<SavingsGoalView> {
    const repository = await this.expenseRepository();
    const current = await repository.getSavingsGoal(input.id);
    if (current === null) throw new Error("This savings goal is no longer available.");
    const timestamp = new Date().toISOString();
    const updated: SavingsGoal = {
      ...current,
      name: input.name,
      targetAmount: input.targetAmount,
      allocation: input.allocation,
      ...(input.targetDate === undefined ? {} : { targetDate: input.targetDate }),
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    };
    await repository.updateSavingsGoal(updated);
    return (await this.goals(input.workspaceId)).savingsGoals.find((item) => item.id === input.id) as SavingsGoalView;
  }

  async fundSavingsGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult> {
    const repository = await this.expenseRepository();
    return repository.fundSavingsGoal(input);
  }

  async archiveSavingsGoal(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveSavingsGoal(id, new Date().toISOString());
  }

  async createDebtGoal(input: NewDebtGoalInput): Promise<DebtGoalView> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(input.accountId);
    if (account === null || !account.active || account.classification !== "LIABILITY") {
      throw new Error("Choose an available liability account.");
    }
    const timestamp = new Date().toISOString();
    const goal: DebtGoal = {
      ...durable(input.workspaceId, Crypto.randomUUID(), timestamp, this.clientId, "mobile-goals"),
      name: input.name,
      accountId: input.accountId,
      startingBalance: input.startingBalance,
      targetBalance: input.targetBalance,
      ...(input.targetDate === undefined ? {} : { targetDate: input.targetDate }),
    };
    await repository.createDebtGoal(goal);
    return (await this.goals(input.workspaceId)).debtGoals.find((item) => item.id === goal.id) as DebtGoalView;
  }

  async updateDebtGoal(input: UpdateDebtGoalInput): Promise<DebtGoalView> {
    const repository = await this.expenseRepository();
    const current = await repository.getDebtGoal(input.id);
    if (current === null) throw new Error("This debt goal is no longer available.");
    const timestamp = new Date().toISOString();
    const updated: DebtGoal = {
      ...current,
      name: input.name,
      targetBalance: input.targetBalance,
      ...(input.targetDate === undefined ? {} : { targetDate: input.targetDate }),
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    };
    await repository.updateDebtGoal(updated);
    return (await this.goals(input.workspaceId)).debtGoals.find((item) => item.id === input.id) as DebtGoalView;
  }

  async archiveDebtGoal(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveDebtGoal(id, new Date().toISOString());
  }

  async dashboard(
    workspaceId: string,
    period?: MobilePeriod,
  ): Promise<DashboardView> {
    const dateRange = resolveMobilePeriod(period);
    const { workspace, input } = await this.reportInput(workspaceId);
    const cashFlow = generateCashFlowReport(
      reportParameters(workspace, "CASH_FLOW", dateRange),
      input,
    );
    const netWorth = generateNetWorthReport(
      reportParameters(workspace, "NET_WORTH", dateRange),
      input,
    );
    const categories = generateExpenseReport(
      reportParameters(workspace, "EXPENSES", dateRange),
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
        ...reportParameters(workspace, "ACCOUNT_BALANCE", dateRange),
        accountIds: cardAccountIds,
      },
      input,
    );
    const monthly = generateMonthlyComparison(
      reportParameters(workspace, "MONTHLY_COMPARISON", dateRange),
      input,
    );
    const budget = generateBudgetActualReport(
      reportParameters(workspace, "BUDGET_VS_ACTUAL", dateRange),
      input,
    );
    const recent = (
      await this.transactions(workspaceId, {
        ...ALL_TRANSACTIONS_QUERY,
        sort: "newest",
        ...(dateRange.preset === "CUSTOM"
          ? { from: dateRange.from, through: dateRange.through }
          : {}),
      })
    ).slice(0, 5);
    return {
      filterSummary: cashFlow.filterSummary,
      generatedAt: cashFlow.generatedAt,
      empty:
        cashFlow.empty &&
        netWorth.empty &&
        budget.empty &&
        cards.empty &&
        categories.empty &&
        monthly.empty &&
        recent.length === 0,
      budgetEmpty: budget.empty,
      cardOutstandingEmpty: cards.empty,
      netWorthEmpty: netWorth.empty,
      monthlyEmpty: monthly.empty,
      incomeLabel: formatMoney(
        cashFlow.summary.income?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      expensesLabel: formatMoney(
        cashFlow.summary.expenses?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      netCashFlowLabel: formatMoney(
        cashFlow.summary.netCashFlow?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      netWorthLabel: formatMoney(
        netWorth.summary.netWorth?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      assetLabel: formatMoney(
        netWorth.summary.assets?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      liabilityLabel: formatMoney(
        netWorth.summary.liabilities?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      cardOutstandingLabel: formatMoney(
        cards.summary.total?.amountMinor ?? 0,
        workspace.reportingCurrency,
        currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      remainingBudgetLabel: formatMoney(
        budget.summary.remaining?.amountMinor ?? 0,
        budget.summary.remaining?.currency ?? workspace.reportingCurrency,
        budget.summary.remaining?.scale ?? currencyScale(workspace.reportingCurrency),
        workspace.numberFormat,
      ),
      categorySpending: categories.rows.map((row) => ({
        name: row.label,
        amountLabel: formatMoney(
          row.amount.converted.amountMinor,
          row.amount.converted.currency,
          row.amount.converted.scale,
          workspace.numberFormat,
        ),
      })),
      trend: monthly.rows.map((row) => ({
        month: row.label,
        incomeLabel: "Net",
        expenseLabel: formatMoney(
          row.amount.converted.amountMinor,
          row.amount.converted.currency,
          row.amount.converted.scale,
          workspace.numberFormat,
        ),
        netMinor: row.amount.converted.amountMinor,
      })),
      recentTransactions: recent,
    };
  }

  async accounts(workspaceId: string): Promise<readonly AccountView[]> {
    const repository = await this.expenseRepository();
    const [accounts, cards, numberFormat] = await Promise.all([
      repository.listAccounts(workspaceId),
      repository.listCreditCards(workspaceId),
      workspaceNumberFormat(repository, workspaceId),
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
              numberFormat,
            ),
            availableCreditLabel:
              card === undefined || availableMinor === null
                ? null
                : `Available credit: ${formatMoney(
                    availableMinor,
                    card.currency,
                    currencyScale(card.currency),
                    numberFormat,
                  )}`,
            archived: account.active === false,
          };
        }),
    );
  }

  async creditCardStatements(
    accountId: string,
  ): Promise<CreditCardStatementsView> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(accountId);
    if (
      account === null ||
      account.active === false ||
      account.classification !== "LIABILITY" ||
      account.type !== "CREDIT_CARD"
    ) {
      throw new Error("This credit-card liability account is unavailable.");
    }

    const card = (await repository.listCreditCards(account.workspaceId, true))
      .find(
        (candidate) =>
          candidate.linkedLiabilityAccountId === account.id &&
          candidate.archivedAt === undefined,
      );
    if (card === undefined) {
      throw new Error(
        "Credit-card settings for this liability account are unavailable.",
      );
    }

    const asOfDate = financialDateToday();
    const numberFormat = await workspaceNumberFormat(repository, account.workspaceId);
    const [statements, balance, repaymentTransactions] = await Promise.all([
      repository.listCreditCardStatements(card.id),
      repository.getAccountBalance(account.id, asOfDate),
      this.transactions(account.workspaceId, {
        ...ALL_TRANSACTIONS_QUERY,
        accountId: account.id,
        types: ["repayment"],
        sort: "newest",
      }),
    ]);

    const statementViews = await Promise.all(
      [...statements]
        .sort(
          (left, right) =>
            right.statementDate.localeCompare(left.statementDate) ||
            right.createdAt.localeCompare(left.createdAt),
        )
        .map(async (statement): Promise<CreditCardStatementView> => {
          const chargeResult = await repository.applyCreditCardStatementCharges({
            statementId: statement.id,
            asOfDate,
          });
          const shortfallMinor = Math.max(
            0,
            chargeResult.minimumPaymentShortfall.amountMinor,
          );
          const shortfallLabel = formatMoney(
            shortfallMinor,
            chargeResult.minimumPaymentShortfall.currency,
            chargeResult.minimumPaymentShortfall.scale,
            numberFormat,
          );
          return {
            id: statement.id,
            statementDate: statement.statementDate,
            dueDate: statement.dueDate,
            statementAmountLabel: formatMoney(
              statement.closingBalance.amountMinor,
              statement.closingBalance.currency,
              statement.closingBalance.scale,
              numberFormat,
            ),
            minimumPaymentLabel: formatMoney(
              statement.minimumPaymentDue.amountMinor,
              statement.minimumPaymentDue.currency,
              statement.minimumPaymentDue.scale,
              numberFormat,
            ),
            openingBalanceLabel: formatMoney(
              statement.openingBalance.amountMinor,
              statement.openingBalance.currency,
              statement.openingBalance.scale,
              numberFormat,
            ),
            cycleDebitTotalLabel: formatMoney(
              statement.cycleDebitTotal.amountMinor,
              statement.cycleDebitTotal.currency,
              statement.cycleDebitTotal.scale,
              numberFormat,
            ),
            cycleCreditTotalLabel: formatMoney(
              statement.cycleCreditTotal.amountMinor,
              statement.cycleCreditTotal.currency,
              statement.cycleCreditTotal.scale,
              numberFormat,
            ),
            cycleNetChangeLabel: formatMoney(
              statement.cycleNetChange.amountMinor,
              statement.cycleNetChange.currency,
              statement.cycleNetChange.scale,
              numberFormat,
            ),
            paidByDueDateLabel: formatMoney(
              chargeResult.paidByDueDate.amountMinor,
              chargeResult.paidByDueDate.currency,
              chargeResult.paidByDueDate.scale,
              numberFormat,
            ),
            minimumPaymentShortfallLabel: shortfallLabel,
            minimumPaymentStatus: minimumPaymentStatusLabel(
              shortfallMinor,
              shortfallLabel,
              statement.dueDate,
              asOfDate,
            ),
            interestChargeStatus: chargeEligibilityLabel(
              chargeResult.interestEligible,
              "interest",
            ),
            lateFeeStatus: chargeEligibilityLabel(
              chargeResult.lateFeeEligible,
              "late fee",
            ),
            includedChargeCount: statement.includedJournalEntryIds.length,
            lateChargeCount: statement.lateJournalEntryIds.length,
          };
        }),
    );

    const repaymentHistory: readonly CreditCardRepaymentHistoryView[] =
      repaymentTransactions
        .filter((transaction) => transaction.type === "repayment")
        .map((transaction) => ({
          id: transaction.id,
          financialDate: transaction.date,
          amountLabel: transaction.amountLabel,
          payingAccountLabel: transaction.account,
          description: transaction.merchant,
        }))
        .slice(0, 20);

    return {
      cardId: card.id,
      cardName: card.name,
      issuerName: card.issuer ?? null,
      liabilityAccountId: account.id,
      liabilityAccountName: account.name,
      remainingLiabilityLabel: formatMoney(
        balance.amountMinor,
        balance.currency,
        currencyScale(balance.currency),
        numberFormat,
      ),
      asOfDate,
      statements: statementViews,
      repaymentHistory,
    };
  }

  async openingEquityAccounts(workspaceId: string): Promise<readonly OpeningEquityAccountView[]> {
    const repository = await this.expenseRepository();
    const accounts = await repository.listAccounts(workspaceId, true);
    return accounts
      .filter(
        (account) =>
          account.classification === "EQUITY" &&
          account.type === "EQUITY" &&
          account.active !== false,
      )
      .map(({ id, name, currency }) => ({ id, name, currency }));
  }

  async accountActivity(accountId: string): Promise<readonly AccountActivityView[]> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(accountId);
    if (account === null) throw new Error("This account is no longer available.");
    const entries = await repository.getJournalEntries(account.workspaceId);
    const numberFormat = await workspaceNumberFormat(repository, account.workspaceId);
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
            numberFormat,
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

  private reconciliationSessionView(
    reconciliation: Reconciliation,
    numberFormat: NumberFormatPreset,
  ): ReconciliationSessionView {
    const differenceLabel = formatMoney(
      reconciliation.difference.amountMinor,
      reconciliation.difference.currency,
      reconciliation.difference.scale,
      numberFormat,
    );
    return {
      id: reconciliation.id,
      statementDate: reconciliation.statementDate,
      statementBalanceLabel: formatMoney(
        reconciliation.statementBalance.amountMinor,
        reconciliation.statementBalance.currency,
        reconciliation.statementBalance.scale,
        numberFormat,
      ),
      ledgerBalanceLabel: formatMoney(
        reconciliation.ledgerBalance.amountMinor,
        reconciliation.ledgerBalance.currency,
        reconciliation.ledgerBalance.scale,
        numberFormat,
      ),
      differenceLabel,
      differenceMinor: reconciliation.difference.amountMinor,
      differenceExplanation: reconciliationDifferenceExplanation(
        reconciliation.difference.amountMinor,
        formatMoney(
          Math.abs(reconciliation.difference.amountMinor),
          reconciliation.difference.currency,
          reconciliation.difference.scale,
          numberFormat,
        ),
      ),
      isMatched: reconciliation.difference.amountMinor === 0,
      status: reconciliation.status,
      includedJournalEntryIds: reconciliation.includedJournalEntryIds,
    };
  }

  async previewReconciliation(
    input: ReconciliationPreviewInput,
  ): Promise<ReconciliationPreviewView> {
    assertFinancialDate(input.statementDate, "statement date");
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(input.accountId);
    if (
      account === null ||
      account.active === false ||
      (account.classification !== "ASSET" &&
        account.classification !== "LIABILITY")
    ) {
      throw new Error("This account is unavailable for reconciliation.");
    }
    const entries = await repository.getJournalEntries(
      account.workspaceId,
      undefined,
      input.statementDate,
    );
    const numberFormat = await workspaceNumberFormat(repository, account.workspaceId);
    const result = calculateReconciliation(
      account,
      entries,
      input.statementDate,
      input.statementBalance,
    );
    const differenceLabel = formatMoney(
      result.difference.amountMinor,
      result.difference.currency,
      result.difference.scale,
      numberFormat,
    );
    return {
      statementDate: input.statementDate,
      statementBalanceLabel: formatMoney(
        input.statementBalance.amountMinor,
        input.statementBalance.currency,
        input.statementBalance.scale,
        numberFormat,
      ),
      ledgerBalanceLabel: formatMoney(
        result.ledgerBalance.amountMinor,
        result.ledgerBalance.currency,
        result.ledgerBalance.scale,
        numberFormat,
      ),
      differenceLabel,
      differenceMinor: result.difference.amountMinor,
      differenceExplanation: reconciliationDifferenceExplanation(
        result.difference.amountMinor,
        formatMoney(
          Math.abs(result.difference.amountMinor),
          result.difference.currency,
          result.difference.scale,
          numberFormat,
        ),
      ),
      isMatched: result.difference.amountMinor === 0,
    };
  }

  async reconciliations(
    workspaceId: string,
    accountId: string,
  ): Promise<readonly ReconciliationSessionView[]> {
    const repository = await this.expenseRepository();
    const [items, numberFormat] = await Promise.all([
      repository.listReconciliations(workspaceId, accountId),
      workspaceNumberFormat(repository, workspaceId),
    ]);
    return items.map((item) => this.reconciliationSessionView(item, numberFormat));
  }

  async createReconciliation(
    input: NewReconciliationInput,
  ): Promise<ReconciliationSessionView> {
    const repository = await this.expenseRepository();
    const record: NewReconciliation = {
      workspaceId: input.workspaceId,
      accountId: input.accountId,
      statementDate: input.statementDate,
      statementBalance: input.statementBalance,
      includedJournalEntryIds: input.includedJournalEntryIds,
    };
    const created = await repository.createReconciliation(record);
    return this.reconciliationSessionView(
      created,
      await workspaceNumberFormat(repository, input.workspaceId),
    );
  }

  async completeReconciliation(
    id: string,
  ): Promise<ReconciliationSessionView> {
    const repository = await this.expenseRepository();
    const completed = await repository.completeReconciliation(id);
    return this.reconciliationSessionView(
      completed,
      await workspaceNumberFormat(repository, completed.workspaceId),
    );
  }

  async reopenReconciliation(
    id: string,
  ): Promise<ReconciliationSessionView> {
    const repository = await this.expenseRepository();
    const reopened = await repository.reopenReconciliation(id);
    return this.reconciliationSessionView(
      reopened,
      await workspaceNumberFormat(repository, reopened.workspaceId),
    );
  }

  async reconciliationOffsetAccounts(
    accountId: string,
  ): Promise<readonly ReconciliationOffsetAccountView[]> {
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(accountId);
    if (account === null || account.active === false) {
      throw new Error("This account is no longer available.");
    }
    const workspace = await repository.getWorkspace(account.workspaceId);
    if (workspace === null) {
      throw new Error("The account workspace is unavailable.");
    }
    if (workspace.reportingCurrency !== account.currency) return [];
    return (await repository.listAccounts(account.workspaceId, true))
      .filter(
        (candidate) =>
          candidate.id !== account.id &&
          candidate.active !== false &&
          candidate.currency === account.currency,
      )
      .map(({ id, name }) => ({ id, name }));
  }

  async postReconciliationAdjustment(
    input: ReconciliationAdjustmentInput,
  ): Promise<{ entryId: string }> {
    assertFinancialDate(input.statementDate, "statement date");
    const repository = await this.expenseRepository();
    const account = await repository.getAccount(input.accountId);
    if (
      account === null ||
      account.active === false ||
      (account.classification !== "ASSET" &&
        account.classification !== "LIABILITY")
    ) {
      throw new Error("This account is unavailable for reconciliation.");
    }
    const workspace = await repository.getWorkspace(account.workspaceId);
    if (workspace === null) throw new Error("The account workspace is unavailable.");
    const accounts = await repository.listAccounts(account.workspaceId, true);
    const offset = accounts.find(
      (candidate) =>
        candidate.id === input.offsetAccountId &&
        candidate.active !== false &&
        candidate.currency === account.currency,
    );
    if (
      offset === undefined ||
      workspace.reportingCurrency !== account.currency ||
      account.currency !== offset.currency
    ) {
      throw new Error(
        "Choose an active offset account in the same currency as this account and workspace.",
      );
    }

    const idempotencyKey = [
      "reconciliation-adjustment",
      account.workspaceId,
      account.id,
      input.statementDate,
      input.statementBalance.amountMinor,
      input.offsetAccountId,
      input.expectedDifferenceMinor,
    ].join(":");
    const batchId = stableUuid(`${idempotencyKey}:batch`);
    const existing = await repository.getJournalBatch(batchId);
    const existingEntry = existing?.entries.find((entry) =>
      entry.postings.some((posting) => posting.accountId === account.id),
    );
    if (existingEntry !== undefined) return { entryId: existingEntry.id };

    const entries = await repository.getJournalEntries(
      account.workspaceId,
      undefined,
      input.statementDate,
    );
    const calculation = calculateReconciliation(
      account,
      entries,
      input.statementDate,
      input.statementBalance,
    );
    if (calculation.difference.amountMinor === 0) {
      throw new Error("The statement already matches the ledger; no adjustment is needed.");
    }
    if (calculation.difference.amountMinor !== input.expectedDifferenceMinor) {
      throw new Error(
        "Account activity changed after this comparison. Review the updated ledger difference before confirming an adjustment.",
      );
    }

    const timestamp = new Date().toISOString();
    let generatedId = 0;
    const transactionId = stableUuid(`${idempotencyKey}:transaction`);
    const context: LedgerBuildContext = {
      workspaceId: account.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: input.statementDate,
      postedAt: timestamp,
      clientId: this.clientId,
      source: "mobile-reconciliation-adjustment",
      correlationId: transactionId,
      id: () =>
        stableUuid(`${idempotencyKey}:generated:${++generatedId}`),
    };
    const adjustment = buildReconciliationAdjustment(context, accounts, {
      transactionId,
      memo: "Reconciliation adjustment",
      targetAccountId: account.id,
      offsetAccountId: input.offsetAccountId,
      amount: calculation.difference,
      description: "Reconciliation adjustment",
      idempotencyKey,
    });
    const batch: JournalBatch = {
      ...durable(
        account.workspaceId,
        batchId,
        timestamp,
        this.clientId,
        "mobile-reconciliation-adjustment",
        transactionId,
      ),
      transactionId,
      entries: [adjustment.entry],
      idempotencyKey,
    };
    await repository.postJournalBatch(batch, adjustment.transaction);
    return { entryId: adjustment.entry.id };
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
    const entries = await repository.listCategoryHierarchy(workspaceId, true);
    return entries.map(({ category, depth, role }) => ({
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
      depth,
      role,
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
    void previousIcon;
    const color = input.color ?? previousColor;
    const category: Category = {
      ...currentWithoutPresentation,
      name: input.name.trim(),
      ...(input.parentId === "" ? {} : { parentId: input.parentId }),
      ...(color === undefined ? {} : { color }),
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

  async unarchiveCategory(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.unarchiveCategory(id, new Date().toISOString());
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

  async recurringRules(workspaceId: string): Promise<readonly RecurringRuleView[]> {
    const repository = await this.expenseRepository();
    const rules = await repository.listRecurringRules(workspaceId);
    return Promise.all(rules.map((rule) => recurringRuleView(repository, rule)));
  }

  async createRecurringRule(input: NewRecurringRuleInput): Promise<RecurringRuleView> {
    const repository = await this.expenseRepository();
    const timestamp = new Date().toISOString();
    const rule: RecurringRule = {
      ...durable(
        input.workspaceId,
        Crypto.randomUUID(),
        timestamp,
        this.clientId,
        "mobile-recurring",
      ),
      templateTransactionId: input.templateTransactionId,
      frequency: input.frequency,
      interval: input.interval,
      ...(input.weekdays === undefined ? {} : { weekdays: input.weekdays }),
      ...(input.monthDay === undefined ? {} : { monthDay: input.monthDay }),
      startsOn: input.startsOn,
      ...(input.endsOn === undefined ? {} : { endsOn: input.endsOn }),
      ...(input.occurrenceLimit === undefined ? {} : { occurrenceLimit: input.occurrenceLimit }),
      state: "ACTIVE",
      nextOccurrence: input.startsOn,
      missedDateBehavior: "SKIP",
    };
    const created = await repository.createRecurringRule(rule);
    return recurringRuleView(repository, created);
  }

  async updateRecurringRule(input: UpdateRecurringRuleInput): Promise<RecurringRuleView> {
    const repository = await this.expenseRepository();
    const current = await repository.getRecurringRule(input.id);
    if (current === null) throw new Error("This recurring rule is no longer available.");
    const base: Omit<RecurringRule, "weekdays" | "monthDay" | "endsOn" | "occurrenceLimit"> &
      Partial<Pick<RecurringRule, "weekdays" | "monthDay" | "endsOn" | "occurrenceLimit">> =
      { ...current };
    const removable = base as {
      weekdays?: RecurringRule["weekdays"];
      monthDay?: RecurringRule["monthDay"];
      endsOn?: RecurringRule["endsOn"];
      occurrenceLimit?: RecurringRule["occurrenceLimit"];
    };
    delete removable.weekdays;
    delete removable.monthDay;
    delete removable.endsOn;
    delete removable.occurrenceLimit;
    const updated: RecurringRule = {
      ...base,
      frequency: input.frequency,
      interval: input.interval,
      ...(input.frequency === "WEEKLY" && input.weekdays !== undefined
        ? { weekdays: input.weekdays }
        : {}),
      ...(input.frequency === "MONTHLY" || input.frequency === "YEARLY"
        ? input.monthDay === undefined ? {} : { monthDay: input.monthDay }
        : {}),
      startsOn: input.startsOn,
      ...(input.endsOn === undefined ? {} : { endsOn: input.endsOn }),
      ...(input.occurrenceLimit === undefined ? {} : { occurrenceLimit: input.occurrenceLimit }),
      state: input.state,
      missedDateBehavior: "SKIP",
    };
    const saved = await repository.updateRecurringRule(updated);
    return recurringRuleView(repository, saved);
  }

  async pauseRecurringRule(id: string): Promise<RecurringRuleView> {
    const repository = await this.expenseRepository();
    return recurringRuleView(repository, await repository.pauseRecurringRule(id));
  }

  async resumeRecurringRule(id: string): Promise<RecurringRuleView> {
    const repository = await this.expenseRepository();
    return recurringRuleView(repository, await repository.resumeRecurringRule(id));
  }

  async endRecurringRule(id: string): Promise<RecurringRuleView> {
    const repository = await this.expenseRepository();
    return recurringRuleView(repository, await repository.endRecurringRule(id));
  }

  async previewRecurringRule(id: string, through: string, limit?: number): Promise<readonly string[]> {
    const repository = await this.expenseRepository();
    return repository.previewRecurringRule(id, through, limit);
  }

  async generateRecurringOccurrences(ruleId: string, through?: string): Promise<readonly RecurringOccurrenceView[]> {
    const repository = await this.expenseRepository();
    return (await repository.generateRecurringOccurrences(ruleId, through)).map(recurringOccurrenceView);
  }

  async listRecurringOccurrences(ruleId: string): Promise<readonly RecurringOccurrenceView[]> {
    const repository = await this.expenseRepository();
    return (await repository.listRecurringOccurrences(ruleId)).map(recurringOccurrenceView);
  }

  async budgets(workspaceId: string): Promise<readonly BudgetView[]> {
    const repository = await this.expenseRepository();
    const workspace = await repository.getWorkspace(workspaceId);
    if (workspace === null) throw new Error("This workspace is unavailable.");
    const [budgets, accounts, entries, categories] = await Promise.all([
      repository.listBudgets(workspaceId),
      repository.listAccounts(workspaceId),
      repository.getJournalEntries(workspaceId),
      repository.listCategories(workspaceId),
    ]);
    const asOf = new Date().toISOString().slice(0, 10);
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    return budgets
      .filter((budget) => budget.active)
      .map((budget): BudgetView => {
        const period = resolveBudgetPeriod(budget, asOf);
        let openingRolloverMinor = 0;
        if (budget.rollover) {
          const currentStart = new Date(`${period.start}T00:00:00.000Z`);
          currentStart.setUTCDate(currentStart.getUTCDate() - 1);
          const previous = resolveBudgetPeriod(budget, currentStart.toISOString().slice(0, 10));
          const previousActual = calculateBudgetActualForRange(
            budget,
            accounts,
            entries,
            previous.start,
            previous.end,
          );
          const previousRemaining = budget.amount.amountMinor - previousActual;
          openingRolloverMinor = previousRemaining > 0 ? previousRemaining : 0;
        }
        const calculation = calculateBudget(budget, accounts, entries, {
          asOf,
          openingRolloverMinor,
        });
        const scale = budget.amount.scale;
        const category = budget.categoryId === undefined ? undefined : categoryById.get(budget.categoryId);
        const utilization = Math.min(100, Math.floor(calculation.utilizationBasisPoints / 100));
        return {
          id: budget.id,
          name: budget.name,
          amountMinor: budget.amount.amountMinor,
          currency: budget.amount.currency,
          scale: budget.amount.scale,
          categoryId: budget.categoryId ?? null,
          categoryName: category?.name ?? "Overall",
          period: `${calculation.periodStart} to ${calculation.periodEnd}`,
          periodType: budget.periodType,
          startsOn: budget.startsOn,
          endsOn: budget.endsOn,
          rollover: budget.rollover,
          refundPolicy: budget.refundPolicy,
          warningBasisPoints: budget.warningBasisPoints,
          spentLabel: formatMoney(calculation.actualMinor, budget.amount.currency, scale, workspace.numberFormat),
          limitLabel: formatMoney(calculation.allocatedMinor, budget.amount.currency, scale, workspace.numberFormat),
          remainingLabel: formatMoney(calculation.remainingMinor, budget.amount.currency, scale, workspace.numberFormat),
          utilization,
          state: calculation.exceeded ? "exceeded" : calculation.warning ? "warning" : "on-track",
        };
      });
  }

  async createBudget(input: NewBudgetInput): Promise<BudgetView> {
    const repository = await this.expenseRepository();
    const workspace = await repository.getWorkspace(input.workspaceId);
    if (workspace === null) throw new Error("This workspace is unavailable.");
    if (input.amount.currency !== workspace.reportingCurrency || input.amount.scale !== currencyScale(input.amount.currency)) {
      throw new Error("Budget amount must use the workspace reporting currency and scale.");
    }
    if (input.categoryId !== undefined) {
      const category = await repository.getCategory(input.categoryId);
      if (category === null || category.workspaceId !== input.workspaceId || category.type !== "EXPENSE" || !category.active) {
        throw new Error("Choose an active expense category or an overall budget.");
      }
    }
    const timestamp = new Date().toISOString();
    const budget: Budget = {
      ...durable(input.workspaceId, Crypto.randomUUID(), timestamp, this.clientId, "mobile-budgets"),
      name: input.name,
      ...(input.categoryId === undefined ? {} : { categoryId: input.categoryId }),
      amount: input.amount,
      periodType: input.periodType,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      rollover: input.rollover,
      warningBasisPoints: input.warningBasisPoints,
      active: true,
      refundPolicy: input.refundPolicy,
    };
    await repository.createBudget(budget);
    return (await this.budgets(input.workspaceId)).find((item) => item.id === budget.id) as BudgetView;
  }

  async updateBudget(input: UpdateBudgetInput): Promise<BudgetView> {
    const repository = await this.expenseRepository();
    const current = await repository.getBudget(input.id);
    if (current === null) throw new Error("This budget is no longer available.");
    if (current.workspaceId !== input.workspaceId) throw new Error("Budget workspace cannot change.");
    if (current.categoryId !== input.categoryId) throw new Error("Budget category cannot change.");
    const timestamp = new Date().toISOString();
    const updated: Budget = {
      ...current,
      name: input.name,
      periodType: input.periodType,
      amount: input.amount,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      rollover: input.rollover,
      warningBasisPoints: input.warningBasisPoints,
      active: true,
      refundPolicy: input.refundPolicy,
      updatedAt: timestamp,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: Crypto.randomUUID(),
      },
    };
    await repository.updateBudget(updated);
    return (await this.budgets(input.workspaceId)).find((item) => item.id === input.id) as BudgetView;
  }

  async archiveBudget(id: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveBudget(id, new Date().toISOString());
  }

  async reports(
    workspaceId: string,
    request?: ReportRequest,
  ): Promise<readonly ReportView[]> {
    const { workspace, input } = await this.reportInput(workspaceId);
    const definitions: readonly {
      kind: ReportKind;
      id: string;
      name: string;
      description: string;
    }[] = [
      { kind: "INCOME", id: "income", name: "Income", description: "Income-category postings by period." },
      { kind: "EXPENSES", id: "expenses", name: "Expenses", description: "Expense-category postings with refund adjustments." },
      { kind: "CASH_FLOW", id: "cash-flow", name: "Cash flow", description: "Ledger-derived income, expenses, and net cash flow." },
      { kind: "ACCOUNT_BALANCE", id: "accounts", name: "Account balances", description: "Balances calculated from immutable posted activity." },
      { kind: "ACCOUNT_ACTIVITY", id: "account-activity", name: "Account activity", description: "Ordered posting activity for selected accounts." },
      { kind: "CATEGORY", id: "categories", name: "Categories", description: "Income and expense allocation by category." },
      { kind: "PAYMENT_MODE", id: "payment-modes", name: "Payment modes", description: "Transaction amounts grouped by payment mode." },
      { kind: "BUDGET_VS_ACTUAL", id: "budget-vs-actual", name: "Budget vs actual", description: "Exact budget amounts versus eligible expense postings." },
      { kind: "CREDIT_CARD_OUTSTANDING", id: "card-outstanding", name: "Card outstanding", description: "Ledger-derived linked card liability balances." },
      { kind: "NET_WORTH", id: "net-worth", name: "Net worth", description: "Ledger-derived assets less liabilities." },
      { kind: "CURRENCY_EXPOSURE", id: "currency-exposure", name: "Currency exposure", description: "Unconverted asset and liability exposure." },
      { kind: "MONTHLY_COMPARISON", id: "monthly", name: "Monthly comparison", description: "Income and expense movement by month." },
      { kind: "YEARLY_COMPARISON", id: "yearly", name: "Yearly comparison", description: "Income and expense movement by year." },
    ];
    const selected = request?.kind === undefined
      ? definitions
      : definitions.filter((item) => item.kind === request.kind);
    return selected.map(({ kind, id, name, description }) => {
      const parameters: ReportParameters = {
        workspaceId,
        kind,
        dateRange: request?.dateRange ?? { preset: "ALL_TIME" },
        reportingCurrency: workspace.reportingCurrency,
        refundPolicy: request?.refundPolicy ?? "ORIGINAL_DATE",
        ...(request?.accountIds ? { accountIds: request.accountIds } : {}),
        ...(request?.categoryIds ? { categoryIds: request.categoryIds } : {}),
        ...(request?.paymentModeIds ? { paymentModeIds: request.paymentModeIds } : {}),
        ...(request?.transactionTypes ? { transactionTypes: request.transactionTypes } : {}),
      };
      const report = generateReport(parameters, input);
      return {
        id,
        kind,
        name,
        description,
        status: report.empty
          ? ("requires-data" as const)
          : ("available" as const),
        highlights: highlights(report, workspace.numberFormat),
        parameters,
        generatedAt: report.generatedAt,
        filterSummary: report.filterSummary,
        summary: report.summary,
        rows: report.rows,
        empty: report.empty,
        schemaVersion: report.schemaVersion,
        ...(report.categoryComposition ? { categoryComposition: report.categoryComposition } : {}),
        ...(report.accountPresentation ? { accountPresentation: report.accountPresentation } : {}),
        ...(report.budgetPresentation ? { budgetPresentation: report.budgetPresentation } : {}),
        ...(report.presentation ? { presentation: report.presentation } : {}),
      };
    });
  }

  async sourceAccountExpenses(
    workspaceId: string,
    dateRange: ReportParameters["dateRange"],
    request?: {
      readonly accountIds?: readonly string[];
      readonly categoryIds?: readonly string[];
      readonly paymentModeIds?: readonly string[];
      readonly refundPolicy?: "ORIGINAL_DATE" | "REFUND_DATE";
    },
  ): Promise<SourceAccountExpenseReport> {
    const { workspace, input } = await this.reportInput(workspaceId);
    const parameters = {
      ...reportParameters(workspace, "EXPENSES", dateRange),
      ...(request?.accountIds?.length ? { accountIds: request.accountIds } : {}),
      ...(request?.categoryIds?.length ? { categoryIds: request.categoryIds } : {}),
      ...(request?.paymentModeIds?.length ? { paymentModeIds: request.paymentModeIds } : {}),
      refundPolicy: request?.refundPolicy ?? "ORIGINAL_DATE",
    };
    const report = generateSourceAccountExpenseReport(parameters, input);
    return {
      parameters,
      generatedAt: report.generatedAt,
      empty: report.empty,
      rows: report.rows,
    };
  }

  async createCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    const repository = await this.expenseRepository();
    return repository.createCsvImportProfile(profile);
  }

  async listCsvImportProfiles(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly CsvImportProfile[]> {
    const repository = await this.expenseRepository();
    return repository.listCsvImportProfiles(workspaceId, includeArchived);
  }

  async updateCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    const repository = await this.expenseRepository();
    return repository.updateCsvImportProfile(profile);
  }

  async archiveCsvImportProfile(id: string, archivedAt?: string): Promise<void> {
    const repository = await this.expenseRepository();
    await repository.archiveCsvImportProfile(id, archivedAt);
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
    const categoryEligibility = describeCategoryHierarchy(categories).map(({ category, role }) => ({
      id: category.id,
      role,
    }));

    const timestamp = new Date().toISOString();
    const buildPreparedRow = (row: ValidatedImportRow) => {
      const account = accounts.find((item) => item.id === row.accountId);
      const category = categories.find((item) => item.id === row.categoryId);
      if (account === undefined || !account.active)
        throw new Error(`Account is unavailable for row ${row.sourceRowNumber}.`);
      if (category === undefined || !category.active)
        throw new Error(`Category is unavailable for row ${row.sourceRowNumber}.`);
      if (categoryEligibility.find((item) => item.id === category.id)?.role === "PARENT")
        throw new Error(`Row ${row.sourceRowNumber} must use a leaf category, not a parent category.`);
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
            new Set(),
            categoryEligibility,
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
