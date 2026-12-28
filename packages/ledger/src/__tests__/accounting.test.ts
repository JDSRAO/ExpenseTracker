import { describe, expect, it } from "vitest";
import type {
  Account,
  Budget,
  CreditCard,
  DebtGoal,
  DurableRecord,
  Money,
  SavingsGoal,
  Transaction,
} from "@expense/domain";
import { convertMoneyExact, parseExactExchangeRate, ValidationError } from "@expense/validation";
import {
  buildCorrectionBatch,
  buildCreditCardFee,
  buildCreditCardInterest,
  buildCreditCardPurchase,
  buildCreditCardRepayment,
  buildExpenseEntry,
  buildIncomeEntry,
  buildOpeningBalanceEntry,
  buildRefundEntry,
  buildRefundRelations,
  buildReversalEntry,
  buildTransferBatch,
  activeOpeningBalanceEntries,
  assertJournalBatch,
  assertJournalBatchIsNew,
  calculateAccountBalance,
  calculateBudget,
  calculateCashFlow,
  calculateDebtGoalProgress,
  calculateCreditCardMinimumPayment,
  calculateCreditCardPaymentProgress,
  calculateNetWorth,
  resolveBudgetPeriod,
  resolveCreditCardStatementWindow,
  sumLiabilityPostingTotals,
  calculateSavingsAllocationCoverage,
  validateJournalEntry,
  validateSavingsAllocationIncrease,
  type LedgerBuildContext,
} from "../index.js";

const timestamp = "2026-01-15T12:00:00.000Z";
const date = "2026-01-15";
const one = { value: "1" } as const;
let sequence = 0;

function uuid(): string {
  sequence += 1;
  return `00000000-0000-4000-8000-${sequence.toString(16).padStart(12, "0")}`;
}

function record(id = uuid()): DurableRecord {
  const workspaceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const clientId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  return {
    id,
    workspaceId,
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 1,
    source: "test",
    sync: {
      revision: 0,
      originClientId: clientId,
      updatedByClientId: clientId,
      changeId: uuid(),
      status: "local-only",
      dependsOnChangeIds: [],
    },
  };
}

function account(
  name: string,
  type: Account["type"],
  classification: Account["classification"],
  currency = "USD",
): Account {
  return {
    ...record(),
    name,
    type,
    classification,
    currency,
    scale: currency === "JPY" ? 0 : currency === "KWD" ? 3 : 2,
    active: true,
  };
}

const cash = account("Cash", "CASH", "ASSET");
const bank = account("Bank", "CURRENT", "ASSET");
const card = account("Card", "CREDIT_CARD", "LIABILITY");
const salary = account("Salary", "INCOME", "INCOME");
const bonus = account("Bonus", "INCOME", "INCOME");
const food = account("Food", "EXPENSE", "EXPENSE");
const fees = account("Fees", "EXPENSE", "EXPENSE");
const interest = account("Interest", "EXPENSE", "EXPENSE");
const equity = account("Opening equity", "EQUITY", "EQUITY");
const fxLoss = account("FX loss", "EXPENSE", "EXPENSE");
const fxGain = account("FX gain", "INCOME", "INCOME");
const euroBank = account("Euro bank", "CURRENT", "ASSET", "EUR");
const accounts = [
  cash, bank, card, salary, bonus, food, fees, interest, equity, fxLoss, fxGain, euroBank,
];

function context(seed = 1000): LedgerBuildContext {
  let current = seed;
  return {
    workspaceId: cash.workspaceId,
    reportingCurrency: "USD",
    financialDate: date,
    postedAt: timestamp,
    clientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    source: "test",
    id: () => `00000000-0000-4000-8000-${(++current).toString(16).padStart(12, "0")}`,
  };
}

function usd(amountMinor: number): Money {
  return { amountMinor, currency: "USD", scale: 2 };
}

function common(transactionId: string) {
  return { transactionId, memo: "Test transaction" };
}

