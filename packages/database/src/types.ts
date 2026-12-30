import type {
  Account,
  Budget,
  Category,
  CategoryHierarchyEntry,
  CreditCard,
  CreditCardStatement,
  DateFormat,
  DebtGoal,
  GoalFundingEvent,
  CompoundGoalFundingInput,
  DurableRecord,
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
import type { AccountBalance, JournalBatch, JournalEntry } from "@expense/ledger";
import type { CsvImportProfile } from "@expense/import-export";

export type SqliteValue = string | number | null;
export type SqliteRow = Readonly<Record<string, SqliteValue>>;

export interface SqliteRunResult {
  readonly changes: number;
  readonly lastInsertRowId: number;
}

export interface SqliteDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: readonly SqliteValue[]): Promise<SqliteRunResult>;
  getAllAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params?: readonly SqliteValue[],
  ): Promise<readonly T[]>;
  getFirstAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params?: readonly SqliteValue[],
  ): Promise<T | null>;
  withTransactionAsync<T>(task: () => Promise<T>): Promise<T>;
}

export interface OperationRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly operation: "UPSERT" | "ARCHIVE" | "POST" | "RESTORE" | "CURRENCY_CHANGED";
  readonly revision: number;
  readonly dependencyIds: readonly string[];
  readonly payload: string;
  readonly createdAt: string;
}

export interface PostJournalResult {
  readonly posted: boolean;
  readonly duplicate: boolean;
  readonly batchId: string;
}

export type ImportAuditStatus = "pending" | "committed" | "failed";
export type ImportRowOutcome = "pending" | "imported" | "rejected" | "duplicate" | "skipped" | "failed";
export type ImportDuplicateDecision = "SKIP" | "IMPORT_AS_NEW";

export interface ImportIssueAudit {
  readonly code: string;
  readonly message: string;
  readonly column?: string;
  readonly severity: "error" | "warning";
}

export interface ImportMapping {
  readonly sourceColumn: string;
  readonly target: string;
  readonly value?: string;
}

export interface ImportCommitRow {
  readonly sourceRowNumber: number;
  readonly sourceRowId: string;
  readonly fingerprint?: string;
  readonly rawValues?: Readonly<Record<string, string>>;
  readonly issues?: readonly ImportIssueAudit[];
  readonly outcome?: ImportRowOutcome;
  readonly duplicateDecision?: ImportDuplicateDecision;
  readonly transaction?: Transaction;
  readonly journalBatch?: JournalBatch;
}

export interface ImportCommitRequest {
  readonly batchId: string;
  readonly workspaceId: string;
  readonly source: string;
  readonly mappings: readonly ImportMapping[];
  readonly rows: readonly ImportCommitRow[];
  readonly maxRowsPerBatch?: number;
}

