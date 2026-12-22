import type {
  Account,
  DurableRecord,
  ExactExchangeRate,
  Money,
  RefundRelation,
  SyncMetadata,
  Transaction,
} from "@expense/domain";
import {
  assertAccount,
  assertFinancialDate,
  assertMoney,
  assertRefundRelation,
  assertTransaction,
  assertUuid,
  convertMoneyExact,
  currencyScale,
  fail,
} from "@expense/validation";
import type {
  JournalBatch,
  JournalEntry,
  JournalPosting,
  PostingSide,
} from "./journal.js";
import { assertJournalBatch, assertJournalEntry } from "./journal.js";

export interface LedgerBuildContext {
  readonly workspaceId: string;
  readonly reportingCurrency: string;
  readonly financialDate: string;
  readonly postedAt: string;
  readonly clientId: string;
  readonly source: string;
  readonly correlationId?: string;
  readonly id?: () => string;
}

interface CommonEntryInput {
  readonly transactionId: string;
  readonly memo: string;
}

export interface PostingRate {
  readonly toAccount?: ExactExchangeRate;
  readonly toReporting?: ExactExchangeRate;
}

export interface CategoryAllocation {
  readonly categoryAccountId: string;
  readonly amount: Money;
  readonly memo?: string;
}

export interface IncomeInput extends CommonEntryInput {
  readonly receivingAccountId: string;
  readonly incomeAccountId?: string;
  readonly amount: Money;
  readonly rates: PostingRate;
  readonly allocations?: readonly CategoryAllocation[];
}

export interface ExpenseInput extends CommonEntryInput {
  readonly payingAccountId: string;
  readonly allocations: readonly CategoryAllocation[];
  readonly rates: PostingRate;
  /** Optional parent total; when supplied, allocations must reconcile exactly. */
  readonly amount?: Money;
}

export interface TransferInput extends CommonEntryInput {
  readonly sourceAccountId: string;
  readonly destinationAccountId: string;
  readonly sourceAmount: Money;
  readonly destinationAmount: Money;
  readonly transferRate: ExactExchangeRate;
  readonly sourceReportingRate?: ExactExchangeRate;
  readonly destinationReportingRate?: ExactExchangeRate;
  readonly fxGainAccountId?: string;
  readonly fxLossAccountId?: string;
  readonly fee?: {
    readonly payingAccountId: string;
    readonly expenseAccountId: string;
    readonly amount: Money;
    readonly rates: PostingRate;
  };
}

export interface RefundInput extends CommonEntryInput {
  readonly receivingAccountId: string;
  readonly originalTransactionAmount: Money;
  readonly previouslyRefundedMinor: number;
  readonly allocations: readonly CategoryAllocation[];
  readonly rates: PostingRate;
  readonly originalKind?: "EXPENSE" | "INCOME";
}

export interface RefundRelationAllocation {
  readonly originalSplitId: string;
  readonly amount: Money;
}

