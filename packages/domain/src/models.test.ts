import { describe, expect, it } from "vitest";
import type { DebtGoal, SavingsGoal } from "./models";

const record = {
  id: "00000000-0000-4000-8000-000000000001",
  workspaceId: "00000000-0000-4000-8000-000000000002",
  createdAt: "2026-12-12T00:00:00.000Z",
  updatedAt: "2026-12-12T00:00:00.000Z",
  schemaVersion: 1,
  source: "goal-test",
  sync: {
    revision: 0,
    originClientId: "00000000-0000-4000-8000-000000000003",
    updatedByClientId: "00000000-0000-4000-8000-000000000003",
    changeId: "00000000-0000-4000-8000-000000000004",
    status: "local-only" as const,
    dependsOnChangeIds: [],
  },
};

describe("goal contracts", () => {
  it("defines exact savings allocation and debt snapshot fields", () => {
    const savings: SavingsGoal = {
      ...record,
      name: "Emergency fund",
      accountId: "00000000-0000-4000-8000-000000000005",
      targetAmount: { amountMinor: 100000, currency: "USD", scale: 2 },
      allocation: { amountMinor: 25000, currency: "USD", scale: 2 },
      targetDate: "2027-12-31",
    };
    const debt: DebtGoal = {
      ...record,
      name: "Card payoff",
      accountId: "00000000-0000-4000-8000-000000000006",
      startingBalance: { amountMinor: 50000, currency: "USD", scale: 2 },
      targetBalance: { amountMinor: 0, currency: "USD", scale: 2 },
    };
    expect(savings.allocation.amountMinor).toBe(25000);
    expect(debt.startingBalance.amountMinor).toBe(50000);
  });
});
