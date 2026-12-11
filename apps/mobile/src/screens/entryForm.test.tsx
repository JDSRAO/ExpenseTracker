import { describe, expect, it } from "vitest";
import {
  dateAfterPickerChange,
  dateForFinancialDate,
  formatLocalFinancialDate,
  sortEntryOptionsAlphabetically,
  validCategoryId,
} from "./entryForm";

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
    expect(validCategoryId("food", incomes)).toBe("salary");
    expect(validCategoryId("food", [])).toBe("");
    expect(validCategoryId("food", expenses)).toBe("food");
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
