import type { DateFormat, FirstDayOfWeek, NumberFormatPreset } from "@expense/domain";
import { resolveBudgetPeriod } from "@expense/ledger";

/*
 * Pure display helpers. Amounts are always rendered from integer minor units and the
 * currency scale; nothing here performs floating-point money arithmetic. Dates are
 * rendered from stored YYYY-MM-DD strings by string manipulation, so device time zones
 * never shift a financial date.
 */

const SEPARATORS: Readonly<Record<NumberFormatPreset, { readonly group: string; readonly decimal: string }>> = {
  indian: { group: ",", decimal: "." },
  international: { group: ",", decimal: "." },
  european: { group: ".", decimal: "," },
};

function groupWhole(whole: string, preset: NumberFormatPreset): string {
  // Indian grouping: last three digits, then pairs (12,34,567).
  // International and European grouping: threes (1,234,567 / 1.234.567).
  const pattern =
    preset === "indian" ? /\B(?=(\d{2})*\d{3}(?!\d))/g : /\B(?=(\d{3})+(?!\d))/g;
  return whole.replace(pattern, SEPARATORS[preset].group);
}

/**
 * Renders a signed integer minor-unit amount with the currency symbol (or code prefix),
 * grouping, and decimal separator of the workspace number preset.
 */
export function formatMinorAmount(
  amountMinor: number,
  scale: number,
  preset: NumberFormatPreset,
): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error("Amount must be a safe integer.");
  }
  if (!Number.isSafeInteger(scale) || scale < 0 || scale > 9) {
    throw new Error("Currency scale is invalid.");
  }
  const digits = BigInt(Math.abs(amountMinor)).toString().padStart(scale + 1, "0");
  const whole = scale === 0 ? digits : digits.slice(0, -scale);
  const fraction = scale === 0 ? "" : digits.slice(-scale);
  const grouped = groupWhole(whole, preset);
  const rendered = fraction
    ? `${grouped}${SEPARATORS[preset].decimal}${fraction}`
    : grouped;
  return `${amountMinor < 0 ? "−" : ""}${rendered}`;
}

const ISO_CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Renders a stored YYYY-MM-DD financial date in the workspace date format.
 * Throws when the input is not a stored calendar date.
 */
export function formatCalendarDate(isoDate: string, format: DateFormat): string {
  const match = ISO_CALENDAR_DATE.exec(isoDate);
  if (match === null) {
    throw new Error("Date must be a calendar date in YYYY-MM-DD format.");
  }
  const [, year, month, day] = match as unknown as [string, string, string, string];
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  if (monthNumber < 1 || monthNumber > 12 || dayNumber < 1 || dayNumber > 31) {
    throw new Error("Date must be a calendar date in YYYY-MM-DD format.");
  }
  switch (format) {
    case "DD/MM/YYYY":
      return `${day}/${month}/${year}`;
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    case "YYYY-MM-DD":
      return `${year}-${month}-${day}`;
  }
}

/**
 * UI-safe variant: renders a stored date in the workspace format, or returns the raw stored
 * string unchanged when it is not a valid YYYY-MM-DD calendar date, so a bad row never
 * breaks a screen.
 */
export function displayCalendarDate(storedDate: string, format: DateFormat): string {
  try {
    return formatCalendarDate(storedDate, format);
  } catch {
    return storedDate;
  }
}

/**
 * Column index (0 = Sunday, 1 = Monday) for calendar grids. Display-only: weekly budget
 * periods are always Monday-based and do not use this value.
 */
export function firstDayOfWeekIndex(firstDayOfWeek: FirstDayOfWeek): 0 | 1 {
  return firstDayOfWeek === "sunday" ? 0 : 1;
}

/**
 * Monday-to-Sunday week containing a stored YYYY-MM-DD date. Weekly budgets always use this
 * range (see resolveBudgetPeriod in @expense/ledger), whatever the display first day is.
 */
export function weeklyBudgetRange(isoDate: string): { readonly start: string; readonly end: string } {
  // Delegates to the ledger so the displayed note cannot drift from the real budget period.
  const { start, end } = resolveBudgetPeriod({ periodType: "WEEKLY", startsOn: isoDate, endsOn: isoDate }, isoDate);
  return { start, end };
}
