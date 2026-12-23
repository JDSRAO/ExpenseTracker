import type { DateRange } from "@expense/reporting";
import { assertFinancialDate } from "@expense/validation";
import type { MobilePeriod } from "./types";

export type CustomRangeValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly error: string };

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function localDateString(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function validateCustomRange(
  period: Extract<MobilePeriod, { kind: "CUSTOM" }>,
): CustomRangeValidation {
  try {
    assertFinancialDate(period.from, "period.from");
    assertFinancialDate(period.through, "period.through");
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Enter valid local dates.",
    };
  }
  if (period.from > period.through) {
    return {
      valid: false,
      error: "Start date must not be after end date.",
    };
  }
  return { valid: true };
}

export function resolveMobilePeriod(
  period: MobilePeriod | undefined,
  now: Date = new Date(),
): DateRange {
  if (period === undefined) return { preset: "ALL_TIME" };

  if (period.kind === "CUSTOM") {
    const validation = validateCustomRange(period);
    if (!validation.valid) throw new Error(validation.error);
    return {
      preset: "CUSTOM",
      from: period.from,
      through: period.through,
    };
  }

  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  if (period.kind === "CURRENT_MONTH") {
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    return {
      preset: "CUSTOM",
      from: localDateString(year, monthIndex + 1, 1),
      through: localDateString(year, monthIndex + 1, lastDay),
    };
  }

  const lastMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
  const lastMonthYear = monthIndex === 0 ? year - 1 : year;
  const lastDay = new Date(lastMonthYear, lastMonthIndex + 1, 0).getDate();
  return {
    preset: "CUSTOM",
    from: localDateString(lastMonthYear, lastMonthIndex + 1, 1),
    through: localDateString(lastMonthYear, lastMonthIndex + 1, lastDay),
  };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function monthName(monthIndex: number): string {
  return MONTH_NAMES[monthIndex] ?? "";
}

export function mobilePeriodHeading(
  period: MobilePeriod,
  now: Date = new Date(),
): { heading: string; rangeLabel: string } {
  const range = resolveMobilePeriod(period, now);
  if (range.preset === "ALL_TIME") {
    return { heading: "All time", rangeLabel: "All posted activity" };
  }

  const fromParts = range.from.split("-").map(Number);
  const throughParts = range.through.split("-").map(Number);
  const fromYear = fromParts[0] ?? 0;
  const fromMonth = fromParts[1] ?? 0;
  const fromDay = fromParts[2] ?? 0;
  const throughYear = throughParts[0] ?? 0;
  const throughMonth = throughParts[1] ?? 0;
  const throughDay = throughParts[2] ?? 0;

  if (
    period.kind !== "CUSTOM" &&
    fromYear === throughYear &&
    fromMonth === throughMonth &&
    fromDay === 1
  ) {
    const lastDay = new Date(fromYear, fromMonth, 0).getDate();
    if (throughDay === lastDay) {
      return {
        heading: `${monthName(fromMonth - 1)} ${fromYear}`,
        rangeLabel: `${monthName(fromMonth - 1)} ${fromDay}–${throughDay}, ${throughYear}`,
      };
    }
  }

  return {
    heading: "Custom range",
    rangeLabel: `${monthName(fromMonth - 1)} ${fromDay}, ${fromYear} – ${monthName(throughMonth - 1)} ${throughDay}, ${throughYear}`,
  };
}
