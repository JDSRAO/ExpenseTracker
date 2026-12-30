import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RepeatDraft } from "../data/types";

export type TabsParamList = {
  Reports: undefined;
  Transactions: undefined;
  Budgets: undefined;
  Goals: undefined;
  Workspace: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabsParamList>;
  Accounts: undefined;
  AccountAnalysis: { initialSegment?: "balances" | "spending" } | undefined;
  WorkspaceSettings: undefined;
  Settings: undefined;
  About: undefined;
  AccountEditor: { accountId?: string };
  BudgetEditor: { budgetId?: string };
  FastEntry:
    | { repeatDraft: RepeatDraft; initialType?: "expense" }
    | { repeatDraft?: undefined; initialType: "expense" }
    | undefined;
  TransactionDetail: { transactionId: string; receiptAttachmentError?: string };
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
