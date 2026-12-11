import { describe, expect, it } from "vitest";
import {
  copyTransactionFilters,
  dateFilterBounds,
  dateFromPicker,
  dateRangeError,
  emptyTransactionFilters,
  isValidFinancialDate,
  pickerDateFromFinancialDate,
  removeTransactionFilter,
  transactionFabProps,
  toggleFilterValue,
  transactionFilterCount,
  transactionQueryFromFilters,
} from "./transactionFilters";

describe("transaction filter selections", () => {
  it("exposes an accessible Add transaction action that opens FastEntry", () => {
    const destinations: string[] = [];
    const props = transactionFabProps((route) => destinations.push(route));

    expect(props).toMatchObject({
      accessibilityRole: "button",
      accessibilityLabel: "Add transaction",
      accessibilityHint: "Opens the fast transaction entry form",
    });
    props.onPress();
    expect(destinations).toEqual(["FastEntry"]);
  });

  it("keeps edits in a draft until the caller applies them", () => {
    const applied = emptyTransactionFilters();
    const draft = copyTransactionFilters(applied);
    const edited = {
      ...draft,
      types: toggleFilterValue(draft.types, "expense"),
      categoryIds: toggleFilterValue(draft.categoryIds, "cat-food"),
      direction: "out" as const,
      date: {
        preset: "custom" as const,
        startDate: "2026-03-01",
        endDate: "2026-03-31",
      },
    };

    expect(applied).toEqual(emptyTransactionFilters());
    expect(transactionFilterCount(edited)).toBe(4);
    expect(
      transactionQueryFromFilters(edited, "coffee", "oldest"),
    ).toMatchObject({
      search: "coffee",
      types: ["expense"],
      categoryIds: ["cat-food"],
      direction: "out",
      startDate: "2026-03-01",
      endDate: "2026-03-31",
      sort: "oldest",
    });
  });

  it("cancels by discarding a draft and resets draft selections", () => {
    const applied = {
      ...emptyTransactionFilters(),
      types: ["income"] as const,
      accountId: "account-1",
    };
    const cancelledDraft = {
      ...copyTransactionFilters(applied),
      types: ["expense"] as const,
    };

    expect(applied.types).toEqual(["income"]);
    expect(cancelledDraft.types).toEqual(["expense"]);
    expect(emptyTransactionFilters()).toEqual({
      types: [],
      categoryIds: [],
      accountId: undefined,
      direction: "all",
      date: { preset: "all" },
    });
  });

  it("removes one applied filter without clearing other filters", () => {
    const active = {
      ...emptyTransactionFilters(),
      types: ["expense", "refund"] as const,
      categoryIds: ["cat-food", "cat-home"] as const,
      accountId: "account-1",
      direction: "out" as const,
    };

    expect(removeTransactionFilter(active, "category", "cat-food")).toMatchObject({
      types: ["expense", "refund"],
      categoryIds: ["cat-home"],
      accountId: "account-1",
      direction: "out",
    });
    expect(removeTransactionFilter(active, "account")).toMatchObject({
      categoryIds: ["cat-food", "cat-home"],
      accountId: undefined,
    });
  });
});

describe("financial date range filters", () => {
  it("round-trips local picker calendar values without shifting the day", () => {
    const localDate = new Date(2026, 2, 8, 0, 15);
    const serialized = dateFromPicker(localDate);
    const restored = pickerDateFromFinancialDate(serialized);

    expect(serialized).toBe("2026-03-08");
    expect(dateFromPicker(restored)).toBe("2026-03-08");
  });

  it("validates custom dates and rejects reversed or impossible ranges", () => {
    expect(isValidFinancialDate("2026-02-28")).toBe(true);
    expect(isValidFinancialDate("2026-02-29")).toBe(false);
    expect(isValidFinancialDate("2026-2-03")).toBe(false);
    expect(
      dateRangeError({
        preset: "custom",
        startDate: "2026-04-02",
        endDate: "2026-04-01",
      }),
    ).toBe("Start date must be on or before the end date.");
    expect(
      dateFilterBounds({
        preset: "custom",
        startDate: "2026-04-02",
        endDate: "2026-04-01",
      }),
    ).toEqual({});
  });

  it("uses inclusive local calendar month bounds, including year boundaries", () => {
    const now = new Date(2026, 0, 12, 23, 30);

    expect(dateFilterBounds({ preset: "this-month" }, now)).toEqual({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(dateFilterBounds({ preset: "last-month" }, now)).toEqual({
      startDate: "2025-12-01",
      endDate: "2025-12-31",
    });
  });
});
