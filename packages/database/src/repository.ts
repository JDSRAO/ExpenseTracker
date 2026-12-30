import type {
  Account,
  Budget,
  Category,
  CreditCard,
  CreditCardStatement,
  DebtGoal,
  GoalFundingEvent,
  CompoundGoalFundingInput,
  PaymentMode,
  Reconciliation,
  RefundRelation,
  RecurringOccurrence,
  RecurringRule,
  SavingsGoal,
  SyncMetadata,
  Transaction,
  TransactionAttachment,
  Workspace,
} from "@expense/domain";
import {
  defaultWorkspaceDisplayFormats,
  describeCategoryHierarchy,
  evaluateCategoryParent,
  previewRecurringDates,
  nextRecurrenceDate,
  validateCompoundGoalFundingInput,
  validateSavingsGoalAllocationIncrease,
} from "@expense/domain";
import type { CategoryHierarchyEntry } from "@expense/domain";
import {
  assertAccount,
  assertBudget,
  assertCategory,
  categoryParentRejectionMessage,
  assertCreditCard,
  assertCreditCardStatement,
  assertDebtGoal,
  assertDurableRecord,
  assertFinancialDate,
  assertMoney,
  assertRefundRelation,
  assertReconciliation,
  assertRecurringRule,
  assertSavingsGoal,
  assertTransactionAttachment,
  assertTransaction,
  assertUuid,
  assertUtcTimestamp,
  assertWorkspace,
  currencyScale,
} from "@expense/validation";
import {
  buildExpenseEntry,
  buildIncomeEntry,
  buildTransferBatch,
  buildCreditCardFee,
  buildCreditCardInterest,
  buildCreditCardPurchase,
  assertJournalBatch,
  calculateAccountBalance,
  calculateSavingsAllocationCoverage,
  calculateCreditCardMinimumPayment,
  calculateCreditCardPaymentProgress,
  calculateReconciliation,
  resolveCreditCardStatementWindow,
  sumLiabilityPostingTotals,
  type AccountBalance,
  type JournalBatch,
  type JournalEntry,
} from "@expense/ledger";
import {
  validateCsvImportProfile,
  type CsvImportProfile,
} from "@expense/import-export";
import {
  BackupValidationError,
  ConflictError,
  DatabaseError,
  IdempotencyConflictError,
  NotFoundError,
  StorageError,
} from "./errors.js";
import {
  enforceImmutableLedger,
  migrateDatabase,
  readSchemaVersion,
  suspendImmutableLedger,
} from "./migrations.js";
import { canonicalJson, parseRecord, serializeRecord, snapshotChecksum } from "./serialization.js";
import type {
  AccountActivity,
  AccountActivityQuery,
  BackupContents,
  BackupSnapshot,
  CreditCardStatementChargeRequest,
  CreditCardStatementChargeResult,
  CreditCardStatementGenerationInput,
  ExpenseRepository,
  CurrencyChangeBlockingItem,
  CurrencyChangeStatus,
  GoalAllocation,
  GoalFundingResult,
  ImportBatchAudit,
  ImportCommitRequest,
  ImportCommitResult,
  ImportRowAudit,
  NewWorkspace,
  NewReconciliation,
  OperationRecord,
  PostJournalResult,
  SeededWorkspace,
  SqliteDatabase,
  SqliteValue,
} from "./types.js";

const PAYMENT_MODE_NAMES = [
  "Cash",
  "UPI",
  "Debit card",
  "Credit card",
  "Net banking",
  "Bank transfer",
  "Digital wallet",
  "Other",
] as const;
const INCOME_CATEGORY_NAMES = ["Salary", "Other income"] as const;

interface ExpenseCategoryPresetNode {
  readonly name: string;
  /** Children are expense leaves attached to this parent; omitted for standalone leaves. */
  readonly children?: readonly string[];
}

/**
 * Approved default expense preset for new workspaces. Parents with children are organisational
 * only; children and standalone leaves are the transaction targets. Existing workspaces are never
 * rewritten by this preset.
 */
const EXPENSE_CATEGORY_PRESET: readonly ExpenseCategoryPresetNode[] = [
  { name: "Bills", children: ["Phone", "Internet", "Electricity", "Gas"] },
  { name: "Groceries", children: ["Milk", "Eggs", "Vegetables", "Fruits"] },
  { name: "Religious & Spiritual", children: ["Festivals", "Puja & Rituals"] },
  { name: "Bike", children: ["Fuel", "Service"] },
  { name: "Car", children: ["Fuel", "Service"] },
  { name: "Food", children: ["Breakfast", "Lunch", "Snacks", "Dinner"] },
  { name: "Transportation", children: ["Rail", "Bus", "Flight"] },
  { name: "Shopping", children: ["Clothing & Accessories"] },
  { name: "Gifts Given" },
  { name: "Work Expenses" },
  { name: "Trip" },
  { name: "Education" },
  { name: "Entertainment" },
  { name: "Health Care" },
  { name: "Home" },
  { name: "Other" },
];

type DurableWithArchival = Account | Budget | Category | CreditCard | PaymentMode | Workspace | SavingsGoal | DebtGoal;
type ListableTable = "accounts" | "budgets" | "categories" | "credit_cards" | "payment_modes" | "savings_goals" | "debt_goals";

// Tables whose rows make a workspace "financial"; its reporting currency is locked once any exists.
const FINANCIAL_RECORD_TABLES = [
  "transactions",
  "journal_entries",
  "journal_postings",
  "import_batches",
  "refund_relations",
  "budgets",
] as const;

export interface RepositoryDependencies {
  readonly id?: () => string;
  readonly now?: () => string;
  readonly clientId?: string;
}

export async function balanceResult(repository: SqliteExpenseRepository, id: string, asOf: string, from?: string): Promise<AccountBalance> {
  return repository.readAccountBalance(id, asOf, from);
}

export class SqliteExpenseRepository implements ExpenseRepository {
  private initialization: Promise<void> | undefined;
  private readonly id: () => string;
  private readonly now: () => string;
  private readonly clientId: string;

  public constructor(
    private readonly database: SqliteDatabase,
    dependencies: RepositoryDependencies = {},
  ) {
    this.id = dependencies.id ?? (() => crypto.randomUUID());
    this.now = dependencies.now ?? (() => new Date().toISOString());
    this.clientId = dependencies.clientId ?? this.id();
  }

  public initialize(): Promise<void> {
    if (this.initialization === undefined) {
      const initialization = migrateDatabase(this.database);
      this.initialization = initialization;
      void initialization.catch(() => {
        if (this.initialization === initialization) {
          this.initialization = undefined;
        }
      });
    }
    return this.initialization;
  }

  public async getSchemaVersion(): Promise<number> {
    await this.initialize();
    return readSchemaVersion(this.database);
  }

  private async ready(): Promise<void> {
    await this.initialize();
  }

  private sync(timestamp: string, revision = 0, dependsOnChangeIds: readonly string[] = []): SyncMetadata {
    return {
      revision,
      originClientId: this.clientId,
      updatedByClientId: this.clientId,
      changeId: this.id(),
      status: "local-only",
      dependsOnChangeIds,
    };
  }

  private durable(workspaceId: string, timestamp: string, id = this.id()): Omit<Workspace, "name" | "reportingCurrency" | "timeZone" | "dateFormat" | "numberFormat" | "firstDayOfWeek"> {
    return {
      id,
      workspaceId,
      createdAt: timestamp,
      updatedAt: timestamp,
      schemaVersion: 1,
      source: "local",
      sync: this.sync(timestamp),
    };
  }

  private money(amountMinor: number, currency: string) {
    return { amountMinor, currency, scale: currencyScale(currency) };
  }

  private dayBefore(value: string): string {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  }

  private dayAfter(value: string): string {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  }

  private operation(
    workspaceId: string,
    entityType: string,
    entityId: string,
    operation: OperationRecord["operation"],
    revision: number,
    dependencyIds: readonly string[],
    createdAt: string,
    payload?: string,
  ): OperationRecord {
    return {
      id: this.id(),
      workspaceId,
      entityType,
      entityId,
      operation,
      revision,
      dependencyIds,
      payload: payload ?? canonicalJson({ entityType, entityId, revision }),
      createdAt,
    };
  }

  private async logOperation(
    operation: OperationRecord["operation"],
    workspaceId: string,
    entityType: string,
    entityId: string,
    revision: number,
    dependencyIds: readonly string[] = [],
    payload?: string,
  ): Promise<void> {
    const record = this.operation(
      workspaceId,
      entityType,
      entityId,
      operation,
      revision,
      dependencyIds,
      this.now(),
      payload,
    );
    await this.database.runAsync(
      `INSERT INTO operation_log
       (id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.workspaceId,
        record.entityType,
        record.entityId,
        record.operation,
        record.revision,
        canonicalJson(record.dependencyIds),
        record.payload,
        record.createdAt,
      ],
    );
  }

  private async insertWorkspace(workspace: Workspace): Promise<void> {
    assertWorkspace(workspace);
    await this.database.runAsync(
      "INSERT INTO workspaces (id, archived_at, payload) VALUES (?, ?, ?)",
      [workspace.id, workspace.archivedAt ?? null, serializeRecord(workspace)],
    );
  }

  private async insertAccount(account: Account): Promise<void> {
    assertAccount(account);
    await this.database.runAsync(
      `INSERT INTO accounts (id, workspace_id, classification, currency, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        account.id,
        account.workspaceId,
        account.classification,
        account.currency,
        account.archivedAt ?? null,
        serializeRecord(account),
      ],
    );
  }

  private async insertCreditCard(card: CreditCard): Promise<void> {
    assertCreditCard(card);
    const account = await this.getAccount(card.linkedLiabilityAccountId);
    if (
      account === null ||
      account.workspaceId !== card.workspaceId ||
      account.classification !== "LIABILITY" ||
      account.type !== "CREDIT_CARD" ||
      account.currency !== card.currency ||
      account.creditCardId !== card.id
    ) {
      throw new ConflictError(
        "Credit card must link to a matching credit-card liability account",
      );
    }
    await this.database.runAsync(
      `INSERT INTO credit_cards
       (id, workspace_id, liability_account_id, currency, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        card.id,
        card.workspaceId,
        card.linkedLiabilityAccountId,
        card.currency,
        card.archivedAt ?? null,
        serializeRecord(card),
      ],
    );
  }

  private async insertCreditCardStatement(statement: CreditCardStatement): Promise<void> {
    assertCreditCardStatement(statement);
    const card = await this.getCreditCard(statement.creditCardId);
    if (
      card === null ||
      card.workspaceId !== statement.workspaceId ||
      card.linkedLiabilityAccountId !== statement.liabilityAccountId ||
      card.currency !== statement.closingBalance.currency
    ) {
      throw new ConflictError("Credit card statement must link to the selected card and liability account");
    }
    await this.database.runAsync(
      `INSERT INTO credit_card_statements
       (id, workspace_id, credit_card_id, liability_account_id, statement_date, cycle_start_date, cycle_end_date,
        due_date, posted_at_cutoff, opening_balance_minor, closing_balance_minor, minimum_payment_minor,
        cycle_debit_minor, cycle_credit_minor, cycle_net_minor, currency, scale, included_entry_ids, late_entry_ids, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        statement.id,
        statement.workspaceId,
        statement.creditCardId,
        statement.liabilityAccountId,
        statement.statementDate,
        statement.cycleStartDate,
        statement.cycleEndDate,
        statement.dueDate,
        statement.postedAtCutoff,
        statement.openingBalance.amountMinor,
        statement.closingBalance.amountMinor,
        statement.minimumPaymentDue.amountMinor,
        statement.cycleDebitTotal.amountMinor,
        statement.cycleCreditTotal.amountMinor,
        statement.cycleNetChange.amountMinor,
        statement.closingBalance.currency,
        statement.closingBalance.scale,
        canonicalJson(statement.includedJournalEntryIds),
        canonicalJson(statement.lateJournalEntryIds),
        serializeRecord(statement),
      ],
    );
  }

  private async insertCategory(category: Category): Promise<void> {
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    if (category.type !== "INCOME" && category.type !== "EXPENSE") {
      throw new ConflictError("Category type must be INCOME or EXPENSE");
    }
    await this.database.runAsync(
      `INSERT INTO categories (id, workspace_id, type, parent_id, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        category.id,
        category.workspaceId,
        category.type,
        category.parentId ?? null,
        category.archivedAt ?? null,
        serializeRecord(category),
      ],
    );
  }

  /**
   * Rejects an active budget whose trimmed, case-insensitive name matches another active budget
   * in the same workspace. Archived budgets never participate; on update the budget's own id is
   * excluded so editing to its existing name stays allowed. Name matching is in-memory (no indexed
   * column exists for it), matching the payment-mode precedent.
   */
  private async assertUniqueBudgetName(budget: Budget): Promise<void> {
    if (!budget.active || budget.archivedAt !== undefined) return;
    const nextName = budget.name.trim().toLocaleLowerCase();
    const existing = await this.listStored<Budget>("budgets", budget.workspaceId, true);
    const duplicateName = existing.some(
      (candidate) =>
        candidate.id !== budget.id &&
        candidate.active &&
        candidate.archivedAt === undefined &&
        candidate.name.trim().toLocaleLowerCase() === nextName,
    );
    if (duplicateName) {
      throw new ConflictError("Budget name must be unique");
    }
  }

  private async insertPaymentMode(paymentMode: PaymentMode): Promise<void> {
    assertDurableRecord(paymentMode);
    if (paymentMode.name.trim().length === 0) throw new ConflictError("Payment mode name is required");
    if (paymentMode.active) {
      const existing = await this.listStored<PaymentMode>(
        "payment_modes",
        paymentMode.workspaceId,
        true,
      );
      const duplicateName = existing.some(
        (mode) =>
          mode.active &&
          mode.archivedAt === undefined &&
          mode.name.trim().toLocaleLowerCase() ===
            paymentMode.name.trim().toLocaleLowerCase(),
      );
      if (duplicateName) {
        throw new ConflictError("Payment mode name must be unique");
      }
    }
    await this.database.runAsync(
      `INSERT INTO payment_modes (id, workspace_id, archived_at, payload)
       VALUES (?, ?, ?, ?)`,
      [
        paymentMode.id,
        paymentMode.workspaceId,
        paymentMode.archivedAt ?? null,
        serializeRecord(paymentMode),
      ],
    );
  }

  public async createWorkspace(input: Workspace | NewWorkspace): Promise<SeededWorkspace> {
    await this.ready();
    const now = "schemaVersion" in input ? input.createdAt : (input.now ?? this.now());
    const workspaceId = "schemaVersion" in input ? input.id : (input.id ?? this.id());
    const workspace: Workspace = "schemaVersion" in input
      ? input
      : {
          ...this.durable(workspaceId, now, workspaceId),
          name: input.name,
          reportingCurrency: input.reportingCurrency,
          timeZone: input.timeZone ?? "UTC",
          ...defaultWorkspaceDisplayFormats(input.reportingCurrency),
          ...(input.dateFormat === undefined ? {} : { dateFormat: input.dateFormat }),
          ...(input.numberFormat === undefined ? {} : { numberFormat: input.numberFormat }),
          ...(input.firstDayOfWeek === undefined ? {} : { firstDayOfWeek: input.firstDayOfWeek }),
        };
    assertWorkspace(workspace);
    const childrenTimestamp = workspace.createdAt;
    const cash: Account = {
      ...this.durable(workspace.id, childrenTimestamp),
      name: "cashName" in input ? input.cashName ?? "Cash" : "Cash",
      type: "CASH",
      classification: "ASSET",
      currency: workspace.reportingCurrency,
      scale: currencyScale(workspace.reportingCurrency),
      active: true,
    };
    const equity: Account = {
      ...this.durable(workspace.id, childrenTimestamp),
      name: "Opening balance equity",
      type: "EQUITY",
      classification: "EQUITY",
      currency: workspace.reportingCurrency,
      scale: currencyScale(workspace.reportingCurrency),
      active: true,
    };
    const categories: Category[] = INCOME_CATEGORY_NAMES.map((name): Category => ({
      ...this.durable(workspace.id, childrenTimestamp),
      name,
      type: "INCOME",
      active: true,
    }));
    for (const node of EXPENSE_CATEGORY_PRESET) {
      const parent: Category = {
        ...this.durable(workspace.id, childrenTimestamp),
        name: node.name,
        type: "EXPENSE",
        active: true,
      };
      categories.push(parent);
      for (const childName of node.children ?? []) {
        categories.push({
          ...this.durable(workspace.id, childrenTimestamp),
          name: childName,
          type: "EXPENSE",
          parentId: parent.id,
          active: true,
        });
      }
    }
    const paymentModes = PAYMENT_MODE_NAMES.map((name): PaymentMode => ({
      ...this.durable(workspace.id, childrenTimestamp),
      name,
      active: true,
    }));

    await this.database.withTransactionAsync(async () => {
      await this.insertWorkspace(workspace);
      await this.insertAccount(cash);
      await this.insertAccount(equity);
      for (const category of categories) {
        await this.insertCategory(category);
        await this.insertAccount({
          ...this.categoryAccount(category),
          currency: workspace.reportingCurrency,
          scale: currencyScale(workspace.reportingCurrency),
        });
      }
      for (const paymentMode of paymentModes) await this.insertPaymentMode(paymentMode);
      await this.logOperation("UPSERT", workspace.id, "workspace", workspace.id, workspace.sync.revision, workspace.sync.dependsOnChangeIds);
      for (const account of [cash, equity]) {
        await this.logOperation("UPSERT", account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
      }
      for (const category of categories) {
        await this.logOperation("UPSERT", category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
      }
      for (const paymentMode of paymentModes) {
        await this.logOperation("UPSERT", paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
      }
    });
    return { workspace, cashAccount: cash, openingEquityAccount: equity, categories, paymentModes };
  }

  private categoryAccount(category: Category): Account {
    return {
      ...category,
      name: category.name,
      type: category.type,
      classification: category.type,
      currency: "USD",
      scale: 2,
      active: category.active,
    };
  }

  private async categoryWorkspaceCurrency(workspaceId: string): Promise<{ currency: string; scale: number }> {
    const workspace = await this.getWorkspace(workspaceId);
    if (workspace === null) throw new NotFoundError("workspace", workspaceId);
    return { currency: workspace.reportingCurrency, scale: currencyScale(workspace.reportingCurrency) };
  }

  private async assertParentCategory(category: Category): Promise<void> {
    if (category.parentId === undefined) return;
    const categories = await this.listCategories(category.workspaceId, true);
    const result = evaluateCategoryParent(category, categories);
    if (!result.ok) throw new ConflictError(categoryParentRejectionMessage(result.reason));
  }

  private async assertCategoryCanBeArchived(category: Category): Promise<void> {
    if (category.archivedAt === undefined) return;
    const child = await this.database.getFirstAsync(
      "SELECT id FROM categories WHERE parent_id = ? AND archived_at IS NULL LIMIT 1",
      [category.id],
    );
    if (child !== null) {
      throw new ConflictError(
        "A category with non-archived children cannot be archived. Reparent or archive its children first; children are never archived automatically.",
      );
    }
  }

  private async getStored<T>(table: string, id: string): Promise<T | null> {
    await this.ready();
    assertUuid(id, "id");
    return parseRecord<T>(await this.database.getFirstAsync(`SELECT payload FROM ${table} WHERE id = ?`, [id]), table);
  }

  public getWorkspace(id: string): Promise<Workspace | null> {
    return this.getStored("workspaces", id);
  }

  public getAccount(id: string): Promise<Account | null> {
    return this.getStored("accounts", id);
  }

  public getCategory(id: string): Promise<Category | null> {
    return this.getStored("categories", id);
  }

  public getPaymentMode(id: string): Promise<PaymentMode | null> {
    return this.getStored("payment_modes", id);
  }

  public getBudget(id: string): Promise<Budget | null> {
    return this.getStored("budgets", id);
  }

  private async listStored<T>(table: ListableTable, workspaceId: string, includeArchived: boolean): Promise<readonly T[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    const archive = includeArchived ? "" : " AND archived_at IS NULL";
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM ${table} WHERE workspace_id = ?${archive} ORDER BY rowid`,
      [workspaceId],
    );
    return rows.map((row) => parseRecord<T>(row, table) as T);
  }

  public async listWorkspaces(includeArchived = false): Promise<readonly Workspace[]> {
    await this.ready();
    const archive = includeArchived ? "" : " WHERE archived_at IS NULL";
    const rows = await this.database.getAllAsync(`SELECT payload FROM workspaces${archive} ORDER BY rowid`);
    return rows.map((row) => parseRecord<Workspace>(row, "workspaces") as Workspace);
  }

  public listAccounts(workspaceId: string, includeArchived = false): Promise<readonly Account[]> {
    return this.listStored("accounts", workspaceId, includeArchived);
  }

  public listCategories(workspaceId: string, includeArchived = false): Promise<readonly Category[]> {
    return this.listStored("categories", workspaceId, includeArchived);
  }

