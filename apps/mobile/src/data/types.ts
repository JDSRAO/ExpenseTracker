import type {
  AccountClassification,
  Category,
  CategoryHierarchyRole,
  CompoundGoalFundingInput,
  DateFormat,
  FirstDayOfWeek,
  Money,
  NumberFormatPreset,
  PaymentMode,
  Reconciliation,
  TransactionAttachment,
  UserAccountType,
} from "@expense/domain";
import type { JournalEntry } from "@expense/ledger";
import type {
  CsvImportConfiguration,
  CsvImportProfile,
  CsvParseResult,
  ImportValidationSummary,
  ImportAuditContext,
  ImportDuplicateDecision,
} from "@expense/import-export";
import type {
  BackupSnapshot,
  CurrencyChangeStatus,
  GoalFundingResult,
  ImportCommitResult,
} from "@expense/database";
import type {
  AccountPresentation,
  BudgetPresentation,
  CategoryCompositionPresentation,
  ExecutableReportRow,
  ReportChartInput,
  ReportKind,
  ReportParameters,
} from "@expense/reporting";

export type MobileReportChartInput<TSummary = Readonly<Record<string, Money>>> =
  ReportChartInput<TSummary>;

export type TransactionType =
  | "expense"
  | "income"
  | "transfer"
  | "repayment"
  | "refund"
  | "adjustment";

export type WorkspaceView = {
  id: string;
  name: string;
  currency: string;
  dateFormat: DateFormat;
  numberFormat: NumberFormatPreset;
  firstDayOfWeek: FirstDayOfWeek;
};

export type TransactionView = {
  id: string;
  workspaceId: string;
  date: string;
  merchant: string;
  note: string;
  category: string;
  categoryIds: readonly string[];
  account: string;
  accountIds: readonly string[];
  paymentMode: string;
  type: TransactionType;
  amountLabel: string;
  direction: "in" | "out" | "neutral";
  status: "posted" | "pending";
  destinationAccount?: string;
  destinationAmountLabel?: string;
  feeAmountLabel?: string;
};

export type RefundPolicy = "ORIGINAL_DATE" | "REFUND_DATE";

export type RefundAllocationView = {
  originalSplitId: string;
  categoryId: string;
  categoryName: string;
  originalAmountMinor: number;
  originalAmountLabel: string;
  refundedToDateMinor: number;
  refundedToDateLabel: string;
  remainingMinor: number;
  remainingLabel: string;
};

export type RefundDestinationView = EntryOption & {
  destinationType: "asset-deposit" | "card-credit";
};

export type RelatedRefundView = {
  id: string;
  financialDate: string;
  amountLabel: string;
  destinationLabel: string;
  policyLabel: string;
};

export type JournalHistoryView = {
  id: string;
  kind: JournalEntry["kind"];
  financialDate: string;
  relationshipLabel: string;
  memo: string;
};

export type TransactionDetailView = TransactionView & {
  originalType: TransactionType;
  attachments?: readonly TransactionAttachment[];
  amountMinor: number;
  currency: string;
  scale: number;
  repeatAccountId?: string;
  repeatPaymentModeId?: string;
  repeatSplits?: readonly RepeatDraftSourceSplit[];
  amountInput: string;
  refundedToDateMinor: number;
  refundedToDateLabel: string;
  remainingRefundableMinor: number;
  remainingRefundableLabel: string;
  refundAllocations: readonly RefundAllocationView[];
  refundDestinations: readonly RefundDestinationView[];
  canRefund: boolean;
  refundUnavailableReason: string;
  relatedRefunds: readonly RelatedRefundView[];
  refundOf?: { id: string; description: string; amountLabel: string };
  canCorrect: boolean;
  correctionUnavailableReason: string;
  correctionAmountInput: string;
  correctionCategoryId: string;
  correctionAccountId: string;
  correctionCategories: readonly EntryOption[];
  correctionAccounts: readonly EntryOption[];
  journalHistory: readonly JournalHistoryView[];
};

