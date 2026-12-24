export type ReminderEffectiveState =
  | "off"
  | "setup"
  | "enabled"
  | "permission-required"
  | "permission-denied"
  | "scheduling-failed"
  | "unsupported";

export type ReminderSchedulingStatus =
  | "idle"
  | "setup"
  | "scheduled"
  | "permission-required"
  | "permission-denied"
  | "failed"
  | "unsupported";

export type ReminderPermissionStatus =
  | "granted"
  | "required"
  | "denied";

export type ExpenseReminderPreference = {
  readonly enabled: boolean;
  readonly hour: number;
  readonly minute: number;
  readonly lastSchedulingStatus: ReminderSchedulingStatus;
};

export type ReminderPreference = ExpenseReminderPreference;
export type SchedulingStatus = ReminderSchedulingStatus;
export type PermissionStatus = ReminderPermissionStatus;

export type ReminderReconciliationEvent =
  | "startup"
  | "enable"
  | "disable"
  | "time-change"
  | "timezone-change"
  | "restore"
  | "permission-revocation"
  | "permission-required"
  | "permission-denied"
  | "scheduling-success"
  | "scheduling-failure"
  | "unsupported";

export type ReminderReconciliationInput = {
  readonly preference: ExpenseReminderPreference;
  readonly event: ReminderReconciliationEvent;
  readonly platformSupported: boolean;
  readonly permission: ReminderPermissionStatus;
  readonly scheduleExists: boolean;
  readonly time?: {
    readonly hour: number;
    readonly minute: number;
  };
};

export type ReminderReconciliationResult = {
  readonly preference: ExpenseReminderPreference;
  readonly effectiveState: ReminderEffectiveState;
};

export const EXPENSE_REMINDER_STORAGE_KEY =
  "@expense-tracker/expense-entry-reminder";

export const EXPENSE_REMINDER_NOTIFICATION_ID =
  "expense-entry-daily-reminder-v1";

export const REMINDER_PREFERENCE_STORAGE_KEY = EXPENSE_REMINDER_STORAGE_KEY;
export const REMINDER_NOTIFICATION_IDENTIFIER =
  EXPENSE_REMINDER_NOTIFICATION_ID;
export const REMINDER_NOTIFICATION_ID = EXPENSE_REMINDER_NOTIFICATION_ID;
export const EXPENSE_ENTRY_REMINDER_STORAGE_KEY =
  EXPENSE_REMINDER_STORAGE_KEY;

export const DEFAULT_EXPENSE_REMINDER_PREFERENCE: ExpenseReminderPreference =
  Object.freeze({
    enabled: false,
    hour: 20,
    minute: 30,
    lastSchedulingStatus: "idle",
  });

export function createDefaultReminderPreference(): ExpenseReminderPreference {
  return { ...DEFAULT_EXPENSE_REMINDER_PREFERENCE };
}

export function isValidReminderTime(hour: number, minute: number): boolean {
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59
  );
}

export function serializeReminderPreference(
  preference: ExpenseReminderPreference,
): string {
  return JSON.stringify({
    version: 1,
    enabled: preference.enabled,
    hour: preference.hour,
    minute: preference.minute,
    lastSchedulingStatus: preference.lastSchedulingStatus,
  });
}

const schedulingStatuses: readonly ReminderSchedulingStatus[] = [
  "idle",
  "setup",
  "scheduled",
  "permission-required",
  "permission-denied",
  "failed",
  "unsupported",
];

export function parseReminderPreference(raw: string | null): ExpenseReminderPreference {
  if (raw === null) return createDefaultReminderPreference();

  try {
    const value = JSON.parse(raw) as Partial<ExpenseReminderPreference>;
    const hour = typeof value.hour === "number" ? value.hour : 20;
    const minute = typeof value.minute === "number" ? value.minute : 30;
    if (!isValidReminderTime(hour, minute)) {
      return createDefaultReminderPreference();
    }

    return {
      enabled: value.enabled === true,
      hour,
      minute,
      lastSchedulingStatus:
        typeof value.lastSchedulingStatus === "string" &&
        schedulingStatuses.includes(
          value.lastSchedulingStatus as ReminderSchedulingStatus,
        )
          ? value.lastSchedulingStatus
          : "idle",
    };
  } catch {
    return createDefaultReminderPreference();
  }
}

