import type { NavigatorScreenParams } from "@react-navigation/native";
import type { RepeatDraft } from "../data/types";

export type TabsParamList = {
  Dashboard: undefined;
  Transactions: undefined;
  Budgets: undefined;
  Accounts: undefined;
  Reports: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabsParamList>;
  Settings: undefined;
  FastEntry: { repeatDraft: RepeatDraft } | undefined;
  TransactionDetail: { transactionId: string; receiptAttachmentError?: string };
  Categories: undefined;
  PaymentModes: undefined;
  GuidedCsvImport: undefined;
  Reconciliation: { accountId: string };
  CreditCardStatements: { accountId: string };
  Goals: undefined;
  RecurringTransactions: { repeatDraft: RepeatDraft } | undefined;
};
