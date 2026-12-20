import type { Account, Category, CreditCard, PaymentMode, SyncMetadata, Transaction, Workspace } from "@expense/domain";
import {
  assertAccount,
  assertCreditCard,
  assertDurableRecord,
  assertFinancialDate,
  assertTransaction,
  assertUuid,
  assertWorkspace,
  currencyScale,
} from "@expense/validation";
import {
  assertJournalBatch,
  calculateAccountBalance,
  type AccountBalance,
  type JournalBatch,
  type JournalEntry,
} from "@expense/ledger";
import {
  BackupValidationError,
  ConflictError,
  DatabaseError,
  IdempotencyConflictError,
  NotFoundError,
  StorageError,
} from "./errors.js";
import {
  enforceImmutableLedger,
  migrateDatabase,
  readSchemaVersion,
  suspendImmutableLedger,
} from "./migrations.js";
import { canonicalJson, parseRecord, serializeRecord, snapshotChecksum } from "./serialization.js";
import type {
  AccountActivity,
  AccountActivityQuery,
  BackupContents,
  BackupSnapshot,
  ExpenseRepository,
  ImportBatchAudit,
  ImportCommitRequest,
  ImportCommitResult,
  ImportRowAudit,
  NewWorkspace,
  OperationRecord,
  PostJournalResult,
  SeededWorkspace,
  SqliteDatabase,
  SqliteValue,
} from "./types.js";

const PAYMENT_MODE_NAMES = [
  "Cash",
  "UPI",
  "Debit card",
  "Credit card",
  "Net banking",
  "Bank transfer",
  "Digital wallet",
  "Other",
] as const;
const CATEGORIES = [
  ["Salary", "INCOME"],
  ["Other income", "INCOME"],
  ["Food & dining", "EXPENSE"],
  ["Transport", "EXPENSE"],
  ["Housing", "EXPENSE"],
  ["Utilities", "EXPENSE"],
  ["Health", "EXPENSE"],
  ["Shopping", "EXPENSE"],
  ["Entertainment", "EXPENSE"],
  ["Other expense", "EXPENSE"],
] as const;

type DurableWithArchival = Account | Category | CreditCard | PaymentMode | Workspace;
type ListableTable = "accounts" | "categories" | "credit_cards" | "payment_modes";

export interface RepositoryDependencies {
  readonly id?: () => string;
  readonly now?: () => string;
  readonly clientId?: string;
}

export async function balanceResult(repository: SqliteExpenseRepository, id: string, asOf: string, from?: string): Promise<AccountBalance> {
  return repository.readAccountBalance(id, asOf, from);
}

export class SqliteExpenseRepository implements ExpenseRepository {
  private initialization: Promise<void> | undefined;
  private readonly id: () => string;
  private readonly now: () => string;
  private readonly clientId: string;

  public constructor(
    private readonly database: SqliteDatabase,
    dependencies: RepositoryDependencies = {},
  ) {
    this.id = dependencies.id ?? (() => crypto.randomUUID());
    this.now = dependencies.now ?? (() => new Date().toISOString());
    this.clientId = dependencies.clientId ?? this.id();
  }

  public initialize(): Promise<void> {
    this.initialization ??= migrateDatabase(this.database);
    return this.initialization;
  }

  public async getSchemaVersion(): Promise<number> {
    await this.initialize();
    return readSchemaVersion(this.database);
  }

  private async ready(): Promise<void> {
    await this.initialize();
  }

  private sync(timestamp: string, revision = 0, dependsOnChangeIds: readonly string[] = []): SyncMetadata {
    return {
      revision,
      originClientId: this.clientId,
      updatedByClientId: this.clientId,
      changeId: this.id(),
      status: "local-only",
      dependsOnChangeIds,
    };
  }

  private durable(workspaceId: string, timestamp: string, id = this.id()): Omit<Workspace, "name" | "reportingCurrency" | "locale" | "timeZone"> {
    return {
      id,
      workspaceId,
      createdAt: timestamp,
      updatedAt: timestamp,
      schemaVersion: 1,
      source: "local",
      sync: this.sync(timestamp),
    };
  }

  private operation(
    workspaceId: string,
    entityType: string,
    entityId: string,
    operation: OperationRecord["operation"],
    revision: number,
    dependencyIds: readonly string[],
    createdAt: string,
  ): OperationRecord {
    return {
      id: this.id(),
      workspaceId,
      entityType,
      entityId,
      operation,
      revision,
      dependencyIds,
      payload: canonicalJson({ entityType, entityId, revision }),
      createdAt,
    };
  }

  private async logOperation(
    operation: OperationRecord["operation"],
    workspaceId: string,
    entityType: string,
    entityId: string,
    revision: number,
    dependencyIds: readonly string[] = [],
  ): Promise<void> {
    const record = this.operation(
      workspaceId,
      entityType,
      entityId,
      operation,
      revision,
      dependencyIds,
      this.now(),
    );
    await this.database.runAsync(
      `INSERT INTO operation_log
       (id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.workspaceId,
        record.entityType,
        record.entityId,
        record.operation,
        record.revision,
        canonicalJson(record.dependencyIds),
        record.payload,
        record.createdAt,
      ],
    );
  }

  private async insertWorkspace(workspace: Workspace): Promise<void> {
    assertWorkspace(workspace);
    await this.database.runAsync(
      "INSERT INTO workspaces (id, archived_at, payload) VALUES (?, ?, ?)",
      [workspace.id, workspace.archivedAt ?? null, serializeRecord(workspace)],
    );
  }

  private async insertAccount(account: Account): Promise<void> {
    assertAccount(account);
    await this.database.runAsync(
      `INSERT INTO accounts (id, workspace_id, classification, currency, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        account.id,
        account.workspaceId,
        account.classification,
        account.currency,
        account.archivedAt ?? null,
        serializeRecord(account),
      ],
    );
  }

  private async insertCreditCard(card: CreditCard): Promise<void> {
    assertCreditCard(card);
    const account = await this.getAccount(card.linkedLiabilityAccountId);
    if (
      account === null ||
      account.workspaceId !== card.workspaceId ||
      account.classification !== "LIABILITY" ||
      account.type !== "CREDIT_CARD" ||
      account.currency !== card.currency ||
      account.creditCardId !== card.id
    ) {
      throw new ConflictError(
        "Credit card must link to a matching credit-card liability account",
      );
    }
    await this.database.runAsync(
      `INSERT INTO credit_cards
       (id, workspace_id, liability_account_id, currency, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        card.id,
        card.workspaceId,
        card.linkedLiabilityAccountId,
        card.currency,
        card.archivedAt ?? null,
        serializeRecord(card),
      ],
    );
  }

  private async insertCategory(category: Category): Promise<void> {
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    if (category.type !== "INCOME" && category.type !== "EXPENSE") {
      throw new ConflictError("Category type must be INCOME or EXPENSE");
    }
    await this.database.runAsync(
      `INSERT INTO categories (id, workspace_id, type, parent_id, archived_at, payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        category.id,
        category.workspaceId,
        category.type,
        category.parentId ?? null,
        category.archivedAt ?? null,
        serializeRecord(category),
      ],
    );
  }