export type DashboardView = {
  filterSummary: string;
  generatedAt: string;
  empty: boolean;
  budgetEmpty: boolean;
  cardOutstandingEmpty: boolean;
  netWorthEmpty: boolean;
  monthlyEmpty: boolean;
  incomeLabel: string;
  expensesLabel: string;
  netCashFlowLabel: string;
  netWorthLabel: string;
  assetLabel: string;
  liabilityLabel: string;
  cardOutstandingLabel: string;
  remainingBudgetLabel: string;
  categorySpending: readonly { name: string; amountLabel: string }[];
  trend: readonly {
    month: string;
    incomeLabel: string;
    expenseLabel: string;
    netMinor: number;
  }[];
  recentTransactions: readonly TransactionView[];
};

export type MobilePeriod =
  | { readonly kind: "CURRENT_MONTH" }
  | { readonly kind: "LAST_MONTH" }
  | {
      readonly kind: "CUSTOM";
      readonly from: string;
      readonly through: string;
    };

export type NewBudgetInput = {
  workspaceId: string;
  name: string;
  categoryId?: string;
  amount: Money;
  periodType: "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM";
  startsOn: string;
  endsOn: string;
  rollover: boolean;
  warningBasisPoints: number;
  refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
};

export type UpdateBudgetInput = NewBudgetInput & { id: string };

export type BudgetView = {
  id: string;
  name: string;
  amountMinor: number;
  currency: string;
  scale: number;
  categoryId: string | null;
  categoryName: string;
  period: string;
  periodType: "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM";
  startsOn: string;
  endsOn: string;
  rollover: boolean;
  refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
  warningBasisPoints: number;
  spentLabel: string;
  limitLabel: string;
  remainingLabel: string;
  utilization: number;
  state: "on-track" | "warning" | "exceeded";
};

export type SavingsGoalView = {
  id: string;
  name: string;
  accountId: string;
  accountName: string;
  accountCurrency: string;
  targetAmountLabel: string;
  allocationLabel: string;
  targetAmountMinor: number;
  allocationMinor: number;
  targetDate: string | null;
  archived: boolean;
  ledgerBalanceLabel: string;
  allocatedTotalLabel: string;
  availableForIncreaseLabel: string;
  shortfallLabel: string | null;
  accountArchived: boolean;
  targetRemainingLabel?: string;
  targetProgressPercent?: number;
  targetProgressLabel?: string;
  derivedState?: "ON_TRACK" | "BEHIND" | "FUNDED" | "SHORTFALL" | "TARGET_REACHED" | "ACCOUNT_ARCHIVED";
  fundingHistory?: readonly GoalFundingHistoryView[];
  monthlyFunding?: readonly GoalMonthlyFundingView[];
};

export type GoalFundingSourceKind = "existing-funds earmark" | "income" | "transfer";

export type GoalFundingHistoryView = {
  id: string;
  sourceKind: GoalFundingSourceKind;
  amountLabel: string;
  financialDate: string;
  transactionId?: string;
  stateLabel: "FUNDED" | "CORRECTED" | "ARCHIVED";
  accountLabel?: string;
};

export type GoalMonthlyFundingView = {
  month: string;
  incomeLabel: string;
  transferLabel: string;
  existingFundsLabel: string;
  incomeMinor: number;
  transferMinor: number;
  existingFundsMinor: number;
  incomePercent: number;
  transferPercent: number;
  existingFundsPercent: number;
};

export type DebtTrendPointView = {
  label: string;
  balanceLabel: string;
  balancePercent: number;
};

