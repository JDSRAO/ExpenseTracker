import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPENSE_REMINDER_PREFERENCE,
  EXPENSE_REMINDER_NOTIFICATION_ID,
  EXPENSE_REMINDER_STORAGE_KEY,
  createDefaultReminderPreference,
  isValidReminderTime,
  parseReminderPreference,
  reconcileReminderContract,
  serializeReminderPreference,
  type ExpenseReminderPreference,
} from "./reminderContract";

const enabledPreference: ExpenseReminderPreference = {
  enabled: true,
  hour: 20,
  minute: 30,
  lastSchedulingStatus: "scheduled",
};

describe("expense reminder contract", () => {
  it("defaults to off at 20:30 with an idle scheduling status", () => {
    expect(createDefaultReminderPreference()).toEqual({
      enabled: false,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "idle",
    });
    expect(DEFAULT_EXPENSE_REMINDER_PREFERENCE.enabled).toBe(false);
  });

  it("uses stable device-local storage and notification identity", () => {
    expect(EXPENSE_REMINDER_STORAGE_KEY).toBe(
      "@expense-tracker/expense-entry-reminder",
    );
    expect(EXPENSE_REMINDER_NOTIFICATION_ID).toBe(
      "expense-entry-daily-reminder-v1",
    );
  });

  it("validates local wall-clock values", () => {
    expect(isValidReminderTime(20, 30)).toBe(true);
    expect(isValidReminderTime(23, 59)).toBe(true);
    expect(isValidReminderTime(24, 0)).toBe(false);
    expect(isValidReminderTime(20, 60)).toBe(false);
  });

  it("round-trips preference JSON and safely falls back for corrupt values", () => {
    const serialized = serializeReminderPreference(enabledPreference);
    expect(parseReminderPreference(serialized)).toEqual(enabledPreference);
    expect(parseReminderPreference("{bad json")).toEqual(
      DEFAULT_EXPENSE_REMINDER_PREFERENCE,
    );
    expect(parseReminderPreference(null)).toEqual(
      DEFAULT_EXPENSE_REMINDER_PREFERENCE,
    );
  });

  it("requires permission and a successful schedule for enabled startup", () => {
    expect(reconcileReminderContract({
      preference: enabledPreference,
      event: "startup",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
    }).effectiveState).toBe("enabled");

    expect(reconcileReminderContract({
      preference: enabledPreference,
      event: "startup",
      platformSupported: true,
      permission: "granted",
      scheduleExists: false,
    }).effectiveState).toBe("scheduling-failed");
  });

  it("reconciles startup permission revocation deterministically", () => {
    expect(reconcileReminderContract({
      preference: enabledPreference,
      event: "startup",
      platformSupported: true,
      permission: "denied",
      scheduleExists: true,
    })).toMatchObject({
      effectiveState: "permission-denied",
      preference: { enabled: false, lastSchedulingStatus: "permission-denied" },
    });
  });

  it("maps required permission to a setup-recovery state", () => {
    expect(reconcileReminderContract({
      preference: enabledPreference,
      event: "permission-revocation",
      platformSupported: true,
      permission: "required",
      scheduleExists: true,
    }).effectiveState).toBe("permission-required");
  });

  it("restore always leaves the reminder off and preserves the chosen time", () => {
    const result = reconcileReminderContract({
      preference: enabledPreference,
      event: "restore",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
    });
    expect(result.effectiveState).toBe("off");
    expect(result.preference).toEqual({
      enabled: false,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "idle",
    });
  });

  it("disable preserves the wall-clock time", () => {
    const result = reconcileReminderContract({
      preference: enabledPreference,
      event: "disable",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
      time: { hour: 7, minute: 45 },
    });
    expect(result).toEqual({
      effectiveState: "off",
      preference: {
        enabled: false,
        hour: 7,
        minute: 45,
        lastSchedulingStatus: "idle",
      },
    });
  });

  it("time changes preserve hour and minute and enable only after scheduling succeeds", () => {
    const changed = reconcileReminderContract({
      preference: enabledPreference,
      event: "time-change",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
      time: { hour: 7, minute: 45 },
    });
    expect(changed.effectiveState).toBe("enabled");
    expect(changed.preference.hour).toBe(7);
    expect(changed.preference.minute).toBe(45);

    const failed = reconcileReminderContract({
      preference: enabledPreference,
      event: "time-change",
      platformSupported: true,
      permission: "granted",
      scheduleExists: false,
      time: { hour: 7, minute: 45 },
    });
    expect(failed.effectiveState).toBe("scheduling-failed");
  });

  it("timezone changes preserve the selected wall-clock time", () => {
    const result = reconcileReminderContract({
      preference: { ...enabledPreference, hour: 6, minute: 5 },
      event: "timezone-change",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
    });
    expect(result.preference.hour).toBe(6);
    expect(result.preference.minute).toBe(5);
  });

  it("unsupported platforms are always off and deterministic", () => {
    expect(reconcileReminderContract({
      preference: enabledPreference,
      event: "startup",
      platformSupported: false,
      permission: "granted",
      scheduleExists: true,
    })).toMatchObject({
      effectiveState: "unsupported",
      preference: { enabled: false, lastSchedulingStatus: "unsupported" },
    });
  });

  it("enable, success, and failure produce deterministic states", () => {
    const setup = reconcileReminderContract({
      preference: DEFAULT_EXPENSE_REMINDER_PREFERENCE,
      event: "enable",
      platformSupported: true,
      permission: "required",
      scheduleExists: false,
    });
    expect(setup.effectiveState).toBe("setup");

    const success = reconcileReminderContract({
      preference: setup.preference,
      event: "scheduling-success",
      platformSupported: true,
      permission: "granted",
      scheduleExists: true,
    });
    expect(success.effectiveState).toBe("enabled");

    const failure = reconcileReminderContract({
      preference: setup.preference,
      event: "scheduling-failure",
      platformSupported: true,
      permission: "granted",
      scheduleExists: false,
    });
    expect(failure).toMatchObject({
      effectiveState: "scheduling-failed",
      preference: { enabled: false, lastSchedulingStatus: "failed" },
    });
  });
});
