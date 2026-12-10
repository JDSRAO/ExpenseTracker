import { describe, expect, it } from "vitest";
import { queryTransactions } from "./query";
import type { TransactionView } from "./types";

const transactions: readonly TransactionView[] = [
  {
    id: "home-expense",
    workspaceId: "workspace-home",
    date: "2026-12-09",
    merchant: "Green Basket",
    note: "Weekly groceries",
    category: "Food & dining",
    account: "Cash",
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
    account: "Cash",
    paymentMode: "Bank transfer",
    type: "income",
    amountLabel: "₹86,000.00",
    direction: "in",
    status: "posted",
  },
  {
    id: "other",
    workspaceId: "workspace-other",
    date: "2026-12-05",
    merchant: "Train",
    note: "",
    category: "Transport",
    account: "Cash",
    paymentMode: "UPI",
    type: "expense",
    amountLabel: "₹400.00",
    direction: "out",
    status: "posted",
  },
];

describe("queryTransactions", () => {
  const allQuery = {
    search: "",
    type: "all",
    direction: "all",
    category: "all",
    account: "all",
    sort: "newest",
  } as const;

  it("isolates workspaces", () => {
    expect(
      queryTransactions(transactions, "workspace-other", allQuery).map(
        (item) => item.merchant,
      ),
    ).toEqual(["Train"]);
  });

  it("searches descriptions and applies category filters", () => {
    expect(
      queryTransactions(transactions, "workspace-home", {
        ...allQuery,
        search: "grocer",
        category: "Food & dining",
        type: "expense",
      }).map((item) => item.id),
    ).toEqual(["home-expense"]);
  });

  it("sorts without mutating persisted inputs", () => {
    const originalIds = transactions.map((item) => item.id);
    const result = queryTransactions(transactions, "workspace-home", {
      ...allQuery,
      sort: "oldest",
    });
    expect(result[0]?.merchant).toBe("Salary");
    expect(transactions.map((item) => item.id)).toEqual(originalIds);
  });
});
