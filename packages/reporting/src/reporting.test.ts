import { describe, expect, it } from "vitest";
import type {
  Account,
  Budget,
  CreditCard,
  DebtGoal,
  DurableRecord,
  Money,
  RefundRelation,
  SavingsGoal,
  Transaction,
} from "@expense/domain";
import type { JournalEntry } from "@expense/ledger";
import {
  CORE_REPORT_CHART_KINDS,
  buildAccountPresentation,
  buildBudgetPresentation,
  buildCategoryComposition,
  calculateDebtGoalProgressReadModel,
  calculateSavingsGoalAllocationReadModel,
  generateBudgetActualReport,
  generateCategoryReport,
  generateAccountActivityReport,
  generateAccountReport,
  generateCashFlowReport,
  generateCreditCardOutstandingReport,
  generateCurrencyExposureReport,
  generateExpenseReport,
  generateIncomeReport,
  generateMonthlyComparison,
  generateNetWorthReport,
  generatePaymentModeReport,
  generateReport,
  generateSourceAccountExpenseReport,
  generateYearlyComparison,
  type ReportingInput,
} from "./index.js";

const timestamp = "2026-01-15T12:00:00.000Z";
const workspaceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const clientId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let id = 0;

function record(): DurableRecord {
  id += 1;
  return {
    id: `00000000-0000-4000-8000-${id.toString(16).padStart(12, "0")}`,
    workspaceId,
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 1,
    source: "report-test",
    sync: {
      revision: 0,
      originClientId: clientId,
      updatedByClientId: clientId,
      changeId: `10000000-0000-4000-8000-${id.toString(16).padStart(12, "0")}`,
      status: "local-only",
      dependsOnChangeIds: [],
    },
  };
}

const usd = (amountMinor: number): Money => ({ amountMinor, currency: "USD", scale: 2 });
const accounts: Account[] = [
  { ...record(), name: "Bank", type: "CURRENT", classification: "ASSET", currency: "USD", scale: 2, active: true },
  { ...record(), name: "Food", type: "EXPENSE", classification: "EXPENSE", currency: "USD", scale: 2, active: true },
  { ...record(), name: "Salary", type: "INCOME", classification: "INCOME", currency: "USD", scale: 2, active: true },
  { ...record(), name: "Card", type: "CREDIT_CARD", classification: "LIABILITY", currency: "USD", scale: 2, active: true },
  { ...record(), name: "Travel", type: "EXPENSE", classification: "EXPENSE", currency: "USD", scale: 2, active: true },
];

function posting(account: Account, side: "DEBIT" | "CREDIT", amountMinor: number) {
  return {
    ...record(),
    accountId: account.id,
    side,
    originalAmount: usd(amountMinor),
    accountAmount: usd(amountMinor),
    reportingAmount: usd(amountMinor),
  };
}

function entry(
  kind: JournalEntry["kind"],
  financialDate: string,
  transactionId: string,
  postings: JournalEntry["postings"],
): JournalEntry {
  return {
    ...record(),
    transactionId,
    financialDate,
    postedAt: timestamp,
    status: "POSTED",
    reportingCurrency: "USD",
    postings,
    kind,
  };
}

