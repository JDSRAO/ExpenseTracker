import { describe, expect, it } from "vitest";
import {
  createCsvImportProfile,
  parseCsv,
} from "@expense/import-export";
import {
  canCancelImport,
  importSummaryText,
  profileActionConfirmationLabel,
  profileLayoutIssue,
  profileLoadFailureText,
  profileReferenceIssue,
  profileSuggestionLabel,
  profileUsedLabel,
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

  it("labels exact profile matches as suggestions and identifies the profile used", () => {
    expect(profileSuggestionLabel("Bank CSV")).toBe("Matched configuration suggestion: Bank CSV");
    expect(profileUsedLabel("Bank CSV")).toBe("Profile used: Bank CSV (suggestion)");
  });

  it("requires layout correction for changed headers and duplicate normalized layouts", () => {
    const profile = createCsvImportProfile({
      id: "00000000-0000-4000-8000-000000000001",
      workspaceId: "workspace-1",
      name: "Bank CSV",
      layout: { delimiter: ",", headers: ["Date", "Description", "Amount"] },
      configuration: {
        dateFormat: "YYYY-MM-DD",
        decimalSeparator: ".",
        negativeConvention: "MINUS",
        currency: "INR",
        accountId: "account-1",
        categoryId: "category-1",
        columns: [{ sourceColumn: "Date", target: "financialDate" }],
      },
    });
    expect(profileLayoutIssue(profile, parseCsv("Date,Description,Amount,New\n2026-01-01,Coffee,10,Extra"), "workspace-1", ","))
      .toContain("headers or delimiter changed");
    expect(profileLayoutIssue(profile, parseCsv("Date;Description;Amount\n2026-01-01;Coffee;10"), "workspace-1", ";"))
      .toContain("headers or delimiter changed");
  });

  it("requires stale profile references and archive state to be corrected", () => {
    const profile = createCsvImportProfile({
      id: "00000000-0000-4000-8000-000000000002",
      workspaceId: "workspace-1",
      name: "Bank CSV",
      layout: { delimiter: ",", headers: ["Date", "Description", "Amount"] },
      configuration: {
        dateFormat: "YYYY-MM-DD",
        decimalSeparator: ".",
        negativeConvention: "MINUS",
        currency: "INR",
        accountId: "missing-account",
        categoryId: "category-1",
        columns: [{ sourceColumn: "Date", target: "financialDate" }],
      },
    });
    const stale = profileReferenceIssue(profile, "workspace-1", {
      accounts: [{ id: "account-1", name: "Bank", active: true, currency: "INR" }],
      incomeCategories: [],
      expenseCategories: [{ id: "category-1", name: "Food", active: true }],
      categoryReferences: [{ id: "category-1", path: "Food", status: "available" }],
      paymentModes: [],
    });
    expect(stale).toContain("Profile account is unavailable");

    const archived = profileReferenceIssue({ ...profile, archivedAt: "2026-01-01T00:00:00.000Z" }, "workspace-1", {
      accounts: [],
      incomeCategories: [],
      expenseCategories: [],
      categoryReferences: [],
      paymentModes: [],
    });
    expect(archived).toContain("archived");
  });

  it("requires explicit save, update, and archive confirmation", () => {
    expect(profileActionConfirmationLabel("save")).toBe("Confirm save profile?");
    expect(profileActionConfirmationLabel("update")).toBe("Confirm update profile?");
    expect(profileActionConfirmationLabel("archive")).toBe("Confirm archive profile?");
  });

  it("allows cancel outside progress and exposes manual recovery after profile load failure", () => {
    expect(canCancelImport("mapping")).toBe(true);
    expect(canCancelImport("progress")).toBe(false);
    expect(profileLoadFailureText("Saved profile load failed"))
      .toContain("Continue manually or retry profile loading");
  });
});
