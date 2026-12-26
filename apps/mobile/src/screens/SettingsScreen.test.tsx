import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BackupSnapshot } from "@expense/database";
import { SettingsScreen } from "./SettingsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  createBackup: vi.fn(),
  validateBackup: vi.fn(),
  restoreBackup: vi.fn(),
  exportTransactionsCsv: vi.fn(),
  reload: vi.fn(),
  picker: vi.fn(),
  shareAsync: vi.fn(),
  fileCreate: vi.fn(),
  fileWrite: vi.fn(),
  fileText: vi.fn(),
  fileDelete: vi.fn(),
  share: vi.fn(),
  navigate: vi.fn(),
  setMode: vi.fn(),
  reminderLoad: vi.fn(),
  reminderReconcile: vi.fn(),
  reminderEnable: vi.fn(),
  reminderDisable: vi.fn(),
  reminderChangeTime: vi.fn(),
  openSettings: vi.fn(),
  platformOs: "ios",
  windowWidth: 390,
  fontScale: 1,
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  PixelRatio: { getFontScale: () => mocks.fontScale },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
  Modal: "Modal",
  Switch: "Switch",
  Platform: {
    get OS() {
      return mocks.platformOs;
    },
  },
  Linking: { openSettings: mocks.openSettings },
  Share: { share: mocks.share },
  useWindowDimensions: () => ({ width: mocks.windowWidth, height: 844 }),
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      accessibilityRole?: string;
      variant?: string;
      color?: string;
    }) => ReactModule.createElement(Native.Text, props, children),
    Button: ({
      label,
      onPress,
      disabled,
      busy,
      accessibilityState,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityState?: { selected?: boolean };
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: label,
          accessibilityState,
          disabled: disabled || busy,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    LedgerGroup: ({ title, description, action, children }: {
      title?: string;
      description?: string;
      action?: React.ReactNode;
      children?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        title ? ReactModule.createElement(Native.Text, null, title) : null,
        description ? ReactModule.createElement(Native.Text, null, description) : null,
        action,
        children,
      ),
    LedgerRow: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        mode: "light",
        colors: { background: "#fff" },
        spacing: { lg: 20, xl: 24 },
      },
      setMode: mocks.setMode,
    }),
  };
});

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("expo-document-picker", () => ({
  getDocumentAsync: mocks.picker,
}));

vi.mock("../data/receiptAttachmentStore", () => ({
  ExpoReceiptAttachmentStore: class {},
}));

vi.mock("../data/mediaBackup", () => ({
  base64ToBytes: (base64: string) => new TextEncoder().encode(base64),
  buildReceiptMediaBackupPackage: vi.fn(async () => ({
    bytes: new Uint8Array([1, 2, 3]),
    manifest: { format: "expense-tracker-media-backup" },
  })),
  detectLegacyBackupJson: () => ({
    legacy: true,
    compatible: true,
    issues: [],
  }),
  validateReceiptMediaPackage: vi.fn(),
}));

vi.mock("expo-file-system", () => ({
  Directory: class {
    public readonly exists = true;
    public constructor(public readonly parent: unknown, public readonly name?: string) {}
    public create(): void {}
    public delete(): void {}
  },
  File: class {
    public readonly uri: string;
    public readonly exists = true;

    public constructor(directory: unknown, name?: string) {
      this.uri =
        name === undefined
          ? String(directory)
          : `file://cache/${name}`;
    }

    public create(options: unknown): void {
      void options;
      mocks.fileCreate(options);
    }

    public write(contents: string | Uint8Array): void {
      mocks.fileWrite(contents);
    }

    public text(): Promise<string> {
      return mocks.fileText();
    }

    public delete(): void {
      mocks.fileDelete();
    }
  },
  Paths: {
    cache: { uri: "file://cache" },
    document: { uri: "file://document" },
  },
}));

vi.mock("expo-sharing", () => ({
  shareAsync: mocks.shareAsync,
}));

vi.mock("@react-native-community/datetimepicker", () => ({
  default: "DateTimePicker",
}));