describe("double-entry journal", () => {
  it("uses exact decimal and rational exchange representations without floats", () => {
    expect(convertMoneyExact(usd(10000), "EUR", { value: "0.9" })).toEqual({
      amountMinor: 9000,
      currency: "EUR",
      scale: 2,
    });
    expect(() => convertMoneyExact(usd(1), "JPY", { value: "1.5" })).toThrow(/fractional minor units/);
  });

  it("posts balanced income to an asset and income account", () => {
    const entry = buildIncomeEntry(context(), accounts, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      incomeAccountId: salary.id,
      amount: usd(12500),
      rates: { toReporting: one },
    });
    expect(validateJournalEntry(entry, new Map(accounts.map((item) => [item.id, item]))).valid).toBe(true);
    expect(entry.postings.map((posting) => [posting.side, posting.reportingAmount.amountMinor])).toEqual([
      ["DEBIT", 12500],
      ["CREDIT", 12500],
    ]);
    expect(Object.isFrozen(entry)).toBe(true);
    expect(Object.isFrozen(entry.postings)).toBe(true);
  });

  it("supports split income without mixing category types", () => {
    const entry = buildIncomeEntry(context(), accounts, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      amount: usd(1000),
      allocations: [
        { categoryAccountId: salary.id, amount: usd(900) },
        { categoryAccountId: bonus.id, amount: usd(100) },
      ],
      rates: { toReporting: one },
    });
    expect(entry.postings.filter((posting) => posting.side === "CREDIT")).toHaveLength(2);
  });

  it("rejects an unbalanced or partial journal", () => {
    const entry = buildIncomeEntry(context(), accounts, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      incomeAccountId: salary.id,
      amount: usd(100),
      rates: { toReporting: one },
    });
    const corrupt = {
      ...entry,
      postings: entry.postings.map((posting, index) =>
        index === 0 ? { ...posting, reportingAmount: usd(99) } : posting
      ),
    };
    const result = validateJournalEntry(corrupt, new Map(accounts.map((item) => [item.id, item])));
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain("UNBALANCED");
  });

  it("splits exactly and rejects negative, zero, or mixed category allocations", () => {
    const split = buildExpenseEntry(context(), accounts, {
      ...common(uuid()),
      payingAccountId: cash.id,
      allocations: [
        { categoryAccountId: food.id, amount: usd(600) },
        { categoryAccountId: fees.id, amount: usd(400) },
      ],
      rates: { toReporting: one },
    });
    expect(split.postings.filter((posting) => posting.side === "DEBIT")).toHaveLength(2);
    expect(() =>
      buildExpenseEntry(context(5000), accounts, {
        ...common(uuid()),
        payingAccountId: cash.id,
        allocations: [{ categoryAccountId: salary.id, amount: usd(100) }],
        rates: { toReporting: one },
      }),
    ).toThrow(/EXPENSE/);
    expect(() =>
      buildExpenseEntry(context(6000), accounts, {
        ...common(uuid()),
        payingAccountId: cash.id,
        allocations: [{ categoryAccountId: food.id, amount: usd(0) }],
        rates: { toReporting: one },
      }),
    ).toThrow(ValidationError);
    expect(() =>
      buildExpenseEntry(context(6500), accounts, {
        ...common(uuid()),
        payingAccountId: cash.id,
        amount: usd(1000),
        allocations: [
          { categoryAccountId: food.id, amount: usd(600) },
          { categoryAccountId: fees.id, amount: usd(300) },
        ],
        rates: { toReporting: one },
      }),
    ).toThrow(/Expense allocations must equal the expense amount/);
  });
});

