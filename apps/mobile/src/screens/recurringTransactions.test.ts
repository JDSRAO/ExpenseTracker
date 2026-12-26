import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  endConfirmationCopy,
  recurrenceValidation,
  recurringGenerationFailureMessage,
  validLocalFinancialDate,
} from "./recurringTransactions";

describe("recurring mobile helpers", () => {
  it("renders no in-body title in RecurringTransactionsScreen; the native header is the only title", () => {
    const source = readFileSync(new URL("./RecurringTransactionsScreen.tsx", import.meta.url), "utf8");
    expect(source).not.toMatch(/title="Recurring transactions"/);
    expect(source).not.toMatch(/>Recurring transactions</);
  });

  it("validates local calendar dates and rejects leap-day-style invalid dates", () => {
    expect(validLocalFinancialDate("2024-02-29")).toBe(true);
    expect(validLocalFinancialDate("2025-02-29")).toBe(false);
    expect(validLocalFinancialDate("2026-13-01")).toBe(false);
  });

  it("rejects invalid ends, intervals, month days, and limits", () => {
    expect(recurrenceValidation({
      startsOn: "2026-02-30",
      endsOn: "",
      interval: "1",
      monthDay: "",
      occurrenceLimit: "",
    })).toContain("valid start date");
    expect(recurrenceValidation({
      startsOn: "2026-04-30",
      endsOn: "2026-04-01",
      interval: "1",
      monthDay: "",
      occurrenceLimit: "",
    })).toContain("may not precede");
    expect(recurrenceValidation({
      startsOn: "2026-04-30",
      endsOn: "",
      interval: "0",
      monthDay: "32",
      occurrenceLimit: "0",
    })).toContain("interval");
  });

  it("allows an offline preview and generation workflow", () => {
    expect(recurrenceValidation({
      startsOn: "2026-04-30",
      endsOn: "",
      interval: "1",
      monthDay: "31",
      occurrenceLimit: "12",
    })).toBe("");
  });

  it("keeps generation failures as a retryable local error", () => {
    expect(recurringGenerationFailureMessage(new Error("Database write failed")))
      .toBe("Database write failed");
  });

  it("requires a destructive confirmation copy before ending", () => {
    expect(endConfirmationCopy()).toEqual({
      title: "End recurring rule?",
      message: "Future occurrences will stop. Generated transactions and journals remain unchanged.",
      confirmLabel: "End rule",
    });
  });
});