const expenseTransactionId = "20000000-0000-4000-8000-000000000001";
const incomeTransactionId = "20000000-0000-4000-8000-000000000002";
const expense = entry("EXPENSE", "2026-01-05", expenseTransactionId, [
  posting(accounts[1]!, "DEBIT", 800),
  posting(accounts[4]!, "DEBIT", 450),
  posting(accounts[0]!, "CREDIT", 1250),
]);
const income = entry("INCOME", "2026-02-01", incomeTransactionId, [
  posting(accounts[0]!, "DEBIT", 5000),
  posting(accounts[2]!, "CREDIT", 5000),
]);
const transaction = (item: {
  id: string;
  date: string;
  amount: number;
  paymentModeId: string;
}): Transaction => ({
  ...record(),
  id: item.id,
  type: item.id === expenseTransactionId ? "EXPENSE" : "INCOME",
  financialDate: item.date,
  description: "Test",
  amount: usd(item.amount),
  paymentModeId: item.paymentModeId,
  accountId: accounts[0]!.id,
  splits: item.id === expenseTransactionId
    ? [
        {
          ...record(),
          categoryId: accounts[1]!.id,
          categoryType: "EXPENSE",
          amount: usd(800),
        },
        {
          ...record(),
          categoryId: accounts[4]!.id,
          categoryType: "EXPENSE",
          amount: usd(450),
        },
      ]
    : [],
  journalEntryIds: [],
  idempotencyKey: `tx:${item.id}`,
});
const transactions = [
  transaction({ id: expenseTransactionId, date: "2026-01-05", amount: 1250, paymentModeId: "card" }),
  transaction({ id: incomeTransactionId, date: "2026-02-01", amount: 5000, paymentModeId: "bank" }),
];
const parameters = {
  workspaceId,
  kind: "CASH_FLOW" as const,
  dateRange: { preset: "ALL_TIME" as const },
  reportingCurrency: "USD",
  refundPolicy: "ORIGINAL_DATE" as const,
};
const input: ReportingInput = {
  entries: [expense, income],
  accounts,
  transactions,
  paymentModes: new Map([["card", "Credit card"], ["bank", "Bank transfer"]]),
  asOf: "2026-12-31",
  generatedAt: timestamp,
};

