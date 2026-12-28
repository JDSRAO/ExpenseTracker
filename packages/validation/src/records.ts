import type {
  Account,
  Budget,
  Category,
  CategoryParentRejection,
  CreditCard,
  CreditCardStatement,
  DebtGoal,
  DurableRecord,
  Reconciliation,
  RefundRelation,
  RecurringRule,
  RecurringOccurrence,
  SavingsGoal,
  Transaction,
  TransactionAttachment,
  Workspace,
} from "@expense/domain";
import { ACCOUNT_CLASSIFICATIONS, DATE_FORMATS, FIRST_DAY_OF_WEEK_VALUES, NUMBER_FORMAT_PRESETS, evaluateCategoryParent } from "@expense/domain";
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
  if (!workspace.timeZone.trim()) fail("timeZone is required");
  if (!DATE_FORMATS.includes(workspace.dateFormat)) fail(`dateFormat must be one of ${DATE_FORMATS.join(", ")}`);
  if (!NUMBER_FORMAT_PRESETS.includes(workspace.numberFormat)) {
    fail(`numberFormat must be one of ${NUMBER_FORMAT_PRESETS.join(", ")}`);
  }
  if (!FIRST_DAY_OF_WEEK_VALUES.includes(workspace.firstDayOfWeek)) {
    fail(`firstDayOfWeek must be one of ${FIRST_DAY_OF_WEEK_VALUES.join(", ")}`);
  }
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

