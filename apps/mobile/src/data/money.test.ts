import { describe, expect, it } from "vitest";
import { formatMoney, parseExactMoney } from "./money";

describe("exact mobile money", () => {
  it("parses decimal text directly into integer minor units", () => {
    expect(parseExactMoney("123.45", "INR", 2)).toEqual({
      amountMinor: 12345,
      currency: "INR",
      scale: 2,
    });
    expect(parseExactMoney("0.01", "INR", 2).amountMinor).toBe(1);
  });

  it("rejects excessive precision, zero, and unsafe values", () => {
    expect(() => parseExactMoney("1.001", "INR", 2)).toThrow(/decimal places/);
    expect(() => parseExactMoney("0.00", "INR", 2)).toThrow(
      /greater than zero/,
    );
    expect(() => parseExactMoney("999999999999999999999", "INR", 2)).toThrow(
      /too large/,
    );
  });

  it("formats using integer division and grouping", () => {
    expect(formatMoney(12432000, "INR", 2, "indian")).toBe("₹1,24,320.00");
    expect(formatMoney(-1, "INR", 2, "indian")).toBe("−₹0.01");
  });
});