describe("ledger-derived reporting", () => {
  it("attributes linked refunds to the original period by default and honors refund-date policy", () => {
    const original = transactions[0]!;
    const originalFoodSplit = original.splits[0]!;
    const refundTransactionId = "20000000-0000-4000-8000-000000000003";
    const refund = entry("REFUND", "2026-02-10", refundTransactionId, [
      posting(accounts[0]!, "DEBIT", 300),
      posting(accounts[1]!, "CREDIT", 300),
    ]);
    const refundTransaction: Transaction = {
      ...record(),
      id: refundTransactionId,
      type: "REFUND",
      financialDate: "2026-02-10",
      description: "Partial refund",
      amount: usd(300),
      accountId: accounts[0]!.id,
      refundedTransactionId: original.id,
      splits: [{
        ...record(),
        categoryId: accounts[1]!.id,
        categoryType: "EXPENSE",
        amount: usd(300),
      }],
      journalEntryIds: [refund.id],
      idempotencyKey: "refund:report",
    };
    const relation: RefundRelation = {
      ...record(),
      originalTransactionId: original.id,
      refundTransactionId,
      originalSplitId: originalFoodSplit.id,
      amount: usd(300),
      refundPolicy: "ORIGINAL_DATE",
    };
    const inputWithRefund: ReportingInput = {
      ...input,
      entries: [...input.entries, refund],
      transactions: [...transactions, refundTransaction],
      refundRelations: [relation],
    };
    const january = generateExpenseReport({
      ...parameters,
      dateRange: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
    }, inputWithRefund);
    expect(january.summary["expenses"]).toEqual(usd(950));
    const februaryOriginalDate = generateExpenseReport({
      ...parameters,
      dateRange: { preset: "CUSTOM", from: "2026-02-01", through: "2026-02-28" },
    }, inputWithRefund);
    expect(februaryOriginalDate.summary["expenses"]).toEqual(usd(0));
    const refundDate = generateExpenseReport({
      ...parameters,
      refundPolicy: "REFUND_DATE",
      dateRange: { preset: "CUSTOM", from: "2026-02-01", through: "2026-02-28" },
    }, {
      ...inputWithRefund,
      refundRelations: [{ ...relation, refundPolicy: "REFUND_DATE" }],
    });
    expect(refundDate.summary["expenses"]).toEqual(usd(-300));

    const budget: Budget = {
      ...record(),
      name: "Food budget",
      categoryId: accounts[1]!.id,
      amount: usd(1000),
      periodType: "MONTHLY",
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: false,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy: "ORIGINAL_DATE",
    };
    const budgetReport = generateBudgetActualReport(parameters, {
      ...inputWithRefund,
      budgets: [budget],
    });
    expect(budgetReport.rows[0]?.amount.converted).toEqual(usd(500));
    expect(budgetReport.rows[0]?.status).toBe("ON_TRACK");
    expect(budgetReport.rows[0]?.chartRatioBasisPoints).toBeGreaterThanOrEqual(0);
  });

  it("aggregates expense outflow per source account and excludes income, transfers, and repayments", () => {
    const savingsAccount: Account = {
      ...record(), name: "Savings", type: "SAVINGS", classification: "ASSET", currency: "USD", scale: 2, active: true,
    };
    const bank = accounts[0]!;
    const food = accounts[1]!;
    const card = accounts[3]!;
    const travel = accounts[4]!;
    const cardPurchase = entry("CARD_PURCHASE", "2026-01-20", "20000000-0000-4000-8000-000000000011", [
      posting(food, "DEBIT", 300),
      posting(card, "CREDIT", 300),
    ]);
    const transferFee = entry("TRANSFER_FEE", "2026-02-04", "20000000-0000-4000-8000-000000000012", [
      posting(travel, "DEBIT", 25),
      posting(bank, "CREDIT", 25),
    ]);
    const refund = entry("REFUND", "2026-02-10", "20000000-0000-4000-8000-000000000013", [
      posting(bank, "DEBIT", 100),
      posting(food, "CREDIT", 100),
    ]);
    const cardRepayment = entry("CARD_REPAYMENT", "2026-02-02", "20000000-0000-4000-8000-000000000014", [
      posting(card, "DEBIT", 400),
      posting(bank, "CREDIT", 400),
    ]);
    const savingsTransfer = entry("TRANSFER", "2026-02-03", "20000000-0000-4000-8000-000000000015", [
      posting(savingsAccount, "DEBIT", 700),
      posting(bank, "CREDIT", 700),
    ]);
    const sourceInput: ReportingInput = {
      ...input,
      accounts: [...accounts, savingsAccount],
      entries: [...input.entries, cardPurchase, transferFee, refund, cardRepayment, savingsTransfer],
    };
    const byLabel = (rows: readonly { label: string; amount: { converted: { amountMinor: number } } }[]) =>
      Object.fromEntries(rows.map((row) => [row.label, row.amount.converted.amountMinor]));

    const allTime = generateSourceAccountExpenseReport(parameters, sourceInput);
    expect(allTime.parameters.kind).toBe("EXPENSES");
    expect(JSON.parse(JSON.stringify(allTime.parameters))).toEqual(allTime.parameters);
    // Bank: 1250 expense - 100 refund + 25 fee = 1175; Card: 300 purchase. Income (5000 Bank
    // debit), repayment (400), and the Savings transfer (700) are excluded.
    expect(byLabel(allTime.rows)).toEqual({ Bank: 1175, Card: 300 });
    expect(allTime.summary["expenses"]).toEqual(usd(1475));
    expect(allTime.rows.every((row) => Number.isSafeInteger(row.amount.converted.amountMinor))).toBe(true);
    expect(allTime.rows.find((row) => row.label === "Bank")?.sourceEntryIds).toEqual(
      expect.arrayContaining([expense.id, transferFee.id, refund.id]),
    );
    expect(allTime.rows.some((row) => row.label === "Salary" || row.label === "Savings")).toBe(false);
    // Totals reconcile with the category-level expense report for the same parameters.
    expect(allTime.summary["expenses"]).toEqual(
      generateExpenseReport(parameters, sourceInput).summary["expenses"],
    );

    const january = generateSourceAccountExpenseReport({
      ...parameters,
      dateRange: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
    }, sourceInput);
    expect(byLabel(january.rows)).toEqual({ Bank: 1250, Card: 300 });
    expect(january.summary["expenses"]).toEqual(usd(1550));
    // Chart ratios are scaled against the largest row: Bank 1250 → 10000, Card 300 → 2400.
    expect(january.rows.map((row) => [row.label, row.chartRatioBasisPoints])).toEqual([
      ["Bank", 10_000],
      ["Card", 2_400],
    ]);

    const february = generateSourceAccountExpenseReport({
      ...parameters,
      dateRange: { preset: "CUSTOM", from: "2026-02-01", through: "2026-02-28" },
    }, sourceInput);
    expect(byLabel(february.rows)).toEqual({ Bank: -75 });
    expect(february.summary["expenses"]).toEqual(usd(-75));

    const march = generateSourceAccountExpenseReport({
      ...parameters,
      dateRange: { preset: "CUSTOM", from: "2026-03-01", through: "2026-03-31" },
    }, sourceInput);
    expect(march.rows).toEqual([]);
    expect(march.empty).toBe(true);
    expect(march.summary["expenses"]).toEqual(usd(0));
  });

  it("matches split transaction facts with posted category postings", () => {
    const splitTransaction = transactions.find(
      (item) => item.id === expenseTransactionId,
    );
    const splitTotal = splitTransaction?.splits.reduce(
      (total, split) => total + BigInt(split.amount.amountMinor),
      0n,
    );
    const postedCategoryTotal = expense.postings
      .filter((posting) =>
        ["DEBIT"].includes(posting.side) &&
        ["EXPENSE"].includes(
          accounts.find((account) => account.id === posting.accountId)
            ?.classification ?? "",
        ),
      )
      .reduce(
        (total, posting) => total + BigInt(posting.accountAmount.amountMinor),
        0n,
      );

    expect(splitTotal).toBe(1250n);
    expect(postedCategoryTotal).toBe(splitTotal);
  });

  it("produces exact income, expense, and cash-flow totals from postings", () => {
    expect(generateIncomeReport(parameters, input).summary.income?.amountMinor).toBe(5000);
    expect(generateExpenseReport(parameters, input).summary.expenses?.amountMinor).toBe(1250);
    expect(generateCashFlowReport(parameters, input).summary).toMatchObject({
      income: { amountMinor: 5000 },
      expenses: { amountMinor: 1250 },
      netCashFlow: { amountMinor: 3750 },
    });
  });

  it("reports payment modes, account activity, exposure, and periods deterministically", () => {
    expect(generatePaymentModeReport(parameters, input).rows.map((row) => row.label)).toEqual([
      "Bank transfer",
      "Credit card",
    ]);
    expect(generateAccountActivityReport(parameters, input).rows).toHaveLength(5);
    expect(generateCurrencyExposureReport(parameters, input).rows[0]?.amount.converted.amountMinor)
      .toBe(3750);
    expect(generateMonthlyComparison(parameters, input).rows.map((row) => [
      row.key, row.amount.converted.amountMinor,
    ])).toEqual([
      ["2026-01", -1250],
      ["2026-02", 5000],
    ]);
  });

  it("derives net worth and exposes an explicit empty state", () => {
    expect(generateNetWorthReport(parameters, input).summary.netWorth?.amountMinor).toBe(3750);
    const empty = generateReport({
      ...parameters,
      kind: "EXPENSES",
      dateRange: { preset: "CUSTOM", from: "2020-01-01", through: "2020-12-31" },
    }, input);
    expect(empty.empty).toBe(true);
    expect(empty.rows).toEqual([]);
    expect(empty.filterSummary).toContain("2020-01-01");
  });

  it("executes budget, card, category, and yearly reports with immutable ledger amounts", () => {
    const budget: Budget = {
      ...record(),
      name: "Food budget",
      categoryId: accounts[1]!.id,
      amount: usd(2000),
      periodType: "MONTHLY",
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: false,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy: "REFUND_DATE",
    };
    const card: CreditCard = {
      ...record(),
      name: "Everyday card",
      linkedLiabilityAccountId: accounts[3]!.id,
      currency: "USD",
      creditLimit: usd(10000),
      billingCycleStartDay: 1,
      statementGenerationDay: 25,
      paymentDueDay: 15,
      minimumPayment: { basisPoints: 500 },
    };
    const cardEntry = entry("CARD_PURCHASE", "2026-01-10", "20000000-0000-4000-8000-000000000003", [
      posting(accounts[1]!, "DEBIT", 800),
      posting(accounts[3]!, "CREDIT", 800),
    ]);
    const extraInput = {
      ...input,
      entries: [...input.entries, cardEntry],
      budgets: [budget],
      creditCards: [card],
    };
    expect(generateBudgetActualReport(parameters, extraInput).summary)
      .toMatchObject({ allocated: { amountMinor: 2000 }, actual: { amountMinor: 1600 }, remaining: { amountMinor: 400 } });
    expect(generateCreditCardOutstandingReport(parameters, extraInput).rows[0]?.amount.converted.amountMinor)
      .toBe(800);
    expect(generateCreditCardOutstandingReport(parameters, extraInput).rows[0]?.childRows?.[0]?.amount.converted.amountMinor)
      .toBe(9200);
    expect(generateCategoryReport(parameters, extraInput).summary.net?.amountMinor).toBe(2950);
    expect(generateYearlyComparison(parameters, extraInput).summary.net?.amountMinor).toBe(2950);
  });

  it("exposes ledger-derived savings shortfalls and debt liability progress", () => {
    const bank = accounts[0]!;
    const card = accounts[3]!;
    const savingsGoal: SavingsGoal = {
      ...record(),
      name: "Emergency",
      accountId: bank.id,
      targetAmount: usd(100000),
      allocation: usd(5000),
    };
    const debtGoal: DebtGoal = {
      ...record(),
      name: "Payoff",
      accountId: card.id,
      startingBalance: usd(10000),
      targetBalance: usd(2000),
    };
    const cardEntry = entry("CARD_PURCHASE", "2026-03-01", "20000000-0000-4000-8000-000000000004", [
      posting(accounts[1]!, "DEBIT", 1000),
      posting(card, "CREDIT", 1000),
    ]);
    const repaymentEntry = entry("CARD_REPAYMENT", "2026-03-02", "20000000-0000-4000-8000-000000000005", [
      posting(card, "DEBIT", 4000),
      posting(bank, "CREDIT", 4000),
    ]);

    expect(calculateSavingsGoalAllocationReadModel(
      bank,
      [savingsGoal],
      input.entries,
      "2026-12-31",
    ).allocatedMinor).toBe(5000);

    expect(calculateDebtGoalProgressReadModel(
      debtGoal,
      card,
      [cardEntry, repaymentEntry],
      "2026-12-31",
    )).toMatchObject({
      startingBalanceMinor: 10000,
      currentBalanceMinor: -3000,
      netLiabilityChangeMinor: -13000,
      remainingMinor: 0,
      targetReached: true,
      balanceState: "CREDIT",
    });
  });

  it("keeps outflow shortfalls and debt regressions explicit", () => {
    const bank = accounts[0]!;
    const card = accounts[3]!;
    const savingsGoal: SavingsGoal = {
      ...record(),
      name: "House",
      accountId: bank.id,
      targetAmount: usd(100000),
      allocation: usd(500000),
    };
    const debtGoal: DebtGoal = {
      ...record(),
      name: "Card payoff",
      accountId: card.id,
      startingBalance: usd(10000),
      targetBalance: usd(2000),
    };
    const purchaseEntry = entry("CARD_PURCHASE", "2026-04-01", "30000000-0000-4000-8000-000000000006", [
      posting(accounts[1]!, "DEBIT", 3000),
      posting(card, "CREDIT", 3000),
    ]);
    const openingEntry = entry("OPENING_BALANCE", "2026-01-01", "30000000-0000-4000-8000-000000000007", [
      posting(accounts[0]!, "DEBIT", 10000),
      posting(card, "CREDIT", 10000),
    ]);

    const shortfall = calculateSavingsGoalAllocationReadModel(
      bank,
      [savingsGoal],
      [],
      "2026-12-31",
    );
    expect(shortfall.allocatedMinor).toBe(500000);
    expect(shortfall.shortfallMinor).toBeGreaterThan(0);

    const regression = calculateDebtGoalProgressReadModel(
      debtGoal,
      card,
      [openingEntry, purchaseEntry],
      "2026-12-31",
    );
    expect(regression.netLiabilityChangeMinor).toBeGreaterThan(0);
    expect(regression.targetReached).toBe(false);
  });

  it("defines the three core chart kinds without changing later ReportKind values", () => {
    expect(CORE_REPORT_CHART_KINDS).toEqual([
      "CASH_FLOW",
      "CATEGORY",
      "BUDGET_VS_ACTUAL",
    ]);
  });

  it("builds exact category composition, account sections, and capped budget bars", () => {
    const categoryReport = generateCategoryReport(parameters, input);
    const sixPositiveRows = [600, 500, 400, 300, 200, 100].map((amountMinor, index) => ({
      key: `category-${index}`,
      label: `Category ${index}`,
      amount: {
        originals: [index === 5
          ? { amountMinor, currency: "EUR", scale: 2 }
          : usd(amountMinor)],
        converted: usd(amountMinor),
      },
      sourceEntryIds: [`entry-${index}`],
    }));
    const composition = buildCategoryComposition({
      ...categoryReport,
      rows: sixPositiveRows,
    });
    expect(composition.rows).toHaveLength(5);
    expect(composition.rows.filter((row) => row.label === "Other")).toHaveLength(1);
    expect(composition.rows.find((row) => row.label === "Other")?.amount.converted.amountMinor)
      .toBe(300);
    expect(composition.rows.reduce(
      (total, row) => total + BigInt(row.amount.converted.amountMinor),
      0n,
    )).toBe(2100n);
    expect(composition.positiveTotal.amountMinor).toBe(2100);
    expect(composition.context.mixed).toBe(true);
    expect(composition.context.originalCurrencies).toEqual(["EUR"]);
    const ratioTotal = composition.rows.reduce(
      (total, row) => total + BigInt(row.chartRatioBasisPoints),
      0n,
    );
    expect(ratioTotal).toBeGreaterThanOrEqual(9999n);
    expect(ratioTotal).toBeLessThanOrEqual(10001n);
    expect(composition.rows.map((row) => row.chartRatioBasisPoints)).toEqual([
      2857,
      2381,
      1905,
      1429,
      1429,
    ]);

    for (const amountMinor of [0, -100]) {
      const noComposition = buildCategoryComposition({
        ...categoryReport,
        rows: [{
          key: "single",
          label: "Single",
          amount: { originals: [usd(amountMinor)], converted: usd(amountMinor) },
          sourceEntryIds: ["entry-single"],
        }],
      });
      expect(noComposition.rows).toEqual([]);
    }
    expect(buildCategoryComposition({
      ...categoryReport,
      rows: [{
        key: "negative",
        label: "Negative",
        amount: { originals: [usd(-100)], converted: usd(-100) },
        sourceEntryIds: ["entry-negative"],
      }, {
        key: "zero",
        label: "Zero",
        amount: { originals: [usd(0)], converted: usd(0) },
        sourceEntryIds: ["entry-zero"],
      }],
    }).rows).toEqual([]);

    const accountReport = generateAccountReport(parameters, input);
    const accountPresentation = buildAccountPresentation(accountReport, accounts);
    expect(accountPresentation.assets.length).toBeGreaterThan(0);
    expect(accountPresentation.liabilities.length).toBeGreaterThan(0);
    expect(accountPresentation.liabilities.every((row) => row.outstandingMinor >= 0)).toBe(true);

    const budgetReport = generateBudgetActualReport(parameters, {
      ...input,
      budgets: [{
        ...record(),
        name: "Exceeded budget",
        categoryId: accounts[1]!.id,
        amount: usd(500),
        periodType: "MONTHLY",
        startsOn: "2026-01-01",
        endsOn: "2026-01-31",
        rollover: false,
        warningBasisPoints: 8000,
        active: true,
        refundPolicy: "ORIGINAL_DATE",
      }],
    });
    const budgetPresentation = buildBudgetPresentation(budgetReport);
    expect(budgetPresentation.bars[0]?.visualRatioBasisPoints).toBeLessThanOrEqual(10000);
    expect(budgetPresentation.bars[0]?.actual.amountMinor).toBe(800);
    expect(budgetPresentation.bars[0]?.allocated.amountMinor).toBe(500);
    expect(budgetPresentation.bars[0]?.visualRatioBasisPoints).toBe(10000);
    expect(budgetPresentation.bars[0]?.exceeded).toBe(true);
  });

  it("executes every typed report kind with serializable filter context", () => {
    const kinds = [
      "INCOME",
      "EXPENSES",
      "CASH_FLOW",
      "ACCOUNT_BALANCE",
      "ACCOUNT_ACTIVITY",
      "CATEGORY",
      "PAYMENT_MODE",
      "BUDGET_VS_ACTUAL",
      "CREDIT_CARD_OUTSTANDING",
      "NET_WORTH",
      "CURRENCY_EXPOSURE",
      "MONTHLY_COMPARISON",
      "YEARLY_COMPARISON",
    ] as const;
    for (const kind of kinds) {
      const report = generateReport(
        {
          ...parameters,
          kind,
          dateRange: { preset: "CUSTOM", from: "2026-01-01", through: "2026-12-31" },
          accountIds: [accounts[0]!.id],
          categoryIds: [accounts[1]!.id],
          paymentModeIds: ["bank"],
        },
        input,
      );
      expect(report.parameters.kind).toBe(kind);
      expect(report.filterSummary).toContain("2026-01-01");
      expect(report.filterSummary).toContain("2026-12-31");
      expect(report.filterSummary).toContain("USD");
      expect(report.generatedAt).toBe(timestamp);
      expect(typeof report.empty).toBe("boolean");
      expect(report.schemaVersion).toBe(1);
    }
  });

  it("preserves exact category/account presentation values with active filter context", () => {
    const filteredParameters = {
      ...parameters,
      kind: "CATEGORY" as const,
      dateRange: { preset: "CUSTOM" as const, from: "2026-01-01", through: "2026-01-31" },
      accountIds: [accounts[0]!.id],
      categoryIds: [accounts[1]!.id],
    };
    const categoryReport = generateReport(filteredParameters, input);
    const composition = buildCategoryComposition(categoryReport);
    expect(categoryReport.filterSummary).toContain("2026-01-01");
    expect(categoryReport.filterSummary).toContain("2026-01-31");
    expect(composition.positiveTotal.currency).toBe("USD");
    expect(composition.positiveTotal.amountMinor).toBe(
      categoryReport.rows.reduce(
        (total, row) => total + (row.amount.converted.amountMinor > 0 ? row.amount.converted.amountMinor : 0),
        0,
      ),
    );

    const accountReport = generateReport({
      ...parameters,
      kind: "ACCOUNT_BALANCE",
      dateRange: filteredParameters.dateRange,
      accountIds: filteredParameters.accountIds,
      categoryIds: filteredParameters.categoryIds,
    }, input);
    const accountPresentation = buildAccountPresentation(accountReport, accounts);
    expect(accountPresentation.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: accounts[0]!.id,
          exact: expect.objectContaining({ currency: "USD", scale: 2 }),
        }),
      ]),
    );
  });
});

