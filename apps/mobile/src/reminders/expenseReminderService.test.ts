import { describe, expect, it, vi } from "vitest";
import { ExpenseReminderService } from "./expenseReminderService";
import type { ReminderNotificationPlatform, ScheduledReminder } from "./notificationAdapter";
import type { ReminderPreferenceStore } from "./reminderPreferenceStorage";
import {
  DEFAULT_EXPENSE_REMINDER_PREFERENCE,
  type ExpenseReminderPreference,
} from "./reminderContract";

function fixtures(initial: ExpenseReminderPreference = DEFAULT_EXPENSE_REMINDER_PREFERENCE) {
  let preference = initial;
  let scheduled: readonly ScheduledReminder[] = [];
  let permission: "granted" | "required" | "denied" = "granted";
  let permissionRequestResult: "granted" | "required" | "denied" = "granted";
  let supported = true;
  let scheduleError = false;

  const store: ReminderPreferenceStore = {
    load: vi.fn(async () => preference),
    save: vi.fn(async (next) => {
      preference = next;
      return next;
    }),
  };
  const platform: ReminderNotificationPlatform = {
    isSupported: vi.fn(() => supported),
    getPermissionStatus: vi.fn(async () => permission),
    requestPermission: vi.fn(async () => {
      permission = permissionRequestResult;
      return permissionRequestResult;
    }),
    getScheduledReminders: vi.fn(async () => scheduled),
    scheduleDaily: vi.fn(async (hour, minute) => {
      if (scheduleError) throw new Error("schedule failed");
      scheduled = [
        {
          identifier: "expense-entry-daily-reminder-v1",
          hour,
          minute,
        },
      ];
    }),
    cancelReminder: vi.fn(async () => {
      scheduled = [];
    }),
    getLastResponseMetadata: vi.fn(async () => null),
    addResponseListener: vi.fn(() => () => undefined),
  };

  return {
    store,
    platform,
    setPreference: (next: ExpenseReminderPreference) => {
      preference = next;
    },
    getPreference: () => preference,
    setPermission: (next: "granted" | "required" | "denied") => {
      permission = next;
    },
    setPermissionRequestResult: (next: "granted" | "required" | "denied") => {
      permissionRequestResult = next;
    },
    setSupported: (next: boolean) => {
      supported = next;
    },
    setScheduleError: (next: boolean) => {
      scheduleError = next;
    },
    setScheduled: (next: readonly ScheduledReminder[]) => {
      scheduled = next;
    },
  };
}

