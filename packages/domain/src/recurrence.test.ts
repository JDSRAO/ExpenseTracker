import { describe, expect, it } from "vitest";
import type { RecurringRule } from "./models.js";
import { clampMonthDay, previewRecurringDates, nextRecurrenceDate } from "./recurrence.js";

function rule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    workspaceId: "00000000-0000-4000-8000-000000000002",
    templateTransactionId: "00000000-0000-4000-8000-000000000003",
    frequency: "DAILY",
    interval: 1,
    startsOn: "2024-01-01",
    state: "ACTIVE",
    missedDateBehavior: "SKIP",
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
    schemaVersion: 11,
    source: "test",
    sync: {
      revision: 0,
      originClientId: "00000000-0000-4000-8000-000000000004",
      updatedByClientId: "00000000-0000-4000-8000-000000000004",
      changeId: "00000000-0000-4000-8000-000000000005",
      status: "local-only",
      dependsOnChangeIds: [],
    },
    ...overrides,
  };
}

describe("recurrence calendar contracts", () => {
  it("uses calendar dates for daily and weekly schedules", () => {
    expect(nextRecurrenceDate(rule({ startsOn: "2024-03-09" }), "2024-03-09")).toBe("2024-03-10");
    expect(nextRecurrenceDate(rule({
      frequency: "WEEKLY",
      interval: 1,
      weekdays: [1, 5],
      startsOn: "2024-01-01",
    }), "2024-01-01")).toBe("2024-01-05");
  });

  it("clamps month-end and supports leap years", () => {
    expect(clampMonthDay(2023, 2, 31)).toBe("2023-02-28");
    expect(clampMonthDay(2024, 2, 29)).toBe("2024-02-29");
    expect(nextRecurrenceDate(rule({
      frequency: "MONTHLY",
      monthDay: 31,
      startsOn: "2024-01-31",
    }), "2024-01-31")).toBe("2024-02-29");
  });

  it("handles yearly leap and DST without duration arithmetic", () => {
    expect(nextRecurrenceDate(rule({
      frequency: "YEARLY",
      monthDay: 29,
      startsOn: "2024-02-29",
    }), "2024-02-29")).toBe("2025-02-28");
    expect(nextRecurrenceDate(rule({
      startsOn: "2024-03-09",
      nextOccurrence: "2024-03-09",
    }), "2024-03-09")).toBe("2024-03-10");
  });

  it("previews inclusive occurrences and honors pause/end", () => {
    expect(previewRecurringDates(rule({ startsOn: "2024-01-01", occurrenceLimit: 3 }), "2024-01-03"))
      .toEqual(["2024-01-01", "2024-01-02", "2024-01-03"]);
    expect(previewRecurringDates(rule({ state: "PAUSED", startsOn: "2024-01-01" }), "2024-01-03")).toEqual([]);
  });
});