describe("parent category roll-up", () => {
  const categoryFields = { currency: "USD", scale: 2, active: true } as const;
  const bankAccount: Account = { ...record(), name: "Bank", type: "CURRENT", classification: "ASSET", ...categoryFields };
  const living: Account = { ...record(), name: "Living", type: "EXPENSE", classification: "EXPENSE", ...categoryFields };
  const groceries: Account = {
    ...record(),
    name: "Groceries",
    type: "EXPENSE",
    classification: "EXPENSE",
    ...categoryFields,
    parentId: living.id,
  };
  const dining: Account = {
    ...record(),
    name: "Dining",
    type: "EXPENSE",
    classification: "EXPENSE",
    ...categoryFields,
    parentId: living.id,
  };
  const travelLeaf: Account = { ...record(), name: "Travel", type: "EXPENSE", classification: "EXPENSE", ...categoryFields };
  const tree: Account[] = [bankAccount, living, groceries, dining, travelLeaf];
  const rollupInput: ReportingInput = {
    accounts: tree,
    entries: [
      entry("EXPENSE", "2026-01-05", "30000000-0000-4000-8000-000000000001", [
        posting(groceries, "DEBIT", 400),
        posting(dining, "DEBIT", 200),
        posting(bankAccount, "CREDIT", 600),
      ]),
      entry("EXPENSE", "2026-01-10", "30000000-0000-4000-8000-000000000002", [
        posting(travelLeaf, "DEBIT", 450),
        posting(bankAccount, "CREDIT", 450),
      ]),
      entry("REFUND", "2026-01-20", "30000000-0000-4000-8000-000000000003", [
        posting(bankAccount, "DEBIT", 100),
        posting(groceries, "CREDIT", 100),
      ]),
    ],
    asOf: "2026-01-31",
    generatedAt: timestamp,
  };
  const rollupParameters = {
    workspaceId,
    kind: "CATEGORY" as const,
    dateRange: { preset: "ALL_TIME" as const },
    reportingCurrency: "USD",
    refundPolicy: "REFUND_DATE" as const,
  };

  it("sums a parent's descendant leaves exactly, keeps leaf detail, and rolls standalone leaves up as themselves", () => {
    const report = generateCategoryReport(rollupParameters, rollupInput);
    expect(report.rows.map((row) => row.key).sort()).toEqual([living.id, travelLeaf.id].sort());
    const livingRow = report.rows.find((row) => row.key === living.id);
    expect(livingRow?.amount.converted.amountMinor).toBe(500);
    expect(Object.fromEntries(
      (livingRow?.childRows ?? []).map((row) => [row.key, row.amount.converted.amountMinor]),
    )).toEqual({ [groceries.id]: 300, [dining.id]: 200 });
    const travelRow = report.rows.find((row) => row.key === travelLeaf.id);
    expect(travelRow?.amount.converted.amountMinor).toBe(450);
    expect(travelRow?.childRows).toBeUndefined();
    expect(report.summary).toMatchObject({
      income: { amountMinor: 0, currency: "USD" },
      expenses: { amountMinor: 950, currency: "USD" },
      net: { amountMinor: -950, currency: "USD" },
    });
  });

  it("includes descendant leaves when a parent is used as the category filter", () => {
    const report = generateCategoryReport({ ...rollupParameters, categoryIds: [living.id] }, rollupInput);
    expect(report.rows.map((row) => row.key)).toEqual([living.id]);
    expect(report.summary).toMatchObject({ expenses: { amountMinor: 500, currency: "USD" } });
  });

  it("budgets a parent across descendant expense leaves while a leaf budget stays exact", () => {
    const budgetBase = {
      workspaceId,
      periodType: "MONTHLY" as const,
      startsOn: "2026-01-01",
      endsOn: "2026-01-31",
      rollover: false,
      warningBasisPoints: 8000,
      active: true,
      refundPolicy: "REFUND_DATE" as const,
    };
    const parentBudget: Budget = {
      ...record(),
      ...budgetBase,
      name: "Living",
      categoryId: living.id,
      amount: { amountMinor: 1000, currency: "USD", scale: 2 },
    };
    const leafBudget: Budget = {
      ...record(),
      ...budgetBase,
      name: "Groceries",
      categoryId: groceries.id,
      amount: { amountMinor: 500, currency: "USD", scale: 2 },
    };
    const report = generateBudgetActualReport(rollupParameters, {
      ...rollupInput,
      budgets: [parentBudget, leafBudget],
    });
    const parentRow = report.rows.find((row) => row.key === parentBudget.id);
    expect(parentRow?.amount.converted.amountMinor).toBe(500);
    expect(parentRow?.childRows?.map((row) => [row.label, row.amount.converted.amountMinor])).toEqual([
      ["Allocated", 1000],
      ["Remaining", 500],
    ]);
    const leafRow = report.rows.find((row) => row.key === leafBudget.id);
    expect(leafRow?.amount.converted.amountMinor).toBe(300);
    expect(leafRow?.childRows?.map((row) => row.amount.converted.amountMinor)).toEqual([500, 200]);
  });
});
