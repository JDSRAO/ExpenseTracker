import { expoReminderNotificationPlatform } from "./notificationAdapter";
import { expenseReminderPreferenceStore } from "./reminderPreferenceStorage";
import { ExpenseReminderService } from "./expenseReminderService";

export const expenseReminderService = new ExpenseReminderService(
  expoReminderNotificationPlatform,
  expenseReminderPreferenceStore,
);
