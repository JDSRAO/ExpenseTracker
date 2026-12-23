import { describe, expect, it } from "vitest";
import {
  mobilePeriodHeading,
  resolveMobilePeriod,
  validateCustomRange,
} from "./period";

describe("mobile period contracts", () => {
  it("returns local current-month boundaries", () => {
    expect(resolveMobilePeriod(
      { kind: "CURRENT_MONTH" },
      new Date(2026, 2, 17, 23, 45),
    )).toEqual({
      preset: "CUSTOM",
      from: "2026-03-01",
      through: "2026-03-31",
    });
  });

  it("returns local last-month boundaries across month and year changes", () => {
    expect(resolveMobilePeriod(
      { kind: "LAST_MONTH" },
      new Date(2026, 2, 17, 23, 45),
    )).toEqual({
      preset: "CUSTOM",
      from: "2026-02-01",
      through: "2026-02-28",
    });
    expect(resolveMobilePeriod(
      { kind: "LAST_MONTH" },
      new Date(2026, 0, 17, 23, 45),
    )).toEqual({
      preset: "CUSTOM",
      from: "2025-12-01",
      through: "2025-12-31",
    });
  });

  it("accepts custom ranges and rejects start-after-end ranges", () => {
    expect(validateCustomRange({
      kind: "CUSTOM",
      from: "2026-04-10",
      through: "2026-04-10",
    })).toEqual({ valid: true });
    expect(validateCustomRange({
      kind: "CUSTOM",
      from: "2026-05-10",
      through: "2026-05-09",
    })).toEqual({
      valid: false,
      error: "Start date must not be after end date.",
    });
  });

  it("rejects invalid custom calendar dates before repository loading", () => {
    expect(validateCustomRange({
      kind: "CUSTOM",
      from: "2026-02-30",
      through: "2026-03-01",
    }).valid).toBe(false);
  });

  it("preserves no-argument dashboard behavior with all-time range", () => {
    expect(resolveMobilePeriod(undefined)).toEqual({ preset: "ALL_TIME" });
  });

  it("provides stable current and last-month Overview headings", () => {
    expect(mobilePeriodHeading(
      { kind: "CURRENT_MONTH" },
      new Date(2026, 11, 23, 10, 0),
    )).toEqual({
      heading: "December 2026",
      rangeLabel: "December 1–31, 2026",
    });
    expect(mobilePeriodHeading(
      { kind: "LAST_MONTH" },
      new Date(2026, 0, 5, 10, 0),
    )).toEqual({
      heading: "December 2025",
      rangeLabel: "December 1–31, 2025",
    });
  });
});
