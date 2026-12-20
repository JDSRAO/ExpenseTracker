import { describe, expect, it } from "vitest";
import {
  canCancelImport,
  importSummaryText,
  setColumnMapping,
  validateMappingSelections,
} from "./guidedImport";

describe("guided CSV import helpers", () => {
  it("changes explicit column mappings without inferring targets", () => {
    expect(setColumnMapping([], "Date", "financialDate")).toEqual([
      { sourceColumn: "Date", target: "financialDate" },
    ]);
    expect(setColumnMapping([{ sourceColumn: "Date", target: "financialDate" }], "Date", "")).toEqual([]);
  });

  it("requires account, category and currency confirmation", () => {
    expect(validateMappingSelections({
      accountId: "",
      categoryId: "",
      currency: "",
      mappings: [],
    })).toBe("Select an account explicitly.");
    expect(validateMappingSelections({
      accountId: "account-1",
      categoryId: "",
      currency: "",
      mappings: [],
    })).toBe("Select a category explicitly.");
    expect(validateMappingSelections({
      accountId: "account-1",
      categoryId: "category-1",
      currency: "",
      mappings: [],
    })).toBe("Enter or map an explicit currency code.");
    expect(validateMappingSelections({
      accountId: "account-1",
      categoryId: "category-1",
      currency: "INR",
      mappings: [],
    })).toBeNull();
  });

  it("allows cancellation before progress but not while posting", () => {
    expect(canCancelImport("mapping")).toBe(true);
    expect(canCancelImport("confirm")).toBe(true);
    expect(canCancelImport("progress")).toBe(false);
  });

  it("shows every row disposition in the summary", () => {
    expect(importSummaryText(10, 6, 2, 1, 1, 0)).toBe(
      "10 rows: 6 imported, 2 rejected, 1 duplicate, 1 skipped, 0 failed",
    );
  });
});