export function assertCreditCardStatement(statement: CreditCardStatement): void {
  assertDurableRecord(statement);
  assertUuid(statement.creditCardId, "creditCardId");
  assertUuid(statement.liabilityAccountId, "liabilityAccountId");
  assertFinancialDate(statement.statementDate, "statementDate");
  assertFinancialDate(statement.cycleStartDate, "cycleStartDate");
  assertFinancialDate(statement.cycleEndDate, "cycleEndDate");
  assertFinancialDate(statement.dueDate, "dueDate");
  assertUtcTimestamp(statement.postedAtCutoff, "postedAtCutoff");
  if (statement.cycleStartDate > statement.cycleEndDate) {
    fail("credit card statement cycleStartDate may not follow cycleEndDate");
  }
  if (statement.cycleEndDate !== statement.statementDate) {
    fail("credit card statement cycleEndDate must equal statementDate");
  }

  assertMoney(statement.openingBalance, "openingBalance", false);
  assertMoney(statement.closingBalance, "closingBalance", false);
  assertMoney(statement.minimumPaymentDue, "minimumPaymentDue");
  assertMoney(statement.cycleDebitTotal, "cycleDebitTotal");
  assertMoney(statement.cycleCreditTotal, "cycleCreditTotal");
  assertMoney(statement.cycleNetChange, "cycleNetChange", false);

  const monies = [
    statement.openingBalance,
    statement.closingBalance,
    statement.minimumPaymentDue,
    statement.cycleDebitTotal,
    statement.cycleCreditTotal,
    statement.cycleNetChange,
  ];
  const first = monies[0];
  if (first === undefined) fail("credit card statement money fields are missing");
  if (
    monies.some((money) => money.currency !== first.currency || money.scale !== first.scale)
  ) {
    fail("credit card statement money values must use one currency and scale");
  }
  const net = BigInt(statement.cycleCreditTotal.amountMinor) - BigInt(statement.cycleDebitTotal.amountMinor);
  if (net !== BigInt(statement.cycleNetChange.amountMinor)) {
    fail("credit card statement cycleNetChange must equal credits minus debits");
  }
  if (
    BigInt(statement.openingBalance.amountMinor) + BigInt(statement.cycleNetChange.amountMinor) !==
    BigInt(statement.closingBalance.amountMinor)
  ) {
    fail("credit card statement closingBalance must equal openingBalance plus cycleNetChange");
  }
  const maximumMinimum = statement.closingBalance.amountMinor > 0
    ? BigInt(statement.closingBalance.amountMinor)
    : 0n;
  if (BigInt(statement.minimumPaymentDue.amountMinor) > maximumMinimum) {
    fail("credit card statement minimum payment cannot exceed the payable closing balance");
  }

  const included = new Set<string>();
  for (const entryId of statement.includedJournalEntryIds) {
    assertUuid(entryId, "includedJournalEntryId");
    if (included.has(entryId)) fail("credit card statement includedJournalEntryIds must be unique");
    included.add(entryId);
  }
  const late = new Set<string>();
  for (const entryId of statement.lateJournalEntryIds) {
    assertUuid(entryId, "lateJournalEntryId");
    if (!included.has(entryId)) {
      fail("credit card statement lateJournalEntryIds must reference included entries");
    }
    if (late.has(entryId)) fail("credit card statement lateJournalEntryIds must be unique");
    late.add(entryId);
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

const CATEGORY_PARENT_MESSAGES: Record<CategoryParentRejection, string> = {
  SELF_PARENT: "A category cannot be its own parent",
  PARENT_WORKSPACE_OR_TYPE: "A category parent must be in the same workspace and have the same type",
  PARENT_ARCHIVED: "An archived category cannot be used as a parent",
  CYCLE: "A category parent change would create a cycle or self-parent relation",
  PARENT_NOT_TOP_LEVEL: "Only a top-level category can be a parent. Categories support at most two levels",
  DEPTH_EXCEEDED: "Categories support at most two levels; a category with children cannot become a child",
};

export function categoryParentRejectionMessage(reason: CategoryParentRejection): string {
  return CATEGORY_PARENT_MESSAGES[reason];
}

/** Throws a ValidationError when `candidate` (with its proposed parentId) breaks the two-level rules. */
export function assertCategoryParentAssignment(candidate: Category, categories: readonly Category[]): void {
  const result = evaluateCategoryParent(candidate, categories);
  if (!result.ok) fail(categoryParentRejectionMessage(result.reason));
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

export function assertTransactionAttachment(
  attachment: TransactionAttachment,
  transaction?: Transaction,
): void {
  assertDurableRecord(attachment);
  assertUuid(attachment.transactionId, "transactionId");
  if (!attachment.fileName.trim() || attachment.fileName.length > 255) {
    fail("attachment fileName must contain 1 to 255 characters");
  }
  if (
    attachment.contentType !== "image/jpeg" &&
    attachment.contentType !== "image/png" &&
    attachment.contentType !== "image/heic" &&
    attachment.contentType !== "image/heif" &&
    attachment.contentType !== "application/pdf"
  ) {
    fail("Unsupported receipt attachment MIME type");
  }
  if (!Number.isSafeInteger(attachment.byteLength) || attachment.byteLength < 0 || attachment.byteLength > 25 * 1024 * 1024) {
    fail("Receipt attachment exceeds the 25 MiB limit");
  }
  if (!/^sha256:[0-9a-f]{64}$/i.test(attachment.sha256)) {
    fail("attachment sha256 must be a sha256-prefixed hexadecimal checksum");
  }
  if (attachment.mediaKey !== `media/${attachment.id}`) {
    fail("attachment mediaKey must be a safe relative media path");
  }
  if (transaction !== undefined) {
    assertTransaction(transaction);
    if (transaction.id !== attachment.transactionId) {
      fail("Attachment transactionId must match the transaction");
    }
    if (transaction.workspaceId !== attachment.workspaceId) {
      fail("Attachment must belong to the transaction workspace");
    }
  }
}

export function assertRecurringRule(rule: RecurringRule): void {
  assertDurableRecord(rule);
  assertUuid(rule.templateTransactionId, "templateTransactionId");
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(rule.frequency)) {
    fail("frequency must be DAILY, WEEKLY, MONTHLY, or YEARLY");
  }
  if (!Number.isSafeInteger(rule.interval) || rule.interval < 1) {
    fail("recurrence interval must be a positive integer");
  }
  if (rule.weekdays !== undefined) {
    if (rule.weekdays.length === 0) fail("weekly recurrence weekdays must not be empty");
    if (new Set(rule.weekdays).size !== rule.weekdays.length) fail("weekly recurrence weekdays must be unique");
    for (const weekday of rule.weekdays) {
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) fail("weekday must be between 0 and 6");
    }
  }
  if (rule.monthDay !== undefined && (!Number.isInteger(rule.monthDay) || rule.monthDay < 1 || rule.monthDay > 31)) {
    fail("monthDay must be between 1 and 31");
  }
  assertFinancialDate(rule.startsOn, "startsOn");
  if (rule.endsOn !== undefined) {
    assertFinancialDate(rule.endsOn, "endsOn");
    if (rule.endsOn < rule.startsOn) fail("endsOn may not precede startsOn");
  }
  if (rule.occurrenceLimit !== undefined &&
    (!Number.isSafeInteger(rule.occurrenceLimit) || rule.occurrenceLimit < 1)) {
    fail("occurrenceLimit must be a positive integer");
  }
  if (!["ACTIVE", "PAUSED", "ENDED"].includes(rule.state)) fail("invalid recurrence state");
  if (rule.nextOccurrence !== undefined) assertFinancialDate(rule.nextOccurrence, "nextOccurrence");
  if (rule.missedDateBehavior !== "SKIP") fail("missedDateBehavior must be SKIP");
}

export function assertRecurringOccurrence(occurrence: RecurringOccurrence): void {
  assertDurableRecord(occurrence);
  assertUuid(occurrence.ruleId, "ruleId");
  assertFinancialDate(occurrence.occurrenceDate, "occurrenceDate");
  if (occurrence.transactionId !== undefined) assertUuid(occurrence.transactionId, "transactionId");
  if (occurrence.journalBatchId !== undefined) assertUuid(occurrence.journalBatchId, "journalBatchId");
  if (occurrence.status !== "GENERATED" && occurrence.status !== "SKIPPED") {
    fail("invalid recurring occurrence status");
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

export function assertSavingsGoal(
  goal: SavingsGoal,
  account?: Account,
): void {
  assertDurableRecord(goal);
  assertUuid(goal.accountId, "accountId");
  if (!goal.name.trim()) fail("goal name is required");
  assertMoney(goal.targetAmount, "targetAmount");
  assertMoney(goal.allocation, "allocation");
  if (goal.targetAmount.amountMinor < 0) fail("target amount must be non-negative");
  if (goal.allocation.amountMinor < 0) fail("allocation must be non-negative");
  if (goal.targetAmount.currency !== goal.allocation.currency) {
    fail("Savings goal target and allocation must use the same currency");
  }
  if (goal.targetAmount.scale !== goal.allocation.scale) {
    fail("Savings goal target and allocation must use the same currency scale");
  }
  if (goal.targetDate !== undefined) assertFinancialDate(goal.targetDate, "targetDate");
  if (account !== undefined) {
    assertAccount(account);
    if (account.id !== goal.accountId) fail("Savings goal accountId must match the account");
    if (account.workspaceId !== goal.workspaceId) fail("Savings goal must belong to the account workspace");
    if (!account.active) fail("Savings goal account must be active");
    if (account.classification !== "ASSET") fail("Savings goal account must be an asset account");
    if (account.currency !== goal.allocation.currency) {
      fail("Savings goal currency must match the asset account currency");
    }
    if (account.scale !== goal.allocation.scale) {
      fail("Savings goal allocation scale must match the asset account scale");
    }
  }
}

export function assertBudget(
  budget: Budget,
  category?: Category,
): void {
  assertDurableRecord(budget);
  if (!budget.name.trim()) fail("budget name is required");
  assertMoney(budget.amount, "budget amount");
  if (budget.amount.amountMinor <= 0) fail("budget amount must be positive");
  if (!["MONTHLY", "WEEKLY", "YEARLY", "CUSTOM"].includes(budget.periodType)) {
    fail("invalid budget period type");
  }
  assertFinancialDate(budget.startsOn, "budget startsOn");
  assertFinancialDate(budget.endsOn, "budget endsOn");
  if (budget.endsOn < budget.startsOn) fail("budget endsOn may not precede startsOn");
  if (!Number.isSafeInteger(budget.warningBasisPoints) || budget.warningBasisPoints < 0 || budget.warningBasisPoints > 10000) {
    fail("budget warning basis points must be between 0 and 10000");
  }
  if (budget.refundPolicy !== "REFUND_DATE" && budget.refundPolicy !== "ORIGINAL_DATE") {
    fail("invalid budget refund policy");
  }
  if (budget.categoryId !== undefined) {
    assertUuid(budget.categoryId, "budget categoryId");
  }
  if (category !== undefined) {
    assertCategory(category);
    if (category.id !== budget.categoryId) fail("Budget categoryId must match the category");
    if (category.workspaceId !== budget.workspaceId) fail("Budget must belong to the category workspace");
    if (category.type !== "EXPENSE") fail("Budget category must be an expense category");
  }
}

export function assertDebtGoal(
  goal: DebtGoal,
  account?: Account,
): void {
  assertDurableRecord(goal);
  assertUuid(goal.accountId, "accountId");
  if (!goal.name.trim()) fail("goal name is required");
  assertMoney(goal.startingBalance, "startingBalance", false);
  assertMoney(goal.targetBalance, "targetBalance");
  if (
    goal.startingBalance.currency !== goal.targetBalance.currency ||
    goal.startingBalance.scale !== goal.targetBalance.scale
  ) {
    fail("Debt goal starting and target balances must use the same currency and scale");
  }
  if (goal.startingBalance.amountMinor < 0) {
    fail("Debt goal starting normalized balance must be non-negative");
  }
  if (goal.targetBalance.amountMinor > goal.startingBalance.amountMinor) {
    fail("Debt goal target balance must not exceed the starting balance");
  }
  if (goal.targetDate !== undefined) assertFinancialDate(goal.targetDate, "targetDate");
  if (account !== undefined) {
    assertAccount(account);
    if (account.id !== goal.accountId) fail("Debt goal accountId must match the account");
    if (account.workspaceId !== goal.workspaceId) fail("Debt goal must belong to the account workspace");
    if (!account.active) fail("Debt goal account must be active");
    if (account.classification !== "LIABILITY") {
      fail("Debt goal account must be a liability account");
    }
    if (account.currency !== goal.startingBalance.currency) {
      fail("Debt goal currency must match the liability account currency");
    }
    if (account.scale !== goal.startingBalance.scale) {
      fail("Debt goal balance scale must match the liability account scale");
    }
  }
}
