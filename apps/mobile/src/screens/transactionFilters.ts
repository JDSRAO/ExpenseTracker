import type { DateFormat } from "@expense/domain";
import { formatCalendarDate } from "../data/displayFormat";
import type { TransactionQuery, TransactionType, TransactionView } from "../data/types";

export type TransactionPeriodSection = {
  key: string;
  title: string;
  data: TransactionView[];
};

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function transactionPeriodTitle(date: string, dateFormat: DateFormat): string {
  if (!isValidFinancialDate(date)) return date;
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const localNoon = new Date(year, month - 1, day, 12);
  return `${weekdayLabels[localNoon.getDay()]}, ${formatCalendarDate(date, dateFormat)}`;
}

export function groupTransactionsByPeriod(
  transactions: readonly TransactionView[],
  dateFormat: DateFormat,
): readonly TransactionPeriodSection[] {
  const groups = new Map<string, TransactionView[]>();
  for (const transaction of transactions) {
    const existing = groups.get(transaction.date);
    if (existing) {
      existing.push(transaction);
    } else {
      groups.set(transaction.date, [transaction]);
    }
  }
  return Array.from(groups, ([date, data]) => ({
    key: date,
    title: transactionPeriodTitle(date, dateFormat),
    data,
  }));
}

export type DateFilter =
  | { preset: "all" | "this-month" | "last-month" }
  | { preset: "custom"; startDate: string; endDate: string };

export type TransactionFilterSelection = {
  types: readonly TransactionType[];
  categoryIds: readonly string[];
  accountId: string | undefined;
  direction: TransactionQuery["direction"];
  date: DateFilter;
};

export type TransactionFilterKey =
  | "type"
  | "category"
  | "account"
  | "direction"
  | "date";

export function transactionFabProps(
  navigate: (route: "FastEntry") => void,
): {
  accessibilityRole: "button";
  accessibilityLabel: string;
  accessibilityHint: string;
  onPress: () => void;
} {
  return {
    accessibilityRole: "button",
    accessibilityLabel: "Add transaction",
    accessibilityHint: "Opens the fast transaction entry form",
    onPress: () => navigate("FastEntry"),
  };
}

export function emptyTransactionFilters(): TransactionFilterSelection {
  return {
    types: [],
    categoryIds: [],
    accountId: undefined,
    direction: "all",
    date: { preset: "all" },
  };
}

export function copyTransactionFilters(
  selection: TransactionFilterSelection,
): TransactionFilterSelection {
  return {
    ...selection,
    types: [...selection.types],
    categoryIds: [...selection.categoryIds],
    date: { ...selection.date },
  };
}

export function toggleFilterValue<T extends string>(
  values: readonly T[],
  value: T,
): readonly T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export function removeTransactionFilter(
  selection: TransactionFilterSelection,
  key: TransactionFilterKey,
  value?: string,
): TransactionFilterSelection {
  if (key === "type") {
    return {
      ...selection,
      types: selection.types.filter((item) => item !== value),
    };
  }
  if (key === "category") {
    return {
      ...selection,
      categoryIds: selection.categoryIds.filter((item) => item !== value),
    };
  }
  if (key === "account") return { ...selection, accountId: undefined };
  if (key === "direction") return { ...selection, direction: "all" };
  return { ...selection, date: { preset: "all" } };
}

export function transactionFilterCount(
  selection: TransactionFilterSelection,
): number {
  return (
    selection.types.length +
    selection.categoryIds.length +
    Number(selection.accountId !== undefined) +
    Number(selection.direction !== "all") +
    Number(selection.date.preset !== "all")
  );
}

// Counts filter groups (Type, Category, Account, Direction, Date), not individual
// selected values. Used for the Filters badge and label so they match the groups
// shown in the applied-filter summary.
export function transactionFilterGroupCount(
  selection: TransactionFilterSelection,
): number {
  return (
    Number(selection.types.length > 0) +
    Number(selection.categoryIds.length > 0) +
    Number(selection.accountId !== undefined) +
    Number(selection.direction !== "all") +
    Number(selection.date.preset !== "all")
  );
}

export function isValidFinancialDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function dateFromPicker(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function pickerDateFromFinancialDate(value: string): Date {
  const parts = value.split("-");
  const year = Number(parts[0] ?? 0);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function dateRangeError(date: DateFilter): string {
  if (date.preset !== "custom") return "";
  if (
    !isValidFinancialDate(date.startDate) ||
    !isValidFinancialDate(date.endDate)
  ) {
    return "Choose valid start and end dates.";
  }
  if (date.startDate > date.endDate) {
    return "Start date must be on or before the end date.";
  }
  return "";
}

function monthBounds(year: number, month: number): {
  startDate: string;
  endDate: string;
} {
  const start = new Date(0);
  start.setFullYear(year, month, 1);
  start.setHours(12, 0, 0, 0);
  const end = new Date(0);
  end.setFullYear(year, month + 1, 0);
  end.setHours(12, 0, 0, 0);
  return { startDate: dateFromPicker(start), endDate: dateFromPicker(end) };
}

export function dateFilterBounds(
  date: DateFilter,
  now: Date = new Date(),
): { startDate?: string; endDate?: string } {
  if (date.preset === "all") return {};
  if (date.preset === "custom") {
    if (dateRangeError(date)) return {};
    return { startDate: date.startDate, endDate: date.endDate };
  }
  const year = now.getFullYear();
  const month = now.getMonth() + (date.preset === "last-month" ? -1 : 0);
  return monthBounds(year, month);
}

export function transactionQueryFromFilters(
  selection: TransactionFilterSelection,
  search: string,
  sort: TransactionQuery["sort"],
  now: Date = new Date(),
): TransactionQuery {
  return {
    search,
    types: [...selection.types],
    categoryIds: [...selection.categoryIds],
    ...(selection.accountId ? { accountId: selection.accountId } : {}),
    ...dateFilterBounds(selection.date, now),
    direction: selection.direction,
    sort,
  };
}