function preferenceWith(
  preference: ExpenseReminderPreference,
  changes: Partial<ExpenseReminderPreference>,
): ExpenseReminderPreference {
  const next = { ...preference, ...changes };
  if (!isValidReminderTime(next.hour, next.minute)) {
    return createDefaultReminderPreference();
  }
  return next;
}

export function reconcileReminderContract(
  input: ReminderReconciliationInput,
): ReminderReconciliationResult {
  const { preference, event } = input;
  const preserveTime =
    input.time !== undefined &&
    isValidReminderTime(input.time.hour, input.time.minute)
      ? input.time
      : undefined;

  if (!input.platformSupported || event === "unsupported") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        ...(preserveTime ?? {}),
        lastSchedulingStatus: "unsupported",
      }),
      effectiveState: "unsupported",
    };
  }

  if (event === "restore") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        ...(preserveTime ?? {}),
        lastSchedulingStatus: "idle",
      }),
      effectiveState: "off",
    };
  }

  if (event === "disable") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        ...(preserveTime ?? {}),
        lastSchedulingStatus: "idle",
      }),
      effectiveState: "off",
    };
  }

  if (event === "enable") {
    return {
      preference: preferenceWith(preference, {
        enabled: true,
        ...(preserveTime ?? {}),
        lastSchedulingStatus: "setup",
      }),
      effectiveState: "setup",
    };
  }

  if (event === "permission-required") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        lastSchedulingStatus: "permission-required",
      }),
      effectiveState: "permission-required",
    };
  }

  if (event === "permission-denied") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        lastSchedulingStatus: "permission-denied",
      }),
      effectiveState: "permission-denied",
    };
  }

  if (event === "permission-revocation") {
    if (input.permission === "required") {
      return {
        preference: preferenceWith(preference, {
          enabled: false,
          lastSchedulingStatus: "permission-required",
        }),
        effectiveState: "permission-required",
      };
    }
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        lastSchedulingStatus: "permission-denied",
      }),
      effectiveState: "permission-denied",
    };
  }

  if (event === "scheduling-failure") {
    return {
      preference: preferenceWith(preference, {
        enabled: false,
        lastSchedulingStatus: "failed",
      }),
      effectiveState: "scheduling-failed",
    };
  }

  if (event === "scheduling-success") {
    if (input.permission === "granted" && input.scheduleExists) {
      return {
        preference: preferenceWith(preference, {
          enabled: true,
          ...(preserveTime ?? {}),
          lastSchedulingStatus: "scheduled",
        }),
        effectiveState: "enabled",
      };
    }
    return reconcileReminderContract({
      ...input,
      event:
        input.permission === "denied"
          ? "permission-denied"
          : "permission-required",
    });
  }

  if (
    event === "startup" ||
    event === "time-change" ||
    event === "timezone-change"
  ) {
    const nextPreference = preserveTime
      ? preferenceWith(preference, preserveTime)
      : preference;

    if (!nextPreference.enabled) {
      return {
        preference: preferenceWith(nextPreference, {
          lastSchedulingStatus:
            event === "time-change" ? "idle" : nextPreference.lastSchedulingStatus,
        }),
        effectiveState: "off",
      };
    }

    if (input.permission === "denied") {
      return {
        preference: preferenceWith(nextPreference, {
          enabled: false,
          lastSchedulingStatus: "permission-denied",
        }),
        effectiveState: "permission-denied",
      };
    }

    if (input.permission === "required") {
      return {
        preference: preferenceWith(nextPreference, {
          enabled: false,
          lastSchedulingStatus: "permission-required",
        }),
        effectiveState: "permission-required",
      };
    }

    if (!input.scheduleExists) {
      return {
        preference: preferenceWith(nextPreference, {
          enabled: false,
          lastSchedulingStatus: "failed",
        }),
        effectiveState: "scheduling-failed",
      };
    }

    return {
      preference: preferenceWith(nextPreference, {
        enabled: true,
        lastSchedulingStatus: "scheduled",
      }),
      effectiveState: "enabled",
    };
  }

  return {
    preference: preferenceWith(preference, { enabled: false }),
    effectiveState: "off",
  };
}
