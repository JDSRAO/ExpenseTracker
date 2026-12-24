import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  EXPENSE_REMINDER_STORAGE_KEY,
  parseReminderPreference,
  serializeReminderPreference,
  type ExpenseReminderPreference,
} from "./reminderContract";

export type ReminderPreferenceStore = {
  readonly load: () => Promise<ExpenseReminderPreference>;
  readonly save: (
    preference: ExpenseReminderPreference,
  ) => Promise<ExpenseReminderPreference>;
};

export const expenseReminderPreferenceStore: ReminderPreferenceStore = {
  async load() {
    return parseReminderPreference(
      await AsyncStorage.getItem(EXPENSE_REMINDER_STORAGE_KEY),
    );
  },
  async save(preference) {
    await AsyncStorage.setItem(
      EXPENSE_REMINDER_STORAGE_KEY,
      serializeReminderPreference(preference),
    );
    return preference;
  },
};
