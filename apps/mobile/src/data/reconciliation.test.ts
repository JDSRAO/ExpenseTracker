import { describe, expect, it } from "vitest";
import {
  parseStatementBalance,
  validateReconciliationDate,
} from "./reconciliation";

describe("reconciliation input validation", () => {
  it("parses zero and signed statement balances as exact minor units", () => {
    expect(parseStatementBalance("0.00", "INR")).toEqual({
      valid: true,
      value: { amountMinor: 0, currency: "INR", scale: 2 },
    });
    expect(parseStatementBalance("-125.50", "INR")).toEqual({
      valid: true,
      value: { amountMinor: -12550, currency: "INR", scale: 2 },
    });
  });

  it("rejects excess precision, malformed input, and unsafe values", () => {
    expect(parseStatementBalance("1.001", "INR")).toMatchObject({
      valid: false,
      error: expect.stringContaining("decimal places"),
    });
    expect(parseStatementBalance("1e3", "INR").valid).toBe(false);
    expect(
      parseStatementBalance("999999999999999999999", "INR"),
    ).toMatchObject({
      valid: false,
      error: expect.stringContaining("too large"),
    });
  });

  it("validates statement dates as local calendar dates", () => {
    expect(validateReconciliationDate("2026-02-28")).toBeNull();
    expect(validateReconciliationDate("2026-02-30")).toContain("valid statement date");
  });
});