export type DebtGoalView = {
  id: string;
  name: string;
  accountId: string;
  accountName: string;
  accountCurrency: string;
  startingBalanceLabel: string;
  startingBalanceMinor: number;
  targetBalanceLabel: string;
  targetBalanceMinor: number;
  currentBalanceLabel: string;
  remainingLabel: string;
  netLiabilityChangeLabel: string;
  netLiabilityChangeMinor: number;
  debtRegressed?: boolean;
  targetReached: boolean;
  targetProgressPercent: number;
  targetProgressLabel: string;
  balanceState: "DEBT" | "ZERO" | "CREDIT";
  targetDate: string | null;
  archived: boolean;
  accountArchived: boolean;
  debtTrend?: readonly DebtTrendPointView[];
  debtTrendState?: "INSUFFICIENT_HISTORY" | "AVAILABLE";
};

export type GoalsView = {
  savingsGoals: readonly SavingsGoalView[];
  debtGoals: readonly DebtGoalView[];
  assetAccounts: readonly EntryOption[];
  liabilityAccounts: readonly EntryOption[];
  incomeCategories?: readonly EntryOption[];
};

export type NewSavingsGoalInput = {
  workspaceId: string;
  name: string;
  accountId: string;
  targetAmount: Money;
  allocation: Money;
  targetDate?: string;
};

export type UpdateSavingsGoalInput = NewSavingsGoalInput & {
  id: string;
};

export type NewDebtGoalInput = {
  workspaceId: string;
  name: string;
  accountId: string;
  startingBalance: Money;
  targetBalance: Money;
  targetDate?: string;
};

export type UpdateDebtGoalInput = NewDebtGoalInput & {
  id: string;
};

export type AccountView = {
  id: string;
  name: string;
  type: UserAccountType;
  classification: AccountClassification;
  currency: string;
  balanceLabel: string;
  availableCreditLabel: string | null;
  archived: boolean;
};

export type OpeningEquityAccountView = {
  id: string;
  name: string;
  currency: string;
};

export type AccountActivityView = {
  entryId: string;
  transactionId: string;
  financialDate: string;
  postedAt: string;
  kind: JournalEntry["kind"];
  amountLabel: string;
  memo: string;
  relationLabel: string | null;
};

export type CreditCardStatementView = {
  id: string;
  statementDate: string;
  dueDate: string;
  statementAmountLabel: string;
  minimumPaymentLabel: string;
  openingBalanceLabel: string;
  cycleDebitTotalLabel: string;
  cycleCreditTotalLabel: string;
  cycleNetChangeLabel: string;
  paidByDueDateLabel: string;
  minimumPaymentShortfallLabel: string;
  minimumPaymentStatus: string;
  interestChargeStatus: string;
  lateFeeStatus: string;
  includedChargeCount: number;
  lateChargeCount: number;
};

export type CreditCardRepaymentHistoryView = {
  id: string;
  financialDate: string;
  amountLabel: string;
  payingAccountLabel: string;
  description: string;
};

export type CreditCardStatementsView = {
  cardId: string;
  cardName: string;
  issuerName: string | null;
  liabilityAccountId: string;
  liabilityAccountName: string;
  remainingLiabilityLabel: string;
  asOfDate: string;
  statements: readonly CreditCardStatementView[];
  repaymentHistory: readonly CreditCardRepaymentHistoryView[];
};

export type ReconciliationPreviewInput = {
  accountId: string;
  statementDate: string;
  statementBalance: Money;
};

export type ReconciliationPreviewView = {
  statementDate: string;
  statementBalanceLabel: string;
  ledgerBalanceLabel: string;
  differenceLabel: string;
  differenceMinor: number;
  differenceExplanation: string;
  isMatched: boolean;
};

export type ReconciliationSessionView = {
  id: string;
  statementDate: string;
  statementBalanceLabel: string;
  ledgerBalanceLabel: string;
  differenceLabel: string;
  differenceMinor: number;
  differenceExplanation: string;
  isMatched: boolean;
  status: Reconciliation["status"];
  includedJournalEntryIds: readonly string[];
};

export type ReconciliationOffsetAccountView = {
  id: string;
  name: string;
};

