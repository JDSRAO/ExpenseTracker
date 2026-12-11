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
};

export type TransactionView = {
  id: string;
  workspaceId: string;
  date: string;
  merchant: string;
  note: string;
  category: string;
  account: string;
  paymentMode: string;
  type: TransactionType;
  amountLabel: string;
  direction: "in" | "out" | "neutral";
  status: "posted" | "pending";
};

export type DashboardView = {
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

export type BudgetView = {
  id: string;
  name: string;
  period: string;
  spentLabel: string;
  limitLabel: string;
  remainingLabel: string;
  utilization: number;
  state: "on-track" | "warning" | "exceeded";
};

export type AccountView = {
  id: string;
  name: string;
  type: string;
  classification: "asset" | "liability";
  balanceLabel: string;
  availableCreditLabel: string | null;
  archived: boolean;
};

export type ReportView = {
  id: string;
  name: string;
  description: string;
  status: "available" | "requires-data";
  highlights: readonly string[];
};

export type TransactionQuery = {
  search: string;
  type: TransactionType | "all";
  direction: "all" | "in" | "out";
  category: string | "all";
  account: string | "all";
  sort: "newest" | "oldest" | "merchant";
};

export type NewTransactionInput = {
  workspaceId: string;
  type: "expense" | "income";
  amountMinor: number;
  currency: string;
  scale: number;
  merchant: string;
  accountId: string;
  categoryId: string;
  paymentModeId: string;
  note: string;
  date: string;
};

export type EntryOption = {
  id: string;
  name: string;
};

export type EntryOptions = {
  accounts: readonly EntryOption[];
  incomeCategories: readonly EntryOption[];
  expenseCategories: readonly EntryOption[];
  paymentModes: readonly EntryOption[];
};

export type FinanceRepository = {
  initialize(): Promise<void>;
  workspaces(): Promise<readonly WorkspaceView[]>;
  activeWorkspaceId(): Promise<string>;
  selectWorkspace(id: string): Promise<void>;
  createWorkspace(name: string): Promise<WorkspaceView>;
  entryOptions(workspaceId: string): Promise<EntryOptions>;
  dashboard(workspaceId: string): Promise<DashboardView>;
  transactions(
    workspaceId: string,
    query: TransactionQuery,
  ): Promise<readonly TransactionView[]>;
  transaction(workspaceId: string, id: string): Promise<TransactionView | null>;
  addTransaction(input: NewTransactionInput): Promise<TransactionView>;
  budgets(workspaceId: string): Promise<readonly BudgetView[]>;
  accounts(workspaceId: string): Promise<readonly AccountView[]>;
  reports(workspaceId: string): Promise<readonly ReportView[]>;
  exportTransactionsCsv(workspaceId: string): Promise<string>;
};