  /**
   * Hierarchy roles and exact-leaf eligibility. Roles are computed over every workspace category so a
   * parent is only reported as a parent while it has active children; archived rows are filtered from
   * the result unless requested.
   */
  public async listCategoryHierarchy(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly CategoryHierarchyEntry[]> {
    const entries = describeCategoryHierarchy(await this.listCategories(workspaceId, true));
    return includeArchived ? entries : entries.filter((entry) => entry.role !== "INACTIVE");
  }

  public listPaymentModes(workspaceId: string, includeArchived = false): Promise<readonly PaymentMode[]> {
    return this.listStored<PaymentMode>("payment_modes", workspaceId, includeArchived).then(
      (modes) => (includeArchived ? modes : modes.filter((mode) => mode.active)),
    );
  }

  public listBudgets(workspaceId: string, includeArchived = false): Promise<readonly Budget[]> {
    return this.listStored<Budget>("budgets", workspaceId, includeArchived);
  }

  public async createAccount(account: Account): Promise<Account> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertAccount(account);
      await this.logOperation("UPSERT", account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
    });
    return account;
  }

  public getCreditCard(id: string): Promise<CreditCard | null> {
    return this.getStored("credit_cards", id);
  }

  public listCreditCards(workspaceId: string, includeArchived = false): Promise<readonly CreditCard[]> {
    return this.listStored("credit_cards", workspaceId, includeArchived);
  }

  public getCreditCardStatement(id: string): Promise<CreditCardStatement | null> {
    return this.getStored("credit_card_statements", id);
  }

  public async listCreditCardStatements(creditCardId: string): Promise<readonly CreditCardStatement[]> {
    await this.ready();
    assertUuid(creditCardId, "creditCardId");
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM credit_card_statements WHERE credit_card_id = ? ORDER BY statement_date, rowid`,
      [creditCardId],
    );
    return rows.map((row) => parseRecord<CreditCardStatement>(row, "credit_card_statements") as CreditCardStatement);
  }

  public async createCreditCard(card: CreditCard): Promise<CreditCard> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertCreditCard(card);
      await this.logOperation("UPSERT", card.workspaceId, "credit_card", card.id, card.sync.revision, card.sync.dependsOnChangeIds);
    });
    return card;
  }

  public async updateCreditCard(
    card: CreditCard,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<CreditCard> {
    await this.ready();
    const current = await this.getCreditCard(card.id);
    if (current === null) throw new NotFoundError("credit card", card.id);
    assertCreditCard(card);
    if (
      current.workspaceId !== card.workspaceId ||
      current.linkedLiabilityAccountId !== card.linkedLiabilityAccountId ||
      current.currency !== card.currency ||
      current.createdAt !== card.createdAt
    ) {
      throw new ConflictError("Credit-card workspace, linked account, currency, and creation timestamp are immutable");
    }
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("credit_cards", current, card);
      await this.logOperation(operation, card.workspaceId, "credit_card", card.id, card.sync.revision, card.sync.dependsOnChangeIds);
    });
    return card;
  }

  private accountForCategory(category: Category, existing?: Account): Account {
    const base = existing ?? this.categoryAccount(category);
    const { archivedAt: _existingArchivedAt, ...baseWithoutArchive } = base;
    void _existingArchivedAt;
    const { archivedAt: _categoryArchivedAt, ...categoryWithoutArchive } = category;
    void _categoryArchivedAt;
    const account: Account = {
      ...baseWithoutArchive,
      ...categoryWithoutArchive,
      name: category.name,
      type: category.type,
      classification: category.type,
      active: category.active,
    };
    return category.archivedAt === undefined
      ? account
      : { ...account, archivedAt: category.archivedAt };
  }

  public async createCategory(category: Category): Promise<Category> {
    await this.ready();
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    const money = await this.categoryWorkspaceCurrency(category.workspaceId);
    const account: Account = { ...this.categoryAccount(category), ...money };
    await this.database.withTransactionAsync(async () => {
      await this.assertParentCategory(category);
      await this.insertCategory(category);
      await this.insertAccount(account);
      await this.logOperation("UPSERT", category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
    });
    return category;
  }

  public async createPaymentMode(paymentMode: PaymentMode): Promise<PaymentMode> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertPaymentMode(paymentMode);
      await this.logOperation("UPSERT", paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
    });
    return paymentMode;
  }

  public async createBudget(budget: Budget): Promise<Budget> {
    await this.ready();
    const workspace = await this.getWorkspace(budget.workspaceId);
    if (workspace === null) throw new NotFoundError("workspace", budget.workspaceId);
    const storedCategory = budget.categoryId === undefined ? undefined : await this.getCategory(budget.categoryId);
    if (budget.categoryId !== undefined && storedCategory === null) throw new NotFoundError("category", budget.categoryId);
    const category = storedCategory ?? undefined;
    assertBudget(budget, category);
    if (workspace.reportingCurrency !== budget.amount.currency) {
      throw new ConflictError("Budget currency must match the workspace reporting currency");
    }
    if (category !== undefined && category.workspaceId !== budget.workspaceId) {
      throw new ConflictError("Budget category must belong to the selected workspace");
    }
    await this.assertUniqueBudgetName(budget);
    const schemaVersion = await this.getSchemaVersion();
    const normalized: Budget = { ...budget, schemaVersion };
    await this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `INSERT INTO budgets
         (id, workspace_id, category_id, period_type, starts_on, ends_on, currency, rollover, warning_basis_points, archived_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normalized.id,
          normalized.workspaceId,
          normalized.categoryId ?? null,
          normalized.periodType,
          normalized.startsOn,
          normalized.endsOn,
          normalized.amount.currency,
          normalized.rollover ? 1 : 0,
          normalized.warningBasisPoints,
          normalized.archivedAt ?? null,
          serializeRecord(normalized),
        ],
      );
      await this.logOperation(
        "UPSERT",
        normalized.workspaceId,
        "budget",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
    });
    return normalized;
  }

  public async updateBudget(
    budget: Budget,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Budget> {
    await this.ready();
    const current = await this.getBudget(budget.id);
    if (current === null) throw new NotFoundError("budget", budget.id);
    const storedCategory = budget.categoryId === undefined ? undefined : await this.getCategory(budget.categoryId);
    if (budget.categoryId !== undefined && storedCategory === null) throw new NotFoundError("category", budget.categoryId);
    const category = storedCategory ?? undefined;
    assertBudget(budget, category);
    if (
      current.workspaceId !== budget.workspaceId ||
      current.categoryId !== budget.categoryId ||
      current.createdAt !== budget.createdAt ||
      current.periodType !== budget.periodType
    ) {
      throw new ConflictError("Budget workspace, category, period type, and creation timestamp are immutable");
    }
    await this.assertUniqueBudgetName(budget);
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("budgets", current, budget);
      await this.database.runAsync(
        `UPDATE budgets
         SET period_type = ?, starts_on = ?, ends_on = ?, currency = ?, rollover = ?, warning_basis_points = ?, payload = ?
         WHERE id = ? AND workspace_id = ?`,
        [
          budget.periodType,
          budget.startsOn,
          budget.endsOn,
          budget.amount.currency,
          budget.rollover ? 1 : 0,
          budget.warningBasisPoints,
          serializeRecord(budget),
          budget.id,
          budget.workspaceId,
        ],
      );
      await this.logOperation(
        operation,
        budget.workspaceId,
        "budget",
        budget.id,
        budget.sync.revision,
        budget.sync.dependsOnChangeIds,
        canonicalJson(budget),
      );
    });
    return budget;
  }

  public async archiveBudget(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getBudget(id);
    if (current === null) throw new NotFoundError("budget", id);
    await this.updateBudget({ ...this.withArchive(current, archivedAt) }, "ARCHIVE");
  }

  private async updateStored(table: "workspaces" | ListableTable, current: DurableWithArchival, next: DurableWithArchival): Promise<void> {
    if (current.id !== next.id || current.workspaceId !== next.workspaceId || current.createdAt !== next.createdAt) {
      throw new ConflictError("Stable record identity and creation timestamp cannot change");
    }
    const where = table === "workspaces" ? " WHERE id = ?" : " WHERE id = ? AND workspace_id = ?";
    const params: (string | number | null)[] = [next.archivedAt ?? null, serializeRecord(next), next.id];
    if (table !== "workspaces") params.push(next.workspaceId);
    await this.database.runAsync(`UPDATE ${table} SET archived_at = ?, payload = ?${where}`, params);
  }

  public async updateWorkspace(
    workspace: Workspace,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Workspace> {
    await this.ready();
    const current = await this.getWorkspace(workspace.id);
    if (current === null) throw new NotFoundError("workspace", workspace.id);
    assertWorkspace(workspace);
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("workspaces", current, workspace);
      await this.logOperation(operation, workspace.id, "workspace", workspace.id, workspace.sync.revision, workspace.sync.dependsOnChangeIds);
    });
    return workspace;
  }

  public async hasFinancialRecords(workspaceId: string): Promise<boolean> {
    await this.ready();
    return this.financialRecordsExist(workspaceId);
  }

  /** Reports whether the workspace currency is locked, with per-table counts of blocking records. */
  public async getCurrencyChangeStatus(workspaceId: string): Promise<CurrencyChangeStatus> {
    await this.ready();
    const blockingItems = await this.financialRecordCounts(workspaceId);
    const financialRecordCount = blockingItems.reduce((total, item) => total + item.count, 0);
    const accountCount = (await this.listAccounts(workspaceId, true)).length;
    return { locked: financialRecordCount > 0, financialRecordCount, accountCount, blockingItems };
  }

  private async financialRecordsExist(workspaceId: string): Promise<boolean> {
    for (const table of FINANCIAL_RECORD_TABLES) {
      const row = await this.database.getFirstAsync<{ found: number }>(
        `SELECT 1 AS found FROM ${table} WHERE workspace_id = ? LIMIT 1`,
        [workspaceId],
      );
      if (row !== null) return true;
    }
    return false;
  }

  private async financialRecordCounts(workspaceId: string): Promise<CurrencyChangeBlockingItem[]> {
    const items: CurrencyChangeBlockingItem[] = [];
    for (const table of FINANCIAL_RECORD_TABLES) {
      const row = await this.database.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM ${table} WHERE workspace_id = ?`,
        [workspaceId],
      );
      const count = Number(row?.count ?? 0);
      if (count > 0) items.push({ table, count });
    }
    return items;
  }

  /**
   * Changes the single reporting currency of a workspace. Allowed only while the workspace has no
   * financial records; the guard is re-checked inside the write transaction to close the race
   * between the status check and the write.
   */
  public async changeWorkspaceCurrency(workspaceId: string, currency: string): Promise<Workspace> {
    await this.ready();
    const current = await this.getWorkspace(workspaceId);
    if (current === null) throw new NotFoundError("workspace", workspaceId);
    if (current.reportingCurrency === currency) return current;
    const next: Workspace = {
      ...current,
      reportingCurrency: currency,
      updatedAt: this.now(),
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    };
    assertWorkspace(next);
    const accounts = await this.listAccounts(workspaceId, true);
    const blocked = "Workspace currency cannot change after financial records exist";
    if (await this.financialRecordsExist(workspaceId)) throw new ConflictError(blocked);
    await this.database.withTransactionAsync(async () => {
      if (await this.financialRecordsExist(workspaceId)) throw new ConflictError(blocked);
      await this.updateStored("workspaces", current, next);
      for (const account of accounts) {
        const retagged = { ...account, currency, scale: currencyScale(currency) };
        await this.database.runAsync(
          "UPDATE accounts SET currency = ?, payload = ? WHERE id = ? AND workspace_id = ?",
          [currency, serializeRecord(retagged), account.id, workspaceId],
        );
      }
      await this.logOperation(
        "CURRENCY_CHANGED",
        workspaceId,
        "workspace",
        workspaceId,
        next.sync.revision,
        next.sync.dependsOnChangeIds,
        JSON.stringify({
          fromCurrency: current.reportingCurrency,
          toCurrency: currency,
          retaggedAccountCount: accounts.length,
        }),
      );
    });
    return next;
  }

  /**
   * Saves the workspace display formats. Formats are presentation only, so this is allowed at any
   * time, including after financial records exist. The write goes through updateWorkspace so the
   * change is logged like other workspace updates.
   */
  public async updateWorkspaceDisplayFormats(
    workspaceId: string,
    formats: Pick<Workspace, "dateFormat" | "numberFormat" | "firstDayOfWeek">,
  ): Promise<Workspace> {
    await this.ready();
    const current = await this.getWorkspace(workspaceId);
    if (current === null) throw new NotFoundError("workspace", workspaceId);
    if (
      current.dateFormat === formats.dateFormat &&
      current.numberFormat === formats.numberFormat &&
      current.firstDayOfWeek === formats.firstDayOfWeek
    ) {
      return current;
    }
    const next: Workspace = {
      ...current,
      dateFormat: formats.dateFormat,
      numberFormat: formats.numberFormat,
      firstDayOfWeek: formats.firstDayOfWeek,
      updatedAt: this.now(),
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    };
    return this.updateWorkspace(next);
  }

  public async updateAccount(
    account: Account,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Account> {
    await this.ready();
    const current = await this.getAccount(account.id);
    if (current === null) throw new NotFoundError("account", account.id);
    assertAccount(account);
    if ((current.type === "INCOME" || current.type === "EXPENSE") &&
        current.id === (await this.getCategory(current.id))?.id) {
      throw new ConflictError("Update category ledger accounts through category management");
    }
    if (current.currency !== account.currency || current.classification !== account.classification) {
      throw new ConflictError("Account currency and classification are immutable");
    }
    if (
      current.type !== account.type ||
      current.creditCardId !== account.creditCardId
    ) {
      throw new ConflictError("Account type and credit-card relationship are immutable");
    }
    await this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [account.archivedAt ?? null, serializeRecord(account), account.id],
      );
      await this.logOperation(operation, account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
    });
    return account;
  }

  public async updateCategory(
    category: Category,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Category> {
    await this.ready();
    const current = await this.getCategory(category.id);
    if (current === null) throw new NotFoundError("category", category.id);
    if (current.type !== category.type) throw new ConflictError("Category type is immutable");
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    const linked = await this.getAccount(category.id);
    if (linked === null) throw new ConflictError("Category ledger account is missing");
    const account = this.accountForCategory(category, linked);
    await this.database.withTransactionAsync(async () => {
      await this.assertParentCategory(category);
      await this.assertCategoryCanBeArchived(category);
      await this.database.runAsync(
        "UPDATE categories SET parent_id = ?, archived_at = ?, payload = ? WHERE id = ?",
        [category.parentId ?? null, category.archivedAt ?? null, serializeRecord(category), category.id],
      );
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [account.archivedAt ?? null, serializeRecord(account), account.id],
      );
      await this.logOperation(operation, category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
    });
    return category;
  }

  public async updatePaymentMode(
    update: Partial<PaymentMode> & Pick<PaymentMode, "id">,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<PaymentMode> {
    await this.ready();
    const current = await this.getPaymentMode(update.id);
    if (current === null) throw new NotFoundError("payment mode", update.id);
    const paymentMode: PaymentMode = {
      ...current,
      ...update,
      id: current.id,
      workspaceId: current.workspaceId,
      createdAt: current.createdAt,
      updatedAt: this.now(),
      sync: update.sync ?? {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    };
    if (paymentMode.active) {
      const existing = await this.listStored<PaymentMode>(
        "payment_modes",
        current.workspaceId,
        true,
      );
      const nextName = paymentMode.name.trim();
      if (
        existing.some(
          (mode) =>
            mode.id !== paymentMode.id &&
            mode.active &&
            mode.archivedAt === undefined &&
            mode.name.trim().toLocaleLowerCase() === nextName.toLocaleLowerCase(),
        )
      ) {
        throw new ConflictError("Payment mode name must be unique");
      }
    }
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("payment_modes", current, paymentMode);
      await this.logOperation(operation, paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
    });
    return paymentMode;
  }

  private withArchive<T extends DurableWithArchival>(record: T, archivedAt: string): T {
    assertFinancialDate(archivedAt.slice(0, 10), "archivedAt");
    return {
      ...record,
      archivedAt,
      updatedAt: archivedAt,
      sync: {
        ...record.sync,
        revision: record.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    } as T;
  }

  public async archiveWorkspace(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getWorkspace(id);
    if (current === null) throw new NotFoundError("workspace", id);
    await this.updateWorkspace(this.withArchive(current, archivedAt), "ARCHIVE");
  }

  public async archiveAccount(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getAccount(id);
    if (current === null) throw new NotFoundError("account", id);
    if (current.type === "EXPENSE" || current.type === "INCOME") {
      throw new ConflictError("Archive this category through category management");
    }
    await this.updateAccount({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async archiveCategory(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getCategory(id);
    if (current === null) throw new NotFoundError("category", id);
    await this.updateCategory({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async unarchiveCategory(id: string, unarchivedAt = this.now()): Promise<void> {
    const current = await this.getCategory(id);
    if (current === null) throw new NotFoundError("category", id);
    if (current.archivedAt === undefined) {
      throw new ConflictError("Category is not archived");
    }
    const { archivedAt: _archivedAt, ...rest } = current;
    void _archivedAt;
    await this.updateCategory({
      ...rest,
      active: true,
      updatedAt: unarchivedAt,
      sync: {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    });
  }

  public async archivePaymentMode(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getPaymentMode(id);
    if (current === null) throw new NotFoundError("payment mode", id);
    await this.updatePaymentMode({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async archiveCreditCard(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getCreditCard(id);
    if (current === null) throw new NotFoundError("credit card", id);
    const account = await this.getAccount(current.linkedLiabilityAccountId);
    if (account === null) throw new NotFoundError("account", current.linkedLiabilityAccountId);
    const nextCard = this.withArchive(current, archivedAt);
    const nextAccount = { ...this.withArchive(account, archivedAt), active: false };
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("credit_cards", current, nextCard);
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [nextAccount.archivedAt ?? null, serializeRecord(nextAccount), nextAccount.id],
      );
      await this.logOperation("ARCHIVE", current.workspaceId, "credit_card", current.id, nextCard.sync.revision, nextCard.sync.dependsOnChangeIds);
      await this.logOperation("ARCHIVE", account.workspaceId, "account", account.id, nextAccount.sync.revision, nextAccount.sync.dependsOnChangeIds);
    });
  }

  public async generateCreditCardStatement(
    input: CreditCardStatementGenerationInput,
  ): Promise<CreditCardStatement> {
    await this.ready();
    assertUuid(input.creditCardId, "creditCardId");
    assertFinancialDate(input.statementDate, "statementDate");
    const postedAtCutoff = input.postedAtCutoff ?? this.now();
    assertUtcTimestamp(postedAtCutoff, "postedAtCutoff");

    const card = await this.getCreditCard(input.creditCardId);
    if (card === null) throw new NotFoundError("credit card", input.creditCardId);
    const account = await this.getAccount(card.linkedLiabilityAccountId);
    if (
      account === null ||
      account.workspaceId !== card.workspaceId ||
      account.classification !== "LIABILITY" ||
      account.type !== "CREDIT_CARD" ||
      account.currency !== card.currency
    ) {
      throw new ConflictError("Credit card statement requires a linked credit-card liability account");
    }

    const existing = parseRecord<CreditCardStatement>(
      await this.database.getFirstAsync(
        "SELECT payload FROM credit_card_statements WHERE credit_card_id = ? AND statement_date = ?",
        [card.id, input.statementDate],
      ),
      "credit_card_statements",
    ) as CreditCardStatement | null;
    if (existing !== null) return existing;

    const priorStatements = (await this.listCreditCardStatements(card.id))
      .filter((statement) => statement.statementDate < input.statementDate);
    const previous = priorStatements[priorStatements.length - 1];
    const window = resolveCreditCardStatementWindow(card, input.statementDate, previous?.cycleEndDate);

    const eligibleEntries = (await this.getJournalEntries(card.workspaceId, undefined, window.cycleEndDate))
      .filter(
        (entry) =>
          entry.postedAt <= postedAtCutoff &&
          entry.postings.some((posting) => posting.accountId === account.id),
      );
    const closingBalanceMinor = calculateAccountBalance(account, eligibleEntries, window.cycleEndDate).amountMinor;
    const openingBalanceMinor = previous === undefined
      ? calculateAccountBalance(account, eligibleEntries, this.dayBefore(window.cycleStartDate)).amountMinor
      : previous.closingBalance.amountMinor;

    const alreadyIncluded = new Set(
      priorStatements.flatMap((statement) => statement.includedJournalEntryIds),
    );
    const includedEntries = eligibleEntries.filter((entry) => {
      if (alreadyIncluded.has(entry.id)) return false;
      if (previous === undefined) return entry.financialDate >= window.cycleStartDate;
      return true;
    });
    const lateEntryIds = includedEntries
      .filter((entry) => entry.financialDate < window.cycleStartDate)
      .map((entry) => entry.id);

    const totals = sumLiabilityPostingTotals(account, includedEntries);
    if (
      BigInt(openingBalanceMinor) + BigInt(totals.netMinor) !==
      BigInt(closingBalanceMinor)
    ) {
      throw new ConflictError(
        "Credit card statement postings do not reconcile to the linked liability balance",
      );
    }

    const minimumPaymentDue = calculateCreditCardMinimumPayment(
      card,
      this.money(closingBalanceMinor, card.currency),
    );
    const now = this.now();
    const schemaVersion = await this.getSchemaVersion();
    const statement: CreditCardStatement = {
      id: this.id(),
      workspaceId: card.workspaceId,
      createdAt: now,
      updatedAt: now,
      schemaVersion,
      source: "card-statement",
      sync: this.sync(now, 0, [card.sync.changeId]),
      creditCardId: card.id,
      liabilityAccountId: account.id,
      statementDate: window.cycleEndDate,
      cycleStartDate: window.cycleStartDate,
      cycleEndDate: window.cycleEndDate,
      dueDate: window.dueDate,
      postedAtCutoff,
      openingBalance: this.money(openingBalanceMinor, card.currency),
      closingBalance: this.money(closingBalanceMinor, card.currency),
      minimumPaymentDue,
      cycleDebitTotal: this.money(totals.debitMinor, card.currency),
      cycleCreditTotal: this.money(totals.creditMinor, card.currency),
      cycleNetChange: this.money(totals.netMinor, card.currency),
      includedJournalEntryIds: includedEntries.map((entry) => entry.id),
      lateJournalEntryIds: lateEntryIds,
    };

    await this.database.withTransactionAsync(async () => {
      await this.insertCreditCardStatement(statement);
      await this.logOperation(
        "POST",
        statement.workspaceId,
        "credit_card_statement",
        statement.id,
        statement.sync.revision,
        statement.sync.dependsOnChangeIds,
        canonicalJson(statement),
      );
    });
    return statement;
  }

  private async postStatementCharge(
    statement: CreditCardStatement,
    kind: "CARD_INTEREST" | "CARD_FEE",
    asOfDate: string,
    expenseAccountId: string,
    amount: CreditCardStatement["closingBalance"],
  ): Promise<PostJournalResult> {
    const idempotencyKey = `statement-charge:${statement.id}:${kind.toLowerCase()}`;
    const existingBatch = await this.getJournalBatchByKey(idempotencyKey);
    if (existingBatch !== null) {
      return { posted: false, duplicate: true, batchId: existingBatch.id };
    }

    const postedAt = this.now();
    const schemaVersion = await this.getSchemaVersion();
    const transactionId = this.id();
    const accounts = await this.listAccounts(statement.workspaceId, true);
    const workspace = await this.getWorkspace(statement.workspaceId);
    if (workspace === null) throw new NotFoundError("workspace", statement.workspaceId);
    if (workspace.reportingCurrency !== amount.currency) {
      throw new ConflictError("Statement charges require card and workspace reporting currencies to match");
    }
    const context = {
      workspaceId: statement.workspaceId,
      reportingCurrency: workspace.reportingCurrency,
      financialDate: asOfDate,
      postedAt,
      clientId: this.clientId,
      source: "card-statement",
      correlationId: statement.id,
      id: () => this.id(),
    };
    const memo = kind === "CARD_INTEREST"
      ? `Statement ${statement.statementDate} interest`
      : `Statement ${statement.statementDate} late fee`;
    const entry = kind === "CARD_INTEREST"
      ? buildCreditCardInterest(context, accounts, {
          transactionId,
          memo,
          cardLiabilityAccountId: statement.liabilityAccountId,
          expenseAccountId,
          amount,
          rates: {},
        })
      : buildCreditCardFee(context, accounts, {
          transactionId,
          memo,
          cardLiabilityAccountId: statement.liabilityAccountId,
          expenseAccountId,
          amount,
          rates: {},
        });
    const transaction: Transaction = {
      id: transactionId,
      workspaceId: statement.workspaceId,
      createdAt: postedAt,
      updatedAt: postedAt,
      schemaVersion,
      source: "card-statement",
      correlationId: statement.id,
      sync: this.sync(postedAt, 0, [statement.sync.changeId]),
      type: kind,
      financialDate: asOfDate,
      description: memo,
      amount,
      accountId: statement.liabilityAccountId,
      splits: [],
      journalEntryIds: [entry.id],
      idempotencyKey,
    };
    const batch: JournalBatch = {
      id: this.id(),
      workspaceId: statement.workspaceId,
      createdAt: postedAt,
      updatedAt: postedAt,
      schemaVersion,
      source: "card-statement",
      correlationId: statement.id,
      sync: this.sync(postedAt, 0, [statement.sync.changeId, transaction.sync.changeId]),
      transactionId,
      entries: [entry],
      idempotencyKey,
    };
    return this.postJournalBatch(batch, transaction);
  }

  public async applyCreditCardStatementCharges(
    request: CreditCardStatementChargeRequest,
  ): Promise<CreditCardStatementChargeResult> {
    await this.ready();
    assertUuid(request.statementId, "statementId");
    assertFinancialDate(request.asOfDate, "asOfDate");

    const statement = await this.getCreditCardStatement(request.statementId);
    if (statement === null) throw new NotFoundError("credit card statement", request.statementId);
    const card = await this.getCreditCard(statement.creditCardId);
    if (card === null) throw new NotFoundError("credit card", statement.creditCardId);

    if (
      (request.interestAmount === undefined) !== (request.interestExpenseAccountId === undefined)
    ) {
      throw new ConflictError("Interest posting requires both an expense account and amount");
    }
    if (
      (request.lateFeeAmount === undefined) !== (request.lateFeeExpenseAccountId === undefined)
    ) {
      throw new ConflictError("Late-fee posting requires both an expense account and amount");
    }

    const through = request.asOfDate < statement.dueDate ? request.asOfDate : statement.dueDate;
    const paymentEntries = await this.getJournalEntries(
      statement.workspaceId,
      this.dayAfter(statement.statementDate),
      through,
    );
    const paidMinor = paymentEntries.reduce((sum, entry) => {
      let total = sum;
      for (const posting of entry.postings) {
        if (posting.accountId !== statement.liabilityAccountId || posting.side !== "DEBIT") continue;
        total += posting.accountAmount.amountMinor;
      }
      return total;
    }, 0);
    const progress = calculateCreditCardPaymentProgress(
      statement.minimumPaymentDue,
      paidMinor,
      statement.dueDate,
      request.asOfDate,
    );

    const interestEligible = progress.isLate && statement.closingBalance.amountMinor > 0;
    const lateFeeEligible = interestEligible;

    if (!interestEligible && request.interestAmount !== undefined) {
      throw new ConflictError("Interest may only be posted after an overdue minimum-payment shortfall");
    }
    if (!lateFeeEligible && request.lateFeeAmount !== undefined) {
      throw new ConflictError("Late fees may only be posted after an overdue minimum-payment shortfall");
    }

    let interestPosting: PostJournalResult | undefined;
    let lateFeePosting: PostJournalResult | undefined;
    if (request.interestAmount !== undefined && request.interestExpenseAccountId !== undefined) {
      assertMoney(request.interestAmount, "interestAmount");
      if (
        request.interestAmount.amountMinor <= 0 ||
        request.interestAmount.currency !== statement.closingBalance.currency ||
        request.interestAmount.scale !== statement.closingBalance.scale
      ) {
        throw new ConflictError("Interest amount must be positive and match the statement currency and scale");
      }
      interestPosting = await this.postStatementCharge(
        statement,
        "CARD_INTEREST",
        request.asOfDate,
        request.interestExpenseAccountId,
        request.interestAmount,
      );
    }
    if (request.lateFeeAmount !== undefined && request.lateFeeExpenseAccountId !== undefined) {
      assertMoney(request.lateFeeAmount, "lateFeeAmount");
      if (
        request.lateFeeAmount.amountMinor <= 0 ||
        request.lateFeeAmount.currency !== statement.closingBalance.currency ||
        request.lateFeeAmount.scale !== statement.closingBalance.scale
      ) {
        throw new ConflictError("Late-fee amount must be positive and match the statement currency and scale");
      }
      lateFeePosting = await this.postStatementCharge(
        statement,
        "CARD_FEE",
        request.asOfDate,
        request.lateFeeExpenseAccountId,
        request.lateFeeAmount,
      );
    }

    return {
      statement,
      assessedAt: request.asOfDate,
      paidByDueDate: this.money(paidMinor, statement.closingBalance.currency),
      minimumPaymentShortfall: this.money(progress.shortfallMinor, statement.closingBalance.currency),
      interestEligible,
      lateFeeEligible,
      ...(interestPosting === undefined ? {} : { interestPosting }),
      ...(lateFeePosting === undefined ? {} : { lateFeePosting }),
    };
  }

  public async commitImportBatch(request: ImportCommitRequest): Promise<ImportCommitResult> {
    await this.ready();
    if (!request.batchId.trim()) throw new ConflictError("Import batchId is required");
    if (!request.workspaceId.trim()) throw new ConflictError("Import workspaceId is required");
    if (request.rows.length === 0) throw new ConflictError("Import batch must contain at least one source row");
    const maxRows = request.maxRowsPerBatch ?? 100;
    if (!Number.isSafeInteger(maxRows) || maxRows < 1 || maxRows > 100) {
      throw new ConflictError("Import batch size must be between 1 and 100 rows");
    }
    if (request.rows.length > maxRows) {
      throw new ConflictError(`Import batch exceeds the bounded maximum of ${maxRows} rows`);
    }
    const sourceRowIds = new Set<string>();
    for (const row of request.rows) {
      if (!row.sourceRowId.trim()) throw new ConflictError("Every import row requires a stable sourceRowId");
      if (sourceRowIds.has(row.sourceRowId)) throw new ConflictError(`Duplicate sourceRowId ${row.sourceRowId}`);
      sourceRowIds.add(row.sourceRowId);
    }

    const now = this.now();
    const payload = canonicalJson({
      batchId: request.batchId,
      workspaceId: request.workspaceId,
      source: request.source,
      mappings: request.mappings,
      rows: request.rows,
    });
    let retryCount = 0;
    const existingBatchRow = await this.database.getFirstAsync(
      "SELECT status, retry_count, payload FROM import_batches WHERE id = ?",
      [request.batchId],
    );
    if (existingBatchRow !== null) {
      const existingWorkspace = await this.database.getFirstAsync(
        "SELECT workspace_id FROM import_batches WHERE id = ?",
        [request.batchId],
      );
      if (String(existingWorkspace?.["workspace_id"]) !== request.workspaceId) {
        throw new IdempotencyConflictError("Import batchId belongs to a different workspace");
      }
      if (String(existingBatchRow["payload"]) !== payload) {
        throw new IdempotencyConflictError("Import batchId was already used for different data");
      }
      retryCount = Number(existingBatchRow["retry_count"]) + 1;
    }

    await this.database.withTransactionAsync(async () => {
      if (existingBatchRow === null) {
        await this.database.runAsync(
          `INSERT INTO import_batches
           (id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at, payload)
           VALUES (?, ?, ?, 'pending', ?, 0, NULL, ?, ?, ?)`,
          [request.batchId, request.workspaceId, request.source, canonicalJson(request.mappings), now, now, payload],
        );
      } else {
        await this.database.runAsync(
          "UPDATE import_batches SET status = 'pending', retry_count = ?, updated_at = ?, last_error = NULL WHERE id = ?",
          [retryCount, now, request.batchId],
        );
      }

      for (const row of request.rows) {
        const existingRow = await this.database.getFirstAsync(
          "SELECT source_row_id, outcome FROM import_rows WHERE source_row_id = ?",
          [row.sourceRowId],
        );
        if (existingRow !== null) continue;
        const explicit = row.outcome?.toLowerCase();
        const outcome = explicit === "rejected" || explicit === "skipped" || explicit === "duplicate"
          ? explicit
          : row.journalBatch === undefined
            ? "skipped"
            : "pending";
        await this.database.runAsync(
          `INSERT INTO import_rows
           (batch_id, source_row_id, workspace_id, source_row_number, fingerprint, outcome,
            validation_payload, journal_batch_id, transaction_id, attempt_count, last_error, created_at, updated_at, payload)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`,
          [
            request.batchId,
            row.sourceRowId,
            request.workspaceId,
            row.sourceRowNumber,
            row.fingerprint ?? null,
            outcome,
            canonicalJson(row.issues ?? []),
            row.journalBatch?.id ?? null,
            row.transaction?.id ?? null,
            now,
            now,
            canonicalJson(row),
          ],
        );
      }
    });

    const seenFingerprints = new Set<string>();
    let failedRows = 0;
    let batchFailedError: string | undefined;
    for (const row of request.rows) {
      const explicit = row.outcome?.toLowerCase();
      if (explicit === "rejected" || explicit === "skipped" || explicit === "duplicate") continue;

      if (row.journalBatch === undefined) continue;
      if (row.fingerprint !== undefined && seenFingerprints.has(row.fingerprint)) {
        await this.database.runAsync(
          "UPDATE import_rows SET outcome = 'duplicate', updated_at = ?, attempt_count = attempt_count + 1 WHERE source_row_id = ?",
          [this.now(), row.sourceRowId],
        );
        continue;
      }

      if (row.fingerprint !== undefined) {
        const alreadyImported = await this.database.getFirstAsync(
          "SELECT source_row_id FROM import_rows WHERE workspace_id = ? AND fingerprint = ? AND outcome = 'imported' AND source_row_id != ?",
          [request.workspaceId, row.fingerprint, row.sourceRowId],
        );
        if (alreadyImported !== null && row.duplicateDecision !== "IMPORT_AS_NEW") {
          await this.database.runAsync(
            "UPDATE import_rows SET outcome = 'duplicate', updated_at = ?, attempt_count = attempt_count + 1 WHERE source_row_id = ?",
            [this.now(), row.sourceRowId],
          );
          seenFingerprints.add(row.fingerprint);
          continue;
        }
      }

      await this.database.runAsync(
        "UPDATE import_rows SET outcome = 'pending', attempt_count = attempt_count + 1, updated_at = ? WHERE source_row_id = ?",
        [this.now(), row.sourceRowId],
      );
      try {
        await this.postJournalBatch(row.journalBatch, row.transaction);
        await this.database.runAsync(
          "UPDATE import_rows SET outcome = 'imported', last_error = NULL, updated_at = ? WHERE source_row_id = ?",
          [this.now(), row.sourceRowId],
        );
        if (row.fingerprint !== undefined) seenFingerprints.add(row.fingerprint);
      } catch (error) {
        failedRows += 1;
        const failureMessage = error instanceof Error ? error.message : "Import journal could not be posted";
        batchFailedError = failureMessage;
        await this.database.withTransactionAsync(async () => {
          await this.database.runAsync(
            "UPDATE import_rows SET outcome = 'failed', last_error = ?, updated_at = ? WHERE source_row_id = ?",
            [failureMessage, this.now(), row.sourceRowId],
          );
          await this.database.runAsync(
            "UPDATE import_batches SET status = 'failed', last_error = ?, updated_at = ? WHERE id = ?",
            [failureMessage, this.now(), request.batchId],
          );
        });
        break;
      }
    }

    if (batchFailedError === undefined) {
      await this.database.runAsync(
        "UPDATE import_batches SET status = 'committed', last_error = NULL, updated_at = ? WHERE id = ?",
        [this.now(), request.batchId],
      );
    }

    const rows = await this.listImportRows(request.batchId);
    const batch = await this.getImportBatch(request.batchId);
    if (batch === null) throw new StorageError("The import audit batch could not be loaded");
    return {
      batch,
      rows,
      importedRows: rows.filter((row) => row.outcome === "imported").length,
      rejectedRows: rows.filter((row) => row.outcome === "rejected").length,
      duplicateRows: rows.filter((row) => row.outcome === "duplicate").length,
      skippedRows: rows.filter((row) => row.outcome === "skipped").length,
      failedRows,
    };
  }

  public commitImport(request: ImportCommitRequest): Promise<ImportCommitResult> {
    return this.commitImportBatch(request);
  }

  public async getImportBatch(batchId: string): Promise<ImportBatchAudit | null> {
    await this.ready();
    const row = await this.database.getFirstAsync(
      `SELECT id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at
       FROM import_batches WHERE id = ?`,
      [batchId],
    );
    if (row === null) return null;
    return {
      id: String(row["id"]),
      workspaceId: String(row["workspace_id"]),
      source: String(row["source"]),
      status: String(row["status"]) as ImportBatchAudit["status"],
      mappings: JSON.parse(String(row["mappings"])) as ImportBatchAudit["mappings"],
      retryCount: Number(row["retry_count"]),
      ...(row["last_error"] === null ? {} : { lastError: String(row["last_error"]) }),
      createdAt: String(row["created_at"]),
      updatedAt: String(row["updated_at"]),
    };
  }

  public async listImportRows(batchId: string): Promise<readonly ImportRowAudit[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      `SELECT batch_id, workspace_id, source_row_number, source_row_id, fingerprint, outcome,
              validation_payload, journal_batch_id, transaction_id, attempt_count, last_error,
              created_at, updated_at, payload
       FROM import_rows WHERE batch_id = ? ORDER BY source_row_number, rowid`,
      [batchId],
    );
    return rows.map((row): ImportRowAudit => {
      const issues = JSON.parse(String(row["validation_payload"])) as readonly ImportRowAudit["issues"][number][];
      const payload = JSON.parse(String(row["payload"])) as { rawValues?: Readonly<Record<string, string>> };
      return {
        batchId: String(row["batch_id"]),
        workspaceId: String(row["workspace_id"]),
        sourceRowNumber: Number(row["source_row_number"]),
        sourceRowId: String(row["source_row_id"]),
        ...(row["fingerprint"] === null ? {} : { fingerprint: String(row["fingerprint"]) }),
        outcome: String(row["outcome"]) as ImportRowAudit["outcome"],
        rawValues: payload.rawValues ?? {},
        issues,
        ...(row["journal_batch_id"] === null ? {} : { journalBatchId: String(row["journal_batch_id"]) }),
        ...(row["transaction_id"] === null ? {} : { transactionId: String(row["transaction_id"]) }),
        attemptCount: Number(row["attempt_count"]),
        ...(row["last_error"] === null ? {} : { lastError: String(row["last_error"]) }),
        createdAt: String(row["created_at"]),
        updatedAt: String(row["updated_at"]),
      };
    });
  }

  public async createRecurringRule(rule: RecurringRule): Promise<RecurringRule> {
    await this.ready();
    const template = await this.getTransaction(rule.templateTransactionId);
    if (template === null || template.workspaceId !== rule.workspaceId) {
      throw new NotFoundError("transaction", rule.templateTransactionId);
    }
    if (template.type !== "INCOME" && template.type !== "EXPENSE") {
      throw new ConflictError("Recurring templates support only income and expense transactions");
    }
    const timestamp = this.now();
    const normalized: RecurringRule = {
      ...rule,
      createdAt: rule.createdAt ?? timestamp,
      updatedAt: timestamp,
      schemaVersion: await this.getSchemaVersion(),
      source: rule.source ?? "local",
      missedDateBehavior: "SKIP",
      nextOccurrence: rule.nextOccurrence ?? rule.startsOn,
      sync: {
        ...rule.sync,
        revision: rule.sync.revision ?? 1,
        updatedByClientId: this.clientId,
        changeId: rule.sync.changeId ?? this.id(),
        status: "local-only",
        dependsOnChangeIds: rule.sync.dependsOnChangeIds ?? [],
      },
    };
    assertRecurringRule(normalized);
    if (normalized.endsOn !== undefined && normalized.endsOn < normalized.startsOn) {
      throw new ConflictError("Recurrence end date may not precede its start date");
    }
    return this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `INSERT INTO recurring_rules
         (id, workspace_id, template_transaction_id, frequency, next_occurrence, state, archived_at,
          created_at, updated_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normalized.id,
          normalized.workspaceId,
          normalized.templateTransactionId,
          normalized.frequency,
          normalized.nextOccurrence ?? null,
          normalized.state,
          normalized.archivedAt ?? null,
          normalized.createdAt,
          normalized.updatedAt,
          serializeRecord(normalized),
        ],
      );
      await this.logOperation("UPSERT", normalized.workspaceId, "recurring_rule", normalized.id,
        normalized.sync.revision, normalized.sync.dependsOnChangeIds, canonicalJson(normalized));
      return normalized;
    });
  }

  public async getRecurringRule(id: string): Promise<RecurringRule | null> {
    await this.ready();
    const row = await this.database.getFirstAsync(
      "SELECT payload FROM recurring_rules WHERE id = ?",
      [id],
    );
    return parseRecord<RecurringRule>(row, "recurring_rule");
  }

  public async listRecurringRules(workspaceId: string, includeArchived = false): Promise<readonly RecurringRule[]> {
    await this.ready();
    const rows = includeArchived
      ? await this.database.getAllAsync("SELECT payload FROM recurring_rules WHERE workspace_id = ? ORDER BY created_at, id", [workspaceId])
      : await this.database.getAllAsync("SELECT payload FROM recurring_rules WHERE workspace_id = ? AND archived_at IS NULL ORDER BY created_at, id", [workspaceId]);
    return rows.map((row) => parseRecord<RecurringRule>(row, "recurring_rule")!)
  }

  public async updateRecurringRule(rule: RecurringRule): Promise<RecurringRule> {
    await this.ready();
    const current = await this.getRecurringRule(rule.id);
    if (current === null) throw new NotFoundError("recurring_rule", rule.id);
    if (current.workspaceId !== rule.workspaceId || current.templateTransactionId !== rule.templateTransactionId) {
      throw new ConflictError("Recurring rule identity and template are immutable");
    }
    const normalized: RecurringRule = {
      ...rule,
      updatedAt: this.now(),
      schemaVersion: await this.getSchemaVersion(),
      missedDateBehavior: "SKIP",
      sync: {
        ...rule.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        status: "local-only",
      },
    };
    assertRecurringRule(normalized);
    return this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `UPDATE recurring_rules SET frequency = ?, next_occurrence = ?, state = ?, archived_at = ?, updated_at = ?, payload = ?
         WHERE id = ?`,
        [normalized.frequency, normalized.nextOccurrence ?? null, normalized.state, normalized.archivedAt ?? null,
          normalized.updatedAt, serializeRecord(normalized), normalized.id],
      );
      await this.logOperation("UPSERT", normalized.workspaceId, "recurring_rule", normalized.id,
        normalized.sync.revision, normalized.sync.dependsOnChangeIds, canonicalJson(normalized));
      return normalized;
    });
  }

  private async setRecurringState(id: string, state: "PAUSED" | "ENDED", timestamp: string): Promise<RecurringRule> {
    const current = await this.getRecurringRule(id);
    if (current === null) throw new NotFoundError("recurring_rule", id);
    return this.updateRecurringRule({
      ...current,
      state,
      updatedAt: timestamp,
    });
  }

  public pauseRecurringRule(id: string, pausedAt = this.now()): Promise<RecurringRule> {
    return this.setRecurringState(id, "PAUSED", pausedAt);
  }

  public endRecurringRule(id: string, endedAt = this.now()): Promise<RecurringRule> {
    return this.setRecurringState(id, "ENDED", endedAt);
  }

  public async resumeRecurringRule(id: string, resumedAt = this.now()): Promise<RecurringRule> {
    const current = await this.getRecurringRule(id);
    if (current === null) throw new NotFoundError("recurring_rule", id);
    if (current.state === "ENDED") throw new ConflictError("An ended recurrence cannot be resumed");
    return this.updateRecurringRule({ ...current, state: "ACTIVE", updatedAt: resumedAt });
  }

  public async previewRecurringRule(id: string, through: string, limit?: number): Promise<readonly string[]> {
    const rule = await this.getRecurringRule(id);
    if (rule === null) throw new NotFoundError("recurring_rule", id);
    return previewRecurringDates(rule, through, limit);
  }

  public async listRecurringOccurrences(ruleId: string): Promise<readonly RecurringOccurrence[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      "SELECT payload FROM recurring_occurrences WHERE rule_id = ? ORDER BY occurrence_date, id",
      [ruleId],
    );
    return rows.map((row) => parseRecord<RecurringOccurrence>(row, "recurring_occurrence")!)
  }

  public async generateRecurringOccurrences(ruleId: string, through?: string): Promise<readonly RecurringOccurrence[]> {
    await this.ready();
    const rule = await this.getRecurringRule(ruleId);
    if (rule === null) throw new NotFoundError("recurring_rule", ruleId);
    if (rule.state !== "ACTIVE") return [];

    const template = await this.getTransaction(rule.templateTransactionId);
    if (template === null || template.workspaceId !== rule.workspaceId ||
      (template.type !== "INCOME" && template.type !== "EXPENSE")) {
      throw new ConflictError("Recurring template is unavailable or unsupported");
    }
    const throughDate = through ?? this.now().slice(0, 10);
    assertFinancialDate(throughDate, "through");
    const existing = await this.listRecurringOccurrences(ruleId);
    let scheduleRule = rule;
    if (rule.missedDateBehavior === "SKIP" &&
      rule.nextOccurrence !== undefined &&
      rule.nextOccurrence < throughDate) {
      let cursor = rule.nextOccurrence;
      for (let guard = 0; guard < 366 && cursor < throughDate; guard += 1) {
        const candidate = nextRecurrenceDate({ ...rule, nextOccurrence: cursor }, cursor);
        if (candidate === null) break;
        cursor = candidate;
      }
      scheduleRule = cursor >= throughDate
        ? { ...rule, nextOccurrence: cursor }
        : rule;
    }
    const preview = previewRecurringDates(scheduleRule, throughDate, rule.occurrenceLimit);
    const generated: RecurringOccurrence[] = [];

    for (const date of preview) {
      if (existing.some((item) => item.occurrenceDate === date) ||
        generated.some((item) => item.occurrenceDate === date)) continue;
      if (rule.occurrenceLimit !== undefined &&
        existing.filter((item) => item.status === "GENERATED").length + generated.length >= rule.occurrenceLimit) break;

      const timestamp = this.now();
      const schemaVersion = await this.getSchemaVersion();
      const transactionId = this.id();
      const batchId = this.id();
      const idempotencyKey = `recurring:${rule.id}:${date}`;
      const splitIds = template.splits.map(() => this.id());
      const transactionSplits = template.splits.map((split, index) => ({
        ...split,
        id: splitIds[index]!,
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion,
        source: "recurring",
        correlationId: rule.id,
        sync: {
          revision: 0,
          originClientId: this.clientId,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only" as const,
          dependsOnChangeIds: [rule.sync.changeId],
        },
      }));
      const transaction: Transaction = {
        ...template,
        id: transactionId,
        financialDate: date,
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion,
        source: "recurring",
        correlationId: rule.id,
        splits: transactionSplits,
        journalEntryIds: [],
        idempotencyKey,
        sync: {
          revision: 0,
          originClientId: this.clientId,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only",
          dependsOnChangeIds: [rule.sync.changeId],
        },
      };

      const workspace = await this.getWorkspace(rule.workspaceId);
      if (workspace === null) throw new NotFoundError("workspace", rule.workspaceId);
      const accounts = await this.listAccounts(rule.workspaceId, true);
      const context = {
        workspaceId: rule.workspaceId,
        reportingCurrency: workspace.reportingCurrency,
        financialDate: date,
        postedAt: timestamp,
        clientId: this.clientId,
        source: "recurring",
        correlationId: rule.id,
        id: () => this.id(),
      };
      const allocations = transaction.splits.map((split) => ({
        categoryAccountId: split.categoryId,
        amount: split.amount,
        ...(split.note === undefined ? {} : { memo: split.note }),
      }));
      const entry = template.type === "INCOME"
        ? buildIncomeEntry(context, accounts, {
            transactionId,
            memo: template.description,
            receivingAccountId: template.accountId!,
            amount: template.amount,
            allocations,
            rates: {},
          })
        : template.accountId !== undefined &&
          accounts.find((account) => account.id === template.accountId)?.type === "CREDIT_CARD"
          ? buildCreditCardPurchase(context, accounts, {
              transactionId,
              memo: template.description,
              cardLiabilityAccountId: template.accountId,
              expenseAllocations: allocations,
              rates: {},
            })
          : buildExpenseEntry(context, accounts, {
              transactionId,
              memo: template.description,
              payingAccountId: template.accountId!,
              amount: template.amount,
              allocations,
              rates: {},
            });
      const journalBatch: JournalBatch = {
        id: batchId,
        workspaceId: rule.workspaceId,
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion,
        source: "recurring",
        correlationId: rule.id,
        sync: {
          revision: 0,
          originClientId: this.clientId,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only",
          dependsOnChangeIds: [rule.sync.changeId],
        },
        transactionId,
        entries: [entry],
        idempotencyKey,
      };
      const occurrence: RecurringOccurrence = {
        id: this.id(),
        workspaceId: rule.workspaceId,
        ruleId: rule.id,
        occurrenceDate: date,
        transactionId,
        journalBatchId: batchId,
        status: "GENERATED",
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion: await this.getSchemaVersion(),
        source: "recurring",
        correlationId: rule.id,
        sync: {
          revision: 0,
          originClientId: this.clientId,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only",
          dependsOnChangeIds: [rule.sync.changeId],
        },
      };

      await this.postJournalBatch(
        journalBatch,
        { ...transaction, journalEntryIds: [entry.id] },
        [],
        occurrence,
      );
      generated.push(occurrence);
    }

    if (generated.length > 0) {
      const next = nextRecurrenceDate(rule, generated.at(-1)!.occurrenceDate);
      await this.updateRecurringRule(
        next === null
          ? { ...rule, state: "ENDED" }
          : rule.nextOccurrence === next
            ? rule
            : { ...rule, nextOccurrence: next },
      );
    }
    return this.listRecurringOccurrences(ruleId);
  }

  public async postJournalBatch(
    batch: JournalBatch,
    transaction?: Transaction,
    refundRelations: readonly RefundRelation[] = [],
    recurringOccurrence?: RecurringOccurrence,
  ): Promise<PostJournalResult> {
    await this.ready();
    const existing = await this.getJournalBatch(batch.id);
    if (existing !== null || (await this.getJournalBatchByKey(batch.idempotencyKey)) !== null) {
      const existingKey = await this.getJournalBatchByKey(batch.idempotencyKey);
      if (existingKey === null || canonicalJson(existingKey) !== canonicalJson(batch)) {
        throw new IdempotencyConflictError();
      }
      if (transaction !== undefined) {
        const storedTransaction = await this.getTransaction(transaction.id);
        if (storedTransaction === null || canonicalJson(storedTransaction) !== canonicalJson(transaction)) {
          throw new IdempotencyConflictError();
        }
      }
      const storedRelations = await this.listRefundRelations(undefined);
      const relationsForRefund = storedRelations
        .filter((relation) => relation.refundTransactionId === batch.transactionId)
        .sort((left, right) => left.id.localeCompare(right.id));
      const expectedRelations = [...refundRelations].sort((left, right) => left.id.localeCompare(right.id));
      if (canonicalJson(relationsForRefund) !== canonicalJson(expectedRelations)) {
        throw new IdempotencyConflictError("Refund relation data differs from the previously posted batch");
      }
      if (recurringOccurrence !== undefined) {
        await this.database.withTransactionAsync(async () => {
          await this.database.runAsync(
            `INSERT INTO recurring_occurrences
             (id, workspace_id, rule_id, occurrence_date, transaction_id, journal_batch_id, status,
              created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(rule_id, occurrence_date) DO NOTHING`,
            [
              recurringOccurrence.id,
              recurringOccurrence.workspaceId,
              recurringOccurrence.ruleId,
              recurringOccurrence.occurrenceDate,
              recurringOccurrence.transactionId ?? null,
              recurringOccurrence.journalBatchId ?? null,
              recurringOccurrence.status,
              recurringOccurrence.createdAt,
              recurringOccurrence.updatedAt,
              serializeRecord(recurringOccurrence),
            ],
          );
        });
      }
      return { posted: false, duplicate: true, batchId: existingKey.id };
    }
    if (transaction !== undefined) {
      assertTransaction(transaction);
      if (transaction.workspaceId !== batch.workspaceId || transaction.id !== batch.transactionId) {
        throw new ConflictError("Transaction and journal batch do not match");
      }
      const categories = await this.listCategories(transaction.workspaceId, true);
      const hierarchy = new Map(describeCategoryHierarchy(categories).map((entry) => [entry.category.id, entry]));
      for (const split of transaction.splits) {
        const category = categories.find((item) => item.id === split.categoryId);
        if (
          category === undefined ||
          category.workspaceId !== transaction.workspaceId ||
          category.type !== split.categoryType
        ) {
          throw new ConflictError("Split category is unavailable or incompatible.");
        }
        if (hierarchy.get(category.id)?.role === "PARENT") {
          throw new ConflictError(
            "A parent category with active children cannot receive postings. Select an exact leaf category instead.",
          );
        }
        const expectedCategoryType =
          transaction.type === "INCOME"
            ? "INCOME"
            : transaction.type === "EXPENSE"
              ? "EXPENSE"
              : undefined;
        if (expectedCategoryType !== undefined && category.type !== expectedCategoryType) {
          throw new ConflictError("Split category type is incompatible with the transaction.");
        }
      }
      const accounts = await this.listAccounts(transaction.workspaceId, true);
      const accountMap = new Map(accounts.map((account) => [account.id, account]));
      if (transaction.type === "CARD_REPAYMENT") {
        if (transaction.splits.length !== 0) {
          throw new ConflictError("A card repayment cannot contain expense or income splits");
        }
        if (transaction.accountId === undefined) {
          throw new ConflictError("A card repayment requires a funding asset account");
        }
        const funding = accountMap.get(transaction.accountId);
        if (funding === undefined || funding.classification !== "ASSET" || funding.workspaceId !== transaction.workspaceId) {
          throw new ConflictError("Card repayment must be funded from a workspace asset");
        }
        for (const entry of batch.entries) {
          if (entry.kind !== "CARD_REPAYMENT") {
            throw new ConflictError("Card repayment transaction must contain only repayment journals");
          }
          const cardPostings = entry.postings.filter((posting) => {
            const account = accountMap.get(posting.accountId);
            return account?.classification === "LIABILITY" && account.type === "CREDIT_CARD";
          });
          if (cardPostings.length !== 1) {
            throw new ConflictError("Card repayment must debit exactly one linked credit-card liability");
          }
          const cardPosting = cardPostings[0]!;
          const card = accountMap.get(cardPosting.accountId);
          if (card?.workspaceId !== transaction.workspaceId) {
            throw new ConflictError("Card repayment liability must belong to the transaction workspace");
          }
          if (!cardPostings.every((posting) => posting.side === "DEBIT")) {
            throw new ConflictError("Card repayment must debit the card liability");
          }
          if (!entry.postings.some((posting) =>
            posting.accountId === transaction.accountId &&
            posting.side === "CREDIT" &&
            posting.accountAmount.currency === transaction.amount.currency,
          )) {
            throw new ConflictError("Card repayment must credit the selected funding asset");
          }
          const existingEntries = await this.getJournalEntries(transaction.workspaceId, undefined, transaction.financialDate);
          const outstanding = calculateAccountBalance(card, existingEntries, transaction.financialDate).amountMinor;
          if (cardPosting.accountAmount.amountMinor > outstanding) {
            throw new ConflictError("Card repayment exceeds the ledger-derived outstanding balance");
          }
        }
      }
      if (batch.entries.some((entry) => entry.kind === "CARD_PURCHASE")) {
        if (transaction.type !== "EXPENSE") {
          throw new ConflictError("Card purchase must use an expense transaction");
        }
        if (transaction.accountId === undefined) {
          throw new ConflictError("Card purchase requires a linked card liability");
        }
        const card = accountMap.get(transaction.accountId);
        if (
          card === undefined ||
          card.workspaceId !== transaction.workspaceId ||
          card.classification !== "LIABILITY" ||
          card.type !== "CREDIT_CARD"
        ) {
          throw new ConflictError("Card purchase requires a linked credit-card liability");
        }
      }
      if (transaction.paymentModeId !== undefined) {
        const paymentMode = await this.getPaymentMode(transaction.paymentModeId);
        if (
          paymentMode === null ||
          paymentMode.workspaceId !== transaction.workspaceId ||
          !paymentMode.active ||
          paymentMode.archivedAt !== undefined
        ) {
          throw new ConflictError(
            "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
          );
        }
      }
    }
    if (transaction?.type === "REFUND" || refundRelations.length > 0) {
      if (transaction === undefined) {
        throw new ConflictError("Refund relations require their refund transaction");
      }
      if (transaction.type !== "REFUND" || refundRelations.length === 0) {
        throw new ConflictError("Every purchase refund must include durable split relations");
      }
    }
    try {
      await this.database.withTransactionAsync(async () => {
        const accounts = await this.listAccounts(batch.workspaceId, true);
        assertJournalBatch(batch, new Map(accounts.map((account) => [account.id, account])));
        if (transaction?.type === "REFUND") {
          await this.validateRefundPosting(transaction, batch, refundRelations);
        }
        await this.validateCorrectionBatch(batch);
        if (transaction !== undefined) {
          await this.database.runAsync(
          `INSERT INTO transactions (id, workspace_id, idempotency_key, financial_date, payload)
           VALUES (?, ?, ?, ?, ?)`,
          [
            transaction.id,
            transaction.workspaceId,
            transaction.idempotencyKey,
            transaction.financialDate,
            serializeRecord(transaction),
          ],
          );
        }
        await this.database.runAsync(
        `INSERT INTO journal_batches (id, workspace_id, transaction_id, idempotency_key, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [batch.id, batch.workspaceId, batch.transactionId, batch.idempotencyKey, serializeRecord(batch)],
        );
        for (const entry of batch.entries) {
          await this.database.runAsync(
          `INSERT INTO journal_entries
           (id, workspace_id, transaction_id, batch_id, financial_date, posted_at, reporting_currency, payload)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            entry.id,
            entry.workspaceId,
            entry.transactionId,
            batch.id,
            entry.financialDate,
            entry.postedAt,
            entry.reportingCurrency,
            serializeRecord(entry),
          ],
          );
          for (const posting of entry.postings) {
            await this.database.runAsync(
            `INSERT INTO journal_postings
             (id, workspace_id, entry_id, account_id, side, account_amount_minor, account_currency, financial_date, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              posting.id,
              posting.workspaceId,
              entry.id,
              posting.accountId,
              posting.side,
              posting.accountAmount.amountMinor,
              posting.accountAmount.currency,
              entry.financialDate,
              serializeRecord(posting),
            ],
            );
          }
        }
        for (const relation of refundRelations) {
          await this.database.runAsync(
            `INSERT INTO refund_relations
             (id, workspace_id, original_transaction_id, refund_transaction_id, original_split_id,
              amount_minor, currency, refund_policy, created_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              relation.id,
              relation.workspaceId,
              relation.originalTransactionId,
              relation.refundTransactionId,
              relation.originalSplitId,
              relation.amount.amountMinor,
              relation.amount.currency,
              relation.refundPolicy,
              relation.createdAt,
              serializeRecord(relation),
            ],
          );
          await this.logOperation(
            "POST",
            relation.workspaceId,
            "refund_relation",
            relation.id,
            relation.sync.revision,
            relation.sync.dependsOnChangeIds,
            canonicalJson(relation),
          );
        }
        if (recurringOccurrence !== undefined) {
          await this.database.runAsync(
            `INSERT INTO recurring_occurrences
             (id, workspace_id, rule_id, occurrence_date, transaction_id, journal_batch_id, status,
              created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(rule_id, occurrence_date) DO NOTHING`,
            [
              recurringOccurrence.id,
              recurringOccurrence.workspaceId,
              recurringOccurrence.ruleId,
              recurringOccurrence.occurrenceDate,
              recurringOccurrence.transactionId ?? null,
              recurringOccurrence.journalBatchId ?? null,
              recurringOccurrence.status,
              recurringOccurrence.createdAt,
              recurringOccurrence.updatedAt,
              serializeRecord(recurringOccurrence),
            ],
          );
        }
        await this.logOperation(
          "POST",
          batch.workspaceId,
          "journal_batch",
          batch.id,
          batch.sync.revision,
          batch.sync.dependsOnChangeIds,
        );
      });
    } catch (error) {
      if (error instanceof DatabaseError) throw error;
      const committedBatch = await this.getJournalBatchByKey(batch.idempotencyKey);
      if (committedBatch !== null && canonicalJson(committedBatch) === canonicalJson(batch)) {
        const storedTransaction = transaction === undefined ? undefined : await this.getTransaction(transaction.id);
        const storedRelations = (await this.listRefundRelations())
          .filter((relation) => relation.refundTransactionId === batch.transactionId)
          .sort((left, right) => left.id.localeCompare(right.id));
        const expectedRelations = [...refundRelations].sort((left, right) => left.id.localeCompare(right.id));
        if (
          (transaction === undefined || canonicalJson(storedTransaction) === canonicalJson(transaction)) &&
          canonicalJson(storedRelations) === canonicalJson(expectedRelations)
        ) {
          return { posted: false, duplicate: true, batchId: committedBatch.id };
        }
      }
      throw new StorageError("The journal batch could not be posted", { cause: error });
    }
    return { posted: true, duplicate: false, batchId: batch.id };
  }

  private async validateRefundPosting(
    refund: Transaction,
    batch: JournalBatch,
    relations: readonly RefundRelation[],
  ): Promise<void> {
    if (
      refund.refundedTransactionId === undefined ||
      refund.accountId === undefined ||
      relations.length === 0 ||
      batch.entries.some((entry) => entry.kind !== "REFUND")
    ) {
      throw new ConflictError("A purchase refund requires an original transaction, destination account, and refund journal");
    }
    const original = await this.getTransaction(refund.refundedTransactionId);
    if (
      original === null ||
      original.type !== "EXPENSE" ||
      original.workspaceId !== refund.workspaceId ||
      original.amount.currency !== refund.amount.currency
    ) {
      throw new ConflictError("Refund original transaction is unavailable or incompatible");
    }
    const originalSplits = new Map(original.splits.map((split) => [split.id, split]));
    if (originalSplits.size !== original.splits.length) {
      throw new ConflictError("Original transaction split IDs must be unique");
    }
    if (new Set(refund.splits.map((split) => split.id)).size !== refund.splits.length) {
      throw new ConflictError("Refund transaction split IDs must be unique");
    }
    const relationTotals = new Map<string, bigint>();
    const categoryTotals = new Map<string, bigint>();
    const relationIds = new Set<string>();
    const relatedSplitIds = new Set<string>();
    const policies = new Set<string>();
    let total = 0n;
    for (const relation of relations) {
      assertRefundRelation(relation);
      if (
        relationIds.has(relation.id) ||
        relatedSplitIds.has(relation.originalSplitId) ||
        relation.workspaceId !== refund.workspaceId ||
        relation.originalTransactionId !== original.id ||
        relation.refundTransactionId !== refund.id ||
        relation.amount.currency !== original.amount.currency
      ) {
        throw new ConflictError("Refund relation identity or original-currency amount is invalid");
      }
      relationIds.add(relation.id);
      relatedSplitIds.add(relation.originalSplitId);
      policies.add(relation.refundPolicy);
      const split = originalSplits.get(relation.originalSplitId);
      if (split === undefined || split.categoryType !== "EXPENSE") {
        throw new ConflictError("Refund relation references a missing or non-expense original split");
      }
      const amount = BigInt(relation.amount.amountMinor);
      total += amount;
      relationTotals.set(relation.originalSplitId, (relationTotals.get(relation.originalSplitId) ?? 0n) + amount);
      categoryTotals.set(split.categoryId, (categoryTotals.get(split.categoryId) ?? 0n) + amount);
    }
    if (policies.size !== 1 || total !== BigInt(refund.amount.amountMinor)) {
      throw new ConflictError("Refund relations must share one attribution policy and equal the refund amount");
    }
    const refundCategoryTotals = new Map<string, bigint>();
    for (const split of refund.splits) {
      if (split.categoryType !== "EXPENSE") throw new ConflictError("Purchase refund splits must be expenses");
      refundCategoryTotals.set(
        split.categoryId,
        (refundCategoryTotals.get(split.categoryId) ?? 0n) + BigInt(split.amount.amountMinor),
      );
    }
    if (
      categoryTotals.size !== refundCategoryTotals.size ||
      [...categoryTotals].some(([id, amount]) => refundCategoryTotals.get(id) !== amount)
    ) {
      throw new ConflictError("Refund relations must agree with the refund transaction's category splits");
    }
    for (const [splitId, currentAmount] of relationTotals) {
      const split = originalSplits.get(splitId)!;
      const priorRows = await this.database.getAllAsync(
        `SELECT amount_minor, currency FROM refund_relations
         WHERE workspace_id = ? AND original_transaction_id = ? AND original_split_id = ?`,
        [refund.workspaceId, original.id, splitId],
      );
      let previouslyRefunded = 0n;
      for (const row of priorRows) {
        if (String(row["currency"]) !== split.amount.currency) {
          throw new ConflictError("Stored refund relation currency does not match the original split");
        }
        const amount = Number(row["amount_minor"]);
        if (!Number.isSafeInteger(amount) || amount <= 0) {
          throw new ConflictError("Stored refund relation amount is invalid");
        }
        previouslyRefunded += BigInt(amount);
      }
      if (previouslyRefunded + currentAmount > BigInt(split.amount.amountMinor)) {
        throw new ConflictError("Refund exceeds the remaining refundable original split amount");
      }
    }
    const accounts = new Map((await this.listAccounts(refund.workspaceId, true)).map((account) => [account.id, account]));
    const destination = accounts.get(refund.accountId);
    if (
      destination === undefined ||
      (destination.classification !== "ASSET" && destination.classification !== "LIABILITY")
    ) {
      throw new ConflictError("Refund destination must be the explicitly selected asset or liability account");
    }
    const destinationPostings = batch.entries.flatMap((entry) =>
      entry.postings.filter((posting) => posting.accountId === destination.id && posting.side === "DEBIT"),
    );
    const destinationTotal = destinationPostings.reduce((sum, posting) => {
      if (posting.originalAmount.currency !== refund.amount.currency) {
        throw new ConflictError("Refund destination posting must use the original currency");
      }
      return sum + BigInt(posting.originalAmount.amountMinor);
    }, 0n);
    if (destinationTotal !== BigInt(refund.amount.amountMinor)) {
      throw new ConflictError("Refund journal must post the full amount to the explicitly selected destination");
    }
    for (const [categoryId, amount] of categoryTotals) {
      const credited = batch.entries.flatMap((entry) => entry.postings)
        .filter((posting) => posting.accountId === categoryId && posting.side === "CREDIT")
        .reduce((sum, posting) => {
          if (posting.originalAmount.currency !== refund.amount.currency) {
            throw new ConflictError("Refund category posting must use the original currency");
          }
          return sum + BigInt(posting.originalAmount.amountMinor);
        }, 0n);
      if (credited !== amount) {
        throw new ConflictError("Refund journal category postings must match original split allocations");
      }
    }
  }

  private async validateCorrectionBatch(batch: JournalBatch): Promise<void> {
    const reversals = batch.entries.filter((entry) => entry.kind === "REVERSAL");
    const corrections = batch.entries.filter((entry) => entry.kind === "CORRECTION");
    if (corrections.length === 0) {
      if (reversals.length > 0 && batch.entries.length !== reversals.length) {
        throw new ConflictError("A journal batch cannot mix reversals with unrelated entries");
      }
      return;
    }
    if (
      reversals.length !== 1 ||
      corrections.length !== 1 ||
      batch.entries.length !== 2 ||
      reversals[0]?.reversesJournalEntryId === undefined ||
      corrections[0]?.correctsJournalEntryId !== reversals[0].reversesJournalEntryId
    ) {
      throw new ConflictError("A correction batch must contain one linked reversal and one replacement");
    }
    const originalId = reversals[0].reversesJournalEntryId;
    const original = await this.database.getFirstAsync(
      "SELECT transaction_id FROM journal_entries WHERE id = ? AND workspace_id = ?",
      [originalId, batch.workspaceId],
    );
    if (original === null || String(original["transaction_id"]) !== batch.transactionId) {
      throw new ConflictError("Correction batch must reference a posted entry in its transaction");
    }
    const priorReversal = await this.database.getFirstAsync(
      `SELECT id FROM journal_entries
       WHERE workspace_id = ? AND json_extract(payload, '$.reversesJournalEntryId') = ?
       LIMIT 1`,
      [batch.workspaceId, originalId],
    );
    if (priorReversal !== null) {
      throw new ConflictError("A posted journal entry can be corrected only once");
    }
  }

  public async listRefundRelations(originalTransactionId?: string): Promise<readonly RefundRelation[]> {
    await this.ready();
    const values: SqliteValue[] = [];
    const where = originalTransactionId === undefined ? "" : " WHERE original_transaction_id = ?";
    if (originalTransactionId !== undefined) {
      assertUuid(originalTransactionId, "originalTransactionId");
      values.push(originalTransactionId);
    }
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM refund_relations${where} ORDER BY created_at, id`,
      values,
    );
    return rows.map((row) => parseRecord<RefundRelation>(row, "refund_relations") as RefundRelation);
  }

  private async getJournalBatchByKey(key: string): Promise<JournalBatch | null> {
    return parseRecord<JournalBatch>(
      await this.database.getFirstAsync("SELECT payload FROM journal_batches WHERE idempotency_key = ?", [key]),
      "journal_batches",
    );
  }

  public getJournalBatch(id: string): Promise<JournalBatch | null> {
    return this.getStored("journal_batches", id);
  }

  public async getJournalEntries(workspaceId: string, from?: string, through?: string): Promise<readonly JournalEntry[]> {
    await this.ready();
    if (from !== undefined) assertFinancialDate(from, "from");
    if (through !== undefined) assertFinancialDate(through, "through");
    const values: SqliteValue[] = [workspaceId];
    const clauses = ["workspace_id = ?"];
    if (from !== undefined) {
      clauses.push("financial_date >= ?");
      values.push(from);
    }
    if (through !== undefined) {
      clauses.push("financial_date <= ?");
      values.push(through);
    }
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM journal_entries WHERE ${clauses.join(" AND ")} ORDER BY financial_date, posted_at, rowid`,
      values,
    );
    return rows.map((row) => parseRecord<JournalEntry>(row, "journal_entries") as JournalEntry);
  }

  public getTransaction(id: string): Promise<Transaction | null> {
    return this.getStored("transactions", id);
  }

  public async listTransactions(
    workspaceId: string,
    from?: string,
    through?: string,
  ): Promise<readonly Transaction[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    if (from !== undefined) assertFinancialDate(from, "from");
    if (through !== undefined) assertFinancialDate(through, "through");
    const clauses = ["workspace_id = ?"];
    const values: SqliteValue[] = [workspaceId];
    if (from !== undefined) {
      clauses.push("financial_date >= ?");
      values.push(from);
    }
    if (through !== undefined) {
      clauses.push("financial_date <= ?");
      values.push(through);
    }
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM transactions
       WHERE ${clauses.join(" AND ")}
       ORDER BY financial_date DESC, rowid DESC`,
      values,
    );
    return rows.map((row) => parseRecord<Transaction>(row, "transactions") as Transaction);
  }

  public async readAccountBalance(accountId: string, asOf: string, from?: string): Promise<AccountBalance> {
    assertFinancialDate(asOf, "asOf");
    if (from !== undefined) assertFinancialDate(from, "from");
    const account = await this.getAccount(accountId);
    if (account === null) throw new NotFoundError("account", accountId);
    const entries = await this.getJournalEntries(account.workspaceId, from, asOf);
    return calculateAccountBalance(account, entries, asOf, from);
  }

  public getAccountBalance(accountId: string, asOf: string, from?: string): Promise<AccountBalance> {
    return this.readAccountBalance(accountId, asOf, from);
  }

  public async getAccountActivity(query: AccountActivityQuery): Promise<readonly AccountActivity[]> {
    await this.ready();
    assertUuid(query.accountId, "accountId");
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000 || !Number.isSafeInteger(offset) || offset < 0) {
      throw new ConflictError("Activity pagination is invalid");
    }
    if (query.from !== undefined) assertFinancialDate(query.from, "from");
    if (query.through !== undefined) assertFinancialDate(query.through, "through");
    const params: SqliteValue[] = [query.workspaceId, query.accountId];
    const predicates = ["p.workspace_id = ?", "p.account_id = ?"];
    if (query.from !== undefined) {
      predicates.push("p.financial_date >= ?");
      params.push(query.from);
    }
    if (query.through !== undefined) {
      predicates.push("p.financial_date <= ?");
      params.push(query.through);
    }
    params.push(limit, offset);
    const rows = await this.database.getAllAsync(
      `SELECT p.account_id, p.entry_id, e.transaction_id, p.financial_date, e.posted_at,
              json_extract(e.payload, '$.kind') AS kind, p.side, p.account_amount_minor, p.account_currency
       FROM journal_postings p JOIN journal_entries e ON e.id = p.entry_id
       WHERE ${predicates.join(" AND ")}
       ORDER BY p.financial_date DESC, e.posted_at DESC, p.rowid DESC LIMIT ? OFFSET ?`,
      params,
    );
    return rows.map((row): AccountActivity => ({
      accountId: String(row["account_id"]),
      entryId: String(row["entry_id"]),
      transactionId: String(row["transaction_id"]),
      financialDate: String(row["financial_date"]),
      postedAt: String(row["posted_at"]),
      kind: String(row["kind"]) as JournalEntry["kind"],
      side: row["side"] === "CREDIT" ? "CREDIT" : "DEBIT",
      amountMinor: Number(row["account_amount_minor"]),
      currency: String(row["account_currency"]),
    }));
  }

  public async createReconciliation(input: NewReconciliation): Promise<Reconciliation> {
    await this.ready();
    assertUuid(input.workspaceId, "workspaceId");
    assertUuid(input.accountId, "accountId");
    assertFinancialDate(input.statementDate, "statementDate");

    const includedIds = new Set<string>();
    for (const entryId of input.includedJournalEntryIds) {
      assertUuid(entryId, "includedJournalEntryId");
      if (includedIds.has(entryId)) {
        throw new ConflictError("Included journal entry IDs must be unique");
      }
      includedIds.add(entryId);
    }

    return this.database.withTransactionAsync(async () => {
      const account = await this.getAccount(input.accountId);
      if (account === null) throw new NotFoundError("account", input.accountId);
      if (account.workspaceId !== input.workspaceId) {
        throw new ConflictError("Reconciliation account must belong to the selected workspace");
      }
      if (await this.getWorkspace(input.workspaceId) === null) {
        throw new NotFoundError("workspace", input.workspaceId);
      }

      const entries = await this.getJournalEntries(input.workspaceId, undefined, input.statementDate);
      const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
      for (const entryId of includedIds) {
        const entry = entriesById.get(entryId);
        if (
          entry === undefined ||
          entry.workspaceId !== input.workspaceId ||
          entry.financialDate > input.statementDate ||
          !entry.postings.some((posting) => posting.accountId === account.id)
        ) {
          throw new ConflictError("Included entries must be posted to this account on or before the statement date");
        }
      }

      const calculated = calculateReconciliation(
        account,
        entries,
        input.statementDate,
        input.statementBalance,
      );
      const timestamp = this.now();
      const base = this.durable(input.workspaceId, timestamp);
      const reconciliation: Reconciliation = {
        ...base,
        accountId: account.id,
        statementDate: input.statementDate,
        statementBalance: { ...input.statementBalance },
        ledgerBalance: calculated.ledgerBalance,
        difference: calculated.difference,
        status: "OPEN",
        includedJournalEntryIds: [...includedIds],
      };
      assertReconciliation(reconciliation);
      await this.database.runAsync(
        `INSERT INTO reconciliation_sessions
         (id, workspace_id, account_id, statement_date, status, created_at, updated_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          reconciliation.id,
          reconciliation.workspaceId,
          reconciliation.accountId,
          reconciliation.statementDate,
          reconciliation.status,
          reconciliation.createdAt,
          reconciliation.updatedAt,
          serializeRecord(reconciliation),
        ],
      );
      await this.logOperation(
        "UPSERT",
        reconciliation.workspaceId,
        "reconciliation",
        reconciliation.id,
        reconciliation.sync.revision,
        reconciliation.sync.dependsOnChangeIds,
        canonicalJson(reconciliation),
      );
      return reconciliation;
    });
  }

  public getReconciliation(id: string): Promise<Reconciliation | null> {
    return this.getStored("reconciliation_sessions", id);
  }

  public async listReconciliations(
    workspaceId: string,
    accountId?: string,
  ): Promise<readonly Reconciliation[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    if (accountId !== undefined) assertUuid(accountId, "accountId");
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM reconciliation_sessions
       WHERE workspace_id = ?${accountId === undefined ? "" : " AND account_id = ?"}
       ORDER BY statement_date DESC, created_at DESC, rowid DESC`,
      accountId === undefined ? [workspaceId] : [workspaceId, accountId],
    );
    return rows.map((row) => parseRecord<Reconciliation>(row, "reconciliation_sessions") as Reconciliation);
  }

  public completeReconciliation(id: string): Promise<Reconciliation> {
    return this.changeReconciliationStatus(id, "RECONCILED");
  }

  public reopenReconciliation(id: string): Promise<Reconciliation> {
    return this.changeReconciliationStatus(id, "OPEN");
  }

  public getSavingsGoal(id: string): Promise<SavingsGoal | null> {
    return this.getStored("savings_goals", id);
  }

  private async buildGoalFundingResult(
    event: GoalFundingEvent,
    transaction?: Transaction,
    journalBatch?: JournalBatch,
    postResult?: PostJournalResult,
  ): Promise<GoalFundingResult> {
    const goal = await this.getSavingsGoal(event.goalId);
    if (goal === null) throw new NotFoundError("savings goal", event.goalId);
    const account = await this.getAccount(goal.accountId);
    if (account === null) throw new NotFoundError("account", goal.accountId);
    const balance = await this.getAccountBalance(account.id, event.financialDate);
    const goals = await this.listSavingsGoals(goal.workspaceId, false);
    const coverage = calculateSavingsAllocationCoverage(account, goals, balance.amountMinor);
    const allocationRow = (await this.listGoalAllocations(goal.workspaceId, false))
      .find((allocation) => allocation.goalId === goal.id);
    if (allocationRow === undefined) {
      throw new NotFoundError("goal allocation", goal.id);
    }
    const transactionResult =
      transaction ?? (event.transactionId === undefined ? undefined : await this.getTransaction(event.transactionId));
    const batchResult =
      journalBatch ?? (event.journalBatchId === undefined ? undefined : await this.getJournalBatch(event.journalBatchId));
    const storedTransaction = transactionResult ?? undefined;
    const storedBatch = batchResult ?? undefined;
    return {
      goal,
      allocation: allocationRow,
      event,
      ...(storedTransaction === undefined ? {} : { transaction: storedTransaction }),
      ...(storedBatch === undefined ? {} : { journalBatch: storedBatch }),
      ...(postResult === undefined ? {} : { postResult }),
      ledgerBalanceMinor: coverage.ledgerBalanceMinor,
      allocatedMinor: coverage.allocatedMinor,
      availableForIncreaseMinor: coverage.availableForIncreaseMinor,
      shortfallMinor: coverage.shortfallMinor,
    };
  }

  public async fundSavingsGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult> {
    await this.ready();
    const normalizedInput = validateCompoundGoalFundingInput(input);
    return this.database.withTransactionAsync(async () => {
      const existingRow = await this.database.getFirstAsync<{ payload: string }>(
        "SELECT payload FROM goal_funding_events WHERE workspace_id = ? AND idempotency_key = ?",
        [normalizedInput.workspaceId, normalizedInput.idempotencyKey],
      );
      if (existingRow !== null) {
        const existing = parseRecord<GoalFundingEvent>(existingRow, "goal_funding_events") as GoalFundingEvent;
        if (
          existing.compoundInput === undefined ||
          canonicalJson(existing.compoundInput) !== canonicalJson(normalizedInput)
        ) {
          throw new IdempotencyConflictError("Funding idempotency key was already used for different data");
        }
        const retryPost =
          existing.journalBatchId === undefined
            ? undefined
            : { posted: true, duplicate: false, batchId: existing.journalBatchId };
        return this.buildGoalFundingResult(existing, undefined, undefined, retryPost);
      }

      const goal = await this.getSavingsGoal(normalizedInput.goalId);
      if (goal === null || goal.workspaceId !== normalizedInput.workspaceId) {
        throw new NotFoundError("savings goal", normalizedInput.goalId);
      }
      if (goal.archivedAt !== undefined) {
        throw new ConflictError("Archived savings goals cannot receive funding");
      }
      const accounts = await this.listAccounts(normalizedInput.workspaceId, true);
      const accountMap = new Map(accounts.map((account) => [account.id, account]));
      const destinationAccountId =
        normalizedInput.mode === "TRANSFER"
          ? normalizedInput.destinationAccountId
          : normalizedInput.accountId;
      if (destinationAccountId !== goal.accountId) {
        throw new ConflictError("Funding destination must be the savings goal account");
      }
      const destination = accountMap.get(destinationAccountId);
      if (
        destination === null ||
        destination === undefined ||
        destination.workspaceId !== normalizedInput.workspaceId ||
        destination.classification !== "ASSET" ||
        !destination.active ||
        destination.archivedAt !== undefined
      ) {
        throw new ConflictError("Savings goal funding destination must be an active asset account");
      }
      if (
        goal.targetAmount.currency !== destination.currency ||
        goal.targetAmount.scale !== destination.scale ||
        goal.allocation.currency !== destination.currency ||
        goal.allocation.scale !== destination.scale
      ) {
        throw new ConflictError("Goal target and allocation must use the linked account currency and scale");
      }
      if (
        normalizedInput.amount.currency !== destination.currency ||
        normalizedInput.amount.scale !== destination.scale
      ) {
        throw new ConflictError("Funding amount must use the linked account currency and scale");
      }

      const ledgerBefore = await this.getAccountBalance(destination.id, normalizedInput.financialDate);
      if (
        ledgerBefore.currency !== destination.currency ||
        ledgerBefore.amountMinor < 0
      ) {
        throw new ConflictError("Savings funding destination has an invalid ledger-derived balance");
      }
      let effectiveLedgerBalance = ledgerBefore.amountMinor;
      if (
        normalizedInput.mode === "INCOME" ||
        normalizedInput.mode === "TRANSFER"
      ) {
        effectiveLedgerBalance += normalizedInput.amount.amountMinor;
      }
      if (!Number.isSafeInteger(effectiveLedgerBalance)) {
        throw new ConflictError("Post-funding ledger balance exceeds the safe integer range");
      }

      if (normalizedInput.mode === "TRANSFER") {
        const source = accountMap.get(normalizedInput.sourceAccountId);
        if (
          source === undefined ||
          source.workspaceId !== normalizedInput.workspaceId ||
          source.classification !== "ASSET" ||
          !source.active ||
          source.archivedAt !== undefined
        ) {
          throw new ConflictError("Transfer source must be an active workspace asset account");
        }
        if (
          source.currency !== destination.currency ||
          source.scale !== destination.scale
        ) {
          throw new ConflictError("Same-currency transfer funding is required");
        }
        const sourceBalance = await this.getAccountBalance(source.id, normalizedInput.financialDate);
        if (
          sourceBalance.currency !== source.currency ||
          sourceBalance.amountMinor < normalizedInput.amount.amountMinor
        ) {
          throw new ConflictError("Transfer source has insufficient ledger-derived balance");
        }
      }

      if (normalizedInput.mode === "INCOME") {
        const incomeAccount = accountMap.get(normalizedInput.incomeCategoryId);
        if (
          incomeAccount === undefined ||
          incomeAccount.workspaceId !== normalizedInput.workspaceId ||
          incomeAccount.classification !== "INCOME" ||
          !incomeAccount.active ||
          incomeAccount.archivedAt !== undefined
        ) {
          throw new ConflictError("Income funding requires an active workspace income category");
        }
      }

      const goals = await this.listSavingsGoals(normalizedInput.workspaceId, false);
      const coverage = calculateSavingsAllocationCoverage(destination, goals, effectiveLedgerBalance);
      const allocationIncrease =
        normalizedInput.mode === "ALLOCATION_ONLY" ||
        normalizedInput.mode === "INCOME" ||
        normalizedInput.mode === "TRANSFER";
      if (!allocationIncrease) throw new ConflictError("Unsupported savings funding mode");
      validateSavingsGoalAllocationIncrease(
        goal.targetAmount,
        goal.allocation,
        normalizedInput.amount,
        Math.max(
          0,
          effectiveLedgerBalance - (coverage.allocatedMinor - goal.allocation.amountMinor),
        ),
      );

      const transactionId = this.id();
      const batchId = this.id();
      const timestamp = this.now();
      const sync = this.sync(timestamp, goal.sync.revision + 1, [goal.sync.changeId]);
      const resultingAllocationMinor = goal.allocation.amountMinor + normalizedInput.amount.amountMinor;
      if (!Number.isSafeInteger(resultingAllocationMinor)) {
        throw new ConflictError("Resulting savings allocation exceeds the safe integer range");
      }
      const resultingAllocation = {
        amountMinor: resultingAllocationMinor,
        currency: destination.currency,
        scale: destination.scale,
      };

      let transaction: Transaction | undefined;
      let journalBatch: JournalBatch | undefined;
      let postResult: PostJournalResult | undefined;
      const context = {
        workspaceId: normalizedInput.workspaceId,
        reportingCurrency: (await this.getWorkspace(normalizedInput.workspaceId))?.reportingCurrency ??
          destination.currency,
        financialDate: normalizedInput.financialDate,
        postedAt: timestamp,
        clientId: this.clientId,
        source: normalizedInput.source ?? "goal-funding",
        correlationId: normalizedInput.correlationId ?? normalizedInput.idempotencyKey,
        id: this.id,
      };

      if (normalizedInput.mode === "INCOME") {
        const entry = buildIncomeEntry(context, accounts, {
          transactionId,
          memo: `Income funding for ${goal.name}`,
          receivingAccountId: destination.id,
          incomeAccountId: normalizedInput.incomeCategoryId,
          amount: normalizedInput.amount,
          rates: { toReporting: { value: "1" } },
        });
        journalBatch = {
          id: batchId,
          workspaceId: normalizedInput.workspaceId,
          transactionId,
          entries: Object.freeze([entry]),
          idempotencyKey: `journal-batch:${transactionId}`,
          createdAt: timestamp,
          updatedAt: timestamp,
          schemaVersion: await this.getSchemaVersion(),
          source: normalizedInput.source ?? "goal-funding",
          correlationId: normalizedInput.correlationId ?? normalizedInput.idempotencyKey,
          sync,
        };
        transaction = {
          id: transactionId,
          workspaceId: normalizedInput.workspaceId,
          type: "INCOME",
          financialDate: normalizedInput.financialDate,
          description: `Income funding for ${goal.name}`,
          amount: normalizedInput.amount,
          accountId: destination.id,
          splits: [{
            id: this.id(),
            workspaceId: normalizedInput.workspaceId,
            createdAt: timestamp,
            updatedAt: timestamp,
            schemaVersion: await this.getSchemaVersion(),
            source: normalizedInput.source ?? "goal-funding",
            sync,
            categoryId: normalizedInput.incomeCategoryId,
            categoryType: "INCOME",
            amount: normalizedInput.amount,
          }],
          journalEntryIds: [entry.id],
          idempotencyKey: `goal-funding:${normalizedInput.idempotencyKey}:transaction`,
          createdAt: timestamp,
          updatedAt: timestamp,
          schemaVersion: await this.getSchemaVersion(),
          source: normalizedInput.source ?? "goal-funding",
          correlationId: normalizedInput.correlationId ?? normalizedInput.idempotencyKey,
          sync,
        };
      } else if (normalizedInput.mode === "TRANSFER") {
        journalBatch = buildTransferBatch(context, accounts, {
          transactionId,
          memo: `Transfer funding for ${goal.name}`,
          sourceAccountId: normalizedInput.sourceAccountId,
          destinationAccountId: normalizedInput.destinationAccountId,
          sourceAmount: normalizedInput.amount,
          destinationAmount: normalizedInput.amount,
          transferRate: { value: "1" },
          sourceReportingRate: { value: "1" },
          destinationReportingRate: { value: "1" },
        });
        transaction = {
          id: transactionId,
          workspaceId: normalizedInput.workspaceId,
          type: "TRANSFER",
          financialDate: normalizedInput.financialDate,
          description: `Transfer funding for ${goal.name}`,
          amount: normalizedInput.amount,
          accountId: normalizedInput.sourceAccountId,
          destinationAccountId: normalizedInput.destinationAccountId,
          splits: [],
          journalEntryIds: journalBatch.entries.map((entry) => entry.id),
          idempotencyKey: `goal-funding:${normalizedInput.idempotencyKey}:transaction`,
          createdAt: timestamp,
          updatedAt: timestamp,
          schemaVersion: await this.getSchemaVersion(),
          source: normalizedInput.source ?? "goal-funding",
          correlationId: normalizedInput.correlationId ?? normalizedInput.idempotencyKey,
          sync,
        };
      }

      if (journalBatch !== undefined && transaction !== undefined) {
        assertTransaction(transaction);
        assertJournalBatch(journalBatch, new Map(accounts.map((account) => [account.id, account])));
        await this.database.runAsync(
          `INSERT INTO transactions (id, workspace_id, idempotency_key, financial_date, payload)
           VALUES (?, ?, ?, ?, ?)`,
          [transaction.id, transaction.workspaceId, transaction.idempotencyKey, transaction.financialDate, serializeRecord(transaction)],
        );
        await this.database.runAsync(
          `INSERT INTO journal_batches (id, workspace_id, transaction_id, idempotency_key, payload)
           VALUES (?, ?, ?, ?, ?)`,
          [journalBatch.id, journalBatch.workspaceId, journalBatch.transactionId, journalBatch.idempotencyKey, serializeRecord(journalBatch)],
        );
        for (const entry of journalBatch.entries) {
          await this.database.runAsync(
            `INSERT INTO journal_entries
             (id, workspace_id, transaction_id, batch_id, financial_date, posted_at, reporting_currency, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [entry.id, entry.workspaceId, entry.transactionId, journalBatch.id, entry.financialDate, entry.postedAt, entry.reportingCurrency, serializeRecord(entry)],
          );
          for (const posting of entry.postings) {
            await this.database.runAsync(
              `INSERT INTO journal_postings
               (id, workspace_id, entry_id, account_id, side, account_amount_minor, account_currency, financial_date, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [posting.id, posting.workspaceId, entry.id, posting.accountId, posting.side, posting.accountAmount.amountMinor, posting.accountAmount.currency, entry.financialDate, serializeRecord(posting)],
            );
          }
        }
        await this.logOperation("POST", journalBatch.workspaceId, "journal_batch", journalBatch.id, sync.revision, sync.dependsOnChangeIds);
        postResult = { posted: true, duplicate: false, batchId: journalBatch.id };
      }

      const updatedGoal: SavingsGoal = {
        ...goal,
        allocation: resultingAllocation,
        updatedAt: timestamp,
        schemaVersion: await this.getSchemaVersion(),
        sync,
      };
      await this.updateStored("savings_goals", goal, updatedGoal);
      await this.database.runAsync(
        `UPDATE goal_allocations
         SET amount_minor = ?, currency = ?, scale = ?, archived_at = ?, payload = ?
         WHERE id = ? AND goal_id = ? AND workspace_id = ?`,
        [
          resultingAllocation.amountMinor,
          resultingAllocation.currency,
          resultingAllocation.scale,
          updatedGoal.archivedAt ?? null,
          serializeRecord(this.allocationRecord(updatedGoal)),
          goal.id,
          goal.id,
          goal.workspaceId,
        ],
      );
      await this.logOperation("UPSERT", updatedGoal.workspaceId, "savings_goal", updatedGoal.id, sync.revision, sync.dependsOnChangeIds, canonicalJson(updatedGoal));

      const eventKind =
        normalizedInput.mode === "INCOME"
          ? "INCOME_FUNDED"
          : normalizedInput.mode === "TRANSFER"
            ? "TRANSFER_FUNDED"
            : "ALLOCATION_INCREASE";
      const event: GoalFundingEvent = {
        id: this.id(),
        workspaceId: updatedGoal.workspaceId,
        goalId: updatedGoal.id,
        kind: eventKind,
        amount: normalizedInput.amount,
        financialDate: normalizedInput.financialDate,
        accountId: destination.id,
        ...(normalizedInput.mode === "TRANSFER"
          ? {
              sourceAccountId: normalizedInput.sourceAccountId,
              destinationAccountId: normalizedInput.destinationAccountId,
            }
          : {}),
        ...(transaction === undefined ? {} : { transactionId: transaction.id }),
        ...(journalBatch === undefined
          ? {}
          : {
              journalEntryIds: journalBatch.entries.map((entry) => entry.id),
              journalBatchId: journalBatch.id,
            }),
        idempotencyKey: normalizedInput.idempotencyKey,
        operation: "UPSERT",
        operationId: normalizedInput.idempotencyKey,
        compoundInput: normalizedInput,
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion: await this.getSchemaVersion(),
        source: normalizedInput.source ?? "goal-funding",
        correlationId: normalizedInput.correlationId ?? normalizedInput.idempotencyKey,
        sync,
      };
      await this.database.runAsync(
        `INSERT INTO goal_funding_events
         (id, workspace_id, goal_id, kind, account_id, source_account_id, destination_account_id,
          transaction_id, journal_batch_id, correction_of_event_id, correction_of_transaction_id,
          journal_entry_ids, amount_minor, currency, scale, financial_date, operation, operation_id,
          correlation_id, source, idempotency_key, archived_at, deleted_at, created_at, updated_at,
          schema_version, sync_payload, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          event.id, event.workspaceId, event.goalId, event.kind,
          event.accountId ?? null, event.sourceAccountId ?? null, event.destinationAccountId ?? null,
          event.transactionId ?? null, event.journalBatchId ?? null, null, null,
          event.journalEntryIds === undefined ? null : JSON.stringify(event.journalEntryIds),
          event.amount.amountMinor, event.amount.currency, event.amount.scale,
          event.financialDate, event.operation ?? null, event.operationId ?? null,
          event.correlationId ?? null, event.source, event.idempotencyKey,
          event.archivedAt ?? null, event.deletedAt ?? null, event.createdAt, event.updatedAt,
          event.schemaVersion, JSON.stringify(event.sync), serializeRecord(event),
        ],
      );
      await this.logOperation("UPSERT", event.workspaceId, "goal_funding_event", event.id, event.sync.revision, event.sync.dependsOnChangeIds, canonicalJson(event));

      return this.buildGoalFundingResult(event, transaction, journalBatch, postResult);
    });
  }

  public fundGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult> {
    return this.fundSavingsGoal(input);
  }

  public compoundGoalFunding(input: CompoundGoalFundingInput): Promise<GoalFundingResult> {
    return this.fundSavingsGoal(input);
  }

  public getDebtGoal(id: string): Promise<DebtGoal | null> {
    return this.getStored("debt_goals", id);
  }

  public async listSavingsGoals(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly SavingsGoal[]> {
    return this.listStored<SavingsGoal>("savings_goals", workspaceId, includeArchived);
  }

  public async listDebtGoals(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly DebtGoal[]> {
    return this.listStored<DebtGoal>("debt_goals", workspaceId, includeArchived);
  }

  public async listGoalAllocations(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly GoalAllocation[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    const archive = includeArchived ? "" : " AND archived_at IS NULL";
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM goal_allocations WHERE workspace_id = ?${archive} ORDER BY rowid`,
      [workspaceId],
    );
    return rows.map((row) => parseRecord<GoalAllocation>(row, "goal_allocations") as GoalAllocation);
  }

  public persistGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent> {
    return this.upsertGoalFundingEvent(event);
  }

  public appendGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent> {
    return this.upsertGoalFundingEvent(event);
  }

  public async upsertGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent> {
    await this.ready();
    assertDurableRecord(event);
    assertUuid(event.goalId, "goalId");
    assertMoney(event.amount, "funding amount");
    assertFinancialDate(event.financialDate, "financialDate");
    if (!["ALLOCATION_INCREASE","ALLOCATION_DECREASE","INCOME_FUNDED","TRANSFER_FUNDED","CORRECTION_OFFSET","ARCHIVE_RELEASE"].includes(event.kind)) {
      throw new RangeError("invalid funding kind");
    }
    if (!event.idempotencyKey.trim()) throw new RangeError("idempotencyKey is required");
    if (["INCOME_FUNDED","TRANSFER_FUNDED","CORRECTION_OFFSET"].includes(event.kind) && event.amount.amountMinor <= 0) {
      throw new RangeError("compound funding amount must be positive");
    }
    return this.database.withTransactionAsync(async () => {
      const goal = await this.getSavingsGoal(event.goalId);
      if (goal === null || goal.workspaceId !== event.workspaceId) {
        throw new NotFoundError("savings goal", event.goalId);
      }
      if (event.accountId !== undefined) {
        const account = await this.getAccount(event.accountId);
        if (account === null) throw new NotFoundError("account", event.accountId);
        if (account.workspaceId !== event.workspaceId) throw new ConflictError("Funding event account must belong to the selected workspace");
      }
      for (const accountId of [event.sourceAccountId, event.destinationAccountId]) {
        if (accountId === undefined) continue;
        const account = await this.getAccount(accountId);
        if (account === null) throw new NotFoundError("account", accountId);
        if (account.workspaceId !== event.workspaceId) throw new ConflictError("Funding event account must belong to the selected workspace");
      }
      const goalAccount = await this.getAccount(goal.accountId);
      if (goalAccount === null || goalAccount.workspaceId !== event.workspaceId) {
        throw new ConflictError("Savings goal account is missing or belongs to another workspace");
      }
      if (event.amount.currency !== goalAccount.currency || event.amount.scale !== goalAccount.scale) {
        throw new ConflictError("Funding event amount must match the goal account currency and scale");
      }
      if (event.accountId !== undefined && event.accountId !== goalAccount.id) {
        throw new ConflictError("Funding event account must match the savings goal account");
      }
      if (event.transactionId !== undefined) {
        const transaction = await this.getTransaction(event.transactionId);
        if (transaction === null || transaction.workspaceId !== event.workspaceId) {
          throw new NotFoundError("transaction", event.transactionId);
        }
      }
      if (event.journalBatchId !== undefined) {
        const batch = await this.getJournalBatch(event.journalBatchId);
        if (batch === null || batch.workspaceId !== event.workspaceId) {
          throw new NotFoundError("journal batch", event.journalBatchId);
        }
      }
      if (event.correctionOfEventId !== undefined) {
        const original = await this.getGoalFundingEvent(event.correctionOfEventId);
        if (original === null || original.workspaceId !== event.workspaceId) {
          throw new NotFoundError("funding event", event.correctionOfEventId);
        }
      }
      if (event.correctionOfTransactionId !== undefined) {
        const transaction = await this.getTransaction(event.correctionOfTransactionId);
        if (transaction === null || transaction.workspaceId !== event.workspaceId) {
          throw new NotFoundError("transaction", event.correctionOfTransactionId);
        }
      }
      if (event.kind === "CORRECTION_OFFSET" &&
        event.correctionOfEventId === undefined &&
        event.correctionOfTransactionId === undefined) {
        throw new ConflictError("Correction funding events must reference an original event or transaction");
      }
      if (event.journalEntryIds !== undefined) {
        for (const entryId of event.journalEntryIds) {
          const row = await this.database.getFirstAsync<{ workspace_id: string }>(
            "SELECT workspace_id FROM journal_entries WHERE id = ?",
            [entryId],
          );
          if (row === null || row.workspace_id !== event.workspaceId) {
            throw new NotFoundError("journal entry", entryId);
          }
        }
      }

      const existingByKey = await this.database.getFirstAsync<{ payload: string }>(
        "SELECT payload FROM goal_funding_events WHERE workspace_id = ? AND idempotency_key = ?",
        [event.workspaceId, event.idempotencyKey],
      );
      if (existingByKey !== null) {
        const existing = parseRecord<GoalFundingEvent>(
          { payload: existingByKey.payload },
          "goal_funding_events",
        ) as GoalFundingEvent;
        if (canonicalJson(existing) !== canonicalJson(event)) {
          throw new IdempotencyConflictError("Funding idempotency key was already used for different data");
        }
        return existing;
      }
      const existingById = await this.database.getFirstAsync<{ payload: string }>(
        "SELECT payload FROM goal_funding_events WHERE id = ?",
        [event.id],
      );
      if (existingById !== null) {
        const existing = parseRecord<GoalFundingEvent>(
          { payload: existingById.payload },
          "goal_funding_events",
        ) as GoalFundingEvent;
        if (canonicalJson(existing) !== canonicalJson(event)) {
          throw new IdempotencyConflictError("Funding event ID was already used for different data");
        }
        return existing;
      }

      const normalized: GoalFundingEvent = {
        ...event,
        schemaVersion: await this.getSchemaVersion(),
      };
      await this.database.runAsync(
        `INSERT INTO goal_funding_events
         (id, workspace_id, goal_id, kind, account_id, source_account_id, destination_account_id,
          transaction_id, journal_batch_id, correction_of_event_id, correction_of_transaction_id,
          journal_entry_ids, amount_minor, currency, scale, financial_date, operation, operation_id,
          correlation_id, source, idempotency_key, archived_at, deleted_at, created_at, updated_at,
          schema_version, sync_payload, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normalized.id,
          normalized.workspaceId,
          normalized.goalId,
          normalized.kind,
          normalized.accountId ?? null,
          normalized.sourceAccountId ?? null,
          normalized.destinationAccountId ?? null,
          normalized.transactionId ?? null,
          normalized.journalBatchId ?? null,
          normalized.correctionOfEventId ?? null,
          normalized.correctionOfTransactionId ?? null,
          normalized.journalEntryIds === undefined ? null : JSON.stringify(normalized.journalEntryIds),
          normalized.amount.amountMinor,
          normalized.amount.currency,
          normalized.amount.scale,
          normalized.financialDate,
          normalized.operation ?? null,
          normalized.operationId ?? null,
          normalized.correlationId ?? null,
          normalized.source,
          normalized.idempotencyKey,
          normalized.archivedAt ?? null,
          normalized.deletedAt ?? null,
          normalized.createdAt,
          normalized.updatedAt,
          normalized.schemaVersion,
          JSON.stringify(normalized.sync),
          serializeRecord(normalized),
        ],
      );
      await this.logOperation(
        normalized.operation === "ARCHIVE" ? "ARCHIVE" : normalized.operation === "CORRECT" ? "POST" : "UPSERT",
        normalized.workspaceId,
        "goal_funding_event",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
      return normalized;
    });
  }

  public getGoalFundingEvent(id: string): Promise<GoalFundingEvent | null> {
    return this.getStored("goal_funding_events", id);
  }

  public getFundingEvent(id: string): Promise<GoalFundingEvent | null> {
    return this.getGoalFundingEvent(id);
  }

  public async listGoalFundingEvents(
    workspaceId: string,
    goalId?: string,
  ): Promise<readonly GoalFundingEvent[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    if (goalId !== undefined) assertUuid(goalId, "goalId");
    const goalClause = goalId === undefined ? "" : " AND goal_id = ?";
    const params: readonly SqliteValue[] = goalId === undefined ? [workspaceId] : [workspaceId, goalId];
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM goal_funding_events WHERE workspace_id = ?${goalClause} ORDER BY created_at, id`,
      params,
    );
    return rows.map((row) => parseRecord<GoalFundingEvent>(row, "goal_funding_events") as GoalFundingEvent);
  }

  public listFundingEvents(
    workspaceId: string,
    goalId?: string,
  ): Promise<readonly GoalFundingEvent[]> {
    return this.listGoalFundingEvents(workspaceId, goalId);
  }

  private allocationRecord(goal: SavingsGoal): GoalAllocation {
    return {
      id: goal.id,
      workspaceId: goal.workspaceId,
      goalId: goal.id,
      accountId: goal.accountId,
      amount: { ...goal.allocation },
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
      schemaVersion: goal.schemaVersion,
      source: goal.source,
      ...(goal.correlationId === undefined ? {} : { correlationId: goal.correlationId }),
      ...(goal.archivedAt === undefined ? {} : { archivedAt: goal.archivedAt }),
      sync: { ...goal.sync, dependsOnChangeIds: [...goal.sync.dependsOnChangeIds] },
    };
  }

  private async validateSavingsGoalBalance(
    goal: SavingsGoal,
    asOf: string,
    previous?: SavingsGoal,
  ): Promise<void> {
    const account = await this.getAccount(goal.accountId);
    if (account === null) throw new NotFoundError("account", goal.accountId);
    if (account.workspaceId !== goal.workspaceId) {
      throw new ConflictError("Savings goal account must belong to the selected workspace");
    }
    if (await this.getWorkspace(goal.workspaceId) === null) {
      throw new NotFoundError("workspace", goal.workspaceId);
    }
    assertSavingsGoal(goal, account);

    const balance = await this.getAccountBalance(account.id, asOf);
    if (balance.currency !== account.currency || balance.amountMinor < 0) {
      if (balance.amountMinor < 0) {
        throw new ConflictError("Savings allocations cannot exceed a negative ledger-derived account balance");
      }
    }

    const allocations = await this.listGoalAllocations(goal.workspaceId, false);
    let total = 0;
    for (const allocation of allocations) {
      if (allocation.accountId === goal.accountId && allocation.goalId !== goal.id) {
        total += allocation.amount.amountMinor;
      }
    }
    total += goal.allocation.amountMinor;

    const previousIncrease = previous?.allocation.amountMinor ?? 0;
    const isIncrease = goal.allocation.amountMinor > previousIncrease;
    if (isIncrease && total > balance.amountMinor) {
      throw new ConflictError("Savings allocation increase would exceed the ledger-derived account balance");
    }
  }

  public async createSavingsGoal(goal: SavingsGoal): Promise<SavingsGoal> {
    await this.ready();
    const asOf = this.now().slice(0, 10);
    return this.database.withTransactionAsync(async () => {
      await this.validateSavingsGoalBalance(goal, asOf);
      const schemaVersion = await this.getSchemaVersion();
      const normalized: SavingsGoal = { ...goal, schemaVersion };
      assertSavingsGoal(normalized);
      await this.database.runAsync(
        `INSERT INTO savings_goals (id, workspace_id, account_id, archived_at, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [normalized.id, normalized.workspaceId, normalized.accountId, normalized.archivedAt ?? null, serializeRecord(normalized)],
      );
      const allocation = this.allocationRecord(normalized);
      await this.database.runAsync(
        `INSERT INTO goal_allocations
         (id, goal_id, workspace_id, account_id, amount_minor, currency, scale, archived_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          allocation.id,
          allocation.goalId,
          allocation.workspaceId,
          allocation.accountId,
          allocation.amount.amountMinor,
          allocation.amount.currency,
          allocation.amount.scale,
          allocation.archivedAt ?? null,
          serializeRecord(allocation),
        ],
      );
      await this.logOperation(
        "UPSERT",
        normalized.workspaceId,
        "savings_goal",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
      return normalized;
    });
  }

  public async updateSavingsGoal(
    goal: SavingsGoal,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<SavingsGoal> {
    await this.ready();
    const current = await this.getSavingsGoal(goal.id);
    if (current === null) throw new NotFoundError("savings goal", goal.id);
    if (
      current.workspaceId !== goal.workspaceId ||
      current.accountId !== goal.accountId ||
      current.createdAt !== goal.createdAt
    ) {
      throw new ConflictError("Savings goal workspace, account, and creation timestamp are immutable");
    }
    const asOf = this.now().slice(0, 10);
    return this.database.withTransactionAsync(async () => {
      await this.validateSavingsGoalBalance(goal, asOf, current);
      await this.updateStored("savings_goals", current, goal);
      await this.database.runAsync(
        `UPDATE goal_allocations
         SET amount_minor = ?, currency = ?, scale = ?, archived_at = ?, payload = ?
         WHERE id = ? AND goal_id = ? AND workspace_id = ?`,
        [
          goal.allocation.amountMinor,
          goal.allocation.currency,
          goal.allocation.scale,
          goal.archivedAt ?? null,
          serializeRecord(this.allocationRecord(goal)),
          goal.id,
          goal.id,
          goal.workspaceId,
        ],
      );
      await this.logOperation(
        operation,
        goal.workspaceId,
        "savings_goal",
        goal.id,
        goal.sync.revision,
        goal.sync.dependsOnChangeIds,
        canonicalJson(goal),
      );
      return goal;
    });
  }

  public async archiveSavingsGoal(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getSavingsGoal(id);
    if (current === null) throw new NotFoundError("savings goal", id);
    await this.updateSavingsGoal({ ...this.withArchive(current, archivedAt) }, "ARCHIVE");
  }

  public async createDebtGoal(goal: DebtGoal): Promise<DebtGoal> {
    await this.ready();
    return this.database.withTransactionAsync(async () => {
      const account = await this.getAccount(goal.accountId);
      if (account === null) throw new NotFoundError("account", goal.accountId);
      if (account.workspaceId !== goal.workspaceId) {
        throw new ConflictError("Debt goal account must belong to the selected workspace");
      }
      if (await this.getWorkspace(goal.workspaceId) === null) {
        throw new NotFoundError("workspace", goal.workspaceId);
      }
      assertDebtGoal(goal, account);
      const balance = await this.getAccountBalance(account.id, this.now().slice(0, 10));
      if (
        balance.amountMinor !== goal.startingBalance.amountMinor ||
        balance.currency !== goal.startingBalance.currency
      ) {
        throw new ConflictError("Debt goal starting balance must match the current ledger-derived liability balance");
      }
      const schemaVersion = await this.getSchemaVersion();
      const normalized: DebtGoal = { ...goal, schemaVersion };
      assertDebtGoal(normalized, account);
      await this.database.runAsync(
        `INSERT INTO debt_goals (id, workspace_id, account_id, archived_at, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [normalized.id, normalized.workspaceId, normalized.accountId, normalized.archivedAt ?? null, serializeRecord(normalized)],
      );
      await this.logOperation(
        "UPSERT",
        normalized.workspaceId,
        "debt_goal",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
      return normalized;
    });
  }

  public async updateDebtGoal(
    goal: DebtGoal,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<DebtGoal> {
    await this.ready();
    const current = await this.getDebtGoal(goal.id);
    if (current === null) throw new NotFoundError("debt goal", goal.id);
    if (
      current.workspaceId !== goal.workspaceId ||
      current.accountId !== goal.accountId ||
      current.createdAt !== goal.createdAt ||
      canonicalJson(current.startingBalance) !== canonicalJson(goal.startingBalance)
    ) {
      throw new ConflictError("Debt goal workspace, account, creation timestamp, and starting balance are immutable");
    }
    const account = await this.getAccount(goal.accountId);
    if (account === null) throw new NotFoundError("account", goal.accountId);
    assertDebtGoal(goal, account);
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("debt_goals", current, goal);
      await this.logOperation(
        operation,
        goal.workspaceId,
        "debt_goal",
        goal.id,
        goal.sync.revision,
        goal.sync.dependsOnChangeIds,
        canonicalJson(goal),
      );
    });
    return goal;
  }

  public async archiveDebtGoal(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getDebtGoal(id);
    if (current === null) throw new NotFoundError("debt goal", id);
    await this.updateDebtGoal({ ...this.withArchive(current, archivedAt) }, "ARCHIVE");
  }

  private async changeReconciliationStatus(
    id: string,
    status: Reconciliation["status"],
  ): Promise<Reconciliation> {
    await this.ready();
    assertUuid(id, "reconciliationId");
    return this.database.withTransactionAsync(async () => {
      const current = await this.getReconciliation(id);
      if (current === null) throw new NotFoundError("reconciliation", id);
      if (current.status === status) return current;
      if (status === "RECONCILED" && current.difference.amountMinor !== 0) {
        throw new ConflictError("A reconciliation can be completed only when its statement difference is zero");
      }

      const timestamp = this.now();
      const next: Reconciliation = {
        ...current,
        updatedAt: timestamp,
        status,
        sync: {
          ...current.sync,
          revision: current.sync.revision + 1,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only",
          dependsOnChangeIds: [...new Set([
            ...current.sync.dependsOnChangeIds,
            current.sync.changeId,
          ])],
        },
      };
      assertReconciliation(next);
      const updated = await this.database.runAsync(
        `UPDATE reconciliation_sessions
         SET status = ?, updated_at = ?, payload = ?
         WHERE id = ? AND status = ?`,
        [next.status, next.updatedAt, serializeRecord(next), current.id, current.status],
      );
      if (updated.changes !== 1) {
        throw new ConflictError("Reconciliation changed while its status was being updated");
      }
      await this.logOperation(
        "UPSERT",
        next.workspaceId,
        "reconciliation",
        next.id,
        next.sync.revision,
        next.sync.dependsOnChangeIds,
        canonicalJson(next),
      );
      return next;
    });
  }

  public async upsertTransactionAttachment(attachment: TransactionAttachment): Promise<TransactionAttachment> {
    await this.ready();
    return this.database.withTransactionAsync(async () => {
      const transaction = await this.getTransaction(attachment.transactionId);
      assertTransactionAttachment(attachment, transaction ?? undefined);
      if (transaction === null) throw new NotFoundError("transaction", attachment.transactionId);
      if (transaction.workspaceId !== attachment.workspaceId) {
        throw new ConflictError("Attachment must belong to the transaction workspace");
      }
      const timestamp = this.now();
      const next: TransactionAttachment = {
        ...attachment,
        sha256: attachment.sha256.toLowerCase(),
        updatedAt: timestamp,
        mediaKey: `media/${attachment.id}`,
      };
      const existing = await this.getTransactionAttachment(attachment.id);
      const revision = existing === null ? 0 : existing.sync.revision + 1;
      const sync = {
        ...attachment.sync,
        revision,
        updatedByClientId: this.clientId,
        changeId: existing === null ? attachment.sync.changeId : this.id(),
        status: "local-only" as const,
        dependsOnChangeIds: [
          ...new Set([
            ...attachment.sync.dependsOnChangeIds,
            ...(existing ? [existing.sync.changeId] : []),
          ]),
        ],
      };
      const durable: TransactionAttachment = { ...next, sync };
      await this.database.runAsync(
        `INSERT INTO transaction_receipts
         (id, workspace_id, transaction_id, file_name, content_type, byte_length, sha256, media_key, created_at, updated_at, archived_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           workspace_id = excluded.workspace_id,
           transaction_id = excluded.transaction_id,
           file_name = excluded.file_name,
           content_type = excluded.content_type,
           byte_length = excluded.byte_length,
           sha256 = excluded.sha256,
           media_key = excluded.media_key,
           updated_at = excluded.updated_at,
           archived_at = excluded.archived_at,
           payload = excluded.payload`,
        [
          durable.id,
          durable.workspaceId,
          durable.transactionId,
          durable.fileName,
          durable.contentType,
          durable.byteLength,
          durable.sha256,
          durable.mediaKey,
          durable.createdAt,
          durable.updatedAt,
          durable.archivedAt ?? null,
          serializeRecord(durable),
        ],
      );
      await this.logOperation(
        "UPSERT",
        durable.workspaceId,
        "transaction_attachment",
        durable.id,
        durable.sync.revision,
        durable.sync.dependsOnChangeIds,
        canonicalJson(durable),
      );
      return durable;
    });
  }

  public async getTransactionAttachment(id: string): Promise<TransactionAttachment | null> {
    await this.ready();
    const row = await this.database.getFirstAsync(
      "SELECT payload FROM transaction_receipts WHERE id = ?",
      [id],
    );
    return parseRecord<TransactionAttachment>(row, "transaction_receipts");
  }

  public async listTransactionAttachments(
    transactionId: string,
    includeArchived = false,
  ): Promise<readonly TransactionAttachment[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      includeArchived
        ? "SELECT payload FROM transaction_receipts WHERE transaction_id = ? ORDER BY created_at, id"
        : "SELECT payload FROM transaction_receipts WHERE transaction_id = ? AND archived_at IS NULL ORDER BY created_at, id",
      [transactionId],
    );
    return rows.map((row) => parseRecord<TransactionAttachment>(row, "transaction_receipts")).filter(
      (attachment): attachment is TransactionAttachment => attachment !== null,
    );
  }

  public async archiveTransactionAttachment(id: string, archivedAt = this.now()): Promise<void> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      const current = await this.getTransactionAttachment(id);
      if (current === null) throw new NotFoundError("transaction attachment", id);
      if (current.archivedAt !== undefined) return;
      assertUtcTimestamp(archivedAt, "archivedAt");
      const next: TransactionAttachment = {
        ...current,
        archivedAt,
        updatedAt: archivedAt,
        sync: {
          ...current.sync,
          revision: current.sync.revision + 1,
          updatedByClientId: this.clientId,
          changeId: this.id(),
          status: "local-only",
          dependsOnChangeIds: [...new Set([...current.sync.dependsOnChangeIds, current.sync.changeId])],
        },
      };
      assertTransactionAttachment(next);
      await this.database.runAsync(
        "UPDATE transaction_receipts SET archived_at = ?, updated_at = ?, payload = ? WHERE id = ?",
        [archivedAt, archivedAt, serializeRecord(next), id],
      );
      await this.logOperation(
        "ARCHIVE",
        next.workspaceId,
        "transaction_attachment",
        next.id,
        next.sync.revision,
        next.sync.dependsOnChangeIds,
        canonicalJson(next),
      );
    });
  }

  private async validateCsvProfileReferences(profile: CsvImportProfile): Promise<void> {
    assertUuid(profile.id, "csvProfile.id");
    assertUuid(profile.workspaceId, "csvProfile.workspaceId");
    assertUtcTimestamp(profile.createdAt, "csvProfile.createdAt");
    assertUtcTimestamp(profile.updatedAt, "csvProfile.updatedAt");
    if (profile.archivedAt !== undefined) {
      assertUtcTimestamp(profile.archivedAt, "csvProfile.archivedAt");
    }
    if (!profile.name.trim()) throw new ConflictError("CSV profile name is required");
    const workspace = await this.getWorkspace(profile.workspaceId);
    if (workspace === null) throw new NotFoundError("workspace", profile.workspaceId);

    const account = profile.configuration.accountId
      ? await this.getAccount(profile.configuration.accountId)
      : null;
    const category = profile.configuration.categoryId
      ? await this.getCategory(profile.configuration.categoryId)
      : null;
    const paymentMode = profile.configuration.paymentModeId
      ? await this.getPaymentMode(profile.configuration.paymentModeId)
      : null;
    const references = {
      workspaceId: profile.workspaceId,
      accounts: account === null ? [] : [{
        id: account.id,
        workspaceId: account.workspaceId,
        active: account.active,
        ...(account.archivedAt === undefined ? {} : { archivedAt: account.archivedAt }),
      }],
      categories: category === null ? [] : [{
        id: category.id,
        workspaceId: category.workspaceId,
        active: category.active,
        ...(category.archivedAt === undefined ? {} : { archivedAt: category.archivedAt }),
      }],
      paymentModes: paymentMode === null ? [] : [{
        id: paymentMode.id,
        workspaceId: paymentMode.workspaceId,
        active: paymentMode.active,
        ...(paymentMode.archivedAt === undefined ? {} : { archivedAt: paymentMode.archivedAt }),
      }],
    };
    const validation = validateCsvImportProfile(profile, references);
    if (!validation.valid) {
      throw new ConflictError(validation.issues.join("; "));
    }
  }

  public async createCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    await this.ready();
    const timestamp = this.now();
    const schemaVersion = await this.getSchemaVersion();
    const normalized: CsvImportProfile = {
      ...profile,
      createdAt: profile.createdAt ?? timestamp,
      updatedAt: timestamp,
      schemaVersion,
      source: profile.source ?? "local",
      revision: profile.revision ?? 1,
      sync: {
        ...profile.sync,
        revision: profile.revision ?? 1,
        updatedByClientId: this.clientId,
        changeId: profile.sync?.changeId ?? this.id(),
        status: "local-only",
        dependsOnChangeIds: profile.sync?.dependsOnChangeIds ?? [],
      },
    };
    await this.validateCsvProfileReferences(normalized);
    return this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `INSERT INTO csv_profiles
         (id, workspace_id, name, revision, layout_fingerprint, archived_at, created_at, updated_at, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normalized.id,
          normalized.workspaceId,
          normalized.name,
          normalized.revision,
          normalized.layoutFingerprint,
          normalized.archivedAt ?? null,
          normalized.createdAt,
          normalized.updatedAt,
          serializeRecord(normalized),
        ],
      );
      await this.logOperation(
        "UPSERT",
        normalized.workspaceId,
        "csv_profile",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
      return normalized;
    });
  }

  public async getCsvImportProfile(id: string): Promise<CsvImportProfile | null> {
    await this.ready();
    const row = await this.database.getFirstAsync(
      "SELECT payload FROM csv_profiles WHERE id = ?",
      [id],
    );
    return parseRecord<CsvImportProfile>(row, "csv_profiles");
  }

  public async listCsvImportProfiles(
    workspaceId: string,
    includeArchived = false,
  ): Promise<readonly CsvImportProfile[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      includeArchived
        ? "SELECT payload FROM csv_profiles WHERE workspace_id = ? ORDER BY created_at, id"
        : "SELECT payload FROM csv_profiles WHERE workspace_id = ? AND archived_at IS NULL ORDER BY created_at, id",
      [workspaceId],
    );
    return rows
      .map((row) => parseRecord<CsvImportProfile>(row, "csv_profiles"))
      .filter((profile): profile is CsvImportProfile => profile !== null);
  }

  public async updateCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    await this.ready();
    const current = await this.getCsvImportProfile(profile.id);
    if (current === null) throw new NotFoundError("CSV profile", profile.id);
    if (
      current.workspaceId !== profile.workspaceId ||
      current.createdAt !== profile.createdAt
    ) {
      throw new ConflictError("CSV profile workspace and creation timestamp are immutable");
    }
    const timestamp = this.now();
    const revision = current.revision + 1;
    const schemaVersion = await this.getSchemaVersion();
    const normalized: CsvImportProfile = {
      ...profile,
      revision,
      updatedAt: timestamp,
      schemaVersion,
      sync: {
        ...profile.sync,
        revision,
        updatedByClientId: this.clientId,
        changeId: this.id(),
        status: "local-only",
        dependsOnChangeIds: [...new Set([
          ...profile.sync.dependsOnChangeIds,
          current.sync.changeId,
        ])],
      },
    };
    await this.validateCsvProfileReferences(normalized);
    return this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `UPDATE csv_profiles
         SET name = ?, revision = ?, layout_fingerprint = ?, archived_at = ?, updated_at = ?, payload = ?
         WHERE id = ? AND workspace_id = ?`,
        [
          normalized.name,
          normalized.revision,
          normalized.layoutFingerprint,
          normalized.archivedAt ?? null,
          normalized.updatedAt,
          serializeRecord(normalized),
          normalized.id,
          normalized.workspaceId,
        ],
      );
      await this.logOperation(
        "UPSERT",
        normalized.workspaceId,
        "csv_profile",
        normalized.id,
        normalized.sync.revision,
        normalized.sync.dependsOnChangeIds,
        canonicalJson(normalized),
      );
      return normalized;
    });
  }

  public async archiveCsvImportProfile(id: string, archivedAt = this.now()): Promise<void> {
    await this.ready();
    const current = await this.getCsvImportProfile(id);
    if (current === null) throw new NotFoundError("CSV profile", id);
    if (current.archivedAt !== undefined) return;
    assertUtcTimestamp(archivedAt, "csvProfile.archivedAt");
    const revision = current.revision + 1;
    const archived: CsvImportProfile = {
      ...current,
      archivedAt,
      updatedAt: archivedAt,
      revision,
      sync: {
        ...current.sync,
        revision,
        updatedByClientId: this.clientId,
        changeId: this.id(),
        status: "local-only",
        dependsOnChangeIds: [...new Set([...current.sync.dependsOnChangeIds, current.sync.changeId])],
      },
    };
    await this.validateCsvProfileReferences(archived);
    await this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        `UPDATE csv_profiles
         SET revision = ?, archived_at = ?, updated_at = ?, payload = ?
         WHERE id = ? AND workspace_id = ?`,
        [
          archived.revision,
          archived.archivedAt ?? null,
          archived.updatedAt,
          serializeRecord(archived),
          archived.id,
          archived.workspaceId,
        ],
      );
      await this.logOperation(
        "ARCHIVE",
        archived.workspaceId,
        "csv_profile",
        archived.id,
        archived.sync.revision,
        archived.sync.dependsOnChangeIds,
        canonicalJson(archived),
      );
    });
  }

  public async createCsvProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    return this.createCsvImportProfile(profile);
  }

  public async getCsvProfile(id: string): Promise<CsvImportProfile | null> {
    return this.getCsvImportProfile(id);
  }

  public async listCsvProfiles(workspaceId: string, includeArchived = false): Promise<readonly CsvImportProfile[]> {
    return this.listCsvImportProfiles(workspaceId, includeArchived);
  }

  public async updateCsvProfile(profile: CsvImportProfile): Promise<CsvImportProfile> {
    return this.updateCsvImportProfile(profile);
  }

  public async archiveCsvProfile(id: string, archivedAt = this.now()): Promise<void> {
    return this.archiveCsvImportProfile(id, archivedAt);
  }

  public async listOperationLog(workspaceId: string, afterRevision = -1): Promise<readonly OperationRecord[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      `SELECT id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at
       FROM operation_log WHERE workspace_id = ? AND revision > ? ORDER BY revision, rowid`,
      [workspaceId, afterRevision],
    );
    return rows.map((row): OperationRecord => ({
      id: String(row["id"]),
      workspaceId: String(row["workspace_id"]),
      entityType: String(row["entity_type"]),
      entityId: String(row["entity_id"]),
      operation: String(row["operation"]) as OperationRecord["operation"],
      revision: Number(row["revision"]),
      dependencyIds: JSON.parse(String(row["dependency_ids"])) as string[],
      payload: String(row["payload"]),
      createdAt: String(row["created_at"]),
    }));
  }

  private async backupContents(): Promise<BackupContents> {
    const workspaces = await this.listWorkspaces(true);
    const tables = await Promise.all([
      this.readAll<Account>("accounts"),
      this.readAll<CreditCard>("credit_cards"),
      this.readAll<CreditCardStatement>("credit_card_statements"),
      this.readAll<Category>("categories"),
      this.readAll<PaymentMode>("payment_modes"),
      this.readAll<Transaction>("transactions"),
      this.readAll<JournalBatch>("journal_batches"),
      this.readAll<JournalEntry>("journal_entries"),
      this.readAll<Budget>("budgets"),
    ]);
    const operationRows = await Promise.all(
      workspaces.map((workspace) => this.listOperationLog(workspace.id)),
    );
    const importBatchRows = await this.database.getAllAsync<{ id: string }>(
      "SELECT id FROM import_batches ORDER BY created_at, id",
    );
    const importBatches = await Promise.all(importBatchRows.map((row) => this.getImportBatch(String(row.id))));
    const importRows = await Promise.all(
      importBatchRows.map((row) => this.listImportRows(String(row.id))),
    );
    return {
      workspaces,
      accounts: tables[0],
      creditCards: tables[1],
      creditCardStatements: tables[2],
      categories: tables[3],
      paymentModes: tables[4],
      transactions: tables[5],
      journalBatches: tables[6],
      entries: tables[7],
      budgets: tables[8],
      savingsGoals: (await Promise.all(
        workspaces.map((workspace) => this.listSavingsGoals(workspace.id, true)),
      )).flat(),
      goalAllocations: (await Promise.all(
        workspaces.map((workspace) => this.listGoalAllocations(workspace.id, true)),
      )).flat(),
      debtGoals: (await Promise.all(
        workspaces.map((workspace) => this.listDebtGoals(workspace.id, true)),
      )).flat(),
      operationLog: operationRows.flat(),
      importBatches: importBatches.filter((batch): batch is ImportBatchAudit => batch !== null),
      importRows: importRows.flat(),
      refundRelations: await this.listRefundRelations(),
      reconciliations: (await Promise.all(
        workspaces.map((workspace) => this.listReconciliations(workspace.id)),
      )).flat(),
      fundingEvents: (await Promise.all(
        workspaces.map((workspace) => this.listGoalFundingEvents(workspace.id)),
      )).flat(),
      attachments: (await Promise.all(
        workspaces.map(async (workspace) =>
          (
            await Promise.all(
              (await this.listTransactions(workspace.id)).map((transaction) =>
                this.listTransactionAttachments(transaction.id, true),
              ),
            )
          ).flat(),
        ),
      )).flat(),
      csvProfiles: (await Promise.all(
        workspaces.map((workspace) => this.listCsvImportProfiles(workspace.id, true)),
      )).flat(),
      recurringRules: (await Promise.all(
        workspaces.map((workspace) => this.listRecurringRules(workspace.id, true)),
      )).flat(),
      recurringOccurrences: (await Promise.all(
        workspaces.map(async (workspace) =>
          (await Promise.all(
            (await this.listRecurringRules(workspace.id, true)).map((rule) =>
              this.listRecurringOccurrences(rule.id),
            ),
          )).flat(),
        ),
      )).flat(),
    };
  }

  private async readAll<T>(table: string): Promise<readonly T[]> {
    const rows = await this.database.getAllAsync(`SELECT payload FROM ${table} ORDER BY rowid`);
    return rows.map((row) => parseRecord<T>(row, table) as T);
  }

  public async createBackup(): Promise<BackupSnapshot> {
    await this.ready();
    const contents = await this.backupContents();
    const schemaVersion = await this.getSchemaVersion();
    const snapshot: BackupSnapshot = {
      format: "expense-tracker-sqlite-snapshot",
      formatVersion: 1,
      schemaVersion,
      createdAt: this.now(),
      checksum: snapshotChecksum(contents),
      contents,
    };
    return this.validateBackup(snapshot);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  public async validateBackup(snapshot: unknown): Promise<BackupSnapshot> {
    if (!this.isRecord(snapshot)) throw new BackupValidationError("Backup must be an object");
    if (snapshot["format"] !== "expense-tracker-sqlite-snapshot" || snapshot["formatVersion"] !== 1) {
      throw new BackupValidationError("Backup format is not supported");
    }
    const supportedSchemaVersion = await this.getSchemaVersion();
    if (
      !Number.isSafeInteger(snapshot["schemaVersion"]) ||
      Number(snapshot["schemaVersion"]) < 1 ||
      Number(snapshot["schemaVersion"]) > supportedSchemaVersion
    ) {
      throw new BackupValidationError("Backup schema version is not supported by this database");
    }
    try {
      assertUtcTimestamp(snapshot["createdAt"], "backup.createdAt");
    } catch (error) {
      throw new BackupValidationError(
        `Backup creation timestamp is invalid: ${error instanceof Error ? error.message : "invalid timestamp"}`,
      );
    }
    if (!this.isRecord(snapshot["contents"])) throw new BackupValidationError("Backup contents are missing");
    const contents = snapshot["contents"];
    const names = [
      "workspaces",
      "accounts",
      "creditCards",
      "categories",
      "paymentModes",
      "transactions",
      "journalBatches",
      "entries",
      "operationLog",
    ] as const;
    if (names.some((name) => !Array.isArray(contents[name]))) {
      throw new BackupValidationError("Backup content collections are missing");
    }
    if (
      (contents["importBatches"] !== undefined && !Array.isArray(contents["importBatches"])) ||
      (contents["importRows"] !== undefined && !Array.isArray(contents["importRows"])) ||
      (contents["refundRelations"] !== undefined && !Array.isArray(contents["refundRelations"])) ||
      (contents["reconciliations"] !== undefined && !Array.isArray(contents["reconciliations"])) ||
      (contents["savingsGoals"] !== undefined && !Array.isArray(contents["savingsGoals"])) ||
      (contents["goalAllocations"] !== undefined && !Array.isArray(contents["goalAllocations"])) ||
      (contents["debtGoals"] !== undefined && !Array.isArray(contents["debtGoals"]))
      || (contents["attachments"] !== undefined && !Array.isArray(contents["attachments"]))
      || (contents["csvProfiles"] !== undefined && !Array.isArray(contents["csvProfiles"]))
      || (contents["budgets"] !== undefined && !Array.isArray(contents["budgets"]))
      || (contents["creditCardStatements"] !== undefined && !Array.isArray(contents["creditCardStatements"]))
    ) {
      throw new BackupValidationError("Backup import, refund relation, or reconciliation collections are invalid");
    }
    if (
      (contents["savingsGoals"] !== undefined ||
        contents["goalAllocations"] !== undefined ||
        contents["debtGoals"] !== undefined) &&
      Number(snapshot["schemaVersion"]) < 8
    ) {
      throw new BackupValidationError("Goal collections require backup schema version 8 or newer");
    }
    if (contents["csvProfiles"] !== undefined && Number(snapshot["schemaVersion"]) < 10) {
      throw new BackupValidationError("CSV profile collections require backup schema version 10 or newer");
    }
    if (contents["budgets"] !== undefined && Number(snapshot["schemaVersion"]) < 12) {
      throw new BackupValidationError("Budget collections require backup schema version 12 or newer");
    }
    if (contents["creditCardStatements"] !== undefined && Number(snapshot["schemaVersion"]) < 13) {
      throw new BackupValidationError("Credit-card statement collections require backup schema version 13 or newer");
    }
    if (typeof snapshot["checksum"] !== "string" || !/^[0-9a-f]{16}$/.test(snapshot["checksum"])) {
      throw new BackupValidationError("Backup checksum is invalid");
    }
    let calculatedChecksum: string;
    try {
      calculatedChecksum = snapshotChecksum(contents);
    } catch {
      throw new BackupValidationError("Backup contents cannot be checksummed");
    }
    if (calculatedChecksum !== snapshot["checksum"]) {
      throw new BackupValidationError("Backup checksum does not match");
    }
    const value = snapshot as unknown as BackupSnapshot;
    try {
      assertUtcTimestamp(value.createdAt, "backup.createdAt");
      const workspaceMap = new Map<string, Workspace>();
      for (const workspace of value.contents.workspaces) {
        assertWorkspace(workspace);
        if (workspaceMap.has(workspace.id)) throw new Error(`Duplicate workspace ${workspace.id}`);
        workspaceMap.set(workspace.id, workspace);
      }

      const accountMap = new Map<string, Account>();
      for (const account of value.contents.accounts) {
        assertAccount(account);
        if (accountMap.has(account.id)) throw new Error(`Duplicate account ${account.id}`);
        if (!workspaceMap.has(account.workspaceId)) throw new Error(`Account ${account.id} has no workspace`);
        accountMap.set(account.id, account);
      }

      const creditCardMap = new Map<string, CreditCard>();
      for (const card of value.contents.creditCards) {
        assertCreditCard(card);
        if (creditCardMap.has(card.id)) throw new Error(`Duplicate credit card ${card.id}`);
        const account = accountMap.get(card.linkedLiabilityAccountId);
        if (
          account === undefined ||
          account.workspaceId !== card.workspaceId ||
          !workspaceMap.has(card.workspaceId) ||
          account.classification !== "LIABILITY" ||
          account.type !== "CREDIT_CARD" ||
          account.currency !== card.currency ||
          account.creditCardId !== card.id
        ) {
          throw new Error(`Credit card ${card.id} has an invalid liability relationship`);
        }
        creditCardMap.set(card.id, card);
      }
      for (const account of accountMap.values()) {
        if (account.creditCardId !== undefined) {
          const card = creditCardMap.get(account.creditCardId);
          if (card === undefined || card.linkedLiabilityAccountId !== account.id) {
            throw new Error(`Account ${account.id} has an invalid credit card relationship`);
          }
        }
      }
      const creditCardStatementMap = new Map<string, CreditCardStatement>();
      const creditCardStatementKeys = new Set<string>();
      for (const statement of value.contents.creditCardStatements ?? []) {
        assertCreditCardStatement(statement);
        const card = creditCardMap.get(statement.creditCardId);
        const account = accountMap.get(statement.liabilityAccountId);
        const statementKey = `${statement.creditCardId}:${statement.statementDate}`;
        if (
          creditCardStatementMap.has(statement.id) ||
          creditCardStatementKeys.has(statementKey) ||
          card === undefined ||
          account === undefined ||
          card.workspaceId !== statement.workspaceId ||
          account.workspaceId !== statement.workspaceId ||
          account.id !== card.linkedLiabilityAccountId ||
          account.currency !== statement.closingBalance.currency ||
          account.scale !== statement.closingBalance.scale ||
          statement.statementDate !== statement.cycleEndDate
        ) {
          throw new Error(`Credit card statement ${statement.id} has an invalid card or account relationship`);
        }
        creditCardStatementMap.set(statement.id, statement);
        creditCardStatementKeys.add(statementKey);
      }

      const savingsGoalIds = new Set<string>();
      const savingsGoalMap = new Map<string, SavingsGoal>();
      for (const goal of value.contents.savingsGoals ?? []) {
        assertSavingsGoal(goal);
        const account = accountMap.get(goal.accountId);
        if (
          savingsGoalIds.has(goal.id) ||
          account === undefined ||
          account.workspaceId !== goal.workspaceId ||
          account.classification !== "ASSET" ||
          account.currency !== goal.allocation.currency ||
          account.scale !== goal.allocation.scale
        ) {
          throw new Error(`Savings goal ${goal.id} has an invalid workspace or account relationship`);
        }
        savingsGoalIds.add(goal.id);
        savingsGoalMap.set(goal.id, goal);
      }
      const debtGoalIds = new Set<string>();
      for (const goal of value.contents.debtGoals ?? []) {
        assertDebtGoal(goal);
        const account = accountMap.get(goal.accountId);
        if (
          debtGoalIds.has(goal.id) ||
          account === undefined ||
          account.workspaceId !== goal.workspaceId ||
          account.classification !== "LIABILITY" ||
          account.currency !== goal.startingBalance.currency ||
          account.scale !== goal.startingBalance.scale
        ) {
          throw new Error(`Debt goal ${goal.id} has an invalid workspace or account relationship`);
        }
        debtGoalIds.add(goal.id);
      }
      const allocationIds = new Set<string>();
      const allocationGoalIds = new Set<string>();
      const allocationByAccount = new Map<string, number>();
      for (const allocation of value.contents.goalAllocations ?? []) {
        if (
          allocationIds.has(allocation.id) ||
          allocationGoalIds.has(allocation.goalId) ||
          typeof allocation.id !== "string" ||
          typeof allocation.goalId !== "string" ||
          !allocation.id.trim()
        ) {
          throw new Error("Goal allocation is malformed");
        }
        assertUuid(allocation.id, "goalAllocation.id");
        assertUuid(allocation.goalId, "goalAllocation.goalId");
        assertUuid(allocation.workspaceId, "goalAllocation.workspaceId");
        assertUuid(allocation.accountId, "goalAllocation.accountId");
        assertUtcTimestamp(allocation.createdAt, "goalAllocation.createdAt");
        assertUtcTimestamp(allocation.updatedAt, "goalAllocation.updatedAt");
        const goal = savingsGoalMap.get(allocation.goalId);
        if (
          goal === undefined ||
          allocation.id !== goal.id ||
          goal.workspaceId !== allocation.workspaceId ||
          goal.accountId !== allocation.accountId ||
          canonicalJson(goal.allocation) !== canonicalJson(allocation.amount) ||
          allocation.archivedAt !== goal.archivedAt
        ) {
          throw new Error(`Goal allocation ${allocation.id} does not match its savings goal`);
        }
        allocationIds.add(allocation.id);
        allocationGoalIds.add(allocation.goalId);
        if (allocation.archivedAt === undefined) {
          allocationByAccount.set(
            allocation.accountId,
            (allocationByAccount.get(allocation.accountId) ?? 0) + allocation.amount.amountMinor,
          );
        }
      }
      for (const goal of value.contents.savingsGoals ?? []) {
        if (!allocationIds.has(goal.id)) {
          throw new Error(`Savings goal ${goal.id} is missing its allocation`);
        }
      }

      const categoryMap = new Map<string, Category>();
      for (const category of value.contents.categories) {
        assertCategory(category);
        if (categoryMap.has(category.id)) throw new Error(`Duplicate category ${category.id}`);
        if (!workspaceMap.has(category.workspaceId)) throw new Error(`Category ${category.id} has no workspace`);
        categoryMap.set(category.id, category);
      }
      for (const category of categoryMap.values()) {
        const visited = new Set([category.id]);
        let parentId = category.parentId;
        while (parentId !== undefined) {
          const parent = categoryMap.get(parentId);
          if (
            parent === undefined ||
            parent.workspaceId !== category.workspaceId ||
            parent.type !== category.type
          ) {
            throw new Error(`Category ${category.id} has an invalid parent relationship`);
          }
          if (visited.has(parent.id)) throw new Error(`Category ${category.id} has a parent cycle`);
          if (parent.parentId !== undefined) {
            throw new Error(`Category ${category.id} exceeds the maximum category depth`);
          }
          visited.add(parent.id);
          parentId = parent.parentId;
        }
      }

      const budgetIds = new Set<string>();
      for (const budget of value.contents.budgets ?? []) {
        const category = budget.categoryId === undefined ? undefined : categoryMap.get(budget.categoryId);
        if (budget.categoryId !== undefined && category === undefined) {
          throw new Error(`Budget ${budget.id} has an invalid category`);
        }
        assertBudget(budget, category);
        if (budgetIds.has(budget.id)) throw new Error(`Duplicate budget ${budget.id}`);
        if (!workspaceMap.has(budget.workspaceId)) throw new Error(`Budget ${budget.id} has no workspace`);
        const workspace = workspaceMap.get(budget.workspaceId);
        if (workspace === undefined || workspace.reportingCurrency !== budget.amount.currency) {
          throw new Error(`Budget ${budget.id} has invalid reporting currency`);
        }
        budgetIds.add(budget.id);
      }

      const paymentModeMap = new Map<string, PaymentMode>();
      for (const paymentMode of value.contents.paymentModes) {
        assertDurableRecord(paymentMode);
        if (paymentModeMap.has(paymentMode.id)) throw new Error(`Duplicate payment mode ${paymentMode.id}`);
        if (!workspaceMap.has(paymentMode.workspaceId)) throw new Error(`Payment mode ${paymentMode.id} has no workspace`);
        if (typeof paymentMode.name !== "string" || !paymentMode.name.trim() || typeof paymentMode.active !== "boolean") {
          throw new Error(`Payment mode ${paymentMode.id} is invalid`);
        }
        paymentModeMap.set(paymentMode.id, paymentMode);
      }

      const csvProfileIds = new Set<string>();
      for (const profile of value.contents.csvProfiles ?? []) {
        assertUuid(profile.id, "csvProfile.id");
        assertUuid(profile.workspaceId, "csvProfile.workspaceId");
        assertUtcTimestamp(profile.createdAt, "csvProfile.createdAt");
        assertUtcTimestamp(profile.updatedAt, "csvProfile.updatedAt");
        if (profile.archivedAt !== undefined) assertUtcTimestamp(profile.archivedAt, "csvProfile.archivedAt");
        if (
          csvProfileIds.has(profile.id) ||
          !workspaceMap.has(profile.workspaceId) ||
          typeof profile.name !== "string" ||
          !profile.name.trim() ||
          !Number.isSafeInteger(profile.revision) ||
          profile.revision < 1 ||
          profile.sync.revision !== profile.revision
        ) {
          throw new Error(`CSV profile ${profile.id} is invalid`);
        }
        const validation = validateCsvImportProfile(profile, {
          workspaceId: profile.workspaceId,
          accounts: [...accountMap.values()].filter((account) => account.workspaceId === profile.workspaceId).map((account) => ({
            id: account.id,
            workspaceId: account.workspaceId,
            active: account.active,
            ...(account.archivedAt === undefined ? {} : { archivedAt: account.archivedAt }),
          })),
          categories: [...categoryMap.values()].filter((category) => category.workspaceId === profile.workspaceId).map((category) => ({
            id: category.id,
            workspaceId: category.workspaceId,
            active: category.active,
            ...(category.archivedAt === undefined ? {} : { archivedAt: category.archivedAt }),
          })),
          paymentModes: [...paymentModeMap.values()].filter((mode) => mode.workspaceId === profile.workspaceId).map((mode) => ({
            id: mode.id,
            workspaceId: mode.workspaceId,
            active: mode.active,
            ...(mode.archivedAt === undefined ? {} : { archivedAt: mode.archivedAt }),
          })),
        });
        if (!validation.valid) {
          throw new Error(`CSV profile ${profile.id} is invalid: ${validation.issues.join("; ")}`);
        }
        csvProfileIds.add(profile.id);
      }

      const transactionMap = new Map<string, Transaction>();
      for (const transaction of value.contents.transactions) {
        assertTransaction(transaction);
        if (transactionMap.has(transaction.id)) throw new Error(`Duplicate transaction ${transaction.id}`);
        if (!workspaceMap.has(transaction.workspaceId)) throw new Error(`Transaction ${transaction.id} has no workspace`);
        for (const accountId of [transaction.accountId, transaction.destinationAccountId]) {
          if (accountId !== undefined && accountMap.get(accountId)?.workspaceId !== transaction.workspaceId) {
            throw new Error(`Transaction ${transaction.id} references an invalid account`);
          }
        }
        if (
          transaction.paymentModeId !== undefined &&
          paymentModeMap.get(transaction.paymentModeId)?.workspaceId !== transaction.workspaceId
        ) {
          throw new Error(`Transaction ${transaction.id} references a missing or cross-workspace payment mode`);
        }
        for (const split of transaction.splits) {
          const category = categoryMap.get(split.categoryId);
          if (
            category === undefined ||
            category.workspaceId !== transaction.workspaceId ||
            category.type !== split.categoryType
          ) {
            throw new Error(`Transaction ${transaction.id} references an invalid category`);
          }
        }
        transactionMap.set(transaction.id, transaction);
      }

      const attachmentIds = new Set<string>();
      const attachmentPaths = new Set<string>();
      for (const attachment of value.contents.attachments ?? []) {
        const transaction = transactionMap.get(attachment.transactionId);
        assertTransactionAttachment(attachment, transaction);
        if (
          attachmentIds.has(attachment.id) ||
          attachmentPaths.has(attachment.mediaKey) ||
          transaction === undefined ||
          transaction.workspaceId !== attachment.workspaceId ||
          attachment.mediaKey !== `media/${attachment.id}`
        ) {
          throw new Error(`Attachment ${attachment.id} has an invalid transaction relationship`);
        }
        attachmentIds.add(attachment.id);
        attachmentPaths.add(attachment.mediaKey);
      }

      const journalBatchMap = new Map<string, JournalBatch>();
      const entryIds = new Set<string>();
      for (const batch of value.contents.journalBatches) {
        assertJournalBatch(batch, accountMap);
        if (journalBatchMap.has(batch.id)) throw new Error(`Duplicate journal batch ${batch.id}`);
        if (!workspaceMap.has(batch.workspaceId)) throw new Error(`Journal batch ${batch.id} has no workspace`);
        const transaction = transactionMap.get(batch.transactionId);
        if (transaction !== undefined && transaction.workspaceId !== batch.workspaceId) {
          throw new Error(`Journal batch ${batch.id} references a transaction in another workspace`);
        }
        journalBatchMap.set(batch.id, batch);
        for (const entry of batch.entries) {
          if (entryIds.has(entry.id)) throw new Error(`Duplicate journal entry ${entry.id}`);
          entryIds.add(entry.id);
        }
      }
      if (value.schemaVersion < 15 && (value.contents.fundingEvents?.length ?? 0) > 0) {
        throw new Error("Funding events require snapshot schema version 15 or newer");
      }
      const seenFundingEventIds = new Set<string>();
      const fundingIdempotencyKeys = new Set<string>();
      for (const event of value.contents.fundingEvents ?? []) {
        assertDurableRecord(event);
        assertUuid(event.goalId, "funding event goalId");
        assertMoney(event.amount, "funding event amount");
        assertFinancialDate(event.financialDate, "funding event financialDate");
        if (
          seenFundingEventIds.has(event.id) ||
          fundingIdempotencyKeys.has(event.idempotencyKey)
        ) {
          throw new Error(`Duplicate funding event ${event.id}`);
        }
        const goal = savingsGoalMap.get(event.goalId);
        const goalAccount = goal === undefined ? undefined : accountMap.get(goal.accountId);
        if (
          goal === undefined ||
          goal.workspaceId !== event.workspaceId ||
          goalAccount === undefined ||
          goalAccount.workspaceId !== event.workspaceId ||
          event.amount.currency !== goalAccount.currency ||
          event.amount.scale !== goalAccount.scale
        ) {
          throw new Error(`Funding event ${event.id} has invalid goal or account money`);
        }
        for (const accountId of [event.accountId, event.sourceAccountId, event.destinationAccountId]) {
          if (accountId !== undefined && accountMap.get(accountId)?.workspaceId !== event.workspaceId) {
            throw new Error(`Funding event ${event.id} references an invalid account`);
          }
        }
        if (event.transactionId !== undefined && transactionMap.get(event.transactionId)?.workspaceId !== event.workspaceId) {
          throw new Error(`Funding event ${event.id} references an invalid transaction`);
        }
        if (event.journalBatchId !== undefined && journalBatchMap.get(event.journalBatchId)?.workspaceId !== event.workspaceId) {
          throw new Error(`Funding event ${event.id} references an invalid journal batch`);
        }
        if (event.correctionOfEventId !== undefined) {
          const original = (value.contents.fundingEvents ?? []).find((candidate) => candidate.id === event.correctionOfEventId);
          if (
            event.correctionOfEventId === event.id ||
            original === undefined ||
            original.workspaceId !== event.workspaceId ||
            original.goalId !== event.goalId
          ) {
            throw new Error(`Funding event ${event.id} references an invalid correction event`);
          }
        }
        if (event.correctionOfTransactionId !== undefined) {
          const originalTransaction = transactionMap.get(event.correctionOfTransactionId);
          if (originalTransaction === undefined || originalTransaction.workspaceId !== event.workspaceId) {
            throw new Error(`Funding event ${event.id} references an invalid correction transaction`);
          }
        }
        for (const entryId of event.journalEntryIds ?? []) {
          if (!entryIds.has(entryId)) throw new Error(`Funding event ${event.id} references an invalid journal entry`);
          const entryBatch = journalBatchMap.get(event.journalBatchId ?? "");
          if (
            event.journalBatchId !== undefined &&
            (entryBatch === undefined || !entryBatch.entries.some((entry) => entry.id === entryId))
          ) {
            throw new Error(`Funding event ${event.id} references an invalid journal entry`);
          }
        }
        seenFundingEventIds.add(event.id);
        fundingIdempotencyKeys.add(event.idempotencyKey);
      }
      const batchedEntries = new Map(
        value.contents.journalBatches.flatMap((batch) => batch.entries.map((entry) => [entry.id, canonicalJson(entry)] as const)),
      );
      if (
        value.contents.entries.length !== batchedEntries.size ||
        value.contents.entries.some((entry) => batchedEntries.get(entry.id) !== canonicalJson(entry))
      ) {
        throw new Error("Backup contains a journal entry outside a journal batch");
      }
      const entryById = new Map(value.contents.entries.map((entry) => [entry.id, entry]));
      for (const statement of creditCardStatementMap.values()) {
        const account = accountMap.get(statement.liabilityAccountId);
        if (account === undefined) {
          throw new Error(`Credit card statement ${statement.id} references a missing liability account`);
        }
        const lateEntryIds = new Set(statement.lateJournalEntryIds);
        let debit = 0n;
        let credit = 0n;
        for (const entryId of statement.includedJournalEntryIds) {
          const entry = entryById.get(entryId);
          if (
            entry === undefined ||
            entry.workspaceId !== statement.workspaceId ||
            entry.financialDate > statement.cycleEndDate ||
            entry.postedAt > statement.postedAtCutoff
          ) {
            throw new Error(`Credit card statement ${statement.id} references an invalid included entry`);
          }
          const postings = entry.postings.filter((posting) => posting.accountId === statement.liabilityAccountId);
          if (postings.length === 0) {
            throw new Error(`Credit card statement ${statement.id} references an entry without a liability posting`);
          }
          if (lateEntryIds.has(entryId) && entry.financialDate >= statement.cycleStartDate) {
            throw new Error(`Credit card statement ${statement.id} marks a non-late entry as late`);
          }
          if (!lateEntryIds.has(entryId) && entry.financialDate < statement.cycleStartDate) {
            throw new Error(`Credit card statement ${statement.id} missed a late posting flag`);
          }
          for (const posting of postings) {
            if (
              posting.accountAmount.currency !== account.currency ||
              posting.accountAmount.scale !== account.scale
            ) {
              throw new Error(`Credit card statement ${statement.id} includes a currency-mismatched posting`);
            }
            const amount = BigInt(posting.accountAmount.amountMinor);
            if (posting.side === "DEBIT") debit += amount;
            else credit += amount;
          }
        }
        const net = credit - debit;
        if (
          net !== BigInt(statement.cycleNetChange.amountMinor) ||
          debit !== BigInt(statement.cycleDebitTotal.amountMinor) ||
          credit !== BigInt(statement.cycleCreditTotal.amountMinor)
        ) {
          throw new Error(`Credit card statement ${statement.id} totals do not reconcile to included postings`);
        }
      }
      const reconciliationIds = new Set<string>();
      for (const reconciliation of value.contents.reconciliations ?? []) {
        assertReconciliation(reconciliation);
        const account = accountMap.get(reconciliation.accountId);
        if (
          reconciliationIds.has(reconciliation.id) ||
          account === undefined ||
          account.workspaceId !== reconciliation.workspaceId ||
          account.currency !== reconciliation.statementBalance.currency ||
          account.scale !== reconciliation.statementBalance.scale ||
          !workspaceMap.has(reconciliation.workspaceId)
        ) {
          throw new Error(`Reconciliation ${reconciliation.id} has an invalid account relationship`);
        }
        for (const entryId of reconciliation.includedJournalEntryIds) {
          const entry = entryById.get(entryId);
          if (
            entry === undefined ||
            entry.workspaceId !== reconciliation.workspaceId ||
            entry.financialDate > reconciliation.statementDate ||
            !entry.postings.some((posting) => posting.accountId === reconciliation.accountId)
          ) {
            throw new Error(`Reconciliation ${reconciliation.id} references an invalid included entry`);
          }
        }
        reconciliationIds.add(reconciliation.id);
      }

      const operationIds = new Set<string>();
      for (const operation of value.contents.operationLog) {
        assertUuid(operation.id, "operation.id");
        assertUuid(operation.workspaceId, "operation.workspaceId");
        assertUuid(operation.entityId, "operation.entityId");
        assertUtcTimestamp(operation.createdAt, "operation.createdAt");
        if (operationIds.has(operation.id)) throw new Error(`Duplicate operation ${operation.id}`);
        if (!workspaceMap.has(operation.workspaceId)) throw new Error(`Operation ${operation.id} has no workspace`);
        if (
          typeof operation.entityType !== "string" ||
          !operation.entityType.trim() ||
          !["UPSERT", "ARCHIVE", "POST", "RESTORE"].includes(operation.operation) ||
          !Number.isSafeInteger(operation.revision) ||
          operation.revision < 0 ||
          !Array.isArray(operation.dependencyIds) ||
          typeof operation.payload !== "string"
        ) {
          throw new Error(`Operation ${operation.id} is invalid`);
        }
        for (const dependencyId of operation.dependencyIds) assertUuid(dependencyId, "operation dependency");
        operationIds.add(operation.id);
      }

      const refundRelationIds = new Set<string>();
      const refundRelationKeys = new Set<string>();
      const refundedBySplit = new Map<string, bigint>();
      const refundAmounts = new Map<string, bigint>();
      const refundPolicies = new Map<string, string>();
      const refundCategories = new Map<string, Map<string, bigint>>();
      for (const relation of value.contents.refundRelations ?? []) {
        assertRefundRelation(relation);
        const original = transactionMap.get(relation.originalTransactionId);
        const refund = transactionMap.get(relation.refundTransactionId);
        if (
          refundRelationIds.has(relation.id) ||
          original === undefined ||
          refund === undefined ||
          original.type !== "EXPENSE" ||
          refund.type !== "REFUND" ||
          refund.workspaceId !== relation.workspaceId ||
          original.workspaceId !== relation.workspaceId ||
          refund.refundedTransactionId !== original.id ||
          original.amount.currency !== relation.amount.currency
        ) {
          throw new Error(`Refund relation ${relation.id} has an invalid transaction relationship`);
        }
        const relationKey = `${relation.workspaceId}:${relation.refundTransactionId}:${relation.originalSplitId}`;
        if (refundRelationKeys.has(relationKey)) {
          throw new Error(`Refund transaction ${refund.id} repeats an original split relation`);
        }
        const split = original.splits.find((candidate) => candidate.id === relation.originalSplitId);
        if (split === undefined || split.categoryType !== "EXPENSE") {
          throw new Error(`Refund relation ${relation.id} references an invalid original split`);
        }
        if (
          refundPolicies.has(refund.id) &&
          refundPolicies.get(refund.id) !== relation.refundPolicy
        ) {
          throw new Error(`Refund ${refund.id} uses inconsistent attribution policies`);
        }
        refundPolicies.set(refund.id, relation.refundPolicy);
        const splitKey = `${original.id}:${split.id}`;
        refundedBySplit.set(
          splitKey,
          (refundedBySplit.get(splitKey) ?? 0n) + BigInt(relation.amount.amountMinor),
        );
        refundAmounts.set(
          refund.id,
          (refundAmounts.get(refund.id) ?? 0n) + BigInt(relation.amount.amountMinor),
        );
        const byCategory = refundCategories.get(refund.id) ?? new Map<string, bigint>();
        byCategory.set(
          split.categoryId,
          (byCategory.get(split.categoryId) ?? 0n) + BigInt(relation.amount.amountMinor),
        );
        refundCategories.set(refund.id, byCategory);
        refundRelationIds.add(relation.id);
        refundRelationKeys.add(relationKey);
      }
      for (const relation of value.contents.refundRelations ?? []) {
        const original = transactionMap.get(relation.originalTransactionId)!;
        const split = original.splits.find((candidate) => candidate.id === relation.originalSplitId)!;
        if (refundedBySplit.get(`${original.id}:${split.id}`)! > BigInt(split.amount.amountMinor)) {
          throw new Error(`Refund relations exceed original split ${split.id}`);
        }
      }
      for (const [refundId, amount] of refundAmounts) {
        const refund = transactionMap.get(refundId)!;
        if (amount !== BigInt(refund.amount.amountMinor)) {
          throw new Error(`Refund relations do not equal refund transaction ${refundId}`);
        }
        const expected = new Map<string, bigint>();
        for (const split of refund.splits) {
          expected.set(
            split.categoryId,
            (expected.get(split.categoryId) ?? 0n) + BigInt(split.amount.amountMinor),
          );
        }
        const linked = refundCategories.get(refundId)!;
        if (
          expected.size !== linked.size ||
          [...expected].some(([categoryId, value]) => linked.get(categoryId) !== value)
        ) {
          throw new Error(`Refund relations do not match refund transaction ${refundId} splits`);
        }
      }

      const importBatchMap = new Map<string, ImportBatchAudit>();
      for (const batch of value.contents.importBatches ?? []) {
        assertUuid(batch.workspaceId, "import batch workspaceId");
        assertUtcTimestamp(batch.createdAt, "import batch createdAt");
        assertUtcTimestamp(batch.updatedAt, "import batch updatedAt");
        if (
          typeof batch.id !== "string" ||
          !batch.id.trim() ||
          importBatchMap.has(batch.id) ||
          !workspaceMap.has(batch.workspaceId) ||
          typeof batch.source !== "string" ||
          !["pending", "committed", "failed"].includes(batch.status) ||
          !Array.isArray(batch.mappings) ||
          !Number.isSafeInteger(batch.retryCount) ||
          batch.retryCount < 0
        ) {
          throw new Error(`Import batch ${batch.id} is invalid`);
        }
        importBatchMap.set(batch.id, batch);
      }
      const importRowIds = new Set<string>();
      for (const row of value.contents.importRows ?? []) {
        assertUuid(row.workspaceId, "import row workspaceId");
        assertUtcTimestamp(row.createdAt, "import row createdAt");
        assertUtcTimestamp(row.updatedAt, "import row updatedAt");
        if (
          typeof row.sourceRowId !== "string" ||
          !row.sourceRowId.trim() ||
          typeof row.batchId !== "string" ||
          !row.batchId.trim() ||
          importRowIds.has(row.sourceRowId) ||
          !workspaceMap.has(row.workspaceId) ||
          importBatchMap.get(row.batchId)?.workspaceId !== row.workspaceId ||
          !Number.isSafeInteger(row.sourceRowNumber) ||
          row.sourceRowNumber < 1 ||
          !Number.isSafeInteger(row.attemptCount) ||
          row.attemptCount < 0 ||
          !["pending", "imported", "rejected", "duplicate", "skipped", "failed"].includes(row.outcome)
        ) {
          throw new Error(`Import row ${row.sourceRowId} is invalid`);
        }
        if (
          row.journalBatchId !== undefined &&
          journalBatchMap.get(row.journalBatchId)?.workspaceId !== row.workspaceId
        ) {
          throw new Error(`Import row ${row.sourceRowId} references a missing or cross-workspace journal batch`);
        }
        if (
          row.transactionId !== undefined &&
          transactionMap.get(row.transactionId)?.workspaceId !== row.workspaceId
        ) {
          throw new Error(`Import row ${row.sourceRowId} references a missing or cross-workspace transaction`);
        }
        importRowIds.add(row.sourceRowId);
      }
    } catch (error) {
      if (error instanceof BackupValidationError) throw error;
      throw new BackupValidationError(
        `Backup contents are invalid: ${error instanceof Error ? error.message : "validation failed"}`,
      );
    }
    return value;
  }

  public async restoreBackup(snapshot: unknown): Promise<void> {
    await this.ready();
    const staged = await this.validateBackup(snapshot);
    await this.database.withTransactionAsync(async () => {
      await suspendImmutableLedger(this.database);
      try {
        for (const table of [
          "goal_funding_events",
          "csv_profiles",
          "transaction_receipts",
          "import_rows",
          "import_batches",
          "credit_card_statements",
          "reconciliation_sessions",
          "goal_allocations",
          "savings_goals",
          "debt_goals",
          "refund_relations",
          "budgets",
          "journal_postings",
          "journal_entries",
          "journal_batches",
          "transactions",
          "operation_log",
          "credit_cards",
          "payment_modes",
          "categories",
          "accounts",
          "workspaces",
        ]) {
          await this.database.runAsync(`DELETE FROM ${table}`);
        }
        for (const workspace of staged.contents.workspaces) await this.insertWorkspace(workspace);
        for (const account of staged.contents.accounts) await this.insertAccount(account);
        for (const card of staged.contents.creditCards) await this.insertCreditCard(card);
        for (const goal of staged.contents.savingsGoals ?? []) {
          await this.database.runAsync(
            `INSERT INTO savings_goals (id, workspace_id, account_id, archived_at, payload)
             VALUES (?, ?, ?, ?, ?)`,
            [goal.id, goal.workspaceId, goal.accountId, goal.archivedAt ?? null, serializeRecord(goal)],
          );
        }
        for (const allocation of staged.contents.goalAllocations ?? []) {
          await this.database.runAsync(
            `INSERT INTO goal_allocations
             (id, goal_id, workspace_id, account_id, amount_minor, currency, scale, archived_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              allocation.id,
              allocation.goalId,
              allocation.workspaceId,
              allocation.accountId,
              allocation.amount.amountMinor,
              allocation.amount.currency,
              allocation.amount.scale,
              allocation.archivedAt ?? null,
              serializeRecord(allocation),
            ],
          );
        }
        for (const goal of staged.contents.debtGoals ?? []) {
          await this.database.runAsync(
            `INSERT INTO debt_goals (id, workspace_id, account_id, archived_at, payload)
             VALUES (?, ?, ?, ?, ?)`,
            [goal.id, goal.workspaceId, goal.accountId, goal.archivedAt ?? null, serializeRecord(goal)],
          );
        }
        for (const category of staged.contents.categories) await this.insertCategory(category);
        for (const mode of staged.contents.paymentModes) await this.insertPaymentMode(mode);
        for (const budget of staged.contents.budgets ?? []) {
          await this.database.runAsync(
            `INSERT INTO budgets
             (id, workspace_id, category_id, period_type, starts_on, ends_on, currency, rollover, warning_basis_points, archived_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              budget.id,
              budget.workspaceId,
              budget.categoryId ?? null,
              budget.periodType,
              budget.startsOn,
              budget.endsOn,
              budget.amount.currency,
              budget.rollover ? 1 : 0,
              budget.warningBasisPoints,
              budget.archivedAt ?? null,
              serializeRecord(budget),
            ],
          );
        }
        for (const profile of staged.contents.csvProfiles ?? []) {
          await this.database.runAsync(
            `INSERT INTO csv_profiles
             (id, workspace_id, name, revision, layout_fingerprint, archived_at, created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              profile.id,
              profile.workspaceId,
              profile.name,
              profile.revision,
              profile.layoutFingerprint,
              profile.archivedAt ?? null,
              profile.createdAt,
              profile.updatedAt,
              serializeRecord(profile),
            ],
          );
        }
        for (const transaction of staged.contents.transactions) {
          await this.database.runAsync(
            "INSERT INTO transactions (id, workspace_id, idempotency_key, financial_date, payload) VALUES (?, ?, ?, ?, ?)",
            [transaction.id, transaction.workspaceId, transaction.idempotencyKey, transaction.financialDate, serializeRecord(transaction)],
          );
        }
        for (const attachment of staged.contents.attachments ?? []) {
          await this.database.runAsync(
            `INSERT INTO transaction_receipts
             (id, workspace_id, transaction_id, file_name, content_type, byte_length, sha256, media_key, created_at, updated_at, archived_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              attachment.id,
              attachment.workspaceId,
              attachment.transactionId,
              attachment.fileName,
              attachment.contentType,
              attachment.byteLength,
              attachment.sha256,
              attachment.mediaKey,
              attachment.createdAt,
              attachment.updatedAt,
              attachment.archivedAt ?? null,
              serializeRecord(attachment),
            ],
          );
        }
        for (const relation of staged.contents.refundRelations ?? []) {
          await this.database.runAsync(
            `INSERT INTO refund_relations
             (id, workspace_id, original_transaction_id, refund_transaction_id, original_split_id,
              amount_minor, currency, refund_policy, created_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              relation.id,
              relation.workspaceId,
              relation.originalTransactionId,
              relation.refundTransactionId,
              relation.originalSplitId,
              relation.amount.amountMinor,
              relation.amount.currency,
              relation.refundPolicy,
              relation.createdAt,
              serializeRecord(relation),
            ],
          );
        }
        for (const batch of staged.contents.journalBatches) {
          await this.database.runAsync(
            "INSERT INTO journal_batches (id, workspace_id, transaction_id, idempotency_key, payload) VALUES (?, ?, ?, ?, ?)",
            [batch.id, batch.workspaceId, batch.transactionId, batch.idempotencyKey, serializeRecord(batch)],
          );
          for (const entry of batch.entries) {
            await this.database.runAsync(
              `INSERT INTO journal_entries
               (id, workspace_id, transaction_id, batch_id, financial_date, posted_at, reporting_currency, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [entry.id, entry.workspaceId, entry.transactionId, batch.id, entry.financialDate, entry.postedAt, entry.reportingCurrency, serializeRecord(entry)],
            );
            for (const posting of entry.postings) {
              await this.database.runAsync(
                `INSERT INTO journal_postings
                 (id, workspace_id, entry_id, account_id, side, account_amount_minor, account_currency, financial_date, payload)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [posting.id, posting.workspaceId, entry.id, posting.accountId, posting.side, posting.accountAmount.amountMinor, posting.accountAmount.currency, entry.financialDate, serializeRecord(posting)],
              );
            }
          }
          for (const event of staged.contents.fundingEvents ?? []) {
            await this.database.runAsync(
              `INSERT INTO goal_funding_events
               (id, workspace_id, goal_id, kind, account_id, source_account_id, destination_account_id,
                transaction_id, journal_batch_id, correction_of_event_id, correction_of_transaction_id,
                journal_entry_ids, amount_minor, currency, scale, financial_date, operation, operation_id,
                correlation_id, source, idempotency_key, archived_at, deleted_at, created_at, updated_at,
                schema_version, sync_payload, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                event.id, event.workspaceId, event.goalId, event.kind,
                event.accountId ?? null, event.sourceAccountId ?? null, event.destinationAccountId ?? null,
                event.transactionId ?? null, event.journalBatchId ?? null, event.correctionOfEventId ?? null,
                event.correctionOfTransactionId ?? null,
                event.journalEntryIds === undefined ? null : JSON.stringify(event.journalEntryIds),
                event.amount.amountMinor, event.amount.currency, event.amount.scale, event.financialDate,
                event.operation ?? null, event.operationId ?? null, event.correlationId ?? null,
                event.source, event.idempotencyKey, event.archivedAt ?? null, event.deletedAt ?? null,
                event.createdAt, event.updatedAt, event.schemaVersion, JSON.stringify(event.sync),
                serializeRecord(event),
              ],
            );
          }
          for (const reconciliation of staged.contents.reconciliations ?? []) {
            await this.database.runAsync(
              `INSERT INTO reconciliation_sessions
               (id, workspace_id, account_id, statement_date, status, created_at, updated_at, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                reconciliation.id,
                reconciliation.workspaceId,
                reconciliation.accountId,
                reconciliation.statementDate,
                reconciliation.status,
                reconciliation.createdAt,
                reconciliation.updatedAt,
                serializeRecord(reconciliation),
              ],
            );
          }
        }
        for (const statement of staged.contents.creditCardStatements ?? []) {
          await this.database.runAsync(
            `INSERT INTO credit_card_statements
             (id, workspace_id, credit_card_id, liability_account_id, statement_date, cycle_start_date, cycle_end_date,
              due_date, posted_at_cutoff, opening_balance_minor, closing_balance_minor, minimum_payment_minor,
              cycle_debit_minor, cycle_credit_minor, cycle_net_minor, currency, scale, included_entry_ids, late_entry_ids, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              statement.id,
              statement.workspaceId,
              statement.creditCardId,
              statement.liabilityAccountId,
              statement.statementDate,
              statement.cycleStartDate,
              statement.cycleEndDate,
              statement.dueDate,
              statement.postedAtCutoff,
              statement.openingBalance.amountMinor,
              statement.closingBalance.amountMinor,
              statement.minimumPaymentDue.amountMinor,
              statement.cycleDebitTotal.amountMinor,
              statement.cycleCreditTotal.amountMinor,
              statement.cycleNetChange.amountMinor,
              statement.closingBalance.currency,
              statement.closingBalance.scale,
              canonicalJson(statement.includedJournalEntryIds),
              canonicalJson(statement.lateJournalEntryIds),
              serializeRecord(statement),
            ],
          );
        }
        for (const batch of staged.contents.importBatches ?? []) {
          await this.database.runAsync(
            `INSERT INTO import_batches
             (id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              batch.id,
              batch.workspaceId,
              batch.source,
              batch.status,
              canonicalJson(batch.mappings),
              batch.retryCount,
              batch.lastError ?? null,
              batch.createdAt,
              batch.updatedAt,
              canonicalJson(batch),
            ],
          );
        }
        for (const row of staged.contents.importRows ?? []) {
          await this.database.runAsync(
            `INSERT INTO import_rows
             (batch_id, source_row_id, workspace_id, source_row_number, fingerprint, outcome,
              validation_payload, journal_batch_id, transaction_id, attempt_count, last_error,
              created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              row.batchId,
              row.sourceRowId,
              row.workspaceId,
              row.sourceRowNumber,
              row.fingerprint ?? null,
              row.outcome,
              canonicalJson(row.issues),
              row.journalBatchId ?? null,
              row.transactionId ?? null,
              row.attemptCount,
              row.lastError ?? null,
              row.createdAt,
              row.updatedAt,
              canonicalJson(row),
            ],
          );
        }
        for (const operation of staged.contents.operationLog) {
          await this.database.runAsync(
            `INSERT INTO operation_log
             (id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [operation.id, operation.workspaceId, operation.entityType, operation.entityId, operation.operation, operation.revision, canonicalJson(operation.dependencyIds), operation.payload, operation.createdAt],
          );
        }
        const integrity = await this.database.getFirstAsync("PRAGMA integrity_check");
        if (integrity === null || integrity["integrity_check"] !== "ok") {
          throw new DatabaseError("Restored database failed its integrity check", "RESTORE_FAILED");
        }
        const foreignKeyViolations = await this.database.getAllAsync("PRAGMA foreign_key_check");
        if (foreignKeyViolations.length > 0) {
          throw new DatabaseError("Restored database failed its foreign key check", "RESTORE_FAILED");
        }
        await enforceImmutableLedger(this.database);
      } catch (error) {
        throw new DatabaseError("Validated backup could not be restored atomically", "RESTORE_FAILED", { cause: error });
      }
    });
  }
}

export function createSqliteRepository(
  database: SqliteDatabase,
  dependencies: RepositoryDependencies = {},
): SqliteExpenseRepository {
  return new SqliteExpenseRepository(database, dependencies);
}
