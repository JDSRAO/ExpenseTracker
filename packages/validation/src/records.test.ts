import { describe, expect, it } from "vitest";
import type { Account, DebtGoal, SavingsGoal, Workspace } from "@expense/domain";
import {
  assertCategory,
  assertCategoryParentAssignment,
  assertDebtGoal,
  assertSavingsGoal,
  assertWorkspace,
} from "./records";

const category = {
  id: "00000000-0000-4000-8000-000000000001",
  workspaceId: "00000000-0000-4000-8000-000000000002",
  createdAt: "2026-12-12T00:00:00.000Z",
  updatedAt: "2026-12-12T00:00:00.000Z",
  schemaVersion: 1,
  source: "category-test",
  sync: {
    revision: 0,
    originClientId: "00000000-0000-4000-8000-000000000003",
    updatedByClientId: "00000000-0000-4000-8000-000000000003",
    changeId: "00000000-0000-4000-8000-000000000004",
    status: "local-only" as const,
    dependsOnChangeIds: [],
  },
  name: "Food",
  type: "EXPENSE" as const,
  color: "#15803D",
  icon: "food",
  active: true,
};

describe("assertCategory", () => {
  it("accepts a durable category with accessible presentation metadata", () => {
    expect(() => assertCategory(category)).not.toThrow();
  });

  it("rejects blank names and invalid colors", () => {
    expect(() => assertCategory({ ...category, name: " " })).toThrow(
      "category name is required",
    );
    expect(() => assertCategory({ ...category, color: "green" })).toThrow(
      "category color must be a six-digit hex color",
    );
  });
});

describe("assertCategoryParentAssignment (two-level hierarchy)", () => {
  const workspaceId = "00000000-0000-4000-8000-000000000002";
  const id = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
  const make = (n: number, parentN?: number, type: "EXPENSE" | "INCOME" = "EXPENSE") => ({
    ...category,
    id: id(n),
    workspaceId,
    name: `Category ${n}`,
    type,
    parentId: parentN === undefined ? undefined : id(parentN),
  });
  const top = make(1);
  const child = make(2, 1);
  const standalone = make(3);
  const categories = [top, child, standalone];

  it("accepts a standalone category and a depth-2 child under a top-level parent", () => {
    expect(() => assertCategoryParentAssignment(top, categories)).not.toThrow();
    expect(() => assertCategoryParentAssignment(child, categories)).not.toThrow();
    expect(() => assertCategoryParentAssignment(make(4, 3), categories)).not.toThrow();
  });

  it("rejects a level-2 category as a parent", () => {
    expect(() => assertCategoryParentAssignment(make(5, 2), categories)).toThrow(
      "Only a top-level category can be a parent",
    );
  });

  it("rejects a third-level relation even when its parent is a valid level-1 category", () => {
    // Grandchild created under child (depth 2): the new relation would be depth 3.
    expect(() => assertCategoryParentAssignment(make(6, 2), categories)).toThrow(
      "Only a top-level category can be a parent",
    );
  });

  it("rejects reparenting a top-level category that already has children under another category", () => {
    // `top` has child `child`; moving `top` under `standalone` would make `child` depth 3.
    const moved = { ...top, parentId: id(3) };
    expect(() => assertCategoryParentAssignment(moved, categories)).toThrow(
      "Categories support at most two levels",
    );
  });

  it("rejects self-parenting, cycles, and cross-type or cross-workspace parents", () => {
    expect(() => assertCategoryParentAssignment({ ...standalone, parentId: id(3) }, categories)).toThrow(
      "own parent",
    );
    expect(() => assertCategoryParentAssignment({ ...top, parentId: id(2) }, categories)).toThrow(
      "cycle or self-parent",
    );
    expect(() => assertCategoryParentAssignment(make(7, 1, "INCOME"), categories)).toThrow(
      "same workspace and have the same type",
    );
    const otherWorkspace = { ...make(8), workspaceId: "00000000-0000-4000-8000-000000000009" };
    expect(() => assertCategoryParentAssignment(make(9, 8), [...categories, otherWorkspace])).toThrow(
      "same workspace and have the same type",
    );
  });

  it("rejects an archived parent", () => {
    const archivedTop = { ...top, active: false, archivedAt: "2026-12-13T00:00:00.000Z" };
    expect(() => assertCategoryParentAssignment(make(10, 1), [archivedTop, child, standalone])).toThrow(
      "An archived category cannot be used as a parent",
    );
  });
});