export function buildRefundRelations(
  context: LedgerBuildContext,
  original: Transaction,
  refund: Transaction,
  allocations: readonly RefundRelationAllocation[],
  refundPolicy: RefundRelation["refundPolicy"],
  previouslyRefunded: readonly RefundRelation[] = [],
): readonly RefundRelation[] {
  validateContext(context);
  assertTransaction(original);
  assertTransaction(refund);
  if (original.workspaceId !== context.workspaceId || refund.workspaceId !== context.workspaceId) {
    fail("Refund relations must belong to the build workspace");
  }
  if (original.type !== "EXPENSE" || refund.type !== "REFUND") {
    fail("Purchase refunds must link an expense transaction to a refund transaction");
  }
  if (refund.refundedTransactionId !== original.id) {
    fail("Refund transaction must identify its original transaction");
  }
  if (refundPolicy !== "REFUND_DATE" && refundPolicy !== "ORIGINAL_DATE") {
    fail("Refund policy must be REFUND_DATE or ORIGINAL_DATE");
  }
  if (original.splits.length === 0 || allocations.length === 0) {
    fail("Refund relations require original expense splits and at least one allocation");
  }
  const originalSplits = new Map(original.splits.map((split) => [split.id, split]));
  if (originalSplits.size !== original.splits.length) {
    fail("Original transaction split IDs must be unique");
  }
  const newBySplit = new Map<string, bigint>();
  const newByCategory = new Map<string, bigint>();
  for (const allocation of allocations) {
    assertUuid(allocation.originalSplitId, "originalSplitId");
    assertMoney(allocation.amount, "refund allocation");
    if (allocation.amount.amountMinor <= 0 || allocation.amount.currency !== original.amount.currency) {
      fail("Refund allocations must be positive and use the original transaction currency");
    }
    const split = originalSplits.get(allocation.originalSplitId);
    if (split === undefined || split.categoryType !== "EXPENSE") {
      fail("Refund allocation must reference an expense split of the original transaction");
    }
    newBySplit.set(
      split.id,
      (newBySplit.get(split.id) ?? 0n) + BigInt(allocation.amount.amountMinor),
    );
    newByCategory.set(
      split.categoryId,
      (newByCategory.get(split.categoryId) ?? 0n) + BigInt(allocation.amount.amountMinor),
    );
  }
  const priorBySplit = new Map<string, bigint>();
  for (const relation of previouslyRefunded) {
    assertRefundRelation(relation);
    const split = originalSplits.get(relation.originalSplitId);
    if (
      relation.originalTransactionId !== original.id ||
      relation.refundTransactionId === refund.id ||
      split === undefined ||
      relation.amount.currency !== split.amount.currency
    ) {
      fail("Prior refund relation belongs to another original transaction");
    }
    priorBySplit.set(
      relation.originalSplitId,
      (priorBySplit.get(relation.originalSplitId) ?? 0n) + BigInt(relation.amount.amountMinor),
    );
  }
  for (const [splitId, newAmount] of newBySplit) {
    const split = originalSplits.get(splitId)!;
    if (
      BigInt(split.amount.amountMinor) <
      newAmount + (priorBySplit.get(splitId) ?? 0n)
    ) {
      fail("Refund exceeds the remaining refundable amount for an original split");
    }
  }
  const categoryTotals = new Map<string, bigint>();
  for (const split of refund.splits) {
    if (split.categoryType !== "EXPENSE") fail("Purchase refund splits must use expense categories");
    categoryTotals.set(
      split.categoryId,
      (categoryTotals.get(split.categoryId) ?? 0n) + BigInt(split.amount.amountMinor),
    );
  }
  if (
    categoryTotals.size !== newByCategory.size ||
    [...newByCategory].some(([categoryId, amount]) => categoryTotals.get(categoryId) !== amount)
  ) {
    fail("Refund relation allocations must match the refund transaction's expense splits");
  }
  const ids = contextIds(context);
  const dependencies = [...new Set([
    ...original.sync.dependsOnChangeIds,
    original.sync.changeId,
    ...refund.sync.dependsOnChangeIds,
    refund.sync.changeId,
  ])];
  return Object.freeze([...newBySplit].map(([originalSplitId, amountMinor]) => {
    const base = durable(context, ids(), ids());
    const relation: RefundRelation = Object.freeze({
      ...base,
      originalTransactionId: original.id,
      refundTransactionId: refund.id,
      originalSplitId,
      amount: Object.freeze(money(Number(amountMinor), original.amount.currency)),
      refundPolicy,
      sync: Object.freeze({
        ...base.sync,
        dependsOnChangeIds: Object.freeze([...dependencies]),
      }),
    });
    assertRefundRelation(relation);
    return relation;
  }));
}

export interface RepaymentInput extends CommonEntryInput {
  readonly cardLiabilityAccountId: string;
  readonly payingAccountId: string;
  readonly amount: Money;
  readonly rates: PostingRate;
  readonly outstandingMinor: number;
  readonly allowOverpayment: boolean;
}

export interface CardChargeInput extends CommonEntryInput {
  readonly cardLiabilityAccountId: string;
  readonly expenseAllocations: readonly CategoryAllocation[];
  readonly rates: PostingRate;
}

