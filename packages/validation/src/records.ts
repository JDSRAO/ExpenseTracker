import type {
  Account,
  Category,
  CreditCard,
  DurableRecord,
  Reconciliation,
  RefundRelation,
  Transaction,
  Workspace,
} from "@expense/domain";
import { ACCOUNT_CLASSIFICATIONS } from "@expense/domain";
import { assertCurrencyCode, assertMoney } from "./currency.js";
import { fail } from "./errors.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FINANCIAL_DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function assertUuid(value: unknown, field = "id"): asserts value is string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) fail(`${field} must be a UUID`);
}

export function assertUtcTimestamp(value: unknown, field = "timestamp"): asserts value is string {
  if (
    typeof value !== "string" ||
    !/Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  ) {
    fail(`${field} must be a canonical UTC ISO timestamp`);
  }
}

export function assertFinancialDate(value: unknown, field = "financialDate"): asserts value is string {
  if (typeof value !== "string" || !FINANCIAL_DATE_PATTERN.test(value)) {
    fail(`${field} must use YYYY-MM-DD`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    fail(`${field} must be a valid calendar date`);
  }
}

export function assertDurableRecord(record: DurableRecord): void {
  assertUuid(record.id);
  assertUuid(record.workspaceId, "workspaceId");
  assertUtcTimestamp(record.createdAt, "createdAt");
  assertUtcTimestamp(record.updatedAt, "updatedAt");
  if (!Number.isSafeInteger(record.schemaVersion) || record.schemaVersion < 1) {
    fail("schemaVersion must be a positive integer");
  }
  if (record.createdAt > record.updatedAt) fail("updatedAt may not precede createdAt");
  if (!record.source.trim()) fail("source is required");
  assertUuid(record.sync.changeId, "sync.changeId");
  assertUuid(record.sync.originClientId, "sync.originClientId");
  assertUuid(record.sync.updatedByClientId, "sync.updatedByClientId");
  if (!Number.isSafeInteger(record.sync.revision) || record.sync.revision < 0) {
    fail("sync.revision must be a non-negative integer");
  }
  for (const changeId of record.sync.dependsOnChangeIds) assertUuid(changeId, "sync dependency");
  if (record.correlationId !== undefined) assertUuid(record.correlationId, "correlationId");
  if (record.archivedAt !== undefined) assertUtcTimestamp(record.archivedAt, "archivedAt");
  if (record.deletedAt !== undefined) assertUtcTimestamp(record.deletedAt, "deletedAt");
}

export function assertWorkspace(workspace: Workspace): void {
  assertDurableRecord(workspace);
  assertCurrencyCode(workspace.reportingCurrency, "reportingCurrency");
  if (!workspace.name.trim()) fail("workspace name is required");
  if (!workspace.locale.trim() || !workspace.timeZone.trim()) fail("locale and timeZone are required");
}

export function assertAccount(account: Account): void {
  assertDurableRecord(account);
  assertCurrencyCode(account.currency);
  if (!account.name.trim()) fail("account name is required");
  const expectedClassification = ACCOUNT_CLASSIFICATIONS[account.type];
  if (expectedClassification !== undefined && account.classification !== expectedClassification) {
    fail("account classification does not match account type");
  }
  if (account.openingBalance !== undefined) {
    assertMoney(account.openingBalance, "openingBalance", false);
    if (account.openingBalanceDate === undefined) fail("openingBalanceDate is required with openingBalance");
  }
  if (account.openingBalanceDate !== undefined) assertFinancialDate(account.openingBalanceDate, "openingBalanceDate");
  if (account.creditCardId !== undefined) {
    assertUuid(account.creditCardId, "creditCardId");
    if (account.type !== "CREDIT_CARD" || account.classification !== "LIABILITY") {
      fail("creditCardId requires a credit-card liability account");
    }
  }
}

export function assertCreditCard(card: CreditCard): void {
  assertDurableRecord(card);
  if (!card.name.trim()) fail("credit card name is required");
  assertUuid(card.linkedLiabilityAccountId, "linkedLiabilityAccountId");
  assertCurrencyCode(card.currency);
  assertMoney(card.creditLimit, "creditLimit");
  if (card.creditLimit.currency !== card.currency) fail("credit limit currency must match card currency");
  if (!Number.isSafeInteger(card.creditLimit.amountMinor) || card.creditLimit.amountMinor < 0) {
    fail("credit limit must be a non-negative minor amount");
  }
  for (const day of [card.billingCycleStartDay, card.statementGenerationDay, card.paymentDueDay]) {
    if (!Number.isInteger(day) || day < 1 || day > 31) fail("card cycle days must be between 1 and 31");
  }
  if (typeof card.minimumPayment === "object" && "basisPoints" in card.minimumPayment) {
    if (!Number.isSafeInteger(card.minimumPayment.basisPoints) || card.minimumPayment.basisPoints < 0) {
      fail("minimum payment basis points must be non-negative");
    }
  } else {
    assertMoney(card.minimumPayment, "minimumPayment");
  }
}

export function assertCategory(category: Category): void {
  assertDurableRecord(category);
  if (!category.name.trim()) fail("category name is required");
  if (category.type !== "INCOME" && category.type !== "EXPENSE") {
    fail("category type must be INCOME or EXPENSE");
  }
  if (category.parentId !== undefined) assertUuid(category.parentId, "parentId");
  if (
    category.color !== undefined &&
    !/^#[0-9a-f]{6}$/i.test(category.color)
  ) {
    fail("category color must be a six-digit hex color");
  }
  if (category.icon !== undefined && !category.icon.trim()) {
    fail("category icon must not be empty");
  }
  if (typeof category.active !== "boolean") fail("category active state is required");
}

export function assertTransaction(transaction: Transaction): void {
  assertDurableRecord(transaction);
  assertFinancialDate(transaction.financialDate);
  assertMoney(transaction.amount, "amount");
  if (!transaction.description.trim()) fail("description is required");
  if (!transaction.idempotencyKey.trim()) fail("idempotencyKey is required");
  const splitTotal = transaction.splits.reduce((total, split) => total + BigInt(split.amount.amountMinor), 0n);
  for (const split of transaction.splits) {
    assertDurableRecord(split);
    if (split.workspaceId !== transaction.workspaceId) fail("split belongs to another workspace");
    assertUuid(split.categoryId, "split.categoryId");
    assertMoney(split.amount, "split.amount");
    if (split.amount.amountMinor <= 0) fail("split amount must be positive");
    if (split.amount.currency !== transaction.amount.currency) {
      fail("split currency must match transaction currency");
    }
  }

  if (transaction.splits.length > 0 && splitTotal !== BigInt(transaction.amount.amountMinor)) {
    fail("split amounts must equal transaction amount");
  }
  const categoryTypes = new Set(transaction.splits.map((split) => split.categoryType));
  if (categoryTypes.size > 1) fail("a transaction may not mix income and expense categories");
  const expectedCategoryType =
    transaction.type === "INCOME"
      ? "INCOME"
      : transaction.type === "EXPENSE"
        ? "EXPENSE"
        : undefined;
  if (expectedCategoryType !== undefined) {
    for (const split of transaction.splits) {
      if (split.categoryType !== expectedCategoryType) {
        fail(`all splits must be ${expectedCategoryType}`);
      }
    }
  }
}

export function assertRefundRelation(relation: RefundRelation): void {
  assertDurableRecord(relation);
  assertUuid(relation.originalTransactionId, "originalTransactionId");
  assertUuid(relation.refundTransactionId, "refundTransactionId");
  assertUuid(relation.originalSplitId, "originalSplitId");
  assertMoney(relation.amount, "refund amount");
  if (relation.amount.amountMinor <= 0) fail("refund relation amount must be positive");
  if (relation.refundPolicy !== "REFUND_DATE" && relation.refundPolicy !== "ORIGINAL_DATE") {
    fail("refund policy must be REFUND_DATE or ORIGINAL_DATE");
  }
}

export function assertReconciliation(reconciliation: Reconciliation): void {
  assertDurableRecord(reconciliation);
  assertUuid(reconciliation.accountId, "accountId");
  assertFinancialDate(reconciliation.statementDate, "statementDate");
  assertMoney(reconciliation.statementBalance, "statementBalance", false);
  assertMoney(reconciliation.ledgerBalance, "ledgerBalance", false);
  assertMoney(reconciliation.difference, "difference", false);
  if (
    reconciliation.statementBalance.currency !== reconciliation.ledgerBalance.currency ||
    reconciliation.statementBalance.currency !== reconciliation.difference.currency ||
    reconciliation.statementBalance.scale !== reconciliation.ledgerBalance.scale ||
    reconciliation.statementBalance.scale !== reconciliation.difference.scale
  ) {
    fail("Reconciliation money values must use one currency and scale");
  }
  if (
    BigInt(reconciliation.statementBalance.amountMinor) -
      BigInt(reconciliation.ledgerBalance.amountMinor) !==
    BigInt(reconciliation.difference.amountMinor)
  ) {
    fail("Reconciliation difference must equal statement balance minus ledger balance");
  }
  if (reconciliation.status !== "OPEN" && reconciliation.status !== "RECONCILED") {
    fail("Reconciliation status must be OPEN or RECONCILED");
  }
  const includedIds = new Set<string>();
  for (const entryId of reconciliation.includedJournalEntryIds) {
    assertUuid(entryId, "includedJournalEntryId");
    if (includedIds.has(entryId)) fail("Included journal entry IDs must be unique");
    includedIds.add(entryId);
  }
}
