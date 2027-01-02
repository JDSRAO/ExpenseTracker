import type { NavigatorScreenParams } from "@react-navigation/native";
import type { ReportKind } from "@expense/reporting";
import type { RepeatDraft } from "../data/types";

export type { ReportKind } from "@expense/reporting";

export type ReportDateFilter =
  | { readonly preset: "ALL_TIME" }
  | { readonly preset: "CURRENT_MONTH" }
  | { readonly preset: "LAST_MONTH" }
  | {
      readonly preset: "CUSTOM";
      readonly from: string;
      readonly through: string;
    };

export type ReportFilterState = {
  readonly date: ReportDateFilter;
  readonly accountIds: readonly string[];
  readonly categoryIds: readonly string[];
  readonly paymentModeIds: readonly string[];
  readonly refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
};

export type DraftReportFilterState = ReportFilterState;

export type ReportDrillDownTarget =
  | { readonly kind: "category"; readonly categoryId: string }
  | { readonly kind: "account"; readonly accountId: string };

export type ReportDetailParams = {
  readonly kind: ReportKind;
  readonly filters: ReportFilterState;
  readonly drillDown?: ReportDrillDownTarget;
};

export type ReportTransactionContext = {
  readonly period: string;
  readonly reportingCurrency: string;
  readonly filters: string;
};

export const PRIMARY_REPORT_KINDS: readonly ReportKind[] = [
  "CASH_FLOW",
  "CATEGORY",
  "ACCOUNT_BALANCE",
];

export const ADVANCED_REPORT_KINDS: readonly ReportKind[] = [
  "INCOME",
  "EXPENSES",
  "ACCOUNT_ACTIVITY",
  "PAYMENT_MODE",
  "BUDGET_VS_ACTUAL",
  "CREDIT_CARD_OUTSTANDING",
  "NET_WORTH",
  "CURRENCY_EXPOSURE",
  "MONTHLY_COMPARISON",
  "YEARLY_COMPARISON",
];

export type TabsParamList = {
  Reports: undefined;
  Transactions: undefined;
  Budgets: undefined;
  Goals: undefined;
  Workspace: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabsParamList>;
  ReportDetail: ReportDetailParams;
  Accounts: undefined;
  AccountAnalysis: { initialSegment?: "balances" | "spending" } | undefined;
  WorkspaceSettings: undefined;
  Settings: undefined;
  About: undefined;
  AccountEditor: { accountId?: string };
  BudgetEditor: { budgetId?: string };
  CategoryEditor: { categoryId?: string };
  FastEntry:
    | { repeatDraft: RepeatDraft; initialType?: "expense" }
    | { repeatDraft?: undefined; initialType: "expense" }
    | undefined;
  TransactionDetail: {
    transactionId: string;
    receiptAttachmentError?: string;
    reportContext?: ReportTransactionContext;
  };
  Categories: undefined;
  PaymentModes: undefined;
  GuidedCsvImport: undefined;
  Reconciliation: { accountId: string };
  AccountSummary: { accountId: string };
  CreditCardStatements: { accountId: string };
  Goals: undefined;
  GoalEditor: { kind: "savings" | "debt"; goalId?: string };
  GoalFunding: { goalId: string };
  GoalDetail: { kind: "savings" | "debt"; goalId: string };
  RecurringTransactions: { repeatDraft: RepeatDraft } | undefined;
};
