import type { RecurringRule } from "./models.js";

export type RecurrencePreviewOptions = {
  readonly rule: RecurringRule;
  readonly through: string;
  readonly limit?: number;
};

function parts(date: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error("A recurrence date must use YYYY-MM-DD");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(parsed.valueOf()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) throw new Error("A recurrence date must be a valid calendar date");
  return { year, month, day };
}

function format(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${date.getUTCFullYear().toString().padStart(4, "0")}-${(date.getUTCMonth() + 1)
    .toString().padStart(2, "0")}-${date.getUTCDate().toString().padStart(2, "0")}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampMonthDay(year: number, month: number, requestedDay: number): string {
  return format(year, month, Math.min(requestedDay, daysInMonth(year, month)));
}

function addCalendarDays(date: string, days: number): string {
  const p = parts(date);
  return format(p.year, p.month, p.day + days);
}

export function nextRecurrenceDate(rule: RecurringRule, after?: string): string | null {
  if (rule.state === "ENDED") return null;
  const anchor = after ?? rule.nextOccurrence ?? rule.startsOn;
  const p = parts(anchor);
  let candidate: string | null = null;

  if (rule.frequency === "DAILY") {
    candidate = addCalendarDays(anchor, rule.interval);
  } else if (rule.frequency === "WEEKLY") {
    const weekdays = [...(rule.weekdays ?? [new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()])]
      .sort((a, b) => a - b);
    if (weekdays.length === 0) throw new Error("A weekly recurrence requires at least one weekday");
    const start = parts(rule.startsOn);
    const startDate = new Date(Date.UTC(start.year, start.month - 1, start.day));
    const startWeek = Math.floor((startDate.valueOf() - startDate.getUTCDay() * 86400000) / (7 * 86400000));
    let week = Math.floor((new Date(Date.UTC(p.year, p.month - 1, p.day)).valueOf()
      - new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() * 86400000) / (7 * 86400000));
    if (week < startWeek) week = startWeek;
    for (let offset = 0; offset < 53; offset += 1) {
      const scheduledWeek = week + rule.interval + offset * rule.interval;
      for (const weekday of weekdays) {
        const probe = new Date((scheduledWeek * 7 + weekday) * 86400000);
        const probeDate = `${probe.getUTCFullYear().toString().padStart(4, "0")}-${(probe.getUTCMonth() + 1).toString().padStart(2, "0")}-${probe.getUTCDate().toString().padStart(2, "0")}`;
        if (probeDate > anchor) {
          candidate = probeDate;
          break;
        }
      }
      if (candidate !== null) break;
    }
  } else if (rule.frequency === "MONTHLY") {
    const requested = rule.monthDay ?? p.day;
    const startOffset = after === undefined ? 0 : 1;
    let monthIndex = p.year * 12 + (p.month - 1) + startOffset * rule.interval;
    while (true) {
      const year = Math.floor(monthIndex / 12);
      const month = (monthIndex % 12) + 1;
      const probe = clampMonthDay(year, month, requested);
      if (probe > anchor) {
        candidate = probe;
        break;
      }
      monthIndex += rule.interval;
    }
  } else {
    const start = parts(rule.startsOn);
    const month = start.month;
    let year = p.year + rule.interval;
    while (true) {
      const probe = clampMonthDay(year, month, rule.monthDay ?? start.day);
      if (probe > anchor) {
        candidate = probe;
        break;
      }
      year += rule.interval;
    }
  }

  if (candidate === null) return null;
  if (candidate < rule.startsOn) candidate = rule.startsOn;
  if (rule.endsOn !== undefined && candidate > rule.endsOn) return null;
  return candidate;
}

export function previewRecurringDates(rule: RecurringRule, through: string, limit?: number): readonly string[] {
  if (rule.state !== "ACTIVE" || through < rule.startsOn) return [];
  const result: string[] = [];
  let cursor = rule.nextOccurrence ?? rule.startsOn;
  const max = Math.min(limit ?? 366, rule.occurrenceLimit ?? 366);
  while (result.length < max) {
    const date = result.length === 0
      ? (cursor >= rule.startsOn ? cursor : rule.startsOn)
      : nextRecurrenceDate({ ...rule, nextOccurrence: cursor }, cursor);
    if (date === null || date > through) break;
    result.push(date);
    cursor = date;
  }
  return result;
}

export const getNextRecurrenceDate = nextRecurrenceDate;
export const previewRecurrenceDates = (rule: RecurringRule, through: string, limit?: number) =>
  previewRecurringDates({ ...rule }, through, limit);