export type NewReconciliationInput = ReconciliationPreviewInput & {
  workspaceId: string;
  includedJournalEntryIds: readonly string[];
};

export type ReconciliationAdjustmentInput = ReconciliationPreviewInput & {
  offsetAccountId: string;
  expectedDifferenceMinor: number;
};

export type SetOpeningBalanceInput = {
  accountId: string;
  amountMinor: number;
  financialDate: string;
};

export type ManagedAccountType =
  | "CASH"
  | "SAVINGS"
  | "CURRENT"
  | "DIGITAL_WALLET"
  | "CREDIT_CARD"
  | "CUSTOM";

export type ManagedAccountClassification = "ASSET" | "LIABILITY";

export type NewAccountInput = {
  workspaceId: string;
  name: string;
  type: ManagedAccountType;
  classification: ManagedAccountClassification;
  currency: string;
};

export type UpdateAccountInput = Omit<NewAccountInput, "workspaceId"> & {
  id: string;
};

export type CategoryView = Pick<
  Category,
  "id" | "name" | "type" | "parentId" | "color" | "icon" | "active"
> & {
  archived: boolean;
  /** Hierarchy position from the domain contract; the UI renders it, never derives it. */
  depth: number;
  role: CategoryHierarchyRole;
};

export type NewCategoryInput = {
  workspaceId: string;
  name: string;
  type: Category["type"];
  parentId?: string;
  color?: string;
  icon?: string;
  active: boolean;
};

export type UpdateCategoryInput = Omit<
  NewCategoryInput,
  "workspaceId" | "parentId" | "color" | "icon"
> & {
  id: string;
  parentId: string;
  /** Preserve the stored color when omitted. */
  color?: string;
  icon: string;
};

export type PaymentModeView = Pick<
  PaymentMode,
  "id" | "name" | "active"
> & {
  archived: boolean;
};

export type NewPaymentModeInput = {
  workspaceId: string;
  name: string;
  active: boolean;
};

export type UpdatePaymentModeInput = Omit<
  NewPaymentModeInput,
  "workspaceId"
> & {
  id: string;
};

export type ReportView = {
  id: string;
  kind: ReportKind;
  name: string;
  description: string;
  status: "available" | "requires-data";
  highlights: readonly string[];
  parameters: ReportParameters;
  generatedAt: string;
  filterSummary: string;
  summary: Readonly<Record<string, Money>>;
  rows: readonly ExecutableReportRow[];
  empty: boolean;
  schemaVersion: 1;
  categoryComposition?: CategoryCompositionPresentation;
  accountPresentation?: AccountPresentation;
  budgetPresentation?: BudgetPresentation;
  presentation?: {
    readonly categoryComposition?: CategoryCompositionPresentation;
    readonly accountPresentation?: AccountPresentation;
    readonly budgetPresentation?: BudgetPresentation;
  };
};

/**
 * Exact expense postings grouped by source account, as generated by the reporting package.
 * Rows are unsorted and may contain zero or negative amounts (for example, refunds).
 */
export type SourceAccountExpenseReport = {
  readonly parameters: ReportParameters;
  readonly generatedAt: string;
  readonly empty: boolean;
  readonly rows: readonly ExecutableReportRow[];
};

export type ReportRequest = Omit<
  ReportParameters,
  "workspaceId" | "reportingCurrency" | "kind" | "refundPolicy"
> & { kind?: ReportKind; refundPolicy?: "ORIGINAL_DATE" | "REFUND_DATE" };

export type TransactionQuery = {
  readonly search: string;
  readonly types?: readonly TransactionType[];
  readonly categoryIds?: readonly string[];
  readonly accountId?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly direction: "all" | "in" | "out";
  readonly sort: "newest" | "oldest" | "merchant";
  /** @deprecated Retained for the existing Transactions screen until task 002. */
  readonly type?: TransactionType | "all" | undefined;
  /** @deprecated Retained for the existing Transactions screen until task 002. */
  readonly category?: string | "all" | undefined;
  /** @deprecated Retained for the existing Transactions screen until task 002. */
  readonly account?: string | "all" | undefined;
};

