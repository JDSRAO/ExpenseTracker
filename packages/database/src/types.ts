import type { Account, Category, CreditCard, PaymentMode, Transaction, Workspace } from "@expense/domain";
import type { AccountBalance, JournalBatch, JournalEntry } from "@expense/ledger";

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
  readonly operation: "UPSERT" | "ARCHIVE" | "POST" | "RESTORE";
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

export interface BackupContents {
  readonly workspaces: readonly Workspace[];
  readonly accounts: readonly Account[];
  readonly creditCards: readonly CreditCard[];
  readonly categories: readonly Category[];
  readonly paymentModes: readonly PaymentMode[];
  readonly transactions: readonly Transaction[];
  readonly journalBatches: readonly JournalBatch[];
  readonly entries: readonly JournalEntry[];
  readonly operationLog: readonly OperationRecord[];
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
  readonly locale?: string;
  readonly timeZone?: string;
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

export interface ExpenseRepository {
  initialize(): Promise<void>;
  getSchemaVersion(): Promise<number>;
  createWorkspace(input: Workspace | NewWorkspace): Promise<SeededWorkspace>;
  getWorkspace(id: string): Promise<Workspace | null>;
  listWorkspaces(includeArchived?: boolean): Promise<readonly Workspace[]>;
  updateWorkspace(workspace: Workspace): Promise<Workspace>;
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

  createCategory(category: Category): Promise<Category>;
  getCategory(id: string): Promise<Category | null>;
  listCategories(workspaceId: string, includeArchived?: boolean): Promise<readonly Category[]>;
  updateCategory(category: Category): Promise<Category>;
  archiveCategory(id: string, archivedAt: string): Promise<void>;

  createPaymentMode(paymentMode: PaymentMode): Promise<PaymentMode>;
  getPaymentMode(id: string): Promise<PaymentMode | null>;
  listPaymentModes(workspaceId: string, includeArchived?: boolean): Promise<readonly PaymentMode[]>;
  updatePaymentMode(
    paymentMode: Partial<PaymentMode> & Pick<PaymentMode, "id">,
  ): Promise<PaymentMode>;
  archivePaymentMode(id: string, archivedAt: string): Promise<void>;

  postJournalBatch(batch: JournalBatch, transaction?: Transaction): Promise<PostJournalResult>;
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
  listOperationLog(workspaceId: string, afterRevision?: number): Promise<readonly OperationRecord[]>;

  createBackup(): Promise<BackupSnapshot>;
  validateBackup(snapshot: unknown): Promise<BackupSnapshot>;
  restoreBackup(snapshot: unknown): Promise<void>;
}