  private async insertPaymentMode(paymentMode: PaymentMode): Promise<void> {
    assertDurableRecord(paymentMode);
    if (paymentMode.name.trim().length === 0) throw new ConflictError("Payment mode name is required");
    if (paymentMode.active) {
      const existing = await this.listStored<PaymentMode>(
        "payment_modes",
        paymentMode.workspaceId,
        true,
      );
      const duplicateName = existing.some(
        (mode) =>
          mode.active &&
          mode.archivedAt === undefined &&
          mode.name.trim().toLocaleLowerCase() ===
            paymentMode.name.trim().toLocaleLowerCase(),
      );
      if (duplicateName) {
        throw new ConflictError("Payment mode name must be unique");
      }
    }
    await this.database.runAsync(
      `INSERT INTO payment_modes (id, workspace_id, archived_at, payload)
       VALUES (?, ?, ?, ?)`,
      [
        paymentMode.id,
        paymentMode.workspaceId,
        paymentMode.archivedAt ?? null,
        serializeRecord(paymentMode),
      ],
    );
  }

  public async createWorkspace(input: Workspace | NewWorkspace): Promise<SeededWorkspace> {
    await this.ready();
    const now = "schemaVersion" in input ? input.createdAt : (input.now ?? this.now());
    const workspaceId = "schemaVersion" in input ? input.id : (input.id ?? this.id());
    const workspace: Workspace = "schemaVersion" in input
      ? input
      : {
          ...this.durable(workspaceId, now, workspaceId),
          name: input.name,
          reportingCurrency: input.reportingCurrency,
          locale: input.locale ?? "en-US",
          timeZone: input.timeZone ?? "UTC",
        };
    assertWorkspace(workspace);
    const childrenTimestamp = workspace.createdAt;
    const cash: Account = {
      ...this.durable(workspace.id, childrenTimestamp),
      name: "cashName" in input ? input.cashName ?? "Cash" : "Cash",
      type: "CASH",
      classification: "ASSET",
      currency: workspace.reportingCurrency,
      scale: currencyScale(workspace.reportingCurrency),
      active: true,
    };
    const equity: Account = {
      ...this.durable(workspace.id, childrenTimestamp),
      name: "Opening balance equity",
      type: "EQUITY",
      classification: "EQUITY",
      currency: workspace.reportingCurrency,
      scale: currencyScale(workspace.reportingCurrency),
      active: true,
    };
    const categories = CATEGORIES.map(([name, type]): Category => ({
      ...this.durable(workspace.id, childrenTimestamp),
      name,
      type,
      active: true,
    }));
    const paymentModes = PAYMENT_MODE_NAMES.map((name): PaymentMode => ({
      ...this.durable(workspace.id, childrenTimestamp),
      name,
      active: true,
    }));

    await this.database.withTransactionAsync(async () => {
      await this.insertWorkspace(workspace);
      await this.insertAccount(cash);
      await this.insertAccount(equity);
      for (const category of categories) {
        await this.insertCategory(category);
        await this.insertAccount({
          ...this.categoryAccount(category),
          currency: workspace.reportingCurrency,
          scale: currencyScale(workspace.reportingCurrency),
        });
      }
      for (const paymentMode of paymentModes) await this.insertPaymentMode(paymentMode);
      await this.logOperation("UPSERT", workspace.id, "workspace", workspace.id, workspace.sync.revision, workspace.sync.dependsOnChangeIds);
      for (const account of [cash, equity]) {
        await this.logOperation("UPSERT", account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
      }
      for (const category of categories) {
        await this.logOperation("UPSERT", category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
      }
      for (const paymentMode of paymentModes) {
        await this.logOperation("UPSERT", paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
      }
    });
    return { workspace, cashAccount: cash, openingEquityAccount: equity, categories, paymentModes };
  }

  private categoryAccount(category: Category): Account {
    return {
      ...category,
      name: category.name,
      type: category.type,
      classification: category.type,
      currency: "USD",
      scale: 2,
      active: category.active,
    };
  }

  private async categoryWorkspaceCurrency(workspaceId: string): Promise<{ currency: string; scale: number }> {
    const workspace = await this.getWorkspace(workspaceId);
    if (workspace === null) throw new NotFoundError("workspace", workspaceId);
    return { currency: workspace.reportingCurrency, scale: currencyScale(workspace.reportingCurrency) };
  }

  private async assertParentCategory(category: Category): Promise<void> {
    if (category.parentId === undefined) return;
    if (category.parentId === category.id) {
      throw new ConflictError("A category cannot be its own parent");
    }
    const parent = await this.getCategory(category.parentId);
    if (parent === null || parent.workspaceId !== category.workspaceId || parent.type !== category.type) {
      throw new ConflictError("A category parent must be in the same workspace and have the same type");
    }
    if (parent.archivedAt !== undefined) {
      throw new ConflictError("An archived category cannot be used as a parent");
    }
    const visited = new Set([category.id]);
    let current: Category | null = parent;
    while (current !== null) {
      if (visited.has(current.id)) {
        throw new ConflictError("Category parent assignment would create a cycle or self-parent");
      }
      visited.add(current.id);
      current = current.parentId === undefined ? null : await this.getCategory(current.parentId);
    }
  }

  private async assertCategoryCanBeArchived(category: Category): Promise<void> {
    if (category.archivedAt === undefined) return;
    const child = await this.database.getFirstAsync(
      "SELECT id FROM categories WHERE parent_id = ? AND archived_at IS NULL LIMIT 1",
      [category.id],
    );
    if (child !== null) {
      throw new ConflictError(
        "A category with non-archived children cannot be archived. Reparent or archive its children first; children are never archived automatically.",
      );
    }
  }

  private async getStored<T>(table: string, id: string): Promise<T | null> {
    await this.ready();
    assertUuid(id, "id");
    return parseRecord<T>(await this.database.getFirstAsync(`SELECT payload FROM ${table} WHERE id = ?`, [id]), table);
  }

  public getWorkspace(id: string): Promise<Workspace | null> {
    return this.getStored("workspaces", id);
  }

  public getAccount(id: string): Promise<Account | null> {
    return this.getStored("accounts", id);
  }

  public getCategory(id: string): Promise<Category | null> {
    return this.getStored("categories", id);
  }

  public getPaymentMode(id: string): Promise<PaymentMode | null> {
    return this.getStored("payment_modes", id);
  }

  private async listStored<T>(table: ListableTable, workspaceId: string, includeArchived: boolean): Promise<readonly T[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    const archive = includeArchived ? "" : " AND archived_at IS NULL";
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM ${table} WHERE workspace_id = ?${archive} ORDER BY rowid`,
      [workspaceId],
    );
    return rows.map((row) => parseRecord<T>(row, table) as T);
  }

  public async listWorkspaces(includeArchived = false): Promise<readonly Workspace[]> {
    await this.ready();
    const archive = includeArchived ? "" : " WHERE archived_at IS NULL";
    const rows = await this.database.getAllAsync(`SELECT payload FROM workspaces${archive} ORDER BY rowid`);
    return rows.map((row) => parseRecord<Workspace>(row, "workspaces") as Workspace);
  }

  public listAccounts(workspaceId: string, includeArchived = false): Promise<readonly Account[]> {
    return this.listStored("accounts", workspaceId, includeArchived);
  }

  public listCategories(workspaceId: string, includeArchived = false): Promise<readonly Category[]> {
    return this.listStored("categories", workspaceId, includeArchived);
  }

  public listPaymentModes(workspaceId: string, includeArchived = false): Promise<readonly PaymentMode[]> {
    return this.listStored<PaymentMode>("payment_modes", workspaceId, includeArchived).then(
      (modes) => (includeArchived ? modes : modes.filter((mode) => mode.active)),
    );
  }

  public async createAccount(account: Account): Promise<Account> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertAccount(account);
      await this.logOperation("UPSERT", account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
    });
    return account;
  }

  public getCreditCard(id: string): Promise<CreditCard | null> {
    return this.getStored("credit_cards", id);
  }

  public listCreditCards(workspaceId: string, includeArchived = false): Promise<readonly CreditCard[]> {
    return this.listStored("credit_cards", workspaceId, includeArchived);
  }

  public async createCreditCard(card: CreditCard): Promise<CreditCard> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertCreditCard(card);
      await this.logOperation("UPSERT", card.workspaceId, "credit_card", card.id, card.sync.revision, card.sync.dependsOnChangeIds);
    });
    return card;
  }

  public async updateCreditCard(
    card: CreditCard,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<CreditCard> {
    await this.ready();
    const current = await this.getCreditCard(card.id);
    if (current === null) throw new NotFoundError("credit card", card.id);
    assertCreditCard(card);
    if (
      current.workspaceId !== card.workspaceId ||
      current.linkedLiabilityAccountId !== card.linkedLiabilityAccountId ||
      current.currency !== card.currency ||
      current.createdAt !== card.createdAt
    ) {
      throw new ConflictError("Credit-card workspace, linked account, currency, and creation timestamp are immutable");
    }
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("credit_cards", current, card);
      await this.logOperation(operation, card.workspaceId, "credit_card", card.id, card.sync.revision, card.sync.dependsOnChangeIds);
    });
    return card;
  }

  private accountForCategory(category: Category, existing?: Account): Account {
    const base = existing ?? this.categoryAccount(category);
    return { ...base, ...category, name: category.name, type: category.type, classification: category.type, active: category.active };
  }

  public async createCategory(category: Category): Promise<Category> {
    await this.ready();
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    const money = await this.categoryWorkspaceCurrency(category.workspaceId);
    const account: Account = { ...this.categoryAccount(category), ...money };
    await this.database.withTransactionAsync(async () => {
      await this.assertParentCategory(category);
      await this.insertCategory(category);
      await this.insertAccount(account);
      await this.logOperation("UPSERT", category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
    });
    return category;
  }

  public async createPaymentMode(paymentMode: PaymentMode): Promise<PaymentMode> {
    await this.ready();
    await this.database.withTransactionAsync(async () => {
      await this.insertPaymentMode(paymentMode);
      await this.logOperation("UPSERT", paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
    });
    return paymentMode;
  }

  private async updateStored(table: "workspaces" | ListableTable, current: DurableWithArchival, next: DurableWithArchival): Promise<void> {
    if (current.id !== next.id || current.workspaceId !== next.workspaceId || current.createdAt !== next.createdAt) {
      throw new ConflictError("Stable record identity and creation timestamp cannot change");
    }
    const where = table === "workspaces" ? " WHERE id = ?" : " WHERE id = ? AND workspace_id = ?";
    const params: (string | number | null)[] = [next.archivedAt ?? null, serializeRecord(next), next.id];
    if (table !== "workspaces") params.push(next.workspaceId);
    await this.database.runAsync(`UPDATE ${table} SET archived_at = ?, payload = ?${where}`, params);
  }

  public async updateWorkspace(
    workspace: Workspace,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Workspace> {
    await this.ready();
    const current = await this.getWorkspace(workspace.id);
    if (current === null) throw new NotFoundError("workspace", workspace.id);
    assertWorkspace(workspace);
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("workspaces", current, workspace);
      await this.logOperation(operation, workspace.id, "workspace", workspace.id, workspace.sync.revision, workspace.sync.dependsOnChangeIds);
    });
    return workspace;
  }

  public async updateAccount(
    account: Account,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Account> {
    await this.ready();
    const current = await this.getAccount(account.id);
    if (current === null) throw new NotFoundError("account", account.id);
    assertAccount(account);
    if ((current.type === "INCOME" || current.type === "EXPENSE") &&
        current.id === (await this.getCategory(current.id))?.id) {
      throw new ConflictError("Update category ledger accounts through category management");
    }
    if (current.currency !== account.currency || current.classification !== account.classification) {
      throw new ConflictError("Account currency and classification are immutable");
    }
    if (
      current.type !== account.type ||
      current.creditCardId !== account.creditCardId
    ) {
      throw new ConflictError("Account type and credit-card relationship are immutable");
    }
    await this.database.withTransactionAsync(async () => {
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [account.archivedAt ?? null, serializeRecord(account), account.id],
      );
      await this.logOperation(operation, account.workspaceId, "account", account.id, account.sync.revision, account.sync.dependsOnChangeIds);
    });
    return account;
  }

  public async updateCategory(
    category: Category,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<Category> {
    await this.ready();
    const current = await this.getCategory(category.id);
    if (current === null) throw new NotFoundError("category", category.id);
    if (current.type !== category.type) throw new ConflictError("Category type is immutable");
    assertDurableRecord(category);
    if (category.name.trim().length === 0) throw new ConflictError("Category name is required");
    const linked = await this.getAccount(category.id);
    if (linked === null) throw new ConflictError("Category ledger account is missing");
    const account = this.accountForCategory(category, linked);
    await this.database.withTransactionAsync(async () => {
      await this.assertParentCategory(category);
      await this.assertCategoryCanBeArchived(category);
      await this.database.runAsync(
        "UPDATE categories SET parent_id = ?, archived_at = ?, payload = ? WHERE id = ?",
        [category.parentId ?? null, category.archivedAt ?? null, serializeRecord(category), category.id],
      );
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [account.archivedAt ?? null, serializeRecord(account), account.id],
      );
      await this.logOperation(operation, category.workspaceId, "category", category.id, category.sync.revision, category.sync.dependsOnChangeIds);
    });
    return category;
  }

  public async updatePaymentMode(
    update: Partial<PaymentMode> & Pick<PaymentMode, "id">,
    operation: "UPSERT" | "ARCHIVE" = "UPSERT",
  ): Promise<PaymentMode> {
    await this.ready();
    const current = await this.getPaymentMode(update.id);
    if (current === null) throw new NotFoundError("payment mode", update.id);
    const paymentMode: PaymentMode = {
      ...current,
      ...update,
      id: current.id,
      workspaceId: current.workspaceId,
      createdAt: current.createdAt,
      updatedAt: this.now(),
      sync: update.sync ?? {
        ...current.sync,
        revision: current.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    };
    if (paymentMode.active) {
      const existing = await this.listStored<PaymentMode>(
        "payment_modes",
        current.workspaceId,
        true,
      );
      const nextName = paymentMode.name.trim();
      if (
        existing.some(
          (mode) =>
            mode.id !== paymentMode.id &&
            mode.active &&
            mode.archivedAt === undefined &&
            mode.name.trim().toLocaleLowerCase() === nextName.toLocaleLowerCase(),
        )
      ) {
        throw new ConflictError("Payment mode name must be unique");
      }
    }
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("payment_modes", current, paymentMode);
      await this.logOperation(operation, paymentMode.workspaceId, "payment_mode", paymentMode.id, paymentMode.sync.revision, paymentMode.sync.dependsOnChangeIds);
    });
    return paymentMode;
  }

  private withArchive<T extends DurableWithArchival>(record: T, archivedAt: string): T {
    assertFinancialDate(archivedAt.slice(0, 10), "archivedAt");
    return {
      ...record,
      archivedAt,
      updatedAt: archivedAt,
      sync: {
        ...record.sync,
        revision: record.sync.revision + 1,
        updatedByClientId: this.clientId,
        changeId: this.id(),
      },
    } as T;
  }

  public async archiveWorkspace(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getWorkspace(id);
    if (current === null) throw new NotFoundError("workspace", id);
    await this.updateWorkspace(this.withArchive(current, archivedAt), "ARCHIVE");
  }

  public async archiveAccount(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getAccount(id);
    if (current === null) throw new NotFoundError("account", id);
    if (current.type === "EXPENSE" || current.type === "INCOME") {
      throw new ConflictError("Archive this category through category management");
    }
    await this.updateAccount({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async archiveCategory(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getCategory(id);
    if (current === null) throw new NotFoundError("category", id);
    await this.updateCategory({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async archivePaymentMode(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getPaymentMode(id);
    if (current === null) throw new NotFoundError("payment mode", id);
    await this.updatePaymentMode({ ...this.withArchive(current, archivedAt), active: false }, "ARCHIVE");
  }

  public async archiveCreditCard(id: string, archivedAt = this.now()): Promise<void> {
    const current = await this.getCreditCard(id);
    if (current === null) throw new NotFoundError("credit card", id);
    const account = await this.getAccount(current.linkedLiabilityAccountId);
    if (account === null) throw new NotFoundError("account", current.linkedLiabilityAccountId);
    const nextCard = this.withArchive(current, archivedAt);
    const nextAccount = { ...this.withArchive(account, archivedAt), active: false };
    await this.database.withTransactionAsync(async () => {
      await this.updateStored("credit_cards", current, nextCard);
      await this.database.runAsync(
        "UPDATE accounts SET archived_at = ?, payload = ? WHERE id = ?",
        [nextAccount.archivedAt ?? null, serializeRecord(nextAccount), nextAccount.id],
      );
      await this.logOperation("ARCHIVE", current.workspaceId, "credit_card", current.id, nextCard.sync.revision, nextCard.sync.dependsOnChangeIds);
      await this.logOperation("ARCHIVE", account.workspaceId, "account", account.id, nextAccount.sync.revision, nextAccount.sync.dependsOnChangeIds);
    });
  }

  public async commitImportBatch(request: ImportCommitRequest): Promise<ImportCommitResult> {
    await this.ready();
    if (!request.batchId.trim()) throw new ConflictError("Import batchId is required");
    if (!request.workspaceId.trim()) throw new ConflictError("Import workspaceId is required");
    if (request.rows.length === 0) throw new ConflictError("Import batch must contain at least one source row");
    const maxRows = request.maxRowsPerBatch ?? 100;
    if (!Number.isSafeInteger(maxRows) || maxRows < 1 || maxRows > 100) {
      throw new ConflictError("Import batch size must be between 1 and 100 rows");
    }
    if (request.rows.length > maxRows) {
      throw new ConflictError(`Import batch exceeds the bounded maximum of ${maxRows} rows`);
    }
    const sourceRowIds = new Set<string>();
    for (const row of request.rows) {
      if (!row.sourceRowId.trim()) throw new ConflictError("Every import row requires a stable sourceRowId");
      if (sourceRowIds.has(row.sourceRowId)) throw new ConflictError(`Duplicate sourceRowId ${row.sourceRowId}`);
      sourceRowIds.add(row.sourceRowId);
    }

    const now = this.now();
    const payload = canonicalJson({
      batchId: request.batchId,
      workspaceId: request.workspaceId,
      source: request.source,
      mappings: request.mappings,
      rows: request.rows,
    });
    let retryCount = 0;
    const existingBatchRow = await this.database.getFirstAsync(
      "SELECT status, retry_count, payload FROM import_batches WHERE id = ?",
      [request.batchId],
    );
    if (existingBatchRow !== null) {
      const existingWorkspace = await this.database.getFirstAsync(
        "SELECT workspace_id FROM import_batches WHERE id = ?",
        [request.batchId],
      );
      if (String(existingWorkspace?.["workspace_id"]) !== request.workspaceId) {
        throw new IdempotencyConflictError("Import batchId belongs to a different workspace");
      }
      if (String(existingBatchRow["payload"]) !== payload) {
        throw new IdempotencyConflictError("Import batchId was already used for different data");
      }
      retryCount = Number(existingBatchRow["retry_count"]) + 1;
    }

    await this.database.withTransactionAsync(async () => {
      if (existingBatchRow === null) {
        await this.database.runAsync(
          `INSERT INTO import_batches
           (id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at, payload)
           VALUES (?, ?, ?, 'pending', ?, 0, NULL, ?, ?, ?)`,
          [request.batchId, request.workspaceId, request.source, canonicalJson(request.mappings), now, now, payload],
        );
      } else {
        await this.database.runAsync(
          "UPDATE import_batches SET status = 'pending', retry_count = ?, updated_at = ?, last_error = NULL WHERE id = ?",
          [retryCount, now, request.batchId],
        );
      }

      for (const row of request.rows) {
        const existingRow = await this.database.getFirstAsync(
          "SELECT source_row_id, outcome FROM import_rows WHERE source_row_id = ?",
          [row.sourceRowId],
        );
        if (existingRow !== null) continue;
        const explicit = row.outcome?.toLowerCase();
        const outcome = explicit === "rejected" || explicit === "skipped" || explicit === "duplicate"
          ? explicit
          : row.journalBatch === undefined
            ? "skipped"
            : "pending";
        await this.database.runAsync(
          `INSERT INTO import_rows
           (batch_id, source_row_id, workspace_id, source_row_number, fingerprint, outcome,
            validation_payload, journal_batch_id, transaction_id, attempt_count, last_error, created_at, updated_at, payload)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`,
          [
            request.batchId,
            row.sourceRowId,
            request.workspaceId,
            row.sourceRowNumber,
            row.fingerprint ?? null,
            outcome,
            canonicalJson(row.issues ?? []),
            row.journalBatch?.id ?? null,
            row.transaction?.id ?? null,
            now,
            now,
            canonicalJson(row),
          ],
        );
      }
    });

    const seenFingerprints = new Set<string>();
    let failedRows = 0;
    let batchFailedError: string | undefined;
    for (const row of request.rows) {
      const explicit = row.outcome?.toLowerCase();
      if (explicit === "rejected" || explicit === "skipped" || explicit === "duplicate") continue;

      if (row.journalBatch === undefined) continue;
      if (row.fingerprint !== undefined && seenFingerprints.has(row.fingerprint)) {
        await this.database.runAsync(
          "UPDATE import_rows SET outcome = 'duplicate', updated_at = ?, attempt_count = attempt_count + 1 WHERE source_row_id = ?",
          [this.now(), row.sourceRowId],
        );
        continue;
      }

      if (row.fingerprint !== undefined) {
        const alreadyImported = await this.database.getFirstAsync(
          "SELECT source_row_id FROM import_rows WHERE workspace_id = ? AND fingerprint = ? AND outcome = 'imported' AND source_row_id != ?",
          [request.workspaceId, row.fingerprint, row.sourceRowId],
        );
        if (alreadyImported !== null && row.duplicateDecision !== "IMPORT_AS_NEW") {
          await this.database.runAsync(
            "UPDATE import_rows SET outcome = 'duplicate', updated_at = ?, attempt_count = attempt_count + 1 WHERE source_row_id = ?",
            [this.now(), row.sourceRowId],
          );
          seenFingerprints.add(row.fingerprint);
          continue;
        }
      }

      await this.database.runAsync(
        "UPDATE import_rows SET outcome = 'pending', attempt_count = attempt_count + 1, updated_at = ? WHERE source_row_id = ?",
        [this.now(), row.sourceRowId],
      );
      try {
        await this.postJournalBatch(row.journalBatch, row.transaction);
        await this.database.runAsync(
          "UPDATE import_rows SET outcome = 'imported', last_error = NULL, updated_at = ? WHERE source_row_id = ?",
          [this.now(), row.sourceRowId],
        );
        if (row.fingerprint !== undefined) seenFingerprints.add(row.fingerprint);
      } catch (error) {
        failedRows += 1;
        const failureMessage = error instanceof Error ? error.message : "Import journal could not be posted";
        batchFailedError = failureMessage;
        await this.database.withTransactionAsync(async () => {
          await this.database.runAsync(
            "UPDATE import_rows SET outcome = 'failed', last_error = ?, updated_at = ? WHERE source_row_id = ?",
            [failureMessage, this.now(), row.sourceRowId],
          );
          await this.database.runAsync(
            "UPDATE import_batches SET status = 'failed', last_error = ?, updated_at = ? WHERE id = ?",
            [failureMessage, this.now(), request.batchId],
          );
        });
        break;
      }
    }

    if (batchFailedError === undefined) {
      await this.database.runAsync(
        "UPDATE import_batches SET status = 'committed', last_error = NULL, updated_at = ? WHERE id = ?",
        [this.now(), request.batchId],
      );
    }

    const rows = await this.listImportRows(request.batchId);
    const batch = await this.getImportBatch(request.batchId);
    if (batch === null) throw new StorageError("The import audit batch could not be loaded");
    return {
      batch,
      rows,
      importedRows: rows.filter((row) => row.outcome === "imported").length,
      rejectedRows: rows.filter((row) => row.outcome === "rejected").length,
      duplicateRows: rows.filter((row) => row.outcome === "duplicate").length,
      skippedRows: rows.filter((row) => row.outcome === "skipped").length,
      failedRows,
    };
  }

  public commitImport(request: ImportCommitRequest): Promise<ImportCommitResult> {
    return this.commitImportBatch(request);
  }

  public async getImportBatch(batchId: string): Promise<ImportBatchAudit | null> {
    await this.ready();
    const row = await this.database.getFirstAsync(
      `SELECT id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at
       FROM import_batches WHERE id = ?`,
      [batchId],
    );
    if (row === null) return null;
    return {
      id: String(row["id"]),
      workspaceId: String(row["workspace_id"]),
      source: String(row["source"]),
      status: String(row["status"]) as ImportBatchAudit["status"],
      mappings: JSON.parse(String(row["mappings"])) as ImportBatchAudit["mappings"],
      retryCount: Number(row["retry_count"]),
      ...(row["last_error"] === null ? {} : { lastError: String(row["last_error"]) }),
      createdAt: String(row["created_at"]),
      updatedAt: String(row["updated_at"]),
    };
  }

  public async listImportRows(batchId: string): Promise<readonly ImportRowAudit[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      `SELECT batch_id, workspace_id, source_row_number, source_row_id, fingerprint, outcome,
              validation_payload, journal_batch_id, transaction_id, attempt_count, last_error,
              created_at, updated_at, payload
       FROM import_rows WHERE batch_id = ? ORDER BY source_row_number, rowid`,
      [batchId],
    );
    return rows.map((row): ImportRowAudit => {
      const issues = JSON.parse(String(row["validation_payload"])) as readonly ImportRowAudit["issues"][number][];
      const payload = JSON.parse(String(row["payload"])) as { rawValues?: Readonly<Record<string, string>> };
      return {
        batchId: String(row["batch_id"]),
        workspaceId: String(row["workspace_id"]),
        sourceRowNumber: Number(row["source_row_number"]),
        sourceRowId: String(row["source_row_id"]),
        ...(row["fingerprint"] === null ? {} : { fingerprint: String(row["fingerprint"]) }),
        outcome: String(row["outcome"]) as ImportRowAudit["outcome"],
        rawValues: payload.rawValues ?? {},
        issues,
        ...(row["journal_batch_id"] === null ? {} : { journalBatchId: String(row["journal_batch_id"]) }),
        ...(row["transaction_id"] === null ? {} : { transactionId: String(row["transaction_id"]) }),
        attemptCount: Number(row["attempt_count"]),
        ...(row["last_error"] === null ? {} : { lastError: String(row["last_error"]) }),
        createdAt: String(row["created_at"]),
        updatedAt: String(row["updated_at"]),
      };
    });
  }

  public async postJournalBatch(batch: JournalBatch, transaction?: Transaction): Promise<PostJournalResult> {
    await this.ready();
    const existing = await this.getJournalBatch(batch.id);
    if (existing !== null || (await this.getJournalBatchByKey(batch.idempotencyKey)) !== null) {
      const existingKey = await this.getJournalBatchByKey(batch.idempotencyKey);
      if (existingKey === null || canonicalJson(existingKey) !== canonicalJson(batch)) {
        throw new IdempotencyConflictError();
      }
      if (transaction !== undefined) {
        const storedTransaction = await this.getTransaction(transaction.id);
        if (storedTransaction === null || canonicalJson(storedTransaction) !== canonicalJson(transaction)) {
          throw new IdempotencyConflictError();
        }
      }
      return { posted: false, duplicate: true, batchId: existingKey.id };
    }
    if (transaction !== undefined) {
      assertTransaction(transaction);
      if (transaction.workspaceId !== batch.workspaceId || transaction.id !== batch.transactionId) {
        throw new ConflictError("Transaction and journal batch do not match");
      }
      const categories = await this.listCategories(transaction.workspaceId, true);
      for (const split of transaction.splits) {
        const category = categories.find((item) => item.id === split.categoryId);
        if (
          category === undefined ||
          category.workspaceId !== transaction.workspaceId ||
          category.type !== split.categoryType
        ) {
          throw new ConflictError("Split category is unavailable or incompatible.");
        }
        const expectedCategoryType =
          transaction.type === "INCOME"
            ? "INCOME"
            : transaction.type === "EXPENSE"
              ? "EXPENSE"
              : undefined;
        if (expectedCategoryType !== undefined && category.type !== expectedCategoryType) {
          throw new ConflictError("Split category type is incompatible with the transaction.");
        }
      }
      const accounts = await this.listAccounts(transaction.workspaceId, true);
      const accountMap = new Map(accounts.map((account) => [account.id, account]));
      if (transaction.type === "CARD_REPAYMENT") {
        if (transaction.splits.length !== 0) {
          throw new ConflictError("A card repayment cannot contain expense or income splits");
        }
        if (transaction.accountId === undefined) {
          throw new ConflictError("A card repayment requires a funding asset account");
        }
        const funding = accountMap.get(transaction.accountId);
        if (funding === undefined || funding.classification !== "ASSET" || funding.workspaceId !== transaction.workspaceId) {
          throw new ConflictError("Card repayment must be funded from a workspace asset");
        }
        for (const entry of batch.entries) {
          if (entry.kind !== "CARD_REPAYMENT") {
            throw new ConflictError("Card repayment transaction must contain only repayment journals");
          }
          const cardPostings = entry.postings.filter((posting) => {
            const account = accountMap.get(posting.accountId);
            return account?.classification === "LIABILITY" && account.type === "CREDIT_CARD";
          });
          if (cardPostings.length !== 1) {
            throw new ConflictError("Card repayment must debit exactly one linked credit-card liability");
          }
          const cardPosting = cardPostings[0]!;
          const card = accountMap.get(cardPosting.accountId);
          if (card?.workspaceId !== transaction.workspaceId) {
            throw new ConflictError("Card repayment liability must belong to the transaction workspace");
          }
          if (!cardPostings.every((posting) => posting.side === "DEBIT")) {
            throw new ConflictError("Card repayment must debit the card liability");
          }
          if (!entry.postings.some((posting) =>
            posting.accountId === transaction.accountId &&
            posting.side === "CREDIT" &&
            posting.accountAmount.currency === transaction.amount.currency,
          )) {
            throw new ConflictError("Card repayment must credit the selected funding asset");
          }
          const existingEntries = await this.getJournalEntries(transaction.workspaceId, undefined, transaction.financialDate);
          const outstanding = calculateAccountBalance(card, existingEntries, transaction.financialDate).amountMinor;
          if (cardPosting.accountAmount.amountMinor > outstanding) {
            throw new ConflictError("Card repayment exceeds the ledger-derived outstanding balance");
          }
        }
      }
      if (batch.entries.some((entry) => entry.kind === "CARD_PURCHASE")) {
        if (transaction.type !== "EXPENSE") {
          throw new ConflictError("Card purchase must use an expense transaction");
        }
        if (transaction.accountId === undefined) {
          throw new ConflictError("Card purchase requires a linked card liability");
        }
        const card = accountMap.get(transaction.accountId);
        if (
          card === undefined ||
          card.workspaceId !== transaction.workspaceId ||
          card.classification !== "LIABILITY" ||
          card.type !== "CREDIT_CARD"
        ) {
          throw new ConflictError("Card purchase requires a linked credit-card liability");
        }
      }
      if (transaction.paymentModeId !== undefined) {
        const paymentMode = await this.getPaymentMode(transaction.paymentModeId);
        if (
          paymentMode === null ||
          paymentMode.workspaceId !== transaction.workspaceId ||
          !paymentMode.active ||
          paymentMode.archivedAt !== undefined
        ) {
          throw new ConflictError(
            "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
          );
        }
      }
    }
    try {
      await this.database.withTransactionAsync(async () => {
        const accounts = await this.listAccounts(batch.workspaceId, true);
        assertJournalBatch(batch, new Map(accounts.map((account) => [account.id, account])));
        if (transaction !== undefined) {
          await this.database.runAsync(
          `INSERT INTO transactions (id, workspace_id, idempotency_key, financial_date, payload)
           VALUES (?, ?, ?, ?, ?)`,
          [
            transaction.id,
            transaction.workspaceId,
            transaction.idempotencyKey,
            transaction.financialDate,
            serializeRecord(transaction),
          ],
          );
        }
        await this.database.runAsync(
        `INSERT INTO journal_batches (id, workspace_id, transaction_id, idempotency_key, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [batch.id, batch.workspaceId, batch.transactionId, batch.idempotencyKey, serializeRecord(batch)],
        );
        for (const entry of batch.entries) {
          await this.database.runAsync(
          `INSERT INTO journal_entries
           (id, workspace_id, transaction_id, batch_id, financial_date, posted_at, reporting_currency, payload)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            entry.id,
            entry.workspaceId,
            entry.transactionId,
            batch.id,
            entry.financialDate,
            entry.postedAt,
            entry.reportingCurrency,
            serializeRecord(entry),
          ],
          );
          for (const posting of entry.postings) {
            await this.database.runAsync(
            `INSERT INTO journal_postings
             (id, workspace_id, entry_id, account_id, side, account_amount_minor, account_currency, financial_date, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              posting.id,
              posting.workspaceId,
              entry.id,
              posting.accountId,
              posting.side,
              posting.accountAmount.amountMinor,
              posting.accountAmount.currency,
              entry.financialDate,
              serializeRecord(posting),
            ],
            );
          }
        }
        await this.logOperation(
          "POST",
          batch.workspaceId,
          "journal_batch",
          batch.id,
          batch.sync.revision,
          batch.sync.dependsOnChangeIds,
        );
      });
    } catch (error) {
      if (error instanceof DatabaseError) throw error;
      throw new StorageError("The journal batch could not be posted", { cause: error });
    }
    return { posted: true, duplicate: false, batchId: batch.id };
  }

  private async getJournalBatchByKey(key: string): Promise<JournalBatch | null> {
    return parseRecord<JournalBatch>(
      await this.database.getFirstAsync("SELECT payload FROM journal_batches WHERE idempotency_key = ?", [key]),
      "journal_batches",
    );
  }

  public getJournalBatch(id: string): Promise<JournalBatch | null> {
    return this.getStored("journal_batches", id);
  }

  public async getJournalEntries(workspaceId: string, from?: string, through?: string): Promise<readonly JournalEntry[]> {
    await this.ready();
    if (from !== undefined) assertFinancialDate(from, "from");
    if (through !== undefined) assertFinancialDate(through, "through");
    const values: SqliteValue[] = [workspaceId];
    const clauses = ["workspace_id = ?"];
    if (from !== undefined) {
      clauses.push("financial_date >= ?");
      values.push(from);
    }
    if (through !== undefined) {
      clauses.push("financial_date <= ?");
      values.push(through);
    }
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM journal_entries WHERE ${clauses.join(" AND ")} ORDER BY financial_date, posted_at, rowid`,
      values,
    );
    return rows.map((row) => parseRecord<JournalEntry>(row, "journal_entries") as JournalEntry);
  }

  public getTransaction(id: string): Promise<Transaction | null> {
    return this.getStored("transactions", id);
  }

  public async listTransactions(
    workspaceId: string,
    from?: string,
    through?: string,
  ): Promise<readonly Transaction[]> {
    await this.ready();
    assertUuid(workspaceId, "workspaceId");
    if (from !== undefined) assertFinancialDate(from, "from");
    if (through !== undefined) assertFinancialDate(through, "through");
    const clauses = ["workspace_id = ?"];
    const values: SqliteValue[] = [workspaceId];
    if (from !== undefined) {
      clauses.push("financial_date >= ?");
      values.push(from);
    }
    if (through !== undefined) {
      clauses.push("financial_date <= ?");
      values.push(through);
    }
    const rows = await this.database.getAllAsync(
      `SELECT payload FROM transactions
       WHERE ${clauses.join(" AND ")}
       ORDER BY financial_date DESC, rowid DESC`,
      values,
    );
    return rows.map((row) => parseRecord<Transaction>(row, "transactions") as Transaction);
  }

  public async readAccountBalance(accountId: string, asOf: string, from?: string): Promise<AccountBalance> {
    assertFinancialDate(asOf, "asOf");
    if (from !== undefined) assertFinancialDate(from, "from");
    const account = await this.getAccount(accountId);
    if (account === null) throw new NotFoundError("account", accountId);
    const entries = await this.getJournalEntries(account.workspaceId, from, asOf);
    return calculateAccountBalance(account, entries, asOf, from);
  }

  public getAccountBalance(accountId: string, asOf: string, from?: string): Promise<AccountBalance> {
    return this.readAccountBalance(accountId, asOf, from);
  }

  public async getAccountActivity(query: AccountActivityQuery): Promise<readonly AccountActivity[]> {
    await this.ready();
    assertUuid(query.accountId, "accountId");
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000 || !Number.isSafeInteger(offset) || offset < 0) {
      throw new ConflictError("Activity pagination is invalid");
    }
    if (query.from !== undefined) assertFinancialDate(query.from, "from");
    if (query.through !== undefined) assertFinancialDate(query.through, "through");
    const params: SqliteValue[] = [query.workspaceId, query.accountId];
    const predicates = ["p.workspace_id = ?", "p.account_id = ?"];
    if (query.from !== undefined) {
      predicates.push("p.financial_date >= ?");
      params.push(query.from);
    }
    if (query.through !== undefined) {
      predicates.push("p.financial_date <= ?");
      params.push(query.through);
    }
    params.push(limit, offset);
    const rows = await this.database.getAllAsync(
      `SELECT p.account_id, p.entry_id, e.transaction_id, p.financial_date, e.posted_at,
              json_extract(e.payload, '$.kind') AS kind, p.side, p.account_amount_minor, p.account_currency
       FROM journal_postings p JOIN journal_entries e ON e.id = p.entry_id
       WHERE ${predicates.join(" AND ")}
       ORDER BY p.financial_date DESC, e.posted_at DESC, p.rowid DESC LIMIT ? OFFSET ?`,
      params,
    );
    return rows.map((row): AccountActivity => ({
      accountId: String(row["account_id"]),
      entryId: String(row["entry_id"]),
      transactionId: String(row["transaction_id"]),
      financialDate: String(row["financial_date"]),
      postedAt: String(row["posted_at"]),
      kind: String(row["kind"]) as JournalEntry["kind"],
      side: row["side"] === "CREDIT" ? "CREDIT" : "DEBIT",
      amountMinor: Number(row["account_amount_minor"]),
      currency: String(row["account_currency"]),
    }));
  }

  public async listOperationLog(workspaceId: string, afterRevision = -1): Promise<readonly OperationRecord[]> {
    await this.ready();
    const rows = await this.database.getAllAsync(
      `SELECT id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at
       FROM operation_log WHERE workspace_id = ? AND revision > ? ORDER BY revision, rowid`,
      [workspaceId, afterRevision],
    );
    return rows.map((row): OperationRecord => ({
      id: String(row["id"]),
      workspaceId: String(row["workspace_id"]),
      entityType: String(row["entity_type"]),
      entityId: String(row["entity_id"]),
      operation: String(row["operation"]) as OperationRecord["operation"],
      revision: Number(row["revision"]),
      dependencyIds: JSON.parse(String(row["dependency_ids"])) as string[],
      payload: String(row["payload"]),
      createdAt: String(row["created_at"]),
    }));
  }

  private async backupContents(): Promise<BackupContents> {
    const workspaces = await this.listWorkspaces(true);
    const tables = await Promise.all([
      this.readAll<Account>("accounts"),
      this.readAll<CreditCard>("credit_cards"),
      this.readAll<Category>("categories"),
      this.readAll<PaymentMode>("payment_modes"),
      this.readAll<Transaction>("transactions"),
      this.readAll<JournalBatch>("journal_batches"),
      this.readAll<JournalEntry>("journal_entries"),
    ]);
    const operationRows = await Promise.all(
      workspaces.map((workspace) => this.listOperationLog(workspace.id)),
    );
    const importBatchRows = await this.database.getAllAsync<{ id: string }>(
      "SELECT id FROM import_batches ORDER BY created_at, id",
    );
    const importBatches = await Promise.all(importBatchRows.map((row) => this.getImportBatch(String(row.id))));
    const importRows = await Promise.all(
      importBatchRows.map((row) => this.listImportRows(String(row.id))),
    );
    return {
      workspaces,
      accounts: tables[0],
      creditCards: tables[1],
      categories: tables[2],
      paymentModes: tables[3],
      transactions: tables[4],
      journalBatches: tables[5],
      entries: tables[6],
      operationLog: operationRows.flat(),
      importBatches: importBatches.filter((batch): batch is ImportBatchAudit => batch !== null),
      importRows: importRows.flat(),
    };
  }

  private async readAll<T>(table: string): Promise<readonly T[]> {
    const rows = await this.database.getAllAsync(`SELECT payload FROM ${table} ORDER BY rowid`);
    return rows.map((row) => parseRecord<T>(row, table) as T);
  }

  public async createBackup(): Promise<BackupSnapshot> {
    await this.ready();
    const contents = await this.backupContents();
    const schemaVersion = await this.getSchemaVersion();
    const snapshot: BackupSnapshot = {
      format: "expense-tracker-sqlite-snapshot",
      formatVersion: 1,
      schemaVersion,
      createdAt: this.now(),
      checksum: snapshotChecksum(contents),
      contents,
    };
    return this.validateBackup(snapshot);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  public async validateBackup(snapshot: unknown): Promise<BackupSnapshot> {
    if (!this.isRecord(snapshot)) throw new BackupValidationError("Backup must be an object");
    if (snapshot["format"] !== "expense-tracker-sqlite-snapshot" || snapshot["formatVersion"] !== 1) {
      throw new BackupValidationError("Backup format is not supported");
    }
    if (!Number.isSafeInteger(snapshot["schemaVersion"]) || Number(snapshot["schemaVersion"]) > await this.getSchemaVersion()) {
      throw new BackupValidationError("Backup schema is newer than this database");
    }
    if (!this.isRecord(snapshot["contents"])) throw new BackupValidationError("Backup contents are missing");
    const contents = snapshot["contents"];
    const names = [
      "workspaces",
      "accounts",
      "creditCards",
      "categories",
      "paymentModes",
      "transactions",
      "journalBatches",
      "entries",
      "operationLog",
    ] as const;
    if (names.some((name) => !Array.isArray(contents[name]))) {
      throw new BackupValidationError("Backup content collections are missing");
    }
    if (snapshotChecksum(contents) !== snapshot["checksum"]) {
      throw new BackupValidationError("Backup checksum does not match");
    }
    const value = snapshot as unknown as BackupSnapshot;
    for (const workspace of value.contents.workspaces) assertWorkspace(workspace);
    const accountMap = new Map<string, Account>();
    for (const account of value.contents.accounts) {
      assertAccount(account);
      if (accountMap.has(account.id)) throw new BackupValidationError(`Duplicate account ${account.id}`);
      accountMap.set(account.id, account);
    }
    for (const card of value.contents.creditCards) {
      assertCreditCard(card);
      const account = accountMap.get(card.linkedLiabilityAccountId);
      if (
        account === undefined ||
        account.workspaceId !== card.workspaceId ||
        account.classification !== "LIABILITY" ||
        account.type !== "CREDIT_CARD" ||
        account.currency !== card.currency ||
        account.creditCardId !== card.id
      ) {
        throw new BackupValidationError(`Credit card ${card.id} has an invalid liability relationship`);
      }
    }
    for (const category of value.contents.categories) assertDurableRecord(category);
    for (const paymentMode of value.contents.paymentModes) assertDurableRecord(paymentMode);
    for (const transaction of value.contents.transactions) assertTransaction(transaction);
    for (const batch of value.contents.journalBatches) assertJournalBatch(batch, accountMap);
    const entryIds = new Set<string>();
    for (const batch of value.contents.journalBatches) {
      for (const entry of batch.entries) {
        if (entryIds.has(entry.id)) throw new BackupValidationError(`Duplicate journal entry ${entry.id}`);
        entryIds.add(entry.id);
      }
    }
    const batchedEntries = new Map(
      value.contents.journalBatches.flatMap((batch) => batch.entries.map((entry) => [entry.id, canonicalJson(entry)] as const)),
    );
    if (
      value.contents.entries.length !== batchedEntries.size ||
      value.contents.entries.some((entry) => batchedEntries.get(entry.id) !== canonicalJson(entry))
    ) {
      throw new BackupValidationError("Backup contains a journal entry outside a journal batch");
    }
    return value;
  }

  public async restoreBackup(snapshot: unknown): Promise<void> {
    await this.ready();
    const staged = await this.validateBackup(snapshot);
    await this.database.withTransactionAsync(async () => {
      await suspendImmutableLedger(this.database);
      try {
        for (const table of [
          "import_rows",
          "import_batches",
          "journal_postings",
          "journal_entries",
          "journal_batches",
          "transactions",
          "operation_log",
          "credit_cards",
          "payment_modes",
          "categories",
          "accounts",
          "workspaces",
        ]) {
          await this.database.runAsync(`DELETE FROM ${table}`);
        }
        for (const workspace of staged.contents.workspaces) await this.insertWorkspace(workspace);
        for (const account of staged.contents.accounts) await this.insertAccount(account);
        for (const card of staged.contents.creditCards) await this.insertCreditCard(card);
        for (const category of staged.contents.categories) await this.insertCategory(category);
        for (const mode of staged.contents.paymentModes) await this.insertPaymentMode(mode);
        for (const transaction of staged.contents.transactions) {
          await this.database.runAsync(
            "INSERT INTO transactions (id, workspace_id, idempotency_key, financial_date, payload) VALUES (?, ?, ?, ?, ?)",
            [transaction.id, transaction.workspaceId, transaction.idempotencyKey, transaction.financialDate, serializeRecord(transaction)],
          );
        }
        for (const batch of staged.contents.journalBatches) {
          await this.database.runAsync(
            "INSERT INTO journal_batches (id, workspace_id, transaction_id, idempotency_key, payload) VALUES (?, ?, ?, ?, ?)",
            [batch.id, batch.workspaceId, batch.transactionId, batch.idempotencyKey, serializeRecord(batch)],
          );
          for (const entry of batch.entries) {
            await this.database.runAsync(
              `INSERT INTO journal_entries
               (id, workspace_id, transaction_id, batch_id, financial_date, posted_at, reporting_currency, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [entry.id, entry.workspaceId, entry.transactionId, batch.id, entry.financialDate, entry.postedAt, entry.reportingCurrency, serializeRecord(entry)],
            );
            for (const posting of entry.postings) {
              await this.database.runAsync(
                `INSERT INTO journal_postings
                 (id, workspace_id, entry_id, account_id, side, account_amount_minor, account_currency, financial_date, payload)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [posting.id, posting.workspaceId, entry.id, posting.accountId, posting.side, posting.accountAmount.amountMinor, posting.accountAmount.currency, entry.financialDate, serializeRecord(posting)],
              );
            }
          }
        }
        for (const batch of staged.contents.importBatches ?? []) {
          await this.database.runAsync(
            `INSERT INTO import_batches
             (id, workspace_id, source, status, mappings, retry_count, last_error, created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              batch.id,
              batch.workspaceId,
              batch.source,
              batch.status,
              canonicalJson(batch.mappings),
              batch.retryCount,
              batch.lastError ?? null,
              batch.createdAt,
              batch.updatedAt,
              canonicalJson(batch),
            ],
          );
        }
        for (const row of staged.contents.importRows ?? []) {
          await this.database.runAsync(
            `INSERT INTO import_rows
             (batch_id, source_row_id, workspace_id, source_row_number, fingerprint, outcome,
              validation_payload, journal_batch_id, transaction_id, attempt_count, last_error,
              created_at, updated_at, payload)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              row.batchId,
              row.sourceRowId,
              row.workspaceId,
              row.sourceRowNumber,
              row.fingerprint ?? null,
              row.outcome,
              canonicalJson(row.issues),
              row.journalBatchId ?? null,
              row.transactionId ?? null,
              row.attemptCount,
              row.lastError ?? null,
              row.createdAt,
              row.updatedAt,
              canonicalJson(row),
            ],
          );
        }
        for (const operation of staged.contents.operationLog) {
          await this.database.runAsync(
            `INSERT INTO operation_log
             (id, workspace_id, entity_type, entity_id, operation, revision, dependency_ids, payload, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [operation.id, operation.workspaceId, operation.entityType, operation.entityId, operation.operation, operation.revision, canonicalJson(operation.dependencyIds), operation.payload, operation.createdAt],
          );
        }
        const integrity = await this.database.getFirstAsync("PRAGMA integrity_check");
        if (integrity === null || integrity["integrity_check"] !== "ok") {
          throw new DatabaseError("Restored staging database failed its integrity check", "RESTORE_FAILED");
        }
        await enforceImmutableLedger(this.database);
      } catch (error) {
        throw new DatabaseError("Validated backup could not be restored atomically", "RESTORE_FAILED", { cause: error });
      }
    });
  }
}

export function createSqliteRepository(
  database: SqliteDatabase,
  dependencies: RepositoryDependencies = {},
): SqliteExpenseRepository {
  return new SqliteExpenseRepository(database, dependencies);
}
