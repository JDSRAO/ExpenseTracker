import {
  reconcileReminderContract,
  type ExpenseReminderPreference,
  type ReminderReconciliationEvent,
  type ReminderPermissionStatus,
} from "./reminderContract";
import type {
  NotificationResponseMetadata,
  ReminderNotificationPlatform,
} from "./notificationAdapter";
import type { ReminderPreferenceStore } from "./reminderPreferenceStorage";

export type ExpenseReminderResult = {
  readonly preference: ExpenseReminderPreference;
  readonly effectiveState: ReturnType<typeof reconcileReminderContract>["effectiveState"];
};

export class ExpenseReminderService {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly platform: ReminderNotificationPlatform,
    private readonly store: ReminderPreferenceStore,
  ) {}

  loadPreference(): Promise<ExpenseReminderPreference> {
    return this.store.load();
  }

  private serialized<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.queue.then(operation, operation);
    this.queue = next.catch(() => undefined);
    return next;
  }

  enable(hour?: number, minute?: number): Promise<ExpenseReminderResult> {
    return this.serialized(async () => {
      const preference = await this.store.load();
      const nextTime =
        hour !== undefined && minute !== undefined
          ? { hour, minute }
          : { hour: preference.hour, minute: preference.minute };

      if (!this.platform.isSupported()) {
        const result = reconcileReminderContract({
          preference,
          event: "unsupported",
          platformSupported: false,
          permission: "required",
          scheduleExists: false,
          time: nextTime,
        });
        await this.store.save(result.preference);
        return result;
      }

      let permission = await this.platform.getPermissionStatus();
      if (permission === "required") {
        permission = await this.platform.requestPermission();
      }
      if (permission === "denied") {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "permission-denied",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time: nextTime,
        });
        await this.store.save(result.preference);
        return result;
      }
      if (permission === "required") {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "permission-required",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time: nextTime,
        });
        await this.store.save(result.preference);
        return result;
      }

      try {
        await this.platform.cancelReminder();
        await this.platform.scheduleDaily(nextTime.hour, nextTime.minute);
        const scheduled = await this.platform.getScheduledReminders();
        const matching = scheduled.filter(
          (item) =>
            item.identifier === "expense-entry-daily-reminder-v1" &&
            item.hour === nextTime.hour &&
            item.minute === nextTime.minute,
        );
        if (matching.length !== 1) throw new Error("The daily reminder was not scheduled exactly once.");

        const setup = reconcileReminderContract({
          preference,
          event: "enable",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time: nextTime,
        });
        const result = reconcileReminderContract({
          preference: setup.preference,
          event: "scheduling-success",
          platformSupported: true,
          permission,
          scheduleExists: true,
          time: nextTime,
        });
        await this.store.save(result.preference);
        return result;
      } catch {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "scheduling-failure",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time: nextTime,
        });
        await this.store.save(result.preference);
        return result;
      }
    });
  }

  disable(): Promise<ExpenseReminderResult> {
    return this.serialized(async () => {
      const preference = await this.store.load();
      if (this.platform.isSupported()) await this.cancelExisting();
      const result = reconcileReminderContract({
        preference,
        event: "disable",
        platformSupported: this.platform.isSupported(),
        permission: await this.getPermissionAfterDisable(),
        scheduleExists: false,
      });
      await this.store.save(result.preference);
      return result;
    });
  }

  changeTime(hour: number, minute: number): Promise<ExpenseReminderResult> {
    return this.serialized(async () => {
      const preference = await this.store.load();
      const time = { hour, minute };
      if (!preference.enabled) {
        const result = reconcileReminderContract({
          preference,
          event: "time-change",
          platformSupported: this.platform.isSupported(),
          permission: "granted",
          scheduleExists: false,
          time,
        });
        await this.store.save(result.preference);
        return result;
      }
      if (!this.platform.isSupported()) {
        const result = reconcileReminderContract({
          preference,
          event: "unsupported",
          platformSupported: false,
          permission: "required",
          scheduleExists: false,
          time,
        });
        await this.store.save(result.preference);
        return result;
      }
      const permission = await this.platform.getPermissionStatus();
      if (permission !== "granted") {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: permission === "denied" ? "permission-denied" : "permission-required",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time,
        });
        await this.store.save(result.preference);
        return result;
      }
      try {
        await this.platform.cancelReminder();
        await this.platform.scheduleDaily(hour, minute);
        const scheduled = await this.platform.getScheduledReminders();
        const exact = scheduled.filter(
          (item) =>
            item.identifier === "expense-entry-daily-reminder-v1" &&
            item.hour === hour &&
            item.minute === minute,
        );
        if (exact.length !== 1) throw new Error("The replacement reminder was not scheduled exactly once.");
        const changed = reconcileReminderContract({
          preference,
          event: "time-change",
          platformSupported: true,
          permission,
          scheduleExists: true,
          time,
        });
        await this.store.save(changed.preference);
        return changed;
      } catch {
        await this.cancelExisting();
        const failed = reconcileReminderContract({
          preference,
          event: "scheduling-failure",
          platformSupported: true,
          permission,
          scheduleExists: false,
          time,
        });
        await this.store.save(failed.preference);
        return failed;
      }
    });
  }

  reconcile(
    event: ReminderReconciliationEvent = "startup",
  ): Promise<ExpenseReminderResult> {
    return this.serialized(async () => {
      const preference = await this.store.load();
      if (!this.platform.isSupported()) {
        const result = reconcileReminderContract({
          preference,
          event: "unsupported",
          platformSupported: false,
          permission: "required",
          scheduleExists: false,
        });
        await this.store.save(result.preference);
        return result;
      }

      if (event === "restore" || event === "disable") {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "restore",
          platformSupported: true,
          permission: "granted",
          scheduleExists: false,
        });
        await this.store.save(result.preference);
        return result;
      }

      const permission = await this.platform.getPermissionStatus();
      if (permission !== "granted") {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: permission === "denied" ? "permission-denied" : "permission-required",
          platformSupported: true,
          permission,
          scheduleExists: false,
        });
        await this.store.save(result.preference);
        return result;
      }

      if (!preference.enabled) {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "startup",
          platformSupported: true,
          permission,
          scheduleExists: false,
        });
        await this.store.save(result.preference);
        return result;
      }

      try {
        const scheduled = await this.platform.getScheduledReminders();
        const stableMatches = scheduled.filter(
          (item) =>
            item.identifier === "expense-entry-daily-reminder-v1" &&
            item.hour === preference.hour &&
            item.minute === preference.minute,
        );
        if (stableMatches.length === 1 && scheduled.filter((item) => item.identifier === "expense-entry-daily-reminder-v1").length === 1) {
          const result = reconcileReminderContract({
            preference,
            event: "startup",
            platformSupported: true,
            permission,
            scheduleExists: true,
          });
          await this.store.save(result.preference);
          return result;
        }

        await this.platform.cancelReminder();
        await this.platform.scheduleDaily(preference.hour, preference.minute);
        const replaced = await this.platform.getScheduledReminders();
        const exact = replaced.filter(
          (item) =>
            item.identifier === "expense-entry-daily-reminder-v1" &&
            item.hour === preference.hour &&
            item.minute === preference.minute,
        );
        if (exact.length !== 1) throw new Error("Duplicate or stale reminder schedule.");
        const result = reconcileReminderContract({
          preference,
          event: "scheduling-success",
          platformSupported: true,
          permission,
          scheduleExists: true,
        });
        await this.store.save(result.preference);
        return result;
      } catch {
        await this.cancelExisting();
        const result = reconcileReminderContract({
          preference,
          event: "scheduling-failure",
          platformSupported: true,
          permission,
          scheduleExists: false,
        });
        await this.store.save(result.preference);
        return result;
      }
    });
  }

  getLastResponseMetadata(): Promise<NotificationResponseMetadata | null> {
    return this.platform.getLastResponseMetadata();
  }

  addResponseListener(
    listener: (metadata: NotificationResponseMetadata) => void,
  ): () => void {
    return this.platform.addResponseListener(listener);
  }

  private async cancelExisting(): Promise<void> {
    try {
      await this.platform.cancelReminder();
      const scheduled = await this.platform.getScheduledReminders();
      const duplicates = scheduled.filter(
        (item) => item.identifier === "expense-entry-daily-reminder-v1",
      );
      if (duplicates.length > 0) {
        await this.platform.cancelReminder();
      }
    } catch {
      // Revocation and cancellation failures are reconciled by persisted effective state.
    }
  }

  private async getPermissionAfterDisable(): Promise<ReminderPermissionStatus> {
    if (!this.platform.isSupported()) return "required";
    return this.platform.getPermissionStatus();
  }
}