vi.mock("../reminders/expenseReminderAdapter", () => ({
  expenseReminderService: {
    loadPreference: mocks.reminderLoad,
    reconcile: mocks.reminderReconcile,
    enable: mocks.reminderEnable,
    disable: mocks.reminderDisable,
    changeTime: mocks.reminderChangeTime,
  },
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("../data/sqliteRepository", () => ({
  localOnlySyncAdapter: { id: "local-only", available: true },
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: {
      createBackup: mocks.createBackup,
      validateBackup: mocks.validateBackup,
      restoreBackup: mocks.restoreBackup,
      exportTransactionsCsv: mocks.exportTransactionsCsv,
    },
    workspaceId: "workspace-active",
    reload: mocks.reload,
  }),
}));

const snapshot = {
  format: "expense-tracker-sqlite-snapshot",
  formatVersion: 1,
  schemaVersion: 4,
  createdAt: "2026-12-20T12:00:00.000Z",
  checksum: "0123456789abcdef",
  contents: {
    workspaces: [{ id: "workspace-backup", name: "Backup", reportingCurrency: "INR" }],
    accounts: [{ id: "account-1" }, { id: "account-2" }],
    creditCards: [],
    categories: [],
    paymentModes: [],
    transactions: [{ id: "transaction-1" }, { id: "transaction-2" }],
    journalBatches: [],
    entries: [{ id: "entry-1" }],
    operationLog: [],
  },
} as unknown as BackupSnapshot;

let renderer: TestRenderer.ReactTestRenderer | undefined;

function headerTextChildren(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("Settings header", () => {
  it("renders no in-body title; the native header is the only title", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(headerTextChildren(renderer!)).not.toContain("Settings");
  });
});

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const control = root.root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  const flatten = (value: unknown): string => {
    if (Array.isArray(value)) return value.map(flatten).join("");
    return value === null || value === undefined ? "" : String(value);
  };
  return root.root
    .findAll((item) => String(item.type) === "Text")
    .map((item) => flatten(item.props.children))
    .join(" ");
}

