type NotificationPermissionSnapshot = {
  readonly status?: string;
  readonly granted?: boolean;
};

type NotificationModule = {
  readonly getPermissionsAsync?: () => Promise<NotificationPermissionSnapshot>;
};

export type StatementReminderStatus = {
  readonly state:
    | "unsupported"
    | "permission-denied"
    | "permission-required"
    | "permission-granted";
  readonly title: string;
  readonly detail: string;
};

const notificationsModuleName: string = "expo-notifications";

export async function readStatementReminderStatus(): Promise<StatementReminderStatus> {
  try {
    const notifications = (await import(notificationsModuleName)) as NotificationModule;
    if (typeof notifications.getPermissionsAsync !== "function") {
      return {
        state: "unsupported",
        title: "Reminders unavailable on this build",
        detail:
          "Local notification scheduling is not configured in this build, so due-date reminders stay disabled.",
      };
    }

    const permission = await notifications.getPermissionsAsync();
    const rawStatus = permission.status;
    const normalizedStatus =
      typeof rawStatus === "string"
        ? rawStatus.toLowerCase()
        : permission.granted
          ? "granted"
          : "undetermined";

    if (normalizedStatus === "denied") {
      return {
        state: "permission-denied",
        title: "Notification permission denied",
        detail:
          "Enable notification permission in system settings before retrying reminder setup when scheduling support is available.",
      };
    }

    if (normalizedStatus === "granted") {
      return {
        state: "permission-granted",
        title: "Notification permission granted",
        detail:
          "Permission is granted, but statement reminders are disabled until local scheduling is added for this workflow.",
      };
    }

    return {
      state: "permission-required",
      title: "Notification permission not granted",
      detail:
        "Statement reminders stay disabled until notification permission is granted and scheduling is available.",
    };
  } catch {
    return {
      state: "unsupported",
      title: "Reminders unavailable on this build",
      detail:
        "Notification APIs are unavailable on this platform build, so statement reminders cannot be scheduled.",
    };
  }
}
