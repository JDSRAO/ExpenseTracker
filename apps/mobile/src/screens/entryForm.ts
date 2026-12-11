import type { EntryOption } from "../data/types";

function padDatePart(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatLocalFinancialDate(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

export function dateForFinancialDate(value: string): Date {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return new Date(year, month - 1, day, 12);
}

export function dateAfterPickerChange(
  currentDate: string,
  eventType: string,
  selectedDate?: Date,
): string {
  if (eventType !== "set" || !selectedDate) return currentDate;
  return formatLocalFinancialDate(selectedDate);
}

export function validCategoryId(
  currentId: string,
  activeCategories: readonly EntryOption[],
): string {
  return activeCategories.some((category) => category.id === currentId)
    ? currentId
    : (activeCategories[0]?.id ?? "");
}

export function sortEntryOptionsAlphabetically(
  options: readonly EntryOption[],
): readonly EntryOption[] {
  return [...options].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}
