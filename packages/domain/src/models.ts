import type {
  AccountClassification,
  DurableRecord,
  ExactExchangeRate,
  Money,
  UserAccountType,
} from "./primitives.js";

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

export interface ArchivedRecord {
  readonly archivedAt: string;
  readonly archiveReason: string;
}
