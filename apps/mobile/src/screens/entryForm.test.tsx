import { describe, expect, it } from "vitest";
import {
  createRepeatDraft,
  dateAfterPickerChange,
  dateForFinancialDate,
  formatLocalFinancialDate,
  sortEntryOptionsAlphabetically,
  validCategoryId,
} from "./entryForm";
import type { EntryCategoryReference } from "../data/types";

describe("repeat transaction draft contract", () => {
  const categoryReferences: EntryCategoryReference[] = [
    { id: "salary", path: "Salary", status: "available" },
    { id: "food", path: "Food", status: "available" },
    { id: "bills", path: "Bills", status: "not-leaf" },
    { id: "archived-travel", path: "Archived travel", status: "archived" },
  ];
  const options = {
    accounts: [
      { id: "cash", name: "Cash", active: true },
      { id: "archived-card", name: "Archived card", active: false },
    ],
    incomeCategories: [{ id: "salary", name: "Salary", active: true }],
    expenseCategories: [
      { id: "food", name: "Food", active: true },
      { id: "archived-travel", name: "Archived travel", active: false },
    ],
    categoryReferences,
    paymentModes: [
      { id: "cash-mode", name: "Cash", active: true },
      { id: "archived-card-mode", name: "Archived card", active: false },
    ],
  };

  it("rejects transfer and refund source types", () => {
    expect(createRepeatDraft({
      type: "transfer",
      amountMinor: 100,
      currency: "INR",
      scale: 2,
    }, options).eligible).toBe(false);
    expect(createRepeatDraft({
      type: "refund",
      amountMinor: 100,
      currency: "INR",
      scale: 2,
    }, options).eligible).toBe(false);
  });

  it("preserves exact split allocations and the transaction note without mutating source", () => {
    const source = {
      type: "expense",
      merchant: "Market",
      amountMinor: 1234,
      currency: "INR",
      scale: 2,
      notes: "Weekly shop",
      accountId: "cash",
      paymentModeId: "cash-mode",
      categoryIds: ["food"],
      repeatSplits: [
        { categoryId: "food", amountMinor: 800, note: "Staples" },
        { categoryId: "food", amountMinor: 434, note: "Household" },
      ],
      id: "transaction-source-id",
      journalEntryIds: ["journal-id"],
      idempotencyKey: "source-key",
    };
    const snapshot = JSON.stringify(source);

    const result = createRepeatDraft(
      source,
      options,
      new Date(2025, 2, 8, 23, 45),
    );

    expect(result.eligible).toBe(true);
    if (!result.eligible) return;
    expect(result.draft).toMatchObject({
      type: "expense",
      date: "2025-03-08",
      merchant: "Market",
      amountMinor: 1234,
      currency: "INR",
      scale: 2,
      note: "Weekly shop",
      splitEnabled: true,
    });
    expect(result.draft.allocations).toEqual([
      { categoryId: "food", amountMinor: 800, note: "Staples", categoryStatus: "available" },
      { categoryId: "food", amountMinor: 434, note: "Household", categoryStatus: "available" },
    ]);
    expect(JSON.stringify(source)).toBe(snapshot);
  });

  it("uses the local current date calendar components", () => {
    const result = createRepeatDraft({
      type: "income",
      description: "Salary",
      amountMinor: 500000,
      currency: "INR",
      scale: 2,
      accountId: "cash",
      categoryIds: ["salary"],
      paymentModeId: "cash-mode",
    }, options, new Date(2026, 11, 22, 1, 2));

    expect(result.eligible).toBe(true);
    if (result.eligible) expect(result.draft.date).toBe("2026-12-22");
  });

  it("contains no source or durable identifiers", () => {
    const result = createRepeatDraft({
      type: "expense",
      merchant: "Market",
      amountMinor: 100,
      currency: "INR",
      scale: 2,
      accountId: "cash",
      categoryIds: ["food"],
      paymentModeId: "cash-mode",
      id: "transaction-1",
      workspaceId: "workspace-1",
      journalEntryIds: ["journal-1"],
      idempotencyKey: "idem-1",
    } as never, options);

    expect(result.eligible).toBe(true);
    if (!result.eligible) return;
    expect(JSON.stringify(result.draft)).not.toContain("transaction-1");
    expect(JSON.stringify(result.draft)).not.toContain("workspace-1");
    expect(JSON.stringify(result.draft)).not.toContain("journal-1");
    expect(JSON.stringify(result.draft)).not.toContain("idem-1");
  });

  it("marks archived and missing account, category, and payment selections", () => {
    const result = createRepeatDraft({
      type: "expense",
      merchant: "Travel",
      amountMinor: 2500,
      currency: "INR",
      scale: 2,
      accountId: "archived-card",
      categoryIds: ["archived-travel"],
      paymentModeId: "old-mode",
    }, options);

    expect(result.eligible).toBe(true);
    if (!result.eligible) return;
    expect(result.draft.account).toEqual({ id: "archived-card", status: "archived" });
    expect(result.draft.category).toEqual({ id: "archived-travel", status: "archived" });
    expect(result.draft.paymentMode).toEqual({ id: "old-mode", status: "missing" });
  });

  it("marks a parent category reference as not-leaf so it must be replaced", () => {
    const result = createRepeatDraft({
      type: "expense",
      merchant: "Utilities",
      amountMinor: 900,
      currency: "INR",
      scale: 2,
      accountId: "cash",
      categoryIds: ["bills"],
      paymentModeId: "cash-mode",
    }, options);

    expect(result.eligible).toBe(true);
    if (!result.eligible) return;
    expect(result.draft.category).toEqual({ id: "bills", status: "not-leaf" });
  });

  it("marks a split allocation pointing at a parent as not-leaf", () => {
    const result = createRepeatDraft({
      type: "expense",
      merchant: "Utilities",
      amountMinor: 900,
      currency: "INR",
      scale: 2,
      accountId: "cash",
      categoryIds: ["bills"],
      paymentModeId: "cash-mode",
      repeatSplits: [{ categoryId: "bills", amountMinor: 900, note: "" }],
    }, options);

    expect(result.eligible).toBe(true);
    if (!result.eligible) return;
    expect(result.draft.allocations[0]?.categoryStatus).toBe("not-leaf");
  });
});