describe("savings and debt goal contracts", () => {
  it("bounds shared savings increases while preserving allocations during later shortfalls", () => {
    const first: SavingsGoal = {
      ...record(),
      name: "Emergency",
      accountId: bank.id,
      targetAmount: usd(100000),
      allocation: usd(6000),
    };
    const second: SavingsGoal = {
      ...record(),
      name: "Trip",
      accountId: bank.id,
      targetAmount: usd(50000),
      allocation: usd(3000),
    };

    expect(() => validateSavingsAllocationIncrease(10000, 9000, 10000)).not.toThrow();
    expect(() => validateSavingsAllocationIncrease(9000, 9000, 10001)).toThrow(/exceeds/);
    expect(() => validateSavingsAllocationIncrease(7000, 9000, 8000)).not.toThrow();

    expect(calculateSavingsAllocationCoverage(bank, [first, second], 10000)).toMatchObject({
      allocatedMinor: 9000,
      shortfallMinor: 0,
      availableForIncreaseMinor: 1000,
    });
    expect(calculateSavingsAllocationCoverage(bank, [first, second], 7000)).toMatchObject({
      allocatedMinor: 9000,
      shortfallMinor: 2000,
      availableForIncreaseMinor: 0,
    });
  });

  it("releases archived savings allocations without creating ledger activity", () => {
    const active: SavingsGoal = { ...record(), name: "Active", accountId: bank.id, targetAmount: usd(10000), allocation: usd(4000) };
    const archived: SavingsGoal = {
      ...active,
      id: uuid(),
      name: "Archived",
      allocation: usd(3000),
      archivedAt: timestamp,
    };
    expect(calculateSavingsAllocationCoverage(bank, [active, archived], 5000).allocatedMinor).toBe(4000);
  });

  it("derives debt progress across repayments, charges, interest, fees, and credit balances", () => {
    const goal: DebtGoal = {
      ...record(),
      name: "Card payoff",
      accountId: card.id,
      startingBalance: usd(10000),
      targetBalance: usd(0),
    };
    expect(calculateDebtGoalProgress(goal, card, 7000)).toMatchObject({
      netLiabilityChangeMinor: -3000,
      paydownMinor: 3000,
      remainingMinor: 7000,
      targetReached: false,
      balanceState: "DEBT",
    });
    expect(calculateDebtGoalProgress(goal, card, 12000)).toMatchObject({
      netLiabilityChangeMinor: 2000,
      paydownMinor: -2000,
      remainingMinor: 12000,
      targetReached: false,
      balanceState: "DEBT",
    });
    expect(calculateDebtGoalProgress(goal, card, 0)).toMatchObject({
      netLiabilityChangeMinor: -10000,
      paydownMinor: 10000,
      remainingMinor: 0,
      targetReached: true,
      balanceState: "ZERO",
    });
    expect(calculateDebtGoalProgress(goal, card, -500)).toMatchObject({
      netLiabilityChangeMinor: -10500,
      paydownMinor: 10500,
      remainingMinor: 0,
      targetReached: true,
      balanceState: "CREDIT",
    });
  });

  it("supports a non-zero target and rejects mismatched debt account state", () => {
    const goal: DebtGoal = {
      ...record(),
      name: "Card target",
      accountId: card.id,
      startingBalance: usd(10000),
      targetBalance: usd(2000),
    };
    expect(calculateDebtGoalProgress(goal, card, 2000).targetReached).toBe(true);
    expect(calculateDebtGoalProgress(goal, card, 1500).remainingMinor).toBe(0);
    expect(() => calculateDebtGoalProgress(goal, bank, 2000)).toThrow(/liability/);
  });
});

