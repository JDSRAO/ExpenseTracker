import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import {
  EXPENSE_REMINDER_NOTIFICATION_ID,
  type ReminderPermissionStatus,
} from "./reminderContract";

export type ScheduledReminder = {
  readonly identifier: string;
  readonly hour: number | null;
  readonly minute: number | null;
};

export type NotificationResponseMetadata = {
  readonly notificationIdentifier: string;
  readonly actionIdentifier: string;
  readonly notificationType: "expense-entry" | "other";
  readonly title: string | null;
  readonly body: string | null;
  readonly responseDate: number;
};

export type ReminderNotificationPlatform = {
  readonly isSupported: () => boolean;
  readonly getPermissionStatus: () => Promise<ReminderPermissionStatus>;
  readonly requestPermission: () => Promise<ReminderPermissionStatus>;
  readonly getScheduledReminders: () => Promise<readonly ScheduledReminder[]>;
  readonly scheduleDaily: (hour: number, minute: number) => Promise<void>;
  readonly cancelReminder: () => Promise<void>;
  readonly getLastResponseMetadata: () => Promise<NotificationResponseMetadata | null>;
  readonly addResponseListener: (
    listener: (metadata: NotificationResponseMetadata) => void,
  ) => () => void;
};

function normalizePermission(status: string): ReminderPermissionStatus {
  if (status === "granted") return "granted";
  if (status === "denied") return "denied";
  return "required";
}

function responseMetadata(
  response: Notifications.NotificationResponse,
): NotificationResponseMetadata {
  const content = response.notification.request.content;
  const data = content.data as { readonly notificationType?: unknown } | undefined;
  return {
    notificationIdentifier: response.notification.request.identifier,
    actionIdentifier: response.actionIdentifier,
    notificationType:
      data?.notificationType === "expense-entry" ? "expense-entry" : "other",
    title: content.title ?? null,
    body: content.body ?? null,
    responseDate: response.notification.date,
  };
}

export const expoReminderNotificationPlatform: ReminderNotificationPlatform = {
  isSupported() {
    return Platform.OS !== "web";
  },

  async getPermissionStatus() {
    try {
      const result = await Notifications.getPermissionsAsync();
      return normalizePermission(result.status);
    } catch {
      return "required";
    }
  },

  async requestPermission() {
    try {
      const result = await Notifications.requestPermissionsAsync();
      return normalizePermission(result.status);
    } catch {
      return "required";
    }
  },

  async getScheduledReminders() {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.map((item) => {
      const trigger = item.trigger as
        | { readonly hour?: unknown; readonly minute?: unknown }
        | null;
      return {
        identifier: item.identifier,
        hour: typeof trigger?.hour === "number" ? trigger.hour : null,
        minute: typeof trigger?.minute === "number" ? trigger.minute : null,
      };
    });
  },

  async scheduleDaily(hour, minute) {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("expense-reminders", {
        name: "Expense reminders",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await Notifications.scheduleNotificationAsync({
      identifier: EXPENSE_REMINDER_NOTIFICATION_ID,
      content: {
        title: "Add today’s expenses",
        body: "Record purchases and payments while they are fresh.",
        data: {
          notificationType: "expense-entry",
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
  },

  async cancelReminder() {
    await Notifications.cancelScheduledNotificationAsync(
      EXPENSE_REMINDER_NOTIFICATION_ID,
    );
  },

  async getLastResponseMetadata() {
    if (Platform.OS === "web") return null;
    try {
      const response = await Notifications.getLastNotificationResponseAsync();
      return response === null ? null : responseMetadata(response);
    } catch {
      return null;
    }
  },

  addResponseListener(listener) {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => listener(responseMetadata(response)),
    );
    return () => subscription.remove();
  },
};