describe("transaction date controls", () => {
  it("serializes the picker's local calendar components without a UTC round trip", () => {
    const selected = new Date(2025, 0, 1, 0, 15);

    expect(formatLocalFinancialDate(selected)).toBe("2025-01-01");
    expect(dateForFinancialDate("2025-01-01").getDate()).toBe(1);
    expect(dateForFinancialDate("2025-01-01").getMonth()).toBe(0);
    expect(dateForFinancialDate("2025-01-01").getFullYear()).toBe(2025);
  });

  it("keeps the existing financial date when the native picker is cancelled", () => {
    const existing = "2024-12-31";

    expect(
      dateAfterPickerChange(existing, "dismissed", new Date(2025, 0, 1)),
    ).toBe(existing);
    expect(dateAfterPickerChange(existing, "set")).toBe(existing);
    expect(
      dateAfterPickerChange(existing, "set", new Date(2025, 0, 1)),
    ).toBe("2025-01-01");
  });
});

describe("transaction category options", () => {
  const expenses = [
    { id: "food", name: "Food" },
    { id: "travel", name: "Travel" },
  ];
  const incomes = [
    { id: "salary", name: "Salary" },
    { id: "interest", name: "Interest" },
  ];

  it("retains a category only when it exists in the newly active type", () => {
    expect(validCategoryId("salary", incomes)).toBe("salary");
    expect(validCategoryId("food", expenses)).toBe("food");
  });

  it("never silently replaces a stale selection with another category", () => {
    expect(validCategoryId("food", incomes)).toBe("");
    expect(validCategoryId("food", [])).toBe("");
  });
});

describe("entry option sorting", () => {
  it("sorts labels alphabetically without mutating repository options", () => {
    const options = [
      { id: "z", name: "zebra" },
      { id: "b", name: "Banana" },
      { id: "a", name: "apple" },
    ];

    expect(sortEntryOptionsAlphabetically(options).map((option) => option.name))
      .toEqual(["apple", "Banana", "zebra"]);
    expect(options.map((option) => option.id)).toEqual(["z", "b", "a"]);
  });
});
