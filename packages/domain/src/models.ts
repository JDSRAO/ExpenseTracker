import type {
  AccountClassification,
  DurableRecord,
  ExactExchangeRate,
  Money,
  UserAccountType,
} from "./primitives.js";
import { assertExactMoney } from "./primitives.js";

export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export const NUMBER_FORMAT_PRESETS = ["indian", "international", "european"] as const;
export type NumberFormatPreset = (typeof NUMBER_FORMAT_PRESETS)[number];

export const FIRST_DAY_OF_WEEK_VALUES = ["sunday", "monday"] as const;
export type FirstDayOfWeek = (typeof FIRST_DAY_OF_WEEK_VALUES)[number];

export interface WorkspaceDisplayFormats {
  readonly dateFormat: DateFormat;
  readonly numberFormat: NumberFormatPreset;
  readonly firstDayOfWeek: FirstDayOfWeek;
}

export function defaultWorkspaceDisplayFormats(reportingCurrency: string): WorkspaceDisplayFormats {
  if (reportingCurrency === "INR") {
    return { dateFormat: "DD/MM/YYYY", numberFormat: "indian", firstDayOfWeek: "monday" };
  }
  if (reportingCurrency === "USD") {
    return { dateFormat: "MM/DD/YYYY", numberFormat: "international", firstDayOfWeek: "sunday" };
  }
  return { dateFormat: "DD/MM/YYYY", numberFormat: "european", firstDayOfWeek: "monday" };
}

export interface Workspace extends DurableRecord {
  readonly name: string;
  readonly reportingCurrency: string;
  readonly timeZone: string;
  readonly dateFormat: DateFormat;
  readonly numberFormat: NumberFormatPreset;
  readonly firstDayOfWeek: FirstDayOfWeek;
}

export interface Account extends DurableRecord {
  readonly name: string;
  readonly type: UserAccountType;
  readonly classification: AccountClassification;
  readonly currency: string;
  readonly scale: number;
  readonly description?: string;
  readonly active: boolean;
  readonly openingBalance?: Money;
  readonly openingBalanceDate?: string;
  readonly creditCardId?: string;
  /** Category parent link, present on category accounts only (additive; mirrors Category.parentId). */
  readonly parentId?: string;
}

export interface Category extends DurableRecord {
  readonly name: string;
  readonly type: "INCOME" | "EXPENSE";
  readonly parentId?: string;
  readonly color?: string;
  readonly icon?: string;
  readonly active: boolean;
}

export interface PaymentMode extends DurableRecord {
  readonly name: string;
  readonly active: boolean;
}

export type TransactionType =
  | "INCOME"
  | "EXPENSE"
  | "TRANSFER"
  | "REFUND"
  | "CARD_REPAYMENT"
  | "CARD_INTEREST"
  | "CARD_FEE"
  | "OPENING_BALANCE"
  | "ADJUSTMENT";

export interface TransactionSplit extends DurableRecord {
  readonly categoryId: string;
  readonly categoryType: "INCOME" | "EXPENSE";
  readonly amount: Money;
  readonly note?: string;
}

export interface Transaction extends DurableRecord {
  readonly type: TransactionType;
  readonly financialDate: string;
  readonly description: string;
  readonly notes?: string;
  readonly amount: Money;
  readonly paymentModeId?: string;
  readonly accountId?: string;
  readonly destinationAccountId?: string;
  readonly splits: readonly TransactionSplit[];
  readonly journalEntryIds: readonly string[];
  readonly idempotencyKey: string;
  readonly refundedTransactionId?: string;
}

export interface TransactionAttachment extends DurableRecord {
  readonly transactionId: string;
  readonly fileName: string;
  readonly contentType: "image/jpeg" | "image/png" | "image/heic" | "image/heif" | "application/pdf";
  readonly byteLength: number;
  readonly sha256: string;
  readonly mediaKey: string;
}

export interface RefundRelation extends DurableRecord {
  readonly originalTransactionId: string;
  readonly refundTransactionId: string;
  readonly originalSplitId: string;
  readonly amount: Money;
  readonly refundPolicy: "REFUND_DATE" | "ORIGINAL_DATE";
}

export interface Transfer extends DurableRecord {
  readonly sourceAccountId: string;
  readonly destinationAccountId: string;
  readonly sourceAmount: Money;
  readonly destinationAmount: Money;
  readonly exchangeRate?: ExactExchangeRate;
  readonly feeTransactionId?: string;
  readonly journalBatchId: string;
}