export const ALL_TRANSACTIONS_QUERY: TransactionQuery = {
  search: "",
  types: [],
  categoryIds: [],
  direction: "all",
  sort: "newest",
};

export type TransactionSplitInput = {
  readonly categoryId: string;
  readonly amountMinor: number;
  readonly note?: string;
};

export type RepeatDraftSelectionStatus =
  | "available"
  | "missing"
  | "archived"
  | "not-leaf";

export type RepeatDraftSelection = {
  readonly id: string;
  readonly status: RepeatDraftSelectionStatus;
};

export type RepeatDraftAllocation = {
  readonly categoryId: string;
  readonly amountMinor: number;
  readonly note?: string;
  readonly categoryStatus: RepeatDraftSelectionStatus;
};

export type RepeatDraft = {
  readonly type: "income" | "expense";
  readonly date: string;
  readonly merchant: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly scale: number;
  readonly note: string;
  readonly account: RepeatDraftSelection;
  readonly category: RepeatDraftSelection;
  readonly paymentMode: RepeatDraftSelection;
  readonly splitEnabled: boolean;
  readonly allocations: readonly RepeatDraftAllocation[];
};

export type RepeatDraftSourceSplit = {
  readonly categoryId: string;
  readonly amountMinor?: number;
  readonly amount?: {
    readonly amountMinor: number;
    readonly currency?: string;
    readonly scale?: number;
  };
  readonly note?: string;
};

export type RepeatDraftSource = {
  readonly type: string;
  readonly id?: string;
  readonly workspaceId?: string;
  readonly journalEntryIds?: readonly string[];
  readonly idempotencyKey?: string;
  readonly sourceId?: string;
  readonly correlationId?: string;
  readonly postedAt?: string;
  readonly updatedAt?: string;
  readonly merchant?: string;
  readonly description?: string;
  readonly note?: string;
  readonly notes?: string;
  readonly amountMinor?: number;
  readonly amount?: {
    readonly amountMinor: number;
    readonly currency?: string;
    readonly scale?: number;
  };
  readonly currency?: string;
  readonly scale?: number;
  readonly accountId?: string;
  readonly repeatAccountId?: string;
  readonly accountIds?: readonly string[];
  readonly paymentModeId?: string;
  readonly repeatPaymentModeId?: string;
  readonly categoryIds?: readonly string[];
  readonly splits?: readonly RepeatDraftSourceSplit[];
  readonly repeatSplits?: readonly RepeatDraftSourceSplit[];
};

export type RepeatDraftResult =
  | { readonly eligible: true; readonly draft: RepeatDraft }
  | { readonly eligible: false; readonly reason: string };

export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type RecurrenceState = "ACTIVE" | "PAUSED" | "ENDED";

export type RecurringRuleView = {
  readonly id: string;
  readonly templateTransactionId: string;
  readonly templateLabel: string;
  readonly frequency: RecurrenceFrequency;
  readonly interval: number;
  readonly weekdays: readonly (0 | 1 | 2 | 3 | 4 | 5 | 6)[];
  readonly monthDay: number | null;
  readonly startsOn: string;
  readonly endsOn: string | null;
  readonly occurrenceLimit: number | null;
  readonly state: RecurrenceState;
  readonly nextOccurrence: string | null;
  readonly missedDateBehavior: "SKIP";
};

export type RecurringOccurrenceView = {
  readonly id: string;
  readonly ruleId: string;
  readonly occurrenceDate: string;
  readonly transactionId: string | null;
  readonly journalBatchId: string | null;
  readonly status: "GENERATED" | "SKIPPED";
};