export interface OpeningBalanceInput extends CommonEntryInput {
  readonly accountId: string;
  readonly openingEquityAccountId: string;
  readonly amount: Money;
  readonly rates: PostingRate;
}

export interface ReconciliationAdjustmentInput extends CommonEntryInput {
  readonly targetAccountId: string;
  readonly offsetAccountId: string;
  /** Signed normal-balance change to the target account. */
  readonly amount: Money;
  readonly description: string;
  readonly idempotencyKey: string;
}

export interface ReconciliationAdjustment {
  readonly transaction: Transaction;
  readonly entry: JournalEntry;
}

export interface SimpleExpenseInput extends CommonEntryInput {
  readonly cardLiabilityAccountId: string;
  readonly expenseAccountId: string;
  readonly amount: Money;
  readonly rates: PostingRate;
}

const generatedIds = (): string => crypto.randomUUID();

function contextIds(context: LedgerBuildContext): () => string {
  return context.id ?? generatedIds;
}

function validateContext(context: LedgerBuildContext): void {
  assertUuid(context.workspaceId, "workspaceId");
  assertUuid(context.clientId, "clientId");
  assertFinancialDate(context.financialDate, "financialDate");
  if (new Date(context.postedAt).toISOString() !== context.postedAt || !context.postedAt.endsWith("Z")) {
    fail("postedAt must be a canonical UTC timestamp");
  }
  if (!context.source.trim()) fail("source is required");
}

function durable(context: LedgerBuildContext, id: string, changeId: string): DurableRecord {
  return {
    id,
    workspaceId: context.workspaceId,
    createdAt: context.postedAt,
    updatedAt: context.postedAt,
    schemaVersion: 1,
    source: context.source,
    ...(context.correlationId === undefined ? {} : { correlationId: context.correlationId }),
    sync: {
      revision: 0,
      originClientId: context.clientId,
      updatedByClientId: context.clientId,
      changeId,
      status: "local-only",
      dependsOnChangeIds: [],
    } satisfies SyncMetadata,
  };
}

function money(amountMinor: number, currency: string): Money {
  const result = { amountMinor, currency, scale: currencyScale(currency) };
  assertMoney(result);
  return result;
}

function freezeEntry(value: JournalEntry): JournalEntry {
  Object.freeze(value.sync.dependsOnChangeIds);
  Object.freeze(value.sync);
  for (const posting of value.postings) {
    Object.freeze(posting.originalAmount);
    Object.freeze(posting.accountAmount);
    Object.freeze(posting.reportingAmount);
    if (posting.accountRate !== undefined) Object.freeze(posting.accountRate);
    if (posting.reportingRate !== undefined) Object.freeze(posting.reportingRate);
    Object.freeze(posting);
  }
  Object.freeze(value.postings);
  return Object.freeze(value);
}

function freezeBatch(value: JournalBatch): JournalBatch {
  Object.freeze(value.sync.dependsOnChangeIds);
  Object.freeze(value.sync);
  return Object.freeze(value);
}

function accountMap(accounts: readonly Account[]): ReadonlyMap<string, Account> {
  const map = new Map<string, Account>();
  for (const account of accounts) {
    assertAccount(account);
    if (map.has(account.id)) fail(`Duplicate account ${account.id}`);
    map.set(account.id, account);
  }
  return map;
}

function accountOf(accounts: ReadonlyMap<string, Account>, id: string): Account {
  const account = accounts.get(id);
  if (account === undefined) fail(`Unknown account ${id}`);
  return account;
}