export interface CreditCard extends DurableRecord {
  readonly name: string;
  readonly linkedLiabilityAccountId: string;
  readonly issuer?: string;
  readonly currency: string;
  readonly creditLimit: Money;
  readonly billingCycleStartDay: number;
  readonly statementGenerationDay: number;
  readonly paymentDueDay: number;
  readonly minimumPayment: { readonly basisPoints: number } | Money;
}

export interface CreditCardStatement extends DurableRecord {
  readonly creditCardId: string;
  readonly liabilityAccountId: string;
  readonly statementDate: string;
  readonly cycleStartDate: string;
  readonly cycleEndDate: string;
  readonly dueDate: string;
  readonly postedAtCutoff: string;
  readonly openingBalance: Money;
  readonly closingBalance: Money;
  readonly minimumPaymentDue: Money;
  readonly cycleDebitTotal: Money;
  readonly cycleCreditTotal: Money;
  readonly cycleNetChange: Money;
  readonly includedJournalEntryIds: readonly string[];
  readonly lateJournalEntryIds: readonly string[];
}

export interface RecurringRule extends DurableRecord {
  readonly templateTransactionId: string;
  readonly frequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  readonly interval: number;
  readonly weekdays?: readonly (0 | 1 | 2 | 3 | 4 | 5 | 6)[];
  readonly monthDay?: number;
  readonly startsOn: string;
  readonly endsOn?: string;
  readonly occurrenceLimit?: number;
  readonly state: "ACTIVE" | "PAUSED" | "ENDED";
  readonly nextOccurrence?: string;
  readonly missedDateBehavior: "SKIP" | "GENERATE";
}

export interface RecurringOccurrence extends DurableRecord {
  readonly ruleId: string;
  readonly occurrenceDate: string;
  readonly transactionId?: string;
  readonly journalBatchId?: string;
  readonly status: "GENERATED" | "SKIPPED";
}

export interface Reconciliation extends DurableRecord {
  readonly accountId: string;
  readonly statementDate: string;
  readonly statementBalance: Money;
  readonly ledgerBalance: Money;
  readonly difference: Money;
  readonly status: "OPEN" | "RECONCILED";
  readonly includedJournalEntryIds: readonly string[];
}

export interface ExchangeRateRecord extends DurableRecord {
  readonly fromCurrency: string;
  readonly toCurrency: string;
  readonly effectiveAt: string;
  readonly rate: ExactExchangeRate;
  readonly provider: string;
}

export interface Budget extends DurableRecord {
  readonly name: string;
  readonly categoryId?: string;
  readonly amount: Money;
  readonly periodType: "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM";
  readonly startsOn: string;
  readonly endsOn: string;
  readonly rollover: boolean;
  readonly warningBasisPoints: number;
  readonly active: boolean;
  readonly refundPolicy: "REFUND_DATE" | "ORIGINAL_DATE";
}

export interface SavingsGoal extends DurableRecord {
  readonly name: string;
  readonly accountId: string;
  readonly targetAmount: Money;
  readonly allocation: Money;
  readonly targetDate?: string;
}

export interface DebtGoal extends DurableRecord {
  readonly name: string;
  readonly accountId: string;
  readonly startingBalance: Money;
  readonly targetBalance: Money;
  readonly targetDate?: string;
}

export const FUNDING_KINDS = [
  "ALLOCATION_INCREASE",
  "ALLOCATION_DECREASE",
  "INCOME_FUNDED",
  "TRANSFER_FUNDED",
  "CORRECTION_OFFSET",
  "ARCHIVE_RELEASE",
] as const;

export type FundingKind = (typeof FUNDING_KINDS)[number];

export interface GoalFundingEvent extends DurableRecord {
  readonly goalId: string;
  readonly kind: FundingKind;
  readonly amount: Money;
  readonly financialDate: string;
  readonly accountId?: string;
  readonly sourceAccountId?: string;
  readonly destinationAccountId?: string;
  readonly transactionId?: string;
  readonly journalEntryIds?: readonly string[];
  readonly journalBatchId?: string;
  readonly correctionOfEventId?: string;
  readonly correctionOfTransactionId?: string;
  readonly idempotencyKey: string;
  readonly operation?: "UPSERT" | "CORRECT" | "ARCHIVE";
  readonly operationId?: string;
  readonly compoundInput?: CompoundGoalFundingInput;
}