describe("expense reminder notification service", () => {
  it("enables exactly one stable daily schedule", async () => {
    const f = fixtures();
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.enable(20, 30);

    expect(result.effectiveState).toBe("enabled");
    expect(result.preference.enabled).toBe(true);
    expect(f.platform.cancelReminder).toHaveBeenCalledOnce();
    expect(f.platform.scheduleDaily).toHaveBeenCalledOnce();
    expect(f.platform.scheduleDaily).toHaveBeenCalledWith(20, 30);
    expect(await f.platform.getScheduledReminders()).toEqual([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 20,
        minute: 30,
      },
    ]);
  });

  it("serializes enable and replacement operations without duplicate stable schedules", async () => {
    const f = fixtures();
    const service = new ExpenseReminderService(f.platform, f.store);

    await Promise.all([service.enable(7, 15), service.changeTime(8, 45)]);

    expect(f.store.save).toHaveBeenCalled();
    expect(f.getPreference().hour).toBe(8);
    expect(f.getPreference().minute).toBe(45);
    expect(await f.platform.getScheduledReminders()).toEqual([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 8,
        minute: 45,
      },
    ]);
  });

  it("grants permission and schedules successfully", async () => {
    const f = fixtures();
    f.setPermission("required");
    f.setPermissionRequestResult("granted");
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.enable(20, 30);

    expect(f.platform.requestPermission).toHaveBeenCalledOnce();
    expect(result.effectiveState).toBe("enabled");
    expect(result.preference.enabled).toBe(true);
  });

  it("turns off when permission remains required", async () => {
    const f = fixtures();
    f.setPermission("required");
    f.setPermissionRequestResult("required");
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.enable(20, 30);

    expect(f.platform.requestPermission).toHaveBeenCalledOnce();
    expect(result.effectiveState).toBe("permission-required");
    expect(result.preference.enabled).toBe(false);
  });

  it("turns off and cancels when permission is denied", async () => {
    const f = fixtures({
      enabled: true,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "scheduled",
    });
    f.setPermission("denied");
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.reconcile("startup");

    expect(result.effectiveState).toBe("permission-denied");
    expect(result.preference.enabled).toBe(false);
    expect(f.platform.cancelReminder).toHaveBeenCalled();
  });

  it("failed scheduling leaves the effective state off", async () => {
    const f = fixtures();
    f.setScheduleError(true);
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.enable(6, 5);

    expect(result.effectiveState).toBe("scheduling-failed");
    expect(result.preference.enabled).toBe(false);
  });

  it("disable cancels and preserves the chosen wall-clock time", async () => {
    const f = fixtures({
      enabled: true,
      hour: 7,
      minute: 45,
      lastSchedulingStatus: "scheduled",
    });
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.disable();

    expect(result).toMatchObject({
      effectiveState: "off",
      preference: { enabled: false, hour: 7, minute: 45 },
    });
    expect(f.platform.cancelReminder).toHaveBeenCalled();
  });

  it("replaces a stale schedule and restores timezone wall-clock time", async () => {
    const f = fixtures({
      enabled: true,
      hour: 6,
      minute: 5,
      lastSchedulingStatus: "scheduled",
    });
    await f.platform.scheduleDaily(20, 30);
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.reconcile("timezone-change");

    expect(result.preference.hour).toBe(6);
    expect(result.preference.minute).toBe(5);
    expect(result.effectiveState).toBe("enabled");
    expect(await f.platform.getScheduledReminders()).toEqual([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 6,
        minute: 5,
      },
    ]);
  });

  it("restore cancels and leaves the reminder off", async () => {
    const f = fixtures({
      enabled: true,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "scheduled",
    });
    await f.platform.scheduleDaily(20, 30);
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.reconcile("restore");

    expect(result).toMatchObject({
      effectiveState: "off",
      preference: { enabled: false, hour: 20, minute: 30 },
    });
  });

  it("unsupported platforms stay off", async () => {
    const f = fixtures();
    f.setSupported(false);
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.enable(20, 30);

    expect(result.effectiveState).toBe("unsupported");
    expect(f.platform.scheduleDaily).not.toHaveBeenCalled();
  });

  it("exposes notification response metadata and listener cleanup", () => {
    const f = fixtures();
    const listener = vi.fn();
    const service = new ExpenseReminderService(f.platform, f.store);

    const cleanup = service.addResponseListener(listener);
    expect(f.platform.addResponseListener).toHaveBeenCalledWith(listener);
    cleanup();
  });

  it("removes duplicate stable schedules during reconciliation", async () => {
    const f = fixtures({
      enabled: true,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "scheduled",
    });
    f.setScheduled([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 20,
        minute: 30,
      },
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 20,
        minute: 30,
      },
    ]);
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.reconcile("startup");

    expect(result.effectiveState).toBe("enabled");
    expect(f.platform.cancelReminder).toHaveBeenCalled();
    expect(f.platform.scheduleDaily).toHaveBeenCalledOnce();
    expect(await f.platform.getScheduledReminders()).toEqual([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 20,
        minute: 30,
      },
    ]);
  });

  it("restart reconciliation keeps one exact schedule without replacing it", async () => {
    const f = fixtures({
      enabled: true,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "scheduled",
    });
    await f.platform.scheduleDaily(20, 30);
    vi.mocked(f.platform.scheduleDaily).mockClear();
    vi.mocked(f.platform.cancelReminder).mockClear();
    const service = new ExpenseReminderService(f.platform, f.store);

    const result = await service.reconcile("startup");

    expect(result.effectiveState).toBe("enabled");
    expect(f.platform.cancelReminder).not.toHaveBeenCalled();
    expect(f.platform.scheduleDaily).not.toHaveBeenCalled();
    expect(await f.platform.getScheduledReminders()).toEqual([
      {
        identifier: "expense-entry-daily-reminder-v1",
        hour: 20,
        minute: 30,
      },
    ]);
  });
});