describe("account movements", () => {
  it("parses exact transfer rates without JavaScript floats", () => {
    expect(parseExactExchangeRate("0.9")).toEqual({ value: "0.9" });
    expect(parseExactExchangeRate("9/10")).toEqual({ numerator: "9", denominator: "10" });
    expect(() => parseExactExchangeRate("0.9000000000000001")).not.toThrow();
    expect(() => parseExactExchangeRate("NaN")).toThrow(ValidationError);
  });

  it("treats transfers and card repayments as balance movements, never expenses", () => {
    const transfer = buildTransferBatch(context(), accounts, {
      ...common(uuid()),
      sourceAccountId: bank.id,
      destinationAccountId: cash.id,
      sourceAmount: usd(2000),
      destinationAmount: usd(2000),
      transferRate: one,
    });
    const repayment = buildCreditCardRepayment(context(3000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      payingAccountId: bank.id,
      amount: usd(750),
      rates: { toReporting: one },
      outstandingMinor: 1000,
      allowOverpayment: false,
    });
    const flow = calculateCashFlow(cash.workspaceId, "USD", accounts, [...transfer.entries, repayment]);
    expect(flow.incomeMinor).toBe(0);
    expect(flow.expenseMinor).toBe(0);
    expect(flow.netCashFlowMinor).toBe(0);
  });

  it("posts a transfer fee as a separate expense in the same atomic batch", () => {
    const batch = buildTransferBatch(context(), accounts, {
      ...common(uuid()),
      sourceAccountId: bank.id,
      destinationAccountId: cash.id,
      sourceAmount: usd(2000),
      destinationAmount: usd(2000),
      transferRate: one,
      fee: {
        payingAccountId: bank.id,
        expenseAccountId: fees.id,
        amount: usd(25),
        rates: { toReporting: one },
      },
    });
    expect(batch.entries.map((entry) => entry.kind)).toEqual(["TRANSFER", "TRANSFER_FEE"]);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, batch.entries).expenseMinor).toBe(25);
    expect(() =>
      assertJournalBatch(
        { ...batch, entries: [batch.entries[0]!, batch.entries[0]!] },
        new Map(accounts.map((item) => [item.id, item])),
      ),
    ).toThrow(/duplicate entry ID/);
    expect(() => assertJournalBatchIsNew(batch, [batch])).toThrow(/already posted/);
  });

  it("preserves both cross-currency sides and posts FX differences explicitly", () => {
    const eurAmount = { amountMinor: 9000, currency: "EUR", scale: 2 };
    const batch = buildTransferBatch(context(), accounts, {
      ...common(uuid()),
      sourceAccountId: bank.id,
      destinationAccountId: euroBank.id,
      sourceAmount: usd(10000),
      destinationAmount: eurAmount,
      transferRate: { value: "0.9" },
      destinationReportingRate: { numerator: "10", denominator: "9" },
      fxLossAccountId: fxLoss.id,
      fxGainAccountId: fxGain.id,
    });
    const [credit, debit] = batch.entries[0]!.postings;
    expect(credit?.originalAmount).toEqual(usd(10000));
    expect(debit?.originalAmount).toEqual(eurAmount);
    expect(batch.entries[0]!.postings.reduce((sum, posting) =>
      sum + (posting.side === "DEBIT" ? posting.reportingAmount.amountMinor : -posting.reportingAmount.amountMinor), 0,
    )).toBe(0);

    expect(() =>
      buildTransferBatch(context(4000), accounts, {
        ...common(uuid()),
        sourceAccountId: bank.id,
        destinationAccountId: euroBank.id,
        sourceAmount: usd(10000),
        destinationAmount: eurAmount,
        transferRate: { value: "0.91" },
      }),
    ).toThrow(/rate/);
  });

  it("requires an explicit documented FX posting when reporting values differ", () => {
    const batch = buildTransferBatch(context(), accounts, {
      ...common(uuid()),
      sourceAccountId: bank.id,
      destinationAccountId: euroBank.id,
      sourceAmount: usd(10000),
      destinationAmount: { amountMinor: 9000, currency: "EUR", scale: 2 },
      transferRate: { value: "0.9" },
      destinationReportingRate: { value: "1" },
      fxLossAccountId: fxLoss.id,
    });
    expect(batch.entries[0]!.postings).toHaveLength(3);
    expect(batch.entries[0]!.postings[2]?.accountId).toBe(fxLoss.id);
  });

  it("creates card purchases, payments, interest and fees with correct normal balances", () => {
    const purchase = buildCreditCardPurchase(context(), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAllocations: [{ categoryAccountId: food.id, amount: usd(1000) }],
      rates: { toReporting: one },
      memo: "Purchase",
    });
    const payment = buildCreditCardRepayment(context(3000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      payingAccountId: bank.id,
      amount: usd(400),
      rates: { toReporting: one },
      outstandingMinor: 1000,
      allowOverpayment: false,
    });
    const cardInterest = buildCreditCardInterest(context(5000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAccountId: interest.id,
      amount: usd(75),
      rates: { toReporting: one },
    });
    const lateFee = buildCreditCardFee(context(7000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAccountId: fees.id,
      amount: usd(25),
      rates: { toReporting: one },
    });
    expect(calculateAccountBalance(card, [purchase, payment, cardInterest, lateFee], date).amountMinor).toBe(700);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, [purchase, payment, cardInterest, lateFee]).expenseMinor).toBe(1100);
    expect(() =>
      buildCreditCardRepayment(context(9000), accounts, {
        ...common(uuid()),
        cardLiabilityAccountId: card.id,
        payingAccountId: bank.id,
        amount: usd(701),
        rates: { toReporting: one },
        outstandingMinor: 700,
        allowOverpayment: false,
      }),
    ).toThrow(/outstanding balance/);
  });

  it("resolves month-end statement windows and minimum-payment lateness deterministically", () => {
    const statementCard: CreditCard = {
      ...record(),
      name: "Month-end card",
      linkedLiabilityAccountId: card.id,
      currency: "USD",
      creditLimit: usd(500000),
      billingCycleStartDay: 31,
      statementGenerationDay: 31,
      paymentDueDay: 31,
      minimumPayment: { basisPoints: 250 },
    };
    const window = resolveCreditCardStatementWindow(
      statementCard,
      "2026-02-28",
      "2026-01-31",
    );
    expect(window).toEqual({
      cycleStartDate: "2026-02-01",
      cycleEndDate: "2026-02-28",
      dueDate: "2026-03-31",
    });

    const minimum = calculateCreditCardMinimumPayment(
      statementCard,
      { amountMinor: 12345, currency: "USD", scale: 2 },
    );
    expect(minimum.amountMinor).toBe(309);

    const onTime = calculateCreditCardPaymentProgress(
      minimum,
      309,
      window.dueDate,
      "2026-03-31",
    );
    expect(onTime).toMatchObject({ shortfallMinor: 0, isLate: false });

    const late = calculateCreditCardPaymentProgress(
      minimum,
      100,
      window.dueDate,
      "2026-04-01",
    );
    expect(late).toMatchObject({ shortfallMinor: 209, isLate: true });
  });

  it("reconciles statement liability movement from debit and credit posting totals", () => {
    const purchase = buildCreditCardPurchase(context(), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAllocations: [{ categoryAccountId: food.id, amount: usd(1000) }],
      rates: { toReporting: one },
      memo: "Purchase",
    });
    const payment = buildCreditCardRepayment(context(3000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      payingAccountId: bank.id,
      amount: usd(400),
      rates: { toReporting: one },
      outstandingMinor: 1000,
      allowOverpayment: false,
    });
    const cardInterest = buildCreditCardInterest(context(5000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAccountId: interest.id,
      amount: usd(75),
      rates: { toReporting: one },
    });
    const lateFee = buildCreditCardFee(context(7000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAccountId: fees.id,
      amount: usd(25),
      rates: { toReporting: one },
    });
    const totals = sumLiabilityPostingTotals(card, [purchase, payment, cardInterest, lateFee]);
    expect(totals).toEqual({
      debitMinor: 400,
      creditMinor: 1100,
      netMinor: 700,
    });
    expect(calculateCreditCardMinimumPayment(
      {
        ...record(),
        name: "Overpaid card",
        linkedLiabilityAccountId: card.id,
        currency: "USD",
        creditLimit: usd(1000),
        billingCycleStartDay: 1,
        statementGenerationDay: 1,
        paymentDueDay: 10,
        minimumPayment: { basisPoints: 500 },
      },
      { amountMinor: -10, currency: "USD", scale: 2 },
    ).amountMinor).toBe(0);
  });
});