export interface GoalFundingCommandBase {
  readonly workspaceId: string;
  readonly goalId: string;
  readonly amount: Money;
  readonly financialDate: string;
  readonly idempotencyKey: string;
  readonly accountCurrency?: string;
  readonly accountScale?: number;
  readonly source?: string;
  readonly correlationId?: string;
}

export interface AllocationOnlyFundingInput extends GoalFundingCommandBase {
  readonly mode: "ALLOCATION_ONLY";
  readonly accountId: string;
}

export interface IncomeFundingInput extends GoalFundingCommandBase {
  readonly mode: "INCOME";
  readonly accountId: string;
  readonly incomeCategoryId: string;
}

export interface TransferFundingInput extends GoalFundingCommandBase {
  readonly mode: "TRANSFER";
  readonly sourceAccountId: string;
  readonly destinationAccountId: string;
  readonly sourceCurrency?: string;
  readonly destinationCurrency?: string;
  readonly sourceScale?: number;
  readonly destinationScale?: number;
  readonly exchangeRate?: never;
}

export type CompoundGoalFundingInput =
  | AllocationOnlyFundingInput
  | IncomeFundingInput
  | TransferFundingInput;

export type GoalFundingCompoundInput = CompoundGoalFundingInput;
export type FundingKindEvent = GoalFundingEvent;

export function validateSavingsGoalAllocation(
  targetAmount: Money,
  allocation: Money,
  sharedAccountAvailableCapacity: number,
): void {
  assertExactMoney(targetAmount, "targetAmount");
  assertExactMoney(allocation, "allocation");
  if (targetAmount.currency !== allocation.currency) {
    throw new RangeError("Savings goal target and allocation must use the same currency");
  }
  if (targetAmount.scale !== allocation.scale) {
    throw new RangeError("Savings goal target and allocation must use the same currency scale");
  }
  if (allocation.amountMinor < 0) {
    throw new RangeError("allocation must be non-negative");
  }
  if (allocation.amountMinor > targetAmount.amountMinor) {
    throw new RangeError("allocation cannot exceed target");
  }
  if (!Number.isSafeInteger(sharedAccountAvailableCapacity) || sharedAccountAvailableCapacity < 0) {
    throw new RangeError("shared-account available capacity must be a safe non-negative integer");
  }
  if (allocation.amountMinor > sharedAccountAvailableCapacity) {
    throw new RangeError("allocation cannot exceed shared-account available capacity");
  }
}

export function validateSavingsGoalAllocationIncrease(
  targetAmount: Money,
  allocationBefore: Money,
  increaseAmount: Money,
  sharedAccountAvailableCapacity: number,
): void {
  assertExactMoney(increaseAmount, "increaseAmount", true);
  assertExactMoney(allocationBefore, "allocationBefore");
  if (
    targetAmount.currency !== allocationBefore.currency ||
    allocationBefore.currency !== increaseAmount.currency
  ) {
    throw new RangeError("Savings goal target and allocation currency must match");
  }
  const resulting = allocationBefore.amountMinor + increaseAmount.amountMinor;
  if (!Number.isSafeInteger(resulting)) {
    throw new RangeError("resulting allocation must be a safe integer");
  }
  validateSavingsGoalAllocation(
    targetAmount,
    { amountMinor: resulting, currency: targetAmount.currency, scale: targetAmount.scale },
    sharedAccountAvailableCapacity,
  );
}

export function validateSavingsGoalAllocationDecrease(
  allocationBefore: Money,
  decreaseAmount: Money,
): void {
  assertExactMoney(allocationBefore, "allocationBefore");
  assertExactMoney(decreaseAmount, "decreaseAmount", true);
  if (allocationBefore.currency !== decreaseAmount.currency || allocationBefore.scale !== decreaseAmount.scale) {
    throw new RangeError("allocation decrease must use the goal currency and scale");
  }
  if (decreaseAmount.amountMinor > allocationBefore.amountMinor) {
    throw new RangeError("allocation decrease cannot be negative");
  }
}

function assertUuid(value: string, field: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RangeError(`${field} is required`);
  }
}