function findSwitch(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): TestRenderer.ReactTestInstance {
  const control = root.root
    .findAll((item) => String(item.type) === "Switch")
    .find((item) => item.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find switch: ${label}`);
  return control;
}

async function openPreview(): Promise<void> {
  mocks.picker.mockResolvedValue({
    canceled: false,
    assets: [{ name: "local-backup.json", uri: "file://picked/local-backup.json" }],
  });
  mocks.validateBackup.mockResolvedValue(snapshot);
  await act(async () => {
    if (!renderer) throw new Error("Settings screen was not mounted.");
    pressByLabel(renderer, "Choose backup file");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.platformOs = "ios";
  mocks.windowWidth = 390;
  mocks.fontScale = 1;
  mocks.createBackup.mockResolvedValue(snapshot);
  mocks.validateBackup.mockResolvedValue(snapshot);
  mocks.restoreBackup.mockResolvedValue(undefined);
  mocks.exportTransactionsCsv.mockResolvedValue("date,amount\n");
  mocks.reload.mockResolvedValue(undefined);
  mocks.picker.mockResolvedValue({ canceled: true, assets: [] });
  mocks.shareAsync.mockResolvedValue(undefined);
  mocks.fileCreate.mockReturnValue(undefined);
  mocks.fileWrite.mockReturnValue(undefined);
  mocks.fileText.mockResolvedValue(JSON.stringify(snapshot));
  mocks.fileDelete.mockReturnValue(undefined);
  mocks.share.mockResolvedValue({ action: "sharedAction" });
  mocks.reminderLoad.mockResolvedValue({
    enabled: false,
    hour: 20,
    minute: 30,
    lastSchedulingStatus: "idle",
  });
  mocks.reminderReconcile.mockResolvedValue({
    preference: {
      enabled: false,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "idle",
    },
    effectiveState: "off",
  });
  mocks.reminderEnable.mockResolvedValue({
    preference: {
      enabled: true,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "scheduled",
    },
    effectiveState: "enabled",
  });
  mocks.reminderDisable.mockResolvedValue({
    preference: {
      enabled: false,
      hour: 20,
      minute: 30,
      lastSchedulingStatus: "idle",
    },
    effectiveState: "off",
  });
  mocks.reminderChangeTime.mockImplementation(async (hour: number, minute: number) => ({
    preference: {
      enabled: false,
      hour,
      minute,
      lastSchedulingStatus: "idle",
    },
    effectiveState: "off",
  }));
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Settings daily expense reminder", () => {
  it("defaults to off with an 8:30 PM suggestion", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(findSwitch(renderer!, "Daily expense reminder").props.value).toBe(false);
    expect(renderedText(renderer!)).toContain("Reminder time: 8:30 PM");
    expect(renderedText(renderer!)).toContain("Daily expense reminder is off.");
  });

  it("enables only after the scheduling service succeeds", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await act(async () => {
      findSwitch(renderer!, "Daily expense reminder").props.onValueChange(true);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.reminderEnable).toHaveBeenCalledWith(20, 30);
    expect(findSwitch(renderer!, "Daily expense reminder").props.value).toBe(true);
    expect(renderedText(renderer!)).toContain(
      "Daily expense reminder is enabled for 8:30 PM.",
    );
  });

  it("shows denied permission recovery and opens system settings", async () => {
    mocks.reminderReconcile.mockResolvedValue({
      preference: {
        enabled: false,
        hour: 20,
        minute: 30,
        lastSchedulingStatus: "permission-denied",
      },
      effectiveState: "permission-denied",
    });
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(renderedText(renderer!)).toContain("Notification permission was denied.");
    await act(async () => {
      pressByLabel(renderer!, "Open system settings");
    });
    expect(mocks.openSettings).toHaveBeenCalledOnce();
  });

  it("shows scheduling failure with a retry action", async () => {
    mocks.reminderReconcile.mockResolvedValue({
      preference: {
        enabled: false,
        hour: 20,
        minute: 30,
        lastSchedulingStatus: "failed",
      },
      effectiveState: "scheduling-failed",
    });
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(renderedText(renderer!)).toContain("Could not schedule");
    await act(async () => {
      pressByLabel(renderer!, "Retry reminder setup");
    });
    expect(mocks.reminderEnable).toHaveBeenCalledWith(20, 30);
  });

  it("changes and persists the selected wall-clock time", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await act(async () => {
      pressByLabel(renderer!, "Reminder time: 8:30 PM");
    });
    const picker = renderer!.root
      .findAll((item) => String(item.type) === "DateTimePicker")[0];
    if (!picker) throw new Error("Could not find reminder time picker");
    await act(async () => {
      picker.props.onChange(
        { type: "set" },
        new Date(2026, 0, 1, 21, 15),
      );
    });
    await act(async () => {
      pressByLabel(renderer!, "Done");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.reminderChangeTime).toHaveBeenCalledWith(21, 15);
    expect(renderedText(renderer!)).toContain("Reminder time: 9:15 PM");
  });

  it("disables an enabled reminder", async () => {
    mocks.reminderReconcile.mockResolvedValue({
      preference: {
        enabled: true,
        hour: 20,
        minute: 30,
        lastSchedulingStatus: "scheduled",
      },
      effectiveState: "enabled",
    });
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await act(async () => {
      findSwitch(renderer!, "Daily expense reminder").props.onValueChange(false);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.reminderDisable).toHaveBeenCalledOnce();
    expect(findSwitch(renderer!, "Daily expense reminder").props.value).toBe(false);
  });

  it("keeps reminder controls recoverable when disabling fails", async () => {
    mocks.reminderReconcile.mockResolvedValue({
      preference: {
        enabled: true,
        hour: 20,
        minute: 30,
        lastSchedulingStatus: "scheduled",
      },
      effectiveState: "enabled",
    });
    mocks.reminderDisable.mockRejectedValueOnce(new Error("Disable failed"));
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await act(async () => {
      findSwitch(renderer!, "Daily expense reminder").props.onValueChange(false);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(findSwitch(renderer!, "Daily expense reminder").props.value).toBe(true);
    expect(renderedText(renderer!)).toContain("Could not turn off");
    expect(renderedText(renderer!)).toContain("Retry disabling reminder");
  });

  it("omits reminder controls on web and explains unsupported native builds", async () => {
    mocks.platformOs = "web";
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(() => findSwitch(renderer!, "Daily expense reminder")).toThrow();
    expect(renderedText(renderer!)).not.toContain("Daily expense reminder");

    mocks.platformOs = "ios";
    mocks.reminderReconcile.mockResolvedValue({
      preference: {
        enabled: false,
        hour: 20,
        minute: 30,
        lastSchedulingStatus: "unsupported",
      },
      effectiveState: "unsupported",
    });
    await act(async () => {
      renderer?.unmount();
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(renderedText(renderer!)).toContain(
      "Daily expense reminders are unavailable on this build.",
    );
  });
});

describe("Settings hierarchy", () => {
  it("uses a wide tablet layout and collapses it for large text", async () => {
    mocks.windowWidth = 1024;
    mocks.fontScale = 1;
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    const scroll = renderer!.root
      .findAll((item) => String(item.type) === "ScrollView")[0]!;
    expect(scroll.props.contentContainerStyle).toMatchObject({
      flexDirection: "row",
      flexWrap: "wrap",
    });

    mocks.fontScale = 1.3;
    await act(async () => {
      renderer?.unmount();
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    const largeTextScroll = renderer!.root
      .findAll((item) => String(item.type) === "ScrollView")[0]!;
    expect(largeTextScroll.props.contentContainerStyle).toMatchObject({
      flexDirection: "column",
      flexWrap: "nowrap",
    });
  });

  it("exposes selected appearance and plain offline data states", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });

    const light = renderer!.root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) => item.props.accessibilityLabel === "Light");
    expect(light?.props.accessibilityState).toEqual({ selected: true });
    expect(renderedText(renderer!)).toContain("Saved on this device");
    expect(renderedText(renderer!)).toContain("Cloud sync");
    expect(renderedText(renderer!)).toContain("Not configured");
    expect(renderedText(renderer!)).not.toContain("Sync contract adapter");
  });
});

describe("Settings backup and restore", () => {
  it("keeps app-only routes reachable from Settings", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });

    const cases = [
      ["Import transactions from CSV", "GuidedCsvImport"],
      ["About Expense Tracker", "About"],
    ] as const;

    for (const [label, route] of cases) {
      await act(async () => {
        pressByLabel(renderer!, label);
      });
      expect(mocks.navigate).toHaveBeenCalledWith(route);
    }
  });

  it("creates an explicitly unencrypted JSON backup and opens the share sheet", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    expect(renderedText(renderer!)).toContain(
      "Backups contain sensitive financial data",
    );

    await act(async () => {
      pressByLabel(renderer!, "Create and share unencrypted backup");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.createBackup).toHaveBeenCalledOnce();
    expect(mocks.fileCreate).toHaveBeenCalledWith({ overwrite: true });
    expect(mocks.fileWrite).toHaveBeenCalledWith(
      expect.any(Uint8Array),
    );
    expect(mocks.shareAsync).toHaveBeenCalledWith(
      "file://cache/expense-tracker-backup-20261220T120000000Z.zip",
      expect.objectContaining({ mimeType: "application/zip" }),
    );
    expect(mocks.fileDelete).toHaveBeenCalledOnce();
    expect(renderedText(renderer!)).toContain(
      "Backup prepared. Confirm that you saved it somewhere secure",
    );
  });

  it("previews validated backup compatibility and requires confirmation before replacement", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await openPreview();

    const text = renderedText(renderer!);
    expect(text).toContain("Compatibility checks passed");
    expect(text).toContain("Schema version: 4");
    expect(text).toContain("Transactions: 2");
    expect(text).toContain("Warning: this is unencrypted");
    expect(text).toContain("does not include complete CSV import audit history");
    expect(mocks.restoreBackup).not.toHaveBeenCalled();

    await act(async () => {
      pressByLabel(renderer!, "Restore this backup");
    });
    expect(mocks.alert).toHaveBeenCalledWith(
      "Replace all local data?",
      expect.stringContaining("every workspace"),
      expect.any(Array),
      expect.objectContaining({ cancelable: true }),
    );
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Cancel")?.onPress?.();
    });
    expect(mocks.restoreBackup).not.toHaveBeenCalled();
    expect(renderedText(renderer!)).toContain("Backup preview");
  });

  it("restores only after destructive confirmation and reloads the workspace context", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await openPreview();
    await act(async () => {
      pressByLabel(renderer!, "Restore this backup");
    });

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons
        ?.find((button) => button.text === "Replace all local data")
        ?.onPress?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.restoreBackup).toHaveBeenCalledWith(snapshot);
    expect(mocks.reload).toHaveBeenCalledOnce();
    expect(renderedText(renderer!)).toContain(
      "Backup restored. All local workspaces and data now match this backup.",
    );
  });

  it("keeps the active data and offers recovery when validation or restore fails", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    mocks.picker.mockResolvedValue({
      canceled: false,
      assets: [{ name: "bad.json", uri: "file://picked/bad.json" }],
    });
    mocks.fileText.mockResolvedValueOnce(JSON.stringify(snapshot));
    mocks.validateBackup.mockRejectedValue(new Error("Backup checksum does not match"));

    await act(async () => {
      pressByLabel(renderer!, "Choose backup file");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(renderedText(renderer!)).toContain("Backup checksum does not match");
    expect(renderedText(renderer!)).toContain("Choose another backup file");
    expect(mocks.restoreBackup).not.toHaveBeenCalled();
  });

  it("leaves the preview available to retry after an atomic restore failure", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await openPreview();
    mocks.restoreBackup.mockRejectedValueOnce(new Error("SQLite write failed"));
    await act(async () => {
      pressByLabel(renderer!, "Restore this backup");
    });
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons
        ?.find((button) => button.text === "Replace all local data")
        ?.onPress?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(renderedText(renderer!)).toContain(
      "Your active data is unchanged",
    );
    expect(renderedText(renderer!)).toContain("Backup preview");
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it("reports a reload failure without claiming the restored database was unchanged", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<SettingsScreen />);
    });
    await openPreview();
    mocks.reload.mockRejectedValueOnce(new Error("Workspace reload failed"));

    await act(async () => {
      pressByLabel(renderer!, "Restore this backup");
    });
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons
        ?.find((button) => button.text === "Replace all local data")
        ?.onPress?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.restoreBackup).toHaveBeenCalledWith(snapshot);
    expect(renderedText(renderer!)).toContain(
      "The backup was restored, but this screen could not reload the workspace",
    );
    expect(renderedText(renderer!)).not.toContain(
      "Your active data is unchanged",
    );
  });
});