export type NewRecurringRuleInput = {
  readonly workspaceId: string;
  readonly templateTransactionId: string;
  readonly frequency: RecurrenceFrequency;
  readonly interval: number;
  readonly weekdays?: readonly (0 | 1 | 2 | 3 | 4 | 5 | 6)[];
  readonly monthDay?: number;
  readonly startsOn: string;
  readonly endsOn?: string;
  readonly occurrenceLimit?: number;
};

export type UpdateRecurringRuleInput = NewRecurringRuleInput & {
  readonly id: string;
  readonly state: RecurrenceState;
};

export type NewTransactionInput = {
  workspaceId: string;
  type: "expense" | "income" | "transfer" | "card-purchase" | "card-repayment";
  amountMinor: number;
  currency: string;
  scale: number;
  merchant: string;
  accountId: string;
  categoryId: string;
  paymentModeId: string;
  note: string;
  date: string;
  /** For transfers: source account ID */
  sourceAccountId?: string;
  /** For transfers: destination account ID */
  destinationAccountId?: string;
  /** For transfers: explicit exchange rate (minor units ratio as string) */
  transferRate?: string;
  /** For transfers: destination amount in minor units (optional, for cross-currency) */
  destinationAmountMinor?: number;
  /** For transfers: optional fee amount in minor units */
  feeAmountMinor?: number;
  /** For transfers: fee paying account ID */
  feePayingAccountId?: string;
  /** For transfers: fee expense account ID */
  feeExpenseAccountId?: string;
  /** Exact-minor allocations for expense/income transactions. */
  splits?: readonly TransactionSplitInput[];
  /** @deprecated Alias retained for existing callers; use splits. */
  allocations?: readonly TransactionSplitInput[];
  /** Optional caller-supplied idempotency key for retries. */
  idempotencyKey?: string;
  /** Card liability account for purchase and repayment entries. */
  cardLiabilityAccountId?: string;
  /** Optional source reporting-currency rate for cross-currency transfers. */
  sourceReportingRate?: string;
  /** Optional destination reporting-currency rate for cross-currency transfers. */
  destinationReportingRate?: string;
  /** Optional workspace expense account used for cross-currency FX loss. */
  fxLossAccountId?: string;
  /** Optional workspace income account used for cross-currency FX gain. */
  fxGainAccountId?: string;
};

export type PostRefundInput = {
  readonly originalTransactionId: string;
  readonly originalSplitId: string;
  readonly destinationAccountId: string;
  readonly amount: string;
  readonly financialDate: string;
  readonly refundPolicy: RefundPolicy;
};

export type CorrectTransactionInput = {
  readonly transactionId: string;
  readonly amount: string;
  readonly categoryId: string;
  readonly accountId: string;
  readonly description: string;
  readonly financialDate: string;
};

export type EntryOption = {
  id: string;
  name: string;
  active?: boolean;
  currency?: string;
  scale?: number;
  classification?: AccountClassification;
  accountType?: "CASH" | "SAVINGS" | "CURRENT" | "DIGITAL_WALLET" | "CREDIT_CARD" | "CUSTOM";
  outstandingMinor?: number;
  outstandingLabel?: string;
  savingsAllocatedLabel?: string;
  savingsAllocatedMinor?: number;
  savingsShortfallMinor?: number;
  savingsAvailableForIncreaseMinor?: number;
  savingsAvailableForIncreaseLabel?: string;
  savingsStackAllocatedPercent?: number;
  savingsStackUnallocatedPercent?: number;
  savingsStackShortfallPercent?: number;
  /** Full display path for category options, for example "Bills -> Electricity". */
  path?: string;
  /** Parent name for a child leaf; undefined for standalone leaves. Used only as a section heading. */
  group?: string | undefined;
};

/**
 * Whether a category may receive a posting. `available` means an exact leaf of the
 * requested type; `not-leaf` means it has active children; `archived` covers archived or
 * inactive categories; `missing` means no category with this id exists.
 */
export type EntryCategoryReferenceStatus =
  | "available"
  | "not-leaf"
  | "archived"
  | "missing";

