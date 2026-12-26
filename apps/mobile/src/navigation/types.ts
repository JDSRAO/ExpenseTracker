import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RepeatDraft } from "../data/types";

export type TabsParamList = {
  Transactions: undefined;
  Budgets: undefined;
  Accounts: undefined;
  Reports: undefined;
  Workspace: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabsParamList>;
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
  RecurringTransactions: { repeatDraft: RepeatDraft } | undefined;
};
