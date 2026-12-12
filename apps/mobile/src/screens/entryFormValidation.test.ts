import { describe, expect, it } from "vitest";
import {
  classifyEntryRepositoryError,
  firstInvalidEntryField,
  validateEntryForm,
  type EntryFormValues,
} from "./entryFormValidation";

const validValues: EntryFormValues = {
  amount: "12.34",
  currency: "INR",
  scale: 2,
  merchant: "Groceries",
  date: "2025-03-08",
  categoryId: "food",
  accountId: "cash",
  paymentModeId: "cash",
  categories: [{ id: "food", name: "Food" }],
  accounts: [{ id: "cash", name: "Cash" }],
  paymentModes: [{ id: "cash", name: "Cash" }],
};

describe("fast entry validation and error targeting", () => {
  it("chooses the earliest visual target while preserving all field errors", () => {
    const result = validateEntryForm({
      ...validValues,
      amount: "",
      merchant: "",
      date: "not-a-date",
      categoryId: "missing",
      accountId: "missing",
      paymentModeId: "missing",
    });

    expect(Object.keys(result.errors)).toEqual([
      "amount",
      "merchant",
      "date",
      "category",
      "account",
      "paymentMode",
    ]);
    expect(firstInvalidEntryField(result.errors)).toBe("amount");
  });

  it("targets a later-only field error", () => {
    const result = validateEntryForm({
      ...validValues,
      categoryId: "stale-category",
    });

    expect(result.errors).toEqual({
      category: "Choose an available category.",
    });
    expect(firstInvalidEntryField(result.errors)).toBe("category");
  });

  it("clears corrected errors when values are validated again", () => {
    const invalid = validateEntryForm({ ...validValues, amount: "" });
    const corrected = validateEntryForm(validValues);

    expect(invalid.errors.amount).toBeDefined();
    expect(corrected.errors).toEqual({});
    expect(corrected.amountMinor).toBe(1234);
    expect(firstInvalidEntryField(corrected.errors)).toBeUndefined();
  });

  it("keeps an unclassified repository failure general", () => {
    expect(
      classifyEntryRepositoryError(new Error("Disk is unavailable.")),
    ).toEqual({ kind: "general", message: "Disk is unavailable." });
    expect(
      classifyEntryRepositoryError(
        new Error(
          "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
        ),
      ),
    ).toEqual({
      kind: "field",
      errors: {
        paymentMode:
          "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
      },
    });
  });

  it("rejects inactive payment modes while allowing active modes", () => {
    expect(
      validateEntryForm({
        ...validValues,
        paymentModes: [{ id: "cash", name: "Cash", active: false }],
      }).errors.paymentMode,
    ).toBe(
      "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
    );
    expect(
      validateEntryForm({
        ...validValues,
        paymentModes: [{ id: "cash", name: "Cash", active: true }],
      }).errors.paymentMode,
    ).toBeUndefined();
  });
});