describe("refunds, opening balances, corrections and reports", () => {
  it("allocates cumulative refunds to original splits and rejects split-level over-refunds", () => {
    const original: Transaction = {
      ...record(),
      id: uuid(),
      type: "EXPENSE",
      financialDate: date,
      description: "Split purchase",
      amount: usd(1000),
      accountId: cash.id,
      splits: [
        { ...record(), categoryId: food.id, categoryType: "EXPENSE", amount: usd(600) },
        { ...record(), categoryId: fees.id, categoryType: "EXPENSE", amount: usd(400) },
      ],
      journalEntryIds: [],
      idempotencyKey: "split-purchase",
    };
    const firstRefund: Transaction = {
      ...record(),
      id: uuid(),
      type: "REFUND",
      financialDate: date,
      description: "Partial refund",
      amount: usd(200),
      accountId: cash.id,
      refundedTransactionId: original.id,
      splits: [{ ...record(), categoryId: food.id, categoryType: "EXPENSE", amount: usd(200) }],
      journalEntryIds: [],
      idempotencyKey: "first-refund",
    };
    const firstRelations = buildRefundRelations(
      context(14000),
      original,
      firstRefund,
      [{ originalSplitId: original.splits[0]!.id, amount: usd(200) }],
      "ORIGINAL_DATE",
    );
    expect(firstRelations).toHaveLength(1);
    expect(firstRelations[0]).toMatchObject({
      originalTransactionId: original.id,
      refundTransactionId: firstRefund.id,
      originalSplitId: original.splits[0]!.id,
      amount: usd(200),
      refundPolicy: "ORIGINAL_DATE",
    });
    expect(firstRelations[0]?.sync.dependsOnChangeIds).toContain(original.sync.changeId);

    const secondRefund: Transaction = {
      ...firstRefund,
      ...record(),
      id: uuid(),
      amount: usd(450),
      splits: [{ ...record(), categoryId: food.id, categoryType: "EXPENSE", amount: usd(450) }],
      idempotencyKey: "second-refund",
    };
    expect(() => buildRefundRelations(
      context(15000),
      original,
      secondRefund,
      [{ originalSplitId: original.splits[0]!.id, amount: usd(450) }],
      "REFUND_DATE",
      firstRelations,
    )).toThrow(/remaining refundable amount/);
  });

  it("refunds reverse expense effects, never inflate income, and cap partial refunds", () => {
    const purchase = buildExpenseEntry(context(), accounts, {
      ...common(uuid()),
      payingAccountId: cash.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(1000) }],
      rates: { toReporting: one },
    });
    const refund = buildRefundEntry(context(3000), accounts, {
      ...common(uuid()),
      receivingAccountId: cash.id,
      originalTransactionAmount: usd(1000),
      previouslyRefundedMinor: 300,
      allocations: [{ categoryAccountId: food.id, amount: usd(200) }],
      rates: { toReporting: one },
    });
    const flow = calculateCashFlow(cash.workspaceId, "USD", accounts, [purchase, refund]);
    expect(flow.incomeMinor).toBe(0);
    expect(flow.expenseMinor).toBe(800);
    expect(() =>
      buildRefundEntry(context(5000), accounts, {
        ...common(uuid()),
        receivingAccountId: cash.id,
        originalTransactionAmount: usd(1000),
        previouslyRefundedMinor: 900,
        allocations: [{ categoryAccountId: food.id, amount: usd(200) }],
        rates: { toReporting: one },
      }),
    ).toThrow(/exceeds/);
  });

  it("reverses income refunds and supports card refunds after repayment", () => {
    const incomeRefund = buildRefundEntry(context(), accounts, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      originalTransactionAmount: usd(2000),
      previouslyRefundedMinor: 0,
      allocations: [{ categoryAccountId: salary.id, amount: usd(300) }],
      rates: { toReporting: one },
      originalKind: "INCOME",
    });
    const purchase = buildCreditCardPurchase(context(3000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      expenseAllocations: [{ categoryAccountId: food.id, amount: usd(1000) }],
      rates: { toReporting: one },
    });
    const repayment = buildCreditCardRepayment(context(5000), accounts, {
      ...common(uuid()),
      cardLiabilityAccountId: card.id,
      payingAccountId: bank.id,
      amount: usd(1000),
      rates: { toReporting: one },
      outstandingMinor: 1000,
      allowOverpayment: false,
    });
    const cardRefund = buildRefundEntry(context(7000), accounts, {
      ...common(uuid()),
      receivingAccountId: card.id,
      originalTransactionAmount: usd(1000),
      previouslyRefundedMinor: 0,
      allocations: [{ categoryAccountId: food.id, amount: usd(400) }],
      rates: { toReporting: one },
    });
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, [incomeRefund]).incomeMinor).toBe(-300);
    expect(calculateAccountBalance(card, [purchase, repayment, cardRefund], date).amountMinor).toBe(-400);
  });

  it("opening balance affects account and equity only, not income or expense", () => {
    const opening = buildOpeningBalanceEntry(context(), accounts, {
      ...common(uuid()),
      accountId: bank.id,
      openingEquityAccountId: equity.id,
      amount: usd(50000),
      rates: { toReporting: one },
    });
    expect(calculateAccountBalance(bank, [opening], date).amountMinor).toBe(50000);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, [opening])).toMatchObject({
      incomeMinor: 0,
      expenseMinor: 0,
    });
  });

  it("posts signed normal balances for assets and liabilities without income or expense", () => {
    const cases = [
      { target: bank, amountMinor: 500, expected: 500 },
      { target: card, amountMinor: 500, expected: 500 },
      { target: bank, amountMinor: -500, expected: -500 },
      { target: card, amountMinor: -500, expected: -500 },
    ] as const;

    for (const [index, item] of cases.entries()) {
      const opening = buildOpeningBalanceEntry(context(10000 + index * 100), accounts, {
        ...common(uuid()),
        accountId: item.target.id,
        openingEquityAccountId: equity.id,
        amount: usd(item.amountMinor),
        rates: { toReporting: one },
      });
      expect(calculateAccountBalance(item.target, [opening], date).amountMinor).toBe(item.expected);
      expect(calculateAccountBalance(equity, [opening], date).amountMinor).toBe(
        item.target.classification === "ASSET"
          ? item.expected
          : -item.expected,
      );
      expect(calculateCashFlow(cash.workspaceId, "USD", accounts, [opening])).toMatchObject({
        incomeMinor: 0,
        expenseMinor: 0,
      });
      expect(opening.postings.every((posting) => posting.accountAmount.amountMinor > 0)).toBe(true);
    }
  });

  it("corrects an opening balance only through a linked reversal and replacement", () => {
    const original = buildOpeningBalanceEntry(context(), accounts, {
      ...common(uuid()),
      accountId: bank.id,
      openingEquityAccountId: equity.id,
      amount: usd(500),
      rates: { toReporting: one },
    });
    const replacement = buildOpeningBalanceEntry(context(3000), accounts, {
      transactionId: original.transactionId,
      memo: "Corrected opening balance",
      accountId: bank.id,
      openingEquityAccountId: equity.id,
      amount: usd(-450),
      rates: { toReporting: one },
    });
    const batch = buildCorrectionBatch(context(5000), accounts, original, replacement);
    const entries = [original, ...batch.entries];

    expect(batch.entries.map((entry) => entry.kind)).toEqual(["REVERSAL", "CORRECTION"]);
    expect(batch.entries[0]?.reversesJournalEntryId).toBe(original.id);
    expect(batch.entries[1]?.correctsJournalEntryId).toBe(original.id);
    expect(batch.sync.dependsOnChangeIds).toEqual([original.sync.changeId]);
    expect(batch.entries.every((entry) =>
      entry.sync.dependsOnChangeIds.includes(original.sync.changeId),
    )).toBe(true);
    expect(calculateAccountBalance(bank, entries, date).amountMinor).toBe(-450);
    expect(calculateAccountBalance(equity, entries, date).amountMinor).toBe(-450);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, entries)).toMatchObject({
      incomeMinor: 0,
      expenseMinor: 0,
    });
    expect(original.postings[0]?.side).toBe("DEBIT");
  });

  it("does not mistake unrelated transaction corrections for opening balances", () => {
    const opening = buildOpeningBalanceEntry(context(), accounts, {
      ...common(uuid()),
      accountId: bank.id,
      openingEquityAccountId: equity.id,
      amount: usd(500),
      rates: { toReporting: one },
    });
    const openingReplacement = buildOpeningBalanceEntry(context(3000), accounts, {
      transactionId: opening.transactionId,
      memo: "Corrected opening balance",
      accountId: bank.id,
      openingEquityAccountId: equity.id,
      amount: usd(450),
      rates: { toReporting: one },
    });
    const openingCorrection = buildCorrectionBatch(
      context(5000),
      accounts,
      opening,
      openingReplacement,
    );
    const expense = buildExpenseEntry(context(7000), accounts, {
      ...common(uuid()),
      payingAccountId: bank.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(200) }],
      rates: { toReporting: one },
    });
    const expenseReplacement = buildExpenseEntry(context(9000), accounts, {
      transactionId: expense.transactionId,
      memo: "Corrected expense",
      payingAccountId: bank.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(150) }],
      rates: { toReporting: one },
    });
    const expenseCorrection = buildCorrectionBatch(
      context(11000),
      accounts,
      expense,
      expenseReplacement,
    );
    const entries = [
      opening,
      ...openingCorrection.entries,
      expense,
      ...expenseCorrection.entries,
    ];

    expect(activeOpeningBalanceEntries(entries, bank.id)).toEqual([
      openingCorrection.entries[1],
    ]);
  });

  it("keeps expense corrections auditable through a reversal and replacement", () => {
    const original = buildExpenseEntry(context(), accounts, {
      ...common(uuid()),
      payingAccountId: cash.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(500) }],
      rates: { toReporting: one },
    });
    const replacement = buildExpenseEntry(context(3000), accounts, {
      transactionId: original.transactionId,
      memo: "Corrected amount",
      payingAccountId: cash.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(450) }],
      rates: { toReporting: one },
    });
    const batch = buildCorrectionBatch(context(5000), accounts, original, replacement);
    expect(batch.entries.map((entry) => entry.kind)).toEqual(["REVERSAL", "CORRECTION"]);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, [original, ...batch.entries]).expenseMinor).toBe(450);
    expect(buildReversalEntry(context(7000), accounts, original).reversesJournalEntryId).toBe(original.id);
  });

  it("derives balances, net worth and budgets from the same ledger facts", () => {
    const expense = buildExpenseEntry(context(), accounts, {
      ...common(uuid()),
      payingAccountId: bank.id,
      allocations: [{ categoryAccountId: food.id, amount: usd(600) }],
      rates: { toReporting: one },
    });
    const refund = buildRefundEntry(context(3000), accounts, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      originalTransactionAmount: usd(600),
      previouslyRefundedMinor: 0,
      allocations: [{ categoryAccountId: food.id, amount: usd(100) }],
      rates: { toReporting: one },
    });
    const budget: Budget = {
      ...record(),
      name: "Food",
      categoryId: food.id,
      amount: usd(1000),
      periodType: "MONTHLY",
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: false,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy: "REFUND_DATE",
    };
    const entries = [expense, refund];
    expect(calculateBudget(budget, accounts, entries).actualMinor).toBe(500);
    expect(
      calculateBudget({ ...budget, rollover: true }, accounts, entries, { openingRolloverMinor: 200 }),
    ).toMatchObject({ allocatedMinor: 1200, remainingMinor: 700, rolloverMinor: 200 });
    expect(calculateAccountBalance(bank, entries, date).amountMinor).toBe(-500);
    expect(calculateNetWorth(cash.workspaceId, "USD", accounts, entries, date).netWorthMinor).toBe(-500);
    expect(calculateCashFlow(cash.workspaceId, "USD", accounts, entries).netCashFlowMinor).toBe(-500);
    expect(resolveBudgetPeriod(budget, "2026-01-15")).toEqual({
      start: "2026-01-01",
      end: "2026-01-31",
    });
  });

  it("budgets a parent across its descendant expense leaves with exact leaf totals", () => {
    const leafFields = { currency: "USD", scale: 2, active: true, type: "EXPENSE", classification: "EXPENSE" } as const;
    const groceries: Account = { ...record(), name: "Groceries", ...leafFields, parentId: food.id };
    const dining: Account = { ...record(), name: "Dining", ...leafFields, parentId: food.id };
    const tree: Account[] = [...accounts, groceries, dining];
    const expense = buildExpenseEntry(context(), tree, {
      ...common(uuid()),
      payingAccountId: bank.id,
      allocations: [
        { categoryAccountId: groceries.id, amount: usd(400) },
        { categoryAccountId: dining.id, amount: usd(200) },
      ],
      rates: { toReporting: one },
    });
    const refund = buildRefundEntry(context(3000), tree, {
      ...common(uuid()),
      receivingAccountId: bank.id,
      originalTransactionAmount: usd(600),
      previouslyRefundedMinor: 0,
      allocations: [{ categoryAccountId: groceries.id, amount: usd(100) }],
      rates: { toReporting: one },
    });
    const entries = [expense, refund];
    const monthly = (categoryId: string, amountMinor: number, refundPolicy: Budget["refundPolicy"]): Budget => ({
      ...record(),
      name: "Budget",
      categoryId,
      amount: usd(amountMinor),
      periodType: "MONTHLY",
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: false,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy,
    });
    expect(calculateBudget(monthly(food.id, 1000, "REFUND_DATE"), tree, entries)).toMatchObject({
      actualMinor: 500,
      allocatedMinor: 1000,
      remainingMinor: 500,
    });
    expect(calculateBudget(monthly(groceries.id, 500, "REFUND_DATE"), tree, entries).actualMinor).toBe(300);
    expect(calculateBudget(monthly(dining.id, 500, "REFUND_DATE"), tree, entries).actualMinor).toBe(200);
    expect(
      calculateBudget(monthly(food.id, 1000, "ORIGINAL_DATE"), tree, entries, {
        refundOriginalDates: new Map([[refund.transactionId, "2025-12-20"]]),
      }).actualMinor,
    ).toBe(600);
  });
});