function convertedPosting(
  context: LedgerBuildContext,
  id: string,
  account: Account,
  side: PostingSide,
  originalAmount: Money,
  rates: PostingRate,
  memo: string,
): JournalPosting {
  const reportingAmount =
    originalAmount.currency === context.reportingCurrency
      ? originalAmount
      : rates.toReporting === undefined
        ? fail(`A rate from ${originalAmount.currency} to reporting currency ${context.reportingCurrency} is required`)
        : convertMoneyExact(originalAmount, context.reportingCurrency, rates.toReporting);
  const accountAmount =
    originalAmount.currency === account.currency
      ? originalAmount
      : rates.toAccount === undefined
        ? fail(`A rate from ${originalAmount.currency} to account currency ${account.currency} is required`)
        : convertMoneyExact(originalAmount, account.currency, rates.toAccount);
  assertMoney(accountAmount);
  assertMoney(reportingAmount);
  return {
    ...durable(context, id, id),
    accountId: account.id,
    side,
    originalAmount,
    accountAmount,
    reportingAmount,
    ...(rates.toAccount === undefined ? {} : { accountRate: rates.toAccount }),
    ...(rates.toReporting === undefined ? {} : { reportingRate: rates.toReporting }),
    memo,
  };
}

type PostingKind = JournalEntry["kind"];

function entry(
  context: LedgerBuildContext,
  input: CommonEntryInput,
  kind: PostingKind,
  postings: readonly JournalPosting[],
): JournalEntry {
  validateContext(context);
  const idFactory = contextIds(context);
  const id = idFactory();
  const changeId = idFactory();
  return freezeEntry({
    ...durable(context, id, changeId),
    transactionId: input.transactionId,
    financialDate: context.financialDate,
    postedAt: context.postedAt,
    status: "POSTED",
    reportingCurrency: context.reportingCurrency,
    postings,
    kind,
  });
}

function assertAllocationCompatibility(
  allocations: readonly CategoryAllocation[],
  expectedClassification: "INCOME" | "EXPENSE",
  accounts: ReadonlyMap<string, Account>,
): Money {
  if (allocations.length === 0) fail("At least one category allocation is required");
  const first = allocations[0];
  if (first === undefined) fail("At least one category allocation is required");
  let total = 0n;
  for (const allocation of allocations) {
    assertMoney(allocation.amount);
    if (allocation.amount.amountMinor === 0) fail("Category allocation must be positive");
    if (allocation.amount.currency !== first.amount.currency) fail("Allocations must use one currency");
    const category = accountOf(accounts, allocation.categoryAccountId);
    if (category.classification !== expectedClassification) {
      fail(`All category allocations must be ${expectedClassification}`);
    }
    total += BigInt(allocation.amount.amountMinor);
  }
  return money(Number(total), first.amount.currency);
}

export function buildIncomeEntry(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: IncomeInput,
): JournalEntry {
  validateContext(context);
  const accounts = accountMap(accountsInput);
  const receiving = accountOf(accounts, input.receivingAccountId);
  if (receiving.classification !== "ASSET") fail("Income must be received into an asset account");
  assertMoney(input.amount);
  const ids = contextIds(context);
  let incomePostings: JournalPosting[];
  if (input.allocations === undefined) {
    if (input.incomeAccountId === undefined) fail("Income requires a category account or allocations");
    const income = accountOf(accounts, input.incomeAccountId);
    if (income.classification !== "INCOME") fail("Income category must be an income account");
    incomePostings = [convertedPosting(context, ids(), income, "CREDIT", input.amount, input.rates, input.memo)];
  } else {
    const total = assertAllocationCompatibility(input.allocations, "INCOME", accounts);
    if (total.amountMinor !== input.amount.amountMinor || total.currency !== input.amount.currency) {
      fail("Income allocations must equal the income amount");
    }
    incomePostings = input.allocations.map((allocation) =>
      convertedPosting(
        context,
        ids(),
        accountOf(accounts, allocation.categoryAccountId),
        "CREDIT",
        allocation.amount,
        input.rates,
        allocation.memo ?? input.memo,
      ),
    );
  }
  const result = entry(context, input, "INCOME", [
    convertedPosting(context, ids(), receiving, "DEBIT", input.amount, input.rates, input.memo),
    ...incomePostings,
  ]);
  assertJournalEntry(result, accounts);
  return result;
}