export type EntryCategoryReference = {
  id: string;
  path: string | null;
  status: EntryCategoryReferenceStatus;
};

export type FastEntryStage = "capture" | "details" | "review";

export type EntryOptions = {
  accounts: readonly EntryOption[];
  incomeCategories: readonly EntryOption[];
  expenseCategories: readonly EntryOption[];
  paymentModes: readonly EntryOption[];
  /** Every category, so stale or non-leaf stored selections can be explained and replaced. */
  categoryReferences: readonly EntryCategoryReference[];
};

export type TransactionFilterOptions = {
  accounts: readonly EntryOption[];
  /** Leaf categories, including archived leaves, so historical filters remain usable. */
  categories: readonly EntryOption[];
  /** Every category, so historical parent-posted rows still resolve to a path label. */
  categoryReferences: readonly EntryCategoryReference[];
};

export type FinanceRepository = {
  initialize(): Promise<void>;
  createBackup(): Promise<BackupSnapshot>;
  validateBackup(snapshot: unknown): Promise<BackupSnapshot>;
  restoreBackup(snapshot: unknown): Promise<void>;
  listTransactionAttachments(transactionId: string): Promise<readonly TransactionAttachment[]>;
  upsertTransactionAttachment(attachment: TransactionAttachment): Promise<TransactionAttachment>;
  archiveTransactionAttachment(id: string): Promise<void>;
  workspaces(): Promise<readonly WorkspaceView[]>;
  activeWorkspaceId(): Promise<string>;
  selectWorkspace(id: string): Promise<void>;
  createWorkspace(name: string, reportingCurrency?: string): Promise<WorkspaceView>;
  getCurrencyChangeStatus(workspaceId: string): Promise<CurrencyChangeStatus>;
  changeWorkspaceCurrency(workspaceId: string, currency: string): Promise<WorkspaceView>;
  updateWorkspaceDisplayFormats(
    workspaceId: string,
    formats: {
      dateFormat: DateFormat;
      numberFormat: NumberFormatPreset;
      firstDayOfWeek: FirstDayOfWeek;
    },
  ): Promise<WorkspaceView>;
  entryOptions(workspaceId: string): Promise<EntryOptions>;
  transactionFilterOptions(
    workspaceId: string,
  ): Promise<TransactionFilterOptions>;
  dashboard(workspaceId: string, period?: MobilePeriod): Promise<DashboardView>;
  goals(workspaceId: string): Promise<GoalsView>;
  createSavingsGoal(input: NewSavingsGoalInput): Promise<SavingsGoalView>;
  updateSavingsGoal(input: UpdateSavingsGoalInput): Promise<SavingsGoalView>;
  fundSavingsGoal(input: CompoundGoalFundingInput): Promise<GoalFundingResult>;
  archiveSavingsGoal(id: string): Promise<void>;
  createDebtGoal(input: NewDebtGoalInput): Promise<DebtGoalView>;
  updateDebtGoal(input: UpdateDebtGoalInput): Promise<DebtGoalView>;
  archiveDebtGoal(id: string): Promise<void>;
  transactions(
    workspaceId: string,
    query: TransactionQuery,
  ): Promise<readonly TransactionView[]>;
  transaction(workspaceId: string, id: string): Promise<TransactionDetailView | null>;
  addTransaction(input: NewTransactionInput): Promise<TransactionView>;
  postRefund(input: PostRefundInput): Promise<void>;
  correctTransaction(input: CorrectTransactionInput): Promise<void>;
  budgets(workspaceId: string): Promise<readonly BudgetView[]>;
  createBudget(input: NewBudgetInput): Promise<BudgetView>;
  updateBudget(input: UpdateBudgetInput): Promise<BudgetView>;
  archiveBudget(id: string): Promise<void>;
  accounts(workspaceId: string): Promise<readonly AccountView[]>;
  openingEquityAccounts(workspaceId: string): Promise<readonly OpeningEquityAccountView[]>;
  accountActivity(accountId: string): Promise<readonly AccountActivityView[]>;
  creditCardStatements(accountId: string): Promise<CreditCardStatementsView>;
  previewReconciliation(
    input: ReconciliationPreviewInput,
  ): Promise<ReconciliationPreviewView>;
  reconciliations(
    workspaceId: string,
    accountId: string,
  ): Promise<readonly ReconciliationSessionView[]>;
  createReconciliation(
    input: NewReconciliationInput,
  ): Promise<ReconciliationSessionView>;
  completeReconciliation(id: string): Promise<ReconciliationSessionView>;
  reopenReconciliation(id: string): Promise<ReconciliationSessionView>;
  reconciliationOffsetAccounts(
    accountId: string,
  ): Promise<readonly ReconciliationOffsetAccountView[]>;
  postReconciliationAdjustment(
    input: ReconciliationAdjustmentInput,
  ): Promise<{ entryId: string }>;
  setOpeningBalance(input: SetOpeningBalanceInput): Promise<void>;
  createAccount(input: NewAccountInput): Promise<void>;
  updateAccount(input: UpdateAccountInput): Promise<void>;
  archiveAccount(id: string): Promise<void>;
  categories(workspaceId: string): Promise<readonly CategoryView[]>;
  createCategory(input: NewCategoryInput): Promise<void>;
  updateCategory(input: UpdateCategoryInput): Promise<void>;
  archiveCategory(id: string): Promise<void>;
  unarchiveCategory(id: string): Promise<void>;
  paymentModes(workspaceId: string): Promise<readonly PaymentModeView[]>;
  createPaymentMode(input: NewPaymentModeInput): Promise<void>;
  updatePaymentMode(input: UpdatePaymentModeInput): Promise<void>;
  archivePaymentMode(id: string): Promise<void>;
  recurringRules(workspaceId: string): Promise<readonly RecurringRuleView[]>;
  createRecurringRule(input: NewRecurringRuleInput): Promise<RecurringRuleView>;
  updateRecurringRule(input: UpdateRecurringRuleInput): Promise<RecurringRuleView>;
  pauseRecurringRule(id: string): Promise<RecurringRuleView>;
  resumeRecurringRule(id: string): Promise<RecurringRuleView>;
  endRecurringRule(id: string): Promise<RecurringRuleView>;
  previewRecurringRule(id: string, through: string, limit?: number): Promise<readonly string[]>;
  generateRecurringOccurrences(ruleId: string, through?: string): Promise<readonly RecurringOccurrenceView[]>;
  listRecurringOccurrences(ruleId: string): Promise<readonly RecurringOccurrenceView[]>;
  reports(
    workspaceId: string,
    request?: ReportRequest,
  ): Promise<readonly ReportView[]>;
  sourceAccountExpenses(
    workspaceId: string,
    dateRange: ReportParameters["dateRange"],
    request?: {
      readonly accountIds?: readonly string[];
      readonly categoryIds?: readonly string[];
      readonly paymentModeIds?: readonly string[];
      readonly refundPolicy?: "ORIGINAL_DATE" | "REFUND_DATE";
    },
  ): Promise<SourceAccountExpenseReport>;
  exportTransactionsCsv(workspaceId: string): Promise<string>;
  createCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  listCsvImportProfiles(workspaceId: string, includeArchived?: boolean): Promise<readonly CsvImportProfile[]>;
  updateCsvImportProfile(profile: CsvImportProfile): Promise<CsvImportProfile>;
  archiveCsvImportProfile(id: string, archivedAt?: string): Promise<void>;
  commitCsvImport(input: {
    readonly csv: CsvParseResult;
    readonly summary: ImportValidationSummary;
    readonly configuration: CsvImportConfiguration;
    readonly context: ImportAuditContext;
    readonly duplicateDecisions: Readonly<Record<string, ImportDuplicateDecision>>;
  }): Promise<ImportCommitResult>;
};