describe("assertWorkspace display formats", () => {
  const workspace: Workspace = {
    id: "00000000-0000-4000-8000-000000000020",
    workspaceId: "00000000-0000-4000-8000-000000000020",
    createdAt: "2026-12-12T00:00:00.000Z",
    updatedAt: "2026-12-12T00:00:00.000Z",
    schemaVersion: 14,
    source: "workspace-test",
    sync: category.sync,
    name: "Personal",
    reportingCurrency: "INR",
    timeZone: "Asia/Kolkata",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "indian",
    firstDayOfWeek: "monday",
  };

  it("accepts the three display formats without a locale", () => {
    expect(() => assertWorkspace(workspace)).not.toThrow();
  });

  it("rejects unknown display format values", () => {
    expect(() => assertWorkspace({ ...workspace, dateFormat: "DD.MM.YYYY" } as unknown as Workspace)).toThrow(/dateFormat/);
    expect(() => assertWorkspace({ ...workspace, numberFormat: "en-IN" } as unknown as Workspace)).toThrow(/numberFormat/);
    expect(() => assertWorkspace({ ...workspace, firstDayOfWeek: "saturday" } as unknown as Workspace)).toThrow(/firstDayOfWeek/);
  });

  it("rejects missing display format values", () => {
    const withoutDate: Partial<Workspace> = { ...workspace };
    delete withoutDate.dateFormat;
    expect(() => assertWorkspace(withoutDate as Workspace)).toThrow(/dateFormat/);
  });
});

describe("goal record validation", () => {
  const savingsAccount: Account = {
    ...category,
    id: "00000000-0000-4000-8000-000000000010",
    name: "Emergency reserve",
    type: "SAVINGS",
    classification: "ASSET",
    currency: "USD",
    scale: 2,
  };
  const liabilityAccount: Account = {
    ...category,
    id: "00000000-0000-4000-8000-000000000011",
    name: "Card",
    type: "CREDIT_CARD",
    classification: "LIABILITY",
    currency: "USD",
    scale: 2,
  };
  const savings: SavingsGoal = {
    ...category,
    id: "00000000-0000-4000-8000-000000000012",
    name: "Vacation",
    accountId: savingsAccount.id,
    targetAmount: { amountMinor: 100000, currency: "USD", scale: 2 },
    allocation: { amountMinor: 25000, currency: "USD", scale: 2 },
  };
  const debt: DebtGoal = {
    ...category,
    id: "00000000-0000-4000-8000-000000000013",
    name: "Pay card",
    accountId: liabilityAccount.id,
    startingBalance: { amountMinor: 50000, currency: "USD", scale: 2 },
    targetBalance: { amountMinor: 0, currency: "USD", scale: 2 },
  };

  it("accepts same-currency asset and liability goals", () => {
    expect(() => assertSavingsGoal(savings, savingsAccount)).not.toThrow();
    expect(() => assertDebtGoal(debt, liabilityAccount)).not.toThrow();
  });

  it("rejects wrong classifications, account currencies, and unsupported currency targets", () => {
    expect(() => assertSavingsGoal(savings, { ...liabilityAccount, id: savingsAccount.id })).toThrow(/asset account/);
    expect(() => assertDebtGoal(debt, { ...savingsAccount, id: liabilityAccount.id })).toThrow(/liability account/);
    expect(() => assertSavingsGoal({
      ...savings,
      allocation: { amountMinor: 1, currency: "XXX", scale: 2 },
    }, savingsAccount)).toThrow(/supported ISO 4217/);
  });

  it("rejects floating money, negative targets, and targets above starting debt", () => {
    expect(() => assertDebtGoal({
      ...debt,
      targetBalance: { amountMinor: 50001, currency: "USD", scale: 2 },
    }, liabilityAccount)).toThrow(/must not exceed/);
    expect(() => assertSavingsGoal({
      ...savings,
      allocation: { amountMinor: 1.5, currency: "USD", scale: 2 },
    }, savingsAccount)).toThrow(/safe non-negative integer/);
  });
});