export function buildExpenseEntry(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: ExpenseInput,
): JournalEntry {
  validateContext(context);
  const accounts = accountMap(accountsInput);
  const paying = accountOf(accounts, input.payingAccountId);
  if (paying.classification !== "ASSET" && paying.classification !== "LIABILITY") {
    fail("Expense must be paid from an asset or credit-card liability");
  }
  const total = assertAllocationCompatibility(input.allocations, "EXPENSE", accounts);
  if (input.amount !== undefined) {
    assertMoney(input.amount);
    if (total.amountMinor !== input.amount.amountMinor || total.currency !== input.amount.currency) {
      fail("Expense allocations must equal the expense amount");
    }
  }
  const ids = contextIds(context);
  const postings = input.allocations.map((allocation) =>
    convertedPosting(
      context,
      ids(),
      accountOf(accounts, allocation.categoryAccountId),
      "DEBIT",
      allocation.amount,
      input.rates,
      allocation.memo ?? input.memo,
    ),
  );
  postings.push(convertedPosting(context, ids(), paying, "CREDIT", total, input.rates, input.memo));
  const result = entry(context, input, "EXPENSE", postings);
  assertJournalEntry(result, accounts);
  return result;
}

export function buildCreditCardPurchase(
  context: LedgerBuildContext,
  accounts: readonly Account[],
  input: CardChargeInput,
): JournalEntry {
  const card = accountMap(accounts).get(input.cardLiabilityAccountId);
  if (card?.classification !== "LIABILITY" || card.type !== "CREDIT_CARD") {
    fail("Credit-card purchase requires a credit-card liability");
  }
  const result = buildExpenseEntry(context, accounts, {
    transactionId: input.transactionId,
    memo: input.memo,
    payingAccountId: input.cardLiabilityAccountId,
    allocations: input.expenseAllocations,
    rates: input.rates,
  });
  return freezeEntry({ ...result, kind: "CARD_PURCHASE" });
}

export function buildTransferBatch(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: TransferInput,
): JournalBatch {
  validateContext(context);
  const accounts = accountMap(accountsInput);
  const source = accountOf(accounts, input.sourceAccountId);
  const destination = accountOf(accounts, input.destinationAccountId);
  if (source.id === destination.id) fail("Transfer accounts must differ");
  if (source.classification !== "ASSET" || destination.classification !== "ASSET") {
    fail("Internal transfers may only move between asset accounts");
  }
  assertMoney(input.sourceAmount);
  assertMoney(input.destinationAmount);
  if (input.sourceAmount.currency === input.destinationAmount.currency) {
    if (input.sourceAmount.amountMinor !== input.destinationAmount.amountMinor) {
      fail("Same-currency transfer amounts must be equal");
    }
  } else {
    const computed = convertMoneyExact(input.sourceAmount, input.destinationAmount.currency, input.transferRate);
    if (computed.amountMinor !== input.destinationAmount.amountMinor) {
      fail("Destination amount does not match the explicit cross-currency rate");
    }
  }
  const sourceReportingRate =
    input.sourceAmount.currency === context.reportingCurrency
      ? { value: "1" }
      : input.sourceReportingRate;
  const destinationReportingRate =
    input.destinationAmount.currency === context.reportingCurrency
      ? { value: "1" }
      : input.destinationReportingRate;
  if (sourceReportingRate === undefined || destinationReportingRate === undefined) {
    fail("Cross-currency transfers require rates to the workspace reporting currency");
  }
  const sourceRates = { toReporting: sourceReportingRate };
  const destinationRates = { toReporting: destinationReportingRate };
  const ids = contextIds(context);
  const postings = [
    convertedPosting(context, ids(), source, "CREDIT", input.sourceAmount, sourceRates, input.memo),
    convertedPosting(context, ids(), destination, "DEBIT", input.destinationAmount, destinationRates, input.memo),
  ];
  const sourceReporting = postings[0]?.reportingAmount.amountMinor ?? 0;
  const destinationReporting = postings[1]?.reportingAmount.amountMinor ?? 0;
  const difference = sourceReporting - destinationReporting;
  if (difference > 0) {
    if (input.fxLossAccountId === undefined) fail("An FX loss account is required for this transfer");
    const fxLoss = accountOf(accounts, input.fxLossAccountId);
    if (fxLoss.classification !== "EXPENSE") fail("FX loss must be an expense classification");
    postings.push(
      convertedPosting(
        context,
        ids(),
        fxLoss,
        "DEBIT",
        money(difference, context.reportingCurrency),
        { toReporting: { value: "1" } },
        "Foreign-exchange loss",
      ),
    );
  } else if (difference < 0) {
    if (input.fxGainAccountId === undefined) fail("An FX gain account is required for this transfer");
    const fxGain = accountOf(accounts, input.fxGainAccountId);
    if (fxGain.classification !== "INCOME") fail("FX gain must be an income classification");
    postings.push(
      convertedPosting(
        context,
        ids(),
        fxGain,
        "CREDIT",
        money(-difference, context.reportingCurrency),
        { toReporting: { value: "1" } },
        "Foreign-exchange gain",
      ),
    );
  }
  const transferEntry = entry(context, input, "TRANSFER", postings);
  assertJournalEntry(transferEntry, accounts);
  const entries: JournalEntry[] = [transferEntry];
  if (input.fee !== undefined) {
    const feeEntry = buildExpenseEntry(context, accountsInput, {
      transactionId: input.transactionId,
      memo: `${input.memo} fee`,
      payingAccountId: input.fee.payingAccountId,
      allocations: [{ categoryAccountId: input.fee.expenseAccountId, amount: input.fee.amount }],
      rates: input.fee.rates,
    });
    entries.push(freezeEntry({ ...feeEntry, kind: "TRANSFER_FEE" }));
  }
  const id = ids();
  const batch = freezeBatch({
    ...durable(context, id, ids()),
    transactionId: input.transactionId,
    entries: Object.freeze(entries),
    idempotencyKey: `journal-batch:${input.transactionId}`,
  });
  assertJournalBatch(batch, accounts);
  return batch;
}

