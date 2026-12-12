import { describe, expect, it } from "vitest";
import { queryTransactions } from "./query";
import {
  ALL_TRANSACTIONS_QUERY,
  type TransactionQuery,
  type TransactionView,
} from "./types";

const transactions: readonly TransactionView[] = [
  {
    id: "home-expense",
    workspaceId: "workspace-home",
    date: "2026-12-09",
    merchant: "Green Basket",
    note: "Weekly groceries",
    category: "Food & dining + Household",
    categoryIds: ["category-food", "category-household"],
    account: "Cash",
    accountIds: ["account-cash"],
    paymentMode: "Cash",
    type: "expense",
    amountLabel: "₹2,480.00",
    direction: "out",
    status: "posted",
  },
  {
    id: "home-income",
    workspaceId: "workspace-home",
    date: "2026-12-01",
    merchant: "Salary",
    note: "",
    category: "Salary",
    categoryIds: ["category-salary"],
    account: "Cash",
    accountIds: ["account-cash", "account-salary-ledger"],
    paymentMode: "Bank transfer",
    type: "income",
    amountLabel: "₹86,000.00",
    direction: "in",
    status: "posted",
  },
  {
    id: "home-transfer",
    workspaceId: "workspace-home",
    date: "2026-12-05",
    merchant: "Move to savings",
    note: "",
    category: "Uncategorised",
    categoryIds: [],
    account: "Current account",
    accountIds: ["account-current", "account-savings"],
    paymentMode: "Bank transfer",
    type: "transfer",
    amountLabel: "₹1,000.00",
    direction: "neutral",
    status: "posted",
    destinationAccount: "Savings",
    destinationAmountLabel: "₹1,000.00",
    feeAmountLabel: "₹20.00",
  },
  {
    id: "other",
    workspaceId: "workspace-other",
    date: "2026-12-05",
    merchant: "Train",
    note: "",
    category: "Transport",
    categoryIds: ["category-transport"],
    account: "Cash",
    accountIds: ["account-cash"],
    paymentMode: "UPI",
    type: "expense",
    amountLabel: "₹400.00",
    direction: "out",
    status: "posted",
  },
];

const query = (
  overrides: Partial<TransactionQuery> = {},
): TransactionQuery => ({
  ...ALL_TRANSACTIONS_QUERY,
  ...overrides,
});

describe("queryTransactions", () => {
  it("isolates workspaces and preserves unfiltered all-time results", () => {
    expect(
      queryTransactions(transactions, "workspace-other", query()).map(
        (item) => item.merchant,
      ),
    ).toEqual(["Train"]);
    expect(
      queryTransactions(transactions, "workspace-home", query()).map(
        (item) => item.id,
      ),
    ).toEqual(["home-expense", "home-transfer", "home-income"]);
  });

  it("matches any selected type or category, with AND across filter groups", () => {
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({
          types: ["income", "expense"],
          categoryIds: ["category-household", "category-salary"],
        }),
      ).map((item) => item.id),
    ).toEqual(["home-expense", "home-income"]);
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({
          types: ["income"],
          categoryIds: ["category-household"],
        }),
      ),
    ).toEqual([]);
  });

  it("matches a split transaction by any category ID in its splits", () => {
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ categoryIds: ["category-household"] }),
      ).map((item) => item.id),
    ).toEqual(["home-expense"]);
  });

  it("matches an account involved on either side of a transaction", () => {
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ accountId: "account-current" }),
      ).map((item) => item.id),
    ).toEqual(["home-transfer"]);
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ accountId: "account-savings" }),
      ).map((item) => item.id),
    ).toEqual(["home-transfer"]);
    expect(transactions[2]?.destinationAmountLabel).toBe("₹1,000.00");
    expect(transactions[2]?.feeAmountLabel).toBe("₹20.00");
  });

  it("applies inclusive financial-date bounds without timezone conversion", () => {
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ startDate: "2026-12-05", endDate: "2026-12-09" }),
      ).map((item) => item.id),
    ).toEqual(["home-expense", "home-transfer"]);
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ startDate: "2026-12-02" }),
      ).map((item) => item.id),
    ).toEqual(["home-expense", "home-transfer"]);
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ endDate: "2026-12-05" }),
      ).map((item) => item.id),
    ).toEqual(["home-transfer", "home-income"]);
  });

  it("searches descriptions and preserves direction filtering", () => {
    expect(
      queryTransactions(
        transactions,
        "workspace-home",
        query({ search: "grocer", direction: "out" }),
      ).map((item) => item.id),
    ).toEqual(["home-expense"]);
  });

  it("sorts without mutating persisted input or query arrays", () => {
    const sourceIds = transactions.map((item) => item.id);
    const selectedTypes = ["expense", "income"] as const;
    const originalQuery = query({ types: selectedTypes });
    const result = queryTransactions(transactions, "workspace-home", {
      ...originalQuery,
      sort: "oldest",
    });

    expect(result.map((item) => item.id)).toEqual([
      "home-income",
      "home-expense",
    ]);
    expect(transactions.map((item) => item.id)).toEqual(sourceIds);
    expect(originalQuery.types).toBe(selectedTypes);
    expect(selectedTypes).toEqual(["expense", "income"]);
    expect(
      queryTransactions(transactions, "workspace-home", {
        ...query(),
        sort: "merchant",
      }).map((item) => item.merchant),
    ).toEqual(["Green Basket", "Move to savings", "Salary"]);
  });
});