function assertFinancialDate(value: string, field: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${field} must be a YYYY-MM-DD financial date`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month! - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`${field} must be a valid financial date`);
  }
}

function assertUtcTimestamp(value: string, field: string): void {
  if (!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new RangeError(`${field} must be a UTC ISO timestamp`);
  }
}

export function validateCompoundGoalFundingInput(
  input: CompoundGoalFundingInput,
): CompoundGoalFundingInput {
  assertUuid(input.workspaceId, "workspaceId");
  assertUuid(input.goalId, "goalId");
  assertUuid(input.idempotencyKey, "idempotencyKey");
  if (!input.idempotencyKey.trim()) throw new RangeError("idempotencyKey is required");
  assertExactMoney(input.amount, "amount", true);
  assertFinancialDate(input.financialDate, "financialDate");

  if (input.mode === "ALLOCATION_ONLY" || input.mode === "INCOME") {
    assertUuid(input.accountId, "accountId");
  }

  if (input.mode === "INCOME") {
    assertUuid(input.incomeCategoryId, "incomeCategoryId");
  }

  if (input.mode === "TRANSFER") {
    assertUuid(input.sourceAccountId, "sourceAccountId");
    assertUuid(input.destinationAccountId, "destinationAccountId");
    if (input.sourceAccountId === input.destinationAccountId) {
      throw new RangeError("transfer source and destination accounts must be distinct");
    }
    if (input.sourceCurrency !== undefined || input.destinationCurrency !== undefined) {
      if (
        input.sourceCurrency === undefined ||
        input.destinationCurrency === undefined ||
        input.sourceCurrency !== input.destinationCurrency
      ) {
        throw new RangeError("transfer accounts must use the same currency");
      }
      if (input.amount.currency !== input.sourceCurrency) {
        throw new RangeError("transfer amount must use the destination account currency");
      }
    }
  }

  if (input.accountCurrency !== undefined) {
    if (input.amount.currency !== input.accountCurrency) {
      throw new RangeError("funding amount must use the linked account currency");
    }
  }
  if (input.accountScale !== undefined && input.amount.scale !== input.accountScale) {
    throw new RangeError("funding amount scale must match the linked account scale");
  }
  return input;
}

export const validateFundingCompoundInput = validateCompoundGoalFundingInput;
export const validateGoalFundingCompoundInput = validateCompoundGoalFundingInput;
export const validateFundingContractInput = validateCompoundGoalFundingInput;

export function validateGoalFundingEvent(event: GoalFundingEvent): GoalFundingEvent {
  assertUuid(event.id, "id");
  assertUuid(event.workspaceId, "workspaceId");
  assertUuid(event.goalId, "goalId");
  if (!inputKindIsValid(event.kind)) throw new RangeError("invalid funding kind");
  assertExactMoney(event.amount, "amount");
  assertFinancialDate(event.financialDate, "financialDate");
  assertUtcTimestamp(event.createdAt, "createdAt");
  assertUtcTimestamp(event.updatedAt, "updatedAt");
  if (!event.idempotencyKey.trim()) throw new RangeError("idempotencyKey is required");
  if (event.kind === "INCOME_FUNDED" || event.kind === "TRANSFER_FUNDED") {
    if (event.amount.amountMinor <= 0) throw new RangeError("compound funding amount must be positive");
  }
  if (event.kind === "ALLOCATION_INCREASE" || event.kind === "ALLOCATION_DECREASE" || event.kind === "ARCHIVE_RELEASE") {
    if (event.amount.amountMinor < 0) throw new RangeError("allocation funding amount must be non-negative");
  }
  return event;
}

function inputKindIsValid(kind: FundingKind): boolean {
  return FUNDING_KINDS.includes(kind);
}

export function appendGoalFundingHistory(
  history: readonly GoalFundingEvent[],
  event: GoalFundingEvent,
): readonly GoalFundingEvent[] {
  validateGoalFundingEvent(event);
  if (history.some((existing) => existing.id === event.id)) {
    throw new RangeError("funding event ID already exists");
  }
  if (history.some((existing) => existing.idempotencyKey === event.idempotencyKey)) {
    throw new RangeError("funding idempotency key already exists");
  }
  return Object.freeze([...history, event]);
}

export interface ArchivedRecord {
  readonly archivedAt: string;
  readonly archiveReason: string;
}