export function buildRefundEntry(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: RefundInput,
): JournalEntry {
  const accounts = accountMap(accountsInput);
  const receiving = accountOf(accounts, input.receivingAccountId);
  if (receiving.classification !== "ASSET" && receiving.classification !== "LIABILITY") {
    fail("Refund must restore an asset or reduce a liability");
  }
  const originalKind = input.originalKind ?? "EXPENSE";
  if (originalKind === "INCOME" && receiving.classification !== "ASSET") {
    fail("An income refund must be paid from an asset");
  }
  const categoryClassification = originalKind === "EXPENSE" ? "EXPENSE" : "INCOME";
  const refundTotal = assertAllocationCompatibility(input.allocations, categoryClassification, accounts);
  assertMoney(input.originalTransactionAmount);
  if (
    refundTotal.currency !== input.originalTransactionAmount.currency ||
    !Number.isSafeInteger(input.previouslyRefundedMinor) ||
    input.previouslyRefundedMinor < 0
  ) {
    fail("Refund amounts and prior refunds must be in the original currency");
  }
  if (
    BigInt(input.previouslyRefundedMinor) + BigInt(refundTotal.amountMinor) >
    BigInt(input.originalTransactionAmount.amountMinor)
  ) {
    fail("Refund exceeds the refundable amount");
  }
  const ids = contextIds(context);
  const postings = [
    convertedPosting(
      context,
      ids(),
      receiving,
      originalKind === "EXPENSE" ? "DEBIT" : "CREDIT",
      refundTotal,
      input.rates,
      input.memo,
    ),
    ...input.allocations.map((allocation) =>
      convertedPosting(
        context,
        ids(),
        accountOf(accounts, allocation.categoryAccountId),
        originalKind === "EXPENSE" ? "CREDIT" : "DEBIT",
        allocation.amount,
        input.rates,
        allocation.memo ?? input.memo,
      ),
    ),
  ];
  const result = entry(context, input, "REFUND", postings);
  assertJournalEntry(result, accounts);
  return result;
}