export interface ImportRowAudit {
  readonly batchId: string;
  readonly workspaceId: string;
  readonly sourceRowNumber: number;
  readonly sourceRowId: string;
  readonly fingerprint?: string;
  readonly outcome: ImportRowOutcome;
  readonly rawValues: Readonly<Record<string, string>>;
  readonly issues: readonly ImportIssueAudit[];
  readonly journalBatchId?: string;
  readonly transactionId?: string;
  readonly attemptCount: number;
  readonly lastError?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ImportBatchAudit {
  readonly id: string;
  readonly workspaceId: string;
  readonly source: string;
  readonly status: ImportAuditStatus;
  readonly mappings: readonly ImportMapping[];
  readonly retryCount: number;
  readonly lastError?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ImportCommitResult {
  readonly batch: ImportBatchAudit;
  readonly rows: readonly ImportRowAudit[];
  readonly importedRows: number;
  readonly rejectedRows: number;
  readonly duplicateRows: number;
  readonly skippedRows: number;
  readonly failedRows: number;
}

export interface AccountActivity {
  readonly accountId: string;
  readonly entryId: string;
  readonly transactionId: string;
  readonly financialDate: string;
  readonly postedAt: string;
  readonly kind: JournalEntry["kind"];
  readonly side: "DEBIT" | "CREDIT";
  readonly amountMinor: number;
  readonly currency: string;
}

export interface AccountActivityQuery {
  readonly workspaceId: string;
  readonly accountId: string;
  readonly from?: string;
  readonly through?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface GoalAllocation extends DurableRecord {
  readonly goalId: string;
  readonly accountId: string;
  readonly amount: {
    readonly amountMinor: number;
    readonly currency: string;
    readonly scale: number;
  };
}

export interface GoalFundingResult {
  readonly goal: SavingsGoal;
  readonly allocation: GoalAllocation;
  readonly event: GoalFundingEvent;
  readonly transaction?: Transaction;
  readonly journalBatch?: JournalBatch;
  readonly postResult?: PostJournalResult;
  readonly ledgerBalanceMinor: number;
  readonly allocatedMinor: number;
  readonly availableForIncreaseMinor: number;
  readonly shortfallMinor: number;
}

export interface NewReconciliation {
  readonly workspaceId: string;
  readonly accountId: string;
  readonly statementDate: string;
  readonly statementBalance: Reconciliation["statementBalance"];
  readonly includedJournalEntryIds: readonly string[];
}

export interface CreditCardStatementGenerationInput {
  readonly creditCardId: string;
  readonly statementDate: string;
  readonly postedAtCutoff?: string;
}

export interface CreditCardStatementChargeRequest {
  readonly statementId: string;
  readonly asOfDate: string;
  readonly interestExpenseAccountId?: string;
  readonly interestAmount?: Money;
  readonly lateFeeExpenseAccountId?: string;
  readonly lateFeeAmount?: Money;
}

export interface CreditCardStatementChargeResult {
  readonly statement: CreditCardStatement;
  readonly assessedAt: string;
  readonly paidByDueDate: Money;
  readonly minimumPaymentShortfall: Money;
  readonly interestEligible: boolean;
  readonly lateFeeEligible: boolean;
  readonly interestPosting?: PostJournalResult;
  readonly lateFeePosting?: PostJournalResult;
}

export interface BackupContents {
  readonly workspaces: readonly Workspace[];
  readonly accounts: readonly Account[];
  readonly creditCards: readonly CreditCard[];
  readonly creditCardStatements?: readonly CreditCardStatement[];
  readonly budgets?: readonly Budget[];
  readonly categories: readonly Category[];
  readonly paymentModes: readonly PaymentMode[];
  readonly savingsGoals?: readonly SavingsGoal[];
  readonly goalAllocations?: readonly GoalAllocation[];
  readonly debtGoals?: readonly DebtGoal[];
  readonly transactions: readonly Transaction[];
  readonly journalBatches: readonly JournalBatch[];
  readonly entries: readonly JournalEntry[];
  readonly operationLog: readonly OperationRecord[];
  readonly importBatches?: readonly ImportBatchAudit[];
  readonly importRows?: readonly ImportRowAudit[];
  readonly refundRelations?: readonly RefundRelation[];
  readonly reconciliations?: readonly Reconciliation[];
  readonly attachments?: readonly TransactionAttachment[];
  readonly csvProfiles?: readonly CsvImportProfile[];
  readonly recurringRules?: readonly RecurringRule[];
  readonly recurringOccurrences?: readonly RecurringOccurrence[];
  readonly fundingEvents?: readonly GoalFundingEvent[];
}

export interface BackupSnapshot {
  readonly format: "expense-tracker-sqlite-snapshot";
  readonly formatVersion: 1;
  readonly schemaVersion: number;
  readonly createdAt: string;
  readonly checksum: string;
  readonly contents: BackupContents;
}

export interface NewWorkspace {
  readonly name: string;
  readonly reportingCurrency: string;
  readonly timeZone?: string;
  readonly dateFormat?: DateFormat;
  readonly numberFormat?: NumberFormatPreset;
  readonly firstDayOfWeek?: FirstDayOfWeek;
  readonly cashName?: string;
  readonly id?: string;
  readonly now?: string;
}

export interface SeededWorkspace {
  readonly workspace: Workspace;
  readonly cashAccount: Account;
  readonly openingEquityAccount: Account;
  readonly categories: readonly Category[];
  readonly paymentModes: readonly PaymentMode[];
}

export interface CurrencyChangeBlockingItem {
  readonly table: string;
  readonly count: number;
}

export interface CurrencyChangeStatus {
  readonly locked: boolean;
  readonly financialRecordCount: number;
  /** Every account the retag touches, including archived ones. */
  readonly accountCount: number;
  readonly blockingItems: readonly CurrencyChangeBlockingItem[];
}

export interface ExpenseRepository {
  initialize(): Promise<void>;
  getSchemaVersion(): Promise<number>;
  createWorkspace(input: Workspace | NewWorkspace): Promise<SeededWorkspace>;
  getWorkspace(id: string): Promise<Workspace | null>;
  listWorkspaces(includeArchived?: boolean): Promise<readonly Workspace[]>;
  updateWorkspace(workspace: Workspace): Promise<Workspace>;
  getCurrencyChangeStatus(workspaceId: string): Promise<CurrencyChangeStatus>;
  changeWorkspaceCurrency(workspaceId: string, currency: string): Promise<Workspace>;
  updateWorkspaceDisplayFormats(
    workspaceId: string,
    formats: Pick<Workspace, "dateFormat" | "numberFormat" | "firstDayOfWeek">,
  ): Promise<Workspace>;
  archiveWorkspace(id: string, archivedAt: string): Promise<void>;

  createAccount(account: Account): Promise<Account>;
  getAccount(id: string): Promise<Account | null>;
  listAccounts(workspaceId: string, includeArchived?: boolean): Promise<readonly Account[]>;
  updateAccount(account: Account): Promise<Account>;
  archiveAccount(id: string, archivedAt: string): Promise<void>;

  createCreditCard(card: CreditCard): Promise<CreditCard>;
  getCreditCard(id: string): Promise<CreditCard | null>;
  listCreditCards(workspaceId: string, includeArchived?: boolean): Promise<readonly CreditCard[]>;
  updateCreditCard(card: CreditCard): Promise<CreditCard>;
  archiveCreditCard(id: string, archivedAt: string): Promise<void>;
  getCreditCardStatement(id: string): Promise<CreditCardStatement | null>;
  listCreditCardStatements(creditCardId: string): Promise<readonly CreditCardStatement[]>;
  generateCreditCardStatement(input: CreditCardStatementGenerationInput): Promise<CreditCardStatement>;
  applyCreditCardStatementCharges(
    request: CreditCardStatementChargeRequest,
  ): Promise<CreditCardStatementChargeResult>;

  createCategory(category: Category): Promise<Category>;
  getCategory(id: string): Promise<Category | null>;
  listCategories(workspaceId: string, includeArchived?: boolean): Promise<readonly Category[]>;
  listCategoryHierarchy(workspaceId: string, includeArchived?: boolean): Promise<readonly CategoryHierarchyEntry[]>;
  updateCategory(category: Category): Promise<Category>;
  archiveCategory(id: string, archivedAt: string): Promise<void>;
  unarchiveCategory(id: string, unarchivedAt: string): Promise<void>;

  createPaymentMode(paymentMode: PaymentMode): Promise<PaymentMode>;
  getPaymentMode(id: string): Promise<PaymentMode | null>;
  listPaymentModes(workspaceId: string, includeArchived?: boolean): Promise<readonly PaymentMode[]>;
  updatePaymentMode(
    paymentMode: Partial<PaymentMode> & Pick<PaymentMode, "id">,
  ): Promise<PaymentMode>;
  archivePaymentMode(id: string, archivedAt: string): Promise<void>;

  createRecurringRule(rule: RecurringRule): Promise<RecurringRule>;
  getRecurringRule(id: string): Promise<RecurringRule | null>;
  listRecurringRules(workspaceId: string, includeArchived?: boolean): Promise<readonly RecurringRule[]>;
  updateRecurringRule(rule: RecurringRule): Promise<RecurringRule>;
  pauseRecurringRule(id: string, pausedAt?: string): Promise<RecurringRule>;
  resumeRecurringRule(id: string, resumedAt?: string): Promise<RecurringRule>;
  endRecurringRule(id: string, endedAt?: string): Promise<RecurringRule>;
  previewRecurringRule(id: string, through: string, limit?: number): Promise<readonly string[]>;
  generateRecurringOccurrences(ruleId: string, through?: string): Promise<readonly RecurringOccurrence[]>;
  listRecurringOccurrences(ruleId: string): Promise<readonly RecurringOccurrence[]>;

  createBudget(budget: Budget): Promise<Budget>;
  getBudget(id: string): Promise<Budget | null>;
  listBudgets(workspaceId: string, includeArchived?: boolean): Promise<readonly Budget[]>;
  updateBudget(budget: Budget, operation?: "UPSERT" | "ARCHIVE"): Promise<Budget>;
  archiveBudget(id: string, archivedAt?: string): Promise<void>;

  postJournalBatch(
    batch: JournalBatch,
    transaction?: Transaction,
    refundRelations?: readonly RefundRelation[],
    recurringOccurrence?: RecurringOccurrence,
  ): Promise<PostJournalResult>;
  listRefundRelations(originalTransactionId?: string): Promise<readonly RefundRelation[]>;
  commitImportBatch(request: ImportCommitRequest): Promise<ImportCommitResult>;
  commitImport(request: ImportCommitRequest): Promise<ImportCommitResult>;
  getImportBatch(batchId: string): Promise<ImportBatchAudit | null>;
  listImportRows(batchId: string): Promise<readonly ImportRowAudit[]>;
  getJournalBatch(id: string): Promise<JournalBatch | null>;
  getJournalEntries(workspaceId: string, from?: string, through?: string): Promise<readonly JournalEntry[]>;
  getTransaction(id: string): Promise<Transaction | null>;
  listTransactions(
    workspaceId: string,
    from?: string,
    through?: string,
  ): Promise<readonly Transaction[]>;
  getAccountBalance(accountId: string, asOf: string, from?: string): Promise<AccountBalance>;
  getAccountActivity(query: AccountActivityQuery): Promise<readonly AccountActivity[]>;
  createReconciliation(input: NewReconciliation): Promise<Reconciliation>;
  getReconciliation(id: string): Promise<Reconciliation | null>;
  listReconciliations(workspaceId: string, accountId?: string): Promise<readonly Reconciliation[]>;
  completeReconciliation(id: string): Promise<Reconciliation>;
  reopenReconciliation(id: string): Promise<Reconciliation>;
  listOperationLog(workspaceId: string, afterRevision?: number): Promise<readonly OperationRecord[]>;

  upsertTransactionAttachment(attachment: TransactionAttachment): Promise<TransactionAttachment>;
  getTransactionAttachment(id: string): Promise<TransactionAttachment | null>;
  listTransactionAttachments(transactionId: string, includeArchived?: boolean): Promise<readonly TransactionAttachment[]>;
  archiveTransactionAttachment(id: string, archivedAt?: string): Promise<void>;
  createCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  getCsvImportProfile(id: string): Promise<CsvImportProfile | null>;
  listCsvImportProfiles(workspaceId: string, includeArchived?: boolean): Promise<readonly CsvImportProfile[]>;
  updateCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  archiveCsvImportProfile(id: string, archivedAt?: string): Promise<void>;
  createCsvProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  getCsvProfile(id: string): Promise<CsvImportProfile | null>;
  listCsvProfiles(workspaceId: string, includeArchived?: boolean): Promise<readonly CsvImportProfile[]>;
  updateCsvProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  archiveCsvProfile(id: string, archivedAt?: string): Promise<void>;

  createSavingsGoal(goal: SavingsGoal): Promise<SavingsGoal>;
  getSavingsGoal(id: string): Promise<SavingsGoal | null>;
  listSavingsGoals(workspaceId: string, includeArchived?: boolean): Promise<readonly SavingsGoal[]>;
  updateSavingsGoal(goal: SavingsGoal, operation?: "UPSERT" | "ARCHIVE"): Promise<SavingsGoal>;
  archiveSavingsGoal(id: string, archivedAt?: string): Promise<void>;
  listGoalAllocations(workspaceId: string, includeArchived?: boolean): Promise<readonly GoalAllocation[]>;
  persistGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent>;
  upsertGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent>;
  appendGoalFundingEvent(event: GoalFundingEvent): Promise<GoalFundingEvent>;
  fundSavingsGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult>;
  fundGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult>;
  compoundGoalFunding(input: CompoundGoalFundingInput): Promise<GoalFundingResult>;
  getGoalFundingEvent(id: string): Promise<GoalFundingEvent | null>;
  getFundingEvent(id: string): Promise<GoalFundingEvent | null>;
  listGoalFundingEvents(workspaceId: string, goalId?: string): Promise<readonly GoalFundingEvent[]>;
  listFundingEvents(workspaceId: string, goalId?: string): Promise<readonly GoalFundingEvent[]>;

  createDebtGoal(goal: DebtGoal): Promise<DebtGoal>;
  getDebtGoal(id: string): Promise<DebtGoal | null>;
  listDebtGoals(workspaceId: string, includeArchived?: boolean): Promise<readonly DebtGoal[]>;
  updateDebtGoal(goal: DebtGoal, operation?: "UPSERT" | "ARCHIVE"): Promise<DebtGoal>;
  archiveDebtGoal(id: string, archivedAt?: string): Promise<void>;

  createBackup(): Promise<BackupSnapshot>;
  validateBackup(snapshot: unknown): Promise<BackupSnapshot>;
  restoreBackup(snapshot: unknown): Promise<void>;
}
