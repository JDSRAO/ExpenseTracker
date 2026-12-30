import { describe, expect, it } from "vitest";
import type {
  DebtGoal,
  GoalFundingEvent,
  SavingsGoal,
  CompoundGoalFundingInput,
} from "./models";
import {
  appendGoalFundingHistory,
  validateCompoundGoalFundingInput,
  validateGoalFundingEvent,
  validateSavingsGoalAllocation,
} from "./models";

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

  it("rejects allocation limits and invalid target/allocation money", () => {
    expect(() =>
      validateSavingsGoalAllocation(
        { amountMinor: 100000, currency: "USD", scale: 2 },
        { amountMinor: 100001, currency: "USD", scale: 2 },
        50000,
      ),
    ).toThrow(/allocation.*target|target.*allocation/i);

    expect(() =>
      validateSavingsGoalAllocation(
        { amountMinor: 100000, currency: "USD", scale: 2 },
        { amountMinor: -1, currency: "USD", scale: 2 },
        50000,
      ),
    ).toThrow(/non-negative/i);

    expect(() =>
      validateSavingsGoalAllocation(
        { amountMinor: 100000, currency: "USD", scale: 2 },
        { amountMinor: 60000, currency: "USD", scale: 2 },
        50000,
      ),
    ).toThrow(/capacity/i);

    expect(() =>
      validateSavingsGoalAllocation(
        { amountMinor: 100000, currency: "USD", scale: 2 },
        { amountMinor: 25000, currency: "USD", scale: 3 },
        50000,
      ),
    ).toThrow(/scale/i);

    expect(() =>
      validateSavingsGoalAllocation(
        { amountMinor: 100000, currency: "USD", scale: 2 },
        { amountMinor: 25000, currency: "ZZZ", scale: 2 },
        50000,
      ),
    ).toThrow(/currency/i);
  });

  it("validates allocation-only, income, and transfer funding inputs without inference", () => {
    const allocationOnly: CompoundGoalFundingInput = {
      mode: "ALLOCATION_ONLY",
      workspaceId: record.workspaceId,
      goalId: "00000000-0000-4000-8000-000000000010",
      accountId: "00000000-0000-4000-8000-000000000005",
      amount: { amountMinor: 10000, currency: "USD", scale: 2 },
      financialDate: "2026-12-30",
      idempotencyKey: "funding:allocation:1",
    };
    expect(validateCompoundGoalFundingInput(allocationOnly)).toBe(allocationOnly);

    expect(validateCompoundGoalFundingInput({
      mode: "INCOME",
      workspaceId: record.workspaceId,
      goalId: "00000000-0000-4000-8000-000000000010",
      accountId: "00000000-0000-4000-8000-000000000005",
      amount: { amountMinor: 5000, currency: "USD", scale: 2 },
      financialDate: "2026-12-30",
      idempotencyKey: "funding:income:1",
      incomeCategoryId: "00000000-0000-4000-8000-000000000011",
    })).toBeTruthy();

    expect(() => validateCompoundGoalFundingInput({
      mode: "INCOME",
      workspaceId: record.workspaceId,
      goalId: "00000000-0000-4000-8000-000000000010",
      accountId: "00000000-0000-4000-8000-000000000005",
      amount: { amountMinor: 0, currency: "USD", scale: 2 },
      financialDate: "2026-12-30",
      idempotencyKey: "funding:income:2",
      incomeCategoryId: "00000000-0000-4000-8000-000000000011",
    })).toThrow(/positive/i);

    expect(() => validateCompoundGoalFundingInput({
      mode: "TRANSFER",
      workspaceId: record.workspaceId,
      goalId: "00000000-0000-4000-8000-000000000010",
      destinationAccountId: "00000000-0000-4000-8000-000000000005",
      sourceAccountId: "00000000-0000-4000-8000-000000000005",
      amount: { amountMinor: 5000, currency: "USD", scale: 2 },
      financialDate: "2026-12-30",
      idempotencyKey: "funding:transfer:1",
    })).toThrow(/distinct/i);

    expect(() => validateCompoundGoalFundingInput({
      mode: "TRANSFER",
      workspaceId: record.workspaceId,
      goalId: "00000000-0000-4000-8000-000000000010",
      destinationAccountId: "00000000-0000-4000-8000-000000000005",
      sourceAccountId: "00000000-0000-4000-8000-000000000012",
      amount: { amountMinor: 5000, currency: "EUR", scale: 2 },
      sourceCurrency: "USD",
      destinationCurrency: "EUR",
      financialDate: "2026-12-30",
      idempotencyKey: "funding:transfer:2",
    })).toThrow(/currency/i);
  });

  it("defines append-only funding event contracts with exact metadata", () => {
    const event: GoalFundingEvent = {
      ...record,
      id: "00000000-0000-4000-8000-000000000020",
      goalId: "00000000-0000-4000-8000-000000000010",
      kind: "INCOME_FUNDED",
      amount: { amountMinor: 5000, currency: "USD", scale: 2 },
      financialDate: "2026-12-30",
      accountId: "00000000-0000-4000-8000-000000000005",
      transactionId: "00000000-0000-4000-8000-000000000021",
      journalBatchId: "00000000-0000-4000-8000-000000000022",
      idempotencyKey: "funding:income:1",
    };
    expect(validateGoalFundingEvent(event)).toBe(event);
    expect(() => validateGoalFundingEvent({
      ...event,
      amount: { amountMinor: 5000.5, currency: "USD", scale: 2 },
    })).toThrow(/safe integer|integer/i);

    const history = appendGoalFundingHistory([], event);
    expect(history).toHaveLength(1);
    expect(() => appendGoalFundingHistory(history, event)).toThrow(/already exists|idempotency/i);
  });
});