export function buildCreditCardRepayment(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: RepaymentInput,
): JournalEntry {
  const accounts = accountMap(accountsInput);
  const card = accountOf(accounts, input.cardLiabilityAccountId);
  const paying = accountOf(accounts, input.payingAccountId);
  if (card.classification !== "LIABILITY" || card.type !== "CREDIT_CARD") {
    fail("Repayment requires a credit-card liability");
  }
  if (paying.classification !== "ASSET") fail("Repayment must be paid from an asset");
  assertMoney(input.amount);
  if (
    !Number.isSafeInteger(input.outstandingMinor) ||
    input.outstandingMinor < 0 ||
    (!input.allowOverpayment && input.amount.amountMinor > input.outstandingMinor)
  ) {
    fail("Repayment exceeds the supported outstanding balance");
  }
  const ids = contextIds(context);
  const result = entry(context, input, "CARD_REPAYMENT", [
    convertedPosting(context, ids(), card, "DEBIT", input.amount, input.rates, input.memo),
    convertedPosting(context, ids(), paying, "CREDIT", input.amount, input.rates, input.memo),
  ]);
  assertJournalEntry(result, accounts);
  return result;
}

function buildCardExpense(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: SimpleExpenseInput,
  kind: "CARD_INTEREST" | "CARD_FEE",
): JournalEntry {
  const accounts = accountMap(accountsInput);
  const card = accountOf(accounts, input.cardLiabilityAccountId);
  const expense = accountOf(accounts, input.expenseAccountId);
  if (card.classification !== "LIABILITY" || card.type !== "CREDIT_CARD") {
    fail("Card interest or fees require a credit-card liability");
  }
  if (expense.classification !== "EXPENSE") fail("Card interest or fee account must be an expense");
  assertMoney(input.amount);
  const ids = contextIds(context);
  const result = entry(context, input, kind, [
    convertedPosting(context, ids(), expense, "DEBIT", input.amount, input.rates, input.memo),
    convertedPosting(context, ids(), card, "CREDIT", input.amount, input.rates, input.memo),
  ]);
  assertJournalEntry(result, accounts);
  return result;
}

export const buildCreditCardInterest = (
  context: LedgerBuildContext,
  accounts: readonly Account[],
  input: SimpleExpenseInput,
): JournalEntry => buildCardExpense(context, accounts, input, "CARD_INTEREST");

export const buildCreditCardFee = (
  context: LedgerBuildContext,
  accounts: readonly Account[],
  input: SimpleExpenseInput,
): JournalEntry => buildCardExpense(context, accounts, input, "CARD_FEE");

export function buildOpeningBalanceEntry(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: OpeningBalanceInput,
): JournalEntry {
  const accounts = accountMap(accountsInput);
  const account = accountOf(accounts, input.accountId);
  const equity = accountOf(accounts, input.openingEquityAccountId);
  if (equity.classification !== "EQUITY") fail("Opening balance offset must be an equity account");
  if (account.classification !== "ASSET" && account.classification !== "LIABILITY") {
    fail("Opening balances require an asset or liability account");
  }
  assertMoney(input.amount, "opening balance", false);
  if (input.amount.amountMinor === 0) fail("Opening balance must not be zero");
  const amount = { ...input.amount, amountMinor: Math.abs(input.amount.amountMinor) };
  const debitAccount =
    (input.amount.amountMinor > 0) === (account.classification === "ASSET");
  const ids = contextIds(context);
  const result = entry(context, input, "OPENING_BALANCE", [
    convertedPosting(context, ids(), account, debitAccount ? "DEBIT" : "CREDIT", amount, input.rates, input.memo),
    convertedPosting(context, ids(), equity, debitAccount ? "CREDIT" : "DEBIT", amount, input.rates, input.memo),
  ]);
  assertJournalEntry(result, accounts);
  return result;
}

