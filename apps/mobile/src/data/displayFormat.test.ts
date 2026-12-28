import { describe, expect, it } from "vitest";
import {
  displayCalendarDate,
  firstDayOfWeekIndex,
  formatCalendarDate,
  weeklyBudgetRange,
} from "./displayFormat";
import { formatMoney } from "./money";

describe("displayCalendarDate", () => {
  it("formats valid stored dates and falls back to the raw string when malformed", () => {
    expect(displayCalendarDate("2026-12-23", "MM/DD/YYYY")).toBe("12/23/2026");
    expect(displayCalendarDate("23/12/2026", "DD/MM/YYYY")).toBe("23/12/2026");
    expect(displayCalendarDate("2026-13-01", "DD/MM/YYYY")).toBe("2026-13-01");
    expect(displayCalendarDate("not-a-date", "YYYY-MM-DD")).toBe("not-a-date");
  });
});

describe("workspace number presets", () => {
  it("formats Indian grouping in lakhs and crores", () => {
    expect(formatMoney(12432000, "INR", 2, "indian")).toBe("₹1,24,320.00");
    expect(formatMoney(123456789, "INR", 2, "indian")).toBe("₹12,34,567.89");
    expect(formatMoney(-1, "INR", 2, "indian")).toBe("−₹0.01");
  });

  it("formats international grouping with comma and dot", () => {
    expect(formatMoney(12345678, "USD", 2, "international")).toBe("$123,456.78");
    expect(formatMoney(0, "USD", 2, "international")).toBe("$0.00");
  });

  it("formats European grouping with dot and comma", () => {
    expect(formatMoney(12345678, "EUR", 2, "european")).toBe("€123.456,78");
    expect(formatMoney(-5, "EUR", 2, "european")).toBe("−€0,05");
  });

  it("handles zero-decimal currencies such as JPY", () => {
    expect(formatMoney(12345, "JPY", 0, "international")).toBe("JPY 12,345");
    expect(formatMoney(12345, "JPY", 0, "european")).toBe("JPY 12.345");
    expect(formatMoney(7, "JPY", 0, "indian")).toBe("JPY 7");
  });

  it("handles three-decimal currencies such as KWD", () => {
    expect(formatMoney(1234567, "KWD", 3, "european")).toBe("KWD 1.234,567");
    expect(formatMoney(1234567, "KWD", 3, "international")).toBe("KWD 1,234.567");
    expect(formatMoney(5, "KWD", 3, "international")).toBe("KWD 0.005");
  });
});

describe("workspace date formats", () => {
  it("formats the same calendar date in each supported format", () => {
    expect(formatCalendarDate("2024-03-05", "DD/MM/YYYY")).toBe("05/03/2024");
    expect(formatCalendarDate("2024-03-05", "MM/DD/YYYY")).toBe("03/05/2024");
    expect(formatCalendarDate("2024-03-05", "YYYY-MM-DD")).toBe("2024-03-05");
  });

  it("rejects values that are not stored calendar dates", () => {
    expect(() => formatCalendarDate("05/03/2024", "DD/MM/YYYY")).toThrow(
      /calendar date/,
    );
    expect(() => formatCalendarDate("2024-13-01", "YYYY-MM-DD")).toThrow(
      /calendar date/,
    );
  });
});

describe("first day of week", () => {
  it("maps the workspace setting to a calendar column index", () => {
    expect(firstDayOfWeekIndex("sunday")).toBe(0);
    expect(firstDayOfWeekIndex("monday")).toBe(1);
  });
});

describe("weekly budget range", () => {
  it("runs Monday to Sunday for any day in the week", () => {
    expect(weeklyBudgetRange("2025-01-15")).toEqual({
      start: "2025-01-13",
      end: "2025-01-19",
    });
    expect(weeklyBudgetRange("2025-01-13")).toEqual({
      start: "2025-01-13",
      end: "2025-01-19",
    });
    expect(weeklyBudgetRange("2025-01-19")).toEqual({
      start: "2025-01-13",
      end: "2025-01-19",
    });
  });

  it("crosses month and year boundaries", () => {
    expect(weeklyBudgetRange("2025-01-01")).toEqual({
      start: "2024-12-30",
      end: "2025-01-05",
    });
    expect(weeklyBudgetRange("2024-02-29")).toEqual({
      start: "2024-02-26",
      end: "2024-03-03",
    });
  });

  it("rejects values that are not stored calendar dates", () => {
    expect(() => weeklyBudgetRange("15/01/2025")).toThrow(/YYYY-MM-DD/);
  });
});
