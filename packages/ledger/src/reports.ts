import type { Money } from "@expense/domain";

export type ReportKind =
  | "INCOME"
  | "EXPENSES"
  | "CASH_FLOW"
  | "ACCOUNT_BALANCE"
  | "ACCOUNT_ACTIVITY"
  | "CATEGORY"
  | "PAYMENT_MODE"
  | "BUDGET_VS_ACTUAL"
  | "CREDIT_CARD_OUTSTANDING"
  | "NET_WORTH"
  | "CURRENCY_EXPOSURE"
  | "MONTHLY_COMPARISON"
  | "YEARLY_COMPARISON";

export type DateRange =
  | { readonly preset: "ALL_TIME" }
  | { readonly preset: "CUSTOM"; readonly from: string; readonly through: string };

export interface ReportParameters {
  readonly workspaceId: string;
  readonly kind: ReportKind;
  readonly dateRange: DateRange;
  readonly reportingCurrency: string;
  readonly refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
  readonly accountIds?: readonly string[];
  readonly categoryIds?: readonly string[];
  readonly paymentModeIds?: readonly string[];
  readonly transactionTypes?: readonly string[];
}

export interface ConvertedReportMoney {
  readonly original: Money;
  readonly converted: Money;
  readonly rateNumerator: string;
  readonly rateDenominator: string;
}

export interface ReportRow {
  readonly key: string;
  readonly label: string;
  readonly amount: ConvertedReportMoney;
  readonly childRows?: readonly ReportRow[];
  readonly sourceEntryIds: readonly string[];
}

export interface ReportEnvelope<TSummary, TRow extends ReportRow = ReportRow> {
  readonly parameters: ReportParameters;
  readonly generatedAt: string;
  readonly filterSummary: string;
  readonly summary: TSummary;
  readonly rows: readonly TRow[];
  readonly empty: boolean;
  readonly schemaVersion: 1;
}

export interface CashFlowReportSummary {
  readonly income: Money;
  readonly expenses: Money;
  readonly netCashFlow: Money;
}

export interface NetWorthReportSummary {
  readonly assets: Money;
  readonly liabilities: Money;
  readonly netWorth: Money;
}

export type CashFlowReport = ReportEnvelope<CashFlowReportSummary>;
export type NetWorthReport = ReportEnvelope<NetWorthReportSummary>;