export function buildReconciliationAdjustment(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  input: ReconciliationAdjustmentInput,
): ReconciliationAdjustment {
  const accounts = accountMap(accountsInput);
  const target = accountOf(accounts, input.targetAccountId);
  const offset = accountOf(accounts, input.offsetAccountId);
  assertMoney(input.amount, "adjustment amount", false);
  if (input.amount.amountMinor === 0) fail("Reconciliation adjustment must not be zero");
  if (target.id === offset.id) fail("Reconciliation adjustment requires a separate offset account");
  if (
    target.workspaceId !== context.workspaceId ||
    offset.workspaceId !== context.workspaceId
  ) {
    fail("Reconciliation adjustment accounts must belong to the build workspace");
  }
  if (
    target.currency !== input.amount.currency ||
    offset.currency !== input.amount.currency ||
    context.reportingCurrency !== input.amount.currency
  ) {
    fail("Reconciliation adjustment accounts and reporting currency must match the amount currency");
  }
  if (!input.description.trim() || !input.idempotencyKey.trim()) {
    fail("Reconciliation adjustment description and idempotency key are required");
  }

  const positiveAmount: Money = {
    ...input.amount,
    amountMinor: Math.abs(input.amount.amountMinor),
  };
  const targetNormalSide: PostingSide =
    target.classification === "ASSET" || target.classification === "EXPENSE"
      ? "DEBIT"
      : "CREDIT";
  const targetSide =
    input.amount.amountMinor > 0
      ? targetNormalSide
      : targetNormalSide === "DEBIT" ? "CREDIT" : "DEBIT";
  const ids = contextIds(context);
  const adjustmentEntry = entry(context, input, "ADJUSTMENT", [
    convertedPosting(context, ids(), target, targetSide, positiveAmount, {}, input.memo),
    convertedPosting(
      context,
      ids(),
      offset,
      targetSide === "DEBIT" ? "CREDIT" : "DEBIT",
      positiveAmount,
      {},
      input.memo,
    ),
  ]);
  assertJournalEntry(adjustmentEntry, accounts);

  const transaction: Transaction = {
    ...durable(context, input.transactionId, ids()),
    type: "ADJUSTMENT",
    financialDate: context.financialDate,
    description: input.description,
    amount: positiveAmount,
    accountId: target.id,
    splits: [],
    journalEntryIds: [adjustmentEntry.id],
    idempotencyKey: input.idempotencyKey,
  };
  assertTransaction(transaction);
  return { transaction, entry: adjustmentEntry };
}

export function buildReversalEntry(
  context: LedgerBuildContext,
  accountsInput: readonly Account[],
  original: JournalEntry,
): JournalEntry {
  const accounts = accountMap(accountsInput);
  assertJournalEntry(original, accounts);
  if (original.workspaceId !== context.workspaceId) fail("Cannot reverse an entry from another workspace");
  if (original.reversesJournalEntryId !== undefined) fail("Reversals cannot themselves be reversed by this helper");
  const ids = contextIds(context);
  const result: JournalEntry = freezeEntry({
    ...entry(
      context,
      { transactionId: original.transactionId, memo: `Reverse ${original.id}` },
      "REVERSAL",
      original.postings.map((posting) => ({
        ...posting,
        id: ids(),
        side: posting.side === "DEBIT" ? "CREDIT" : "DEBIT",
        memo: `Reversal of ${posting.id}`,
      })),
    ),
    reversesJournalEntryId: original.id,
  });
  assertJournalEntry(result, accounts);
  return result;
}

export function buildCorrectionBatch(
  context: LedgerBuildContext,
  accounts: readonly Account[],
  original: JournalEntry,
  replacement: JournalEntry,
): JournalBatch {
  const dependencyIds = [
    ...new Set([
      ...original.sync.dependsOnChangeIds,
      original.sync.changeId,
    ]),
  ];
  const reversalEntry = buildReversalEntry(context, accounts, original);
  const reversal = freezeEntry({
    ...reversalEntry,
    sync: { ...reversalEntry.sync, dependsOnChangeIds: dependencyIds },
  });
  const corrected = freezeEntry({
    ...replacement,
    kind: "CORRECTION",
    correctsJournalEntryId: original.id,
    sync: { ...replacement.sync, dependsOnChangeIds: dependencyIds },
  });
  const ids = contextIds(context);
  const base = durable(context, ids(), ids());
  const batch = freezeBatch({
    ...base,
    sync: { ...base.sync, dependsOnChangeIds: dependencyIds },
    transactionId: original.transactionId,
    entries: Object.freeze([reversal, corrected]),
    idempotencyKey: `correction:${original.id}:${replacement.id}`,
  });
  assertJournalBatch(batch, accountMap(accounts));
  return batch;
}
