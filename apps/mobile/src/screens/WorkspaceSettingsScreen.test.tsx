import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSettingsScreen } from "./WorkspaceSettingsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  reload: vi.fn(),
  financeState: {
    workspaceId: "personal",
    workspace: {
      id: "personal",
      name: "Personal",
      currency: "INR",
      dateFormat: "DD/MM/YYYY",
      numberFormat: "indian",
      firstDayOfWeek: "monday",
    },
  },
  repository: {
    accounts: vi.fn(),
    budgets: vi.fn(),
    getCurrencyChangeStatus: vi.fn(),
    changeWorkspaceCurrency: vi.fn(),
    updateWorkspaceDisplayFormats: vi.fn(),
  },
  windowWidth: 390,
  fontScale: 1,
}));


vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  PixelRatio: { getFontScale: () => mocks.fontScale },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  useWindowDimensions: () => ({ width: mocks.windowWidth, height: 844 }),
  View: "View",
}));

vi.mock("@expo/vector-icons", async () => {
  const ReactModule = await import("react");
  return {
    MaterialCommunityIcons: ({ name }: { name: string }) =>
      ReactModule.createElement("Icon", { name }),
  };
});

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    Button: ({
      label,
      accessibilityLabel,
      onPress,
      disabled,
    }: {
      label: string;
      accessibilityLabel?: string;
      onPress: () => void;
      disabled?: boolean;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityState: { disabled: Boolean(disabled) },
          disabled,
          onPress,
        },
        label,
      ),
    LedgerGroup: ({ title, children }: { title: string; children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, { accessibilityLabel: title }, children),
    LedgerRow: ({
      children,
      onPress,
      accessibilityLabel,
      accessibilityHint,
      disabled,
    }: {
      children?: React.ReactNode;
      onPress?: () => void;
      accessibilityLabel?: string;
      accessibilityHint?: string;
      disabled?: boolean;
    }) =>
      onPress
        ? ReactModule.createElement(
            Native.Pressable,
            {
              accessibilityRole: "button",
              accessibilityLabel,
              accessibilityHint,
              accessibilityState: { disabled: Boolean(disabled) },
              disabled,
              onPress,
            },
            children,
          )
        : ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 32 },
        radius: { sm: 10, md: 18, lg: 24, pill: 999 },
        colors: {
          text: "#111111",
          muted: "#666666",
          primary: "#00AA00",
          onPrimary: "#FFFFFF",
          surface: "#FFFFFF",
          danger: "#B3261E",
        },
      },
    }),
  };
});

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement("Text", null, title),
  };
});

vi.mock("../components/CurrencyPicker", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    CurrencyPicker: ({ onChange }: { onChange: (code: string) => void }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: "Pick USD",
          onPress: () => onChange("USD"),
        },
        "Pick USD",
      ),
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    workspace: mocks.financeState.workspace,
    workspaceId: mocks.financeState.workspaceId,
    refreshToken: 0,
    repository: mocks.repository,
    refresh: vi.fn(),
    reload: mocks.reload,
  }),
}));


let renderer: TestRenderer.ReactTestRenderer | undefined;

beforeEach(() => {
  mocks.repository.getCurrencyChangeStatus.mockResolvedValue({
    locked: false,
    financialRecordCount: 0,
    accountCount: 0,
    blockingItems: [],
  });
});

function headerTextChildren(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("WorkspaceSettingsScreen header", () => {
  it("renders no in-body title; the native header is the only title", async () => {
    mocks.repository.accounts.mockResolvedValue([]);
    mocks.repository.budgets.mockResolvedValue([]);
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceSettingsScreen />);
    });
    expect(headerTextChildren(renderer!)).not.toContain("Workspace settings");
  });
});

type Node = TestRenderer.ReactTestInstance;

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((item) => typeof item.props.children === "string")
    .flatMap((item) => item.props.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

function findByLabel(root: TestRenderer.ReactTestRenderer, label: string): Node[] {
  return root.root.findAll((item) => item.props.accessibilityLabel === label);
}

function pressableByLabel(root: TestRenderer.ReactTestRenderer, label: string): Node {
  const match = findByLabel(root, label).find(
    (item) => (item.type as unknown) === "Pressable",
  );
  if (!match) throw new Error(`No pressable labelled "${label}"`);
  return match;
}

async function renderScreen(): Promise<TestRenderer.ReactTestRenderer> {
  await act(async () => {
    renderer = TestRenderer.create(<WorkspaceSettingsScreen />);
    await Promise.resolve();
  });
  return renderer!;
}

const liabilityAccounts = [
  { id: "account-1", name: "Cash", classification: "ASSET", currency: "INR" },
  { id: "account-2", name: "Card", classification: "LIABILITY", currency: "INR" },
];

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
  mocks.financeState.workspaceId = "personal";
  mocks.financeState.workspace = {
    id: "personal",
    name: "Personal",
    currency: "INR",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "indian",
    firstDayOfWeek: "monday",
  };
  mocks.windowWidth = 390;
  mocks.fontScale = 1;
});

describe("WorkspaceSettingsScreen rows", () => {
  it("uses a wrapping two-column layout on wide screens and a column for large text", async () => {
    mocks.repository.accounts.mockResolvedValue([]);
    mocks.repository.budgets.mockResolvedValue([]);
    mocks.windowWidth = 1024;

    const wide = await renderScreen();
    const wideScroll = wide.root
      .findAll((item) => String(item.type) === "ScrollView")[0]!;
    expect(wideScroll.props.contentContainerStyle).toMatchObject({
      flexDirection: "row",
      flexWrap: "wrap",
    });

    mocks.fontScale = 1.3;
    await act(async () => {
      renderer?.unmount();
    });
    const largeText = await renderScreen();
    const largeTextScroll = largeText.root
      .findAll((item) => String(item.type) === "ScrollView")[0]!;
    expect(largeTextScroll.props.contentContainerStyle).toMatchObject({
      flexDirection: "column",
      flexWrap: "nowrap",
    });
  });

  it("disables reconciliation while accounts are loading", async () => {
    mocks.repository.accounts.mockImplementation(
      () => new Promise(() => undefined),
    );
    mocks.repository.budgets.mockResolvedValue([]);

    const root = await renderScreen();
    const reconciliation = pressableByLabel(
      root,
      "Reconciliation, Loading accounts…",
    );

    expect(reconciliation.props.disabled).toBe(true);
    expect(reconciliation.props.accessibilityState).toEqual({ disabled: true });
  });

  it("shows the active workspace summary and the Money, Setup, and Planning groups", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([{ id: "budget-1", name: "Food" }]);

    const root = await renderScreen();

    expect(renderedText(root)).toContain("Personal · INR");
    for (const group of ["Money", "Setup", "Planning"]) {
      expect(findByLabel(root, group).length).toBeGreaterThan(0);
    }
    expect(findByLabel(root, "App scope")).toHaveLength(0);
  });

  it("gives each row a full label with a live summary", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([
      { id: "budget-1", name: "Food" },
      { id: "budget-2", name: "Travel" },
    ]);

    const root = await renderScreen();

    expect(pressableByLabel(root, "Accounts, 2 accounts · 1 liability")).toBeTruthy();
    expect(pressableByLabel(root, "Budgets, 2 budgets")).toBeTruthy();
    expect(pressableByLabel(root, "Goals, Savings targets and progress")).toBeTruthy();
    expect(pressableByLabel(root, "Categories, Income and expense categories")).toBeTruthy();
    expect(pressableByLabel(root, "Payment modes, Cards, wallets and bank modes")).toBeTruthy();
    expect(
      pressableByLabel(root, "Recurring, Scheduled and repeating transactions"),
    ).toBeTruthy();
    expect(
      pressableByLabel(root, "Reconciliation, Match account balances with statements"),
    ).toBeTruthy();
  });

  it("shows an empty summary when the workspace has no accounts or budgets yet", async () => {
    mocks.repository.accounts.mockResolvedValue([]);
    mocks.repository.budgets.mockResolvedValue([]);

    const root = await renderScreen();

    expect(pressableByLabel(root, "Accounts, No accounts yet")).toBeTruthy();
    expect(pressableByLabel(root, "Budgets, No budgets yet")).toBeTruthy();
  });

  it("navigates to the existing routes from each row", async () => {
    mocks.repository.accounts.mockResolvedValue([liabilityAccounts[0]]);
    mocks.repository.budgets.mockResolvedValue([]);
    const root = await renderScreen();

    const press = async (label: string) => {
      await act(async () => pressableByLabel(root, label).props.onPress());
    };

    await press("Accounts, 1 account");
    expect(mocks.navigate).toHaveBeenLastCalledWith("Accounts");
    await press("Budgets, No budgets yet");
    expect(mocks.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Budgets" });
    await press("Goals, Savings targets and progress");
    expect(mocks.navigate).toHaveBeenLastCalledWith("Goals");
    await press("Categories, Income and expense categories");
    expect(mocks.navigate).toHaveBeenLastCalledWith("Categories");
    await press("Payment modes, Cards, wallets and bank modes");
    expect(mocks.navigate).toHaveBeenLastCalledWith("PaymentModes");
    await press("Recurring, Scheduled and repeating transactions");
    expect(mocks.navigate).toHaveBeenLastCalledWith("RecurringTransactions");
    await press("Reconciliation, Match account balances with statements");
    expect(mocks.navigate).toHaveBeenLastCalledWith("Reconciliation", {
      accountId: "account-1",
    });
  });

  it("keeps Accounts and Categories linked to their existing management routes", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([]);
    const root = await renderScreen();

    await act(async () => {
      pressableByLabel(root, "Accounts, 2 accounts · 1 liability").props.onPress();
    });
    expect(mocks.navigate).toHaveBeenLastCalledWith("Accounts");

    await act(async () => {
      pressableByLabel(root, "Categories, Income and expense categories").props.onPress();
    });
    expect(mocks.navigate).toHaveBeenLastCalledWith("Categories");
  });
});

describe("WorkspaceSettingsScreen add buttons", () => {
  it("exposes separate labelled add controls for accounts and budgets", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([{ id: "budget-1", name: "Food" }]);
    const root = await renderScreen();

    const addAccount = pressableByLabel(root, "Add account");
    const addBudget = pressableByLabel(root, "Add budget");
    expect(addAccount).not.toBe(addBudget);
    expect(addAccount.props.accessibilityLabel).toBe("Add account");
    expect(addBudget.props.accessibilityLabel).toBe("Add budget");

    // The add controls are not nested inside the row's own label, so they stay separate targets.
    const pressablesNamed = (label: string) =>
      findByLabel(root, label).filter((item) => (item.type as unknown) === "Pressable");
    expect(pressablesNamed("Accounts, 2 accounts · 1 liability")).toHaveLength(1);
    expect(pressablesNamed("Budgets, 1 budget")).toHaveLength(1);

    await act(async () => addAccount.props.onPress());
    expect(mocks.navigate).toHaveBeenLastCalledWith("AccountEditor", {});
    await act(async () => addBudget.props.onPress());
    expect(mocks.navigate).toHaveBeenLastCalledWith("BudgetEditor", {});
  });
});

describe("WorkspaceSettingsScreen removed controls", () => {
  it("omits the card statements row, App settings, and inline account and budget actions", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([{ id: "budget-1", name: "Food" }]);
    const root = await renderScreen();

    const removedLabels = [
      "Credit card statements",
      "App settings",
      "App scope",
      "Set or correct opening balance for Card",
      "Post opening balance",
      "Archive Card",
      "Archive Food",
      "Edit Card",
    ];
    for (const label of removedLabels) {
      expect(findByLabel(root, label)).toHaveLength(0);
    }
    expect(renderedText(root)).not.toContain("Archive");
    expect(renderedText(root)).not.toContain("opening balance");
  });
});

describe("WorkspaceSettingsScreen per-row errors", () => {
  it("shows an error on the accounts row only and retries just that load", async () => {
    mocks.repository.accounts
      .mockRejectedValueOnce(new Error("Accounts are unavailable"))
      .mockResolvedValueOnce([liabilityAccounts[0]]);
    mocks.repository.budgets.mockResolvedValue([{ id: "budget-1", name: "Food" }]);

    const root = await renderScreen();

    expect(pressableByLabel(root, "Accounts, Accounts are unavailable")).toBeTruthy();
    expect(pressableByLabel(root, "Budgets, 1 budget")).toBeTruthy();
    expect(mocks.repository.accounts).toHaveBeenCalledTimes(1);

    await act(async () => pressableByLabel(root, "Retry accounts").props.onPress());

    expect(mocks.repository.accounts).toHaveBeenCalledTimes(2);
    expect(mocks.repository.budgets).toHaveBeenCalledTimes(1);
    expect(pressableByLabel(root, "Accounts, 1 account")).toBeTruthy();
    expect(findByLabel(root, "Retry accounts")).toHaveLength(0);
  });

  it("offers a budgets retry without disturbing the accounts row", async () => {
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets
      .mockRejectedValueOnce(new Error("Budgets are unavailable"))
      .mockResolvedValueOnce([{ id: "budget-1", name: "Food" }]);

    const root = await renderScreen();

    expect(pressableByLabel(root, "Accounts, 2 accounts · 1 liability")).toBeTruthy();
    await act(async () => pressableByLabel(root, "Retry budgets").props.onPress());

    expect(mocks.repository.budgets).toHaveBeenCalledTimes(2);
    expect(mocks.repository.accounts).toHaveBeenCalledTimes(1);
    expect(pressableByLabel(root, "Budgets, 1 budget")).toBeTruthy();
  });
});

describe("WorkspaceSettingsScreen formats", () => {
  beforeEach(() => {
    mocks.repository.getCurrencyChangeStatus.mockResolvedValue({
      locked: false,
      financialRecordCount: 0,
      accountCount: 0,
      blockingItems: [],
    });
    mocks.repository.accounts.mockResolvedValue([]);
    mocks.repository.budgets.mockResolvedValue([]);
    mocks.reload.mockResolvedValue(undefined);
    mocks.repository.updateWorkspaceDisplayFormats.mockResolvedValue({
      id: "personal",
      name: "Personal",
      currency: "INR",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function radioChecked(root: TestRenderer.ReactTestRenderer, label: string): boolean {
    const radio = findByLabel(root, label).find(
      (item) => (item.type as unknown) === "Pressable",
    );
    if (!radio) throw new Error(`No radio labelled "${label}"`);
    return radio.props.accessibilityState?.checked === true;
  }

  function previewText(root: TestRenderer.ReactTestRenderer): string {
    const preview = root.root.findAll(
      (item) => item.props.accessibilityLiveRegion === "polite",
    )[0];
    if (!preview) throw new Error("No polite live region");
    return preview
      .findAll((item) => typeof item.props.children === "string")
      .map((item) => item.props.children as string)
      .join(" ");
  }

  it("shows the three format groups with the current values selected", async () => {
    const root = await renderScreen();

    expect(findByLabel(root, "Date format")).not.toHaveLength(0);
    expect(findByLabel(root, "Number preset")).not.toHaveLength(0);
    expect(findByLabel(root, "First day of week")).not.toHaveLength(0);

    expect(radioChecked(root, "Date format: DD/MM/YYYY")).toBe(true);
    expect(radioChecked(root, "Date format: MM/DD/YYYY")).toBe(false);
    expect(radioChecked(root, "Number preset: 12,34,567.89")).toBe(true);
    expect(radioChecked(root, "Number preset: 1.234.567,89")).toBe(false);
    expect(radioChecked(root, "First day of week: Monday")).toBe(true);
    expect(radioChecked(root, "First day of week: Sunday")).toBe(false);
  });

  it("updates the preview when a number preset changes", async () => {
    const root = await renderScreen();

    expect(previewText(root)).toContain("12,34,567.89");

    await act(async () => pressableByLabel(root, "Number preset: 1,234,567.89").props.onPress());

    expect(radioChecked(root, "Number preset: 1,234,567.89")).toBe(true);
    expect(radioChecked(root, "Number preset: 12,34,567.89")).toBe(false);
    expect(previewText(root)).toContain("1,234,567.89");
    expect(previewText(root)).not.toContain("12,34,567.89");
    expect(mocks.repository.updateWorkspaceDisplayFormats).toHaveBeenCalledWith("personal", {
      dateFormat: "DD/MM/YYYY",
      numberFormat: "international",
      firstDayOfWeek: "monday",
    });
    expect(mocks.reload).toHaveBeenCalledTimes(1);
  });

  it("shows an error and keeps the previously saved format when save fails", async () => {
    mocks.repository.updateWorkspaceDisplayFormats.mockRejectedValue(
      new Error("Database is busy"),
    );
    const root = await renderScreen();

    await act(async () => pressableByLabel(root, "Date format: MM/DD/YYYY").props.onPress());

    expect(renderedText(root)).toContain("Formats were not changed. Database is busy");
    expect(radioChecked(root, "Date format: DD/MM/YYYY")).toBe(true);
    expect(radioChecked(root, "Date format: MM/DD/YYYY")).toBe(false);
    expect(previewText(root)).toContain("07/03/2025");
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it("shows the Monday to Sunday weekly note with the actual range when weeks start on Sunday", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2025-01-15T12:00:00Z"));
    mocks.financeState.workspace = {
      ...mocks.financeState.workspace,
      firstDayOfWeek: "sunday",
    };

    const root = await renderScreen();

    expect(radioChecked(root, "First day of week: Sunday")).toBe(true);
    expect(renderedText(root)).toContain("Weekly budgets run Monday to Sunday");
    expect(renderedText(root)).toContain("13/01/2025 to 19/01/2025");
  });

  it("previews amounts with the workspace currency scale, so JPY shows no decimals", async () => {
    mocks.financeState.workspace = {
      ...mocks.financeState.workspace,
      currency: "JPY",
    };

    const root = await renderScreen();

    const text = previewText(root);
    expect(text).toContain("Preview: 07/03/2025 · 12,34,56,789 ");
    expect(text).not.toContain("12,34,56,789.");
  });

  it("omits the weekly note when weeks start on Monday", async () => {
    const root = await renderScreen();

    expect(renderedText(root)).not.toContain("Weekly budgets run Monday to Sunday");
  });
});

describe("WorkspaceSettingsScreen currency", () => {
  const unlockedStatus = {
    locked: false,
    financialRecordCount: 0,
    accountCount: 2,
    blockingItems: [],
  };
  const lockedStatus = {
    locked: true,
    financialRecordCount: 3,
    accountCount: 2,
    blockingItems: [{ table: "transactions", count: 3 }],
  };

  beforeEach(() => {
    mocks.repository.getCurrencyChangeStatus.mockResolvedValue(unlockedStatus);
    mocks.repository.changeWorkspaceCurrency.mockResolvedValue({
      id: "personal",
      name: "Personal",
      currency: "USD",
    });
    mocks.reload.mockResolvedValue(undefined);
    mocks.repository.accounts.mockResolvedValue(liabilityAccounts);
    mocks.repository.budgets.mockResolvedValue([]);
  });

  it("enables the Change action when the currency is unlocked", async () => {
    const root = await renderScreen();

    const change = pressableByLabel(root, "Change currency");
    expect(change.props.disabled).toBeFalsy();
    expect(change.props.accessibilityState).toEqual({ disabled: false });
  });

  it("counts archived accounts in the retag confirmation", async () => {
    mocks.repository.getCurrencyChangeStatus.mockResolvedValue({ ...unlockedStatus, accountCount: 4 });
    const root = await renderScreen();

    await act(async () => pressableByLabel(root, "Change currency").props.onPress());
    await act(async () => pressableByLabel(root, "Pick USD").props.onPress());

    expect(renderedText(root)).toContain("4 accounts will be retagged");
  });

  it("confirms the retag count and calls changeWorkspaceCurrency on confirm", async () => {
    const root = await renderScreen();

    await act(async () => pressableByLabel(root, "Change currency").props.onPress());
    await act(async () => pressableByLabel(root, "Pick USD").props.onPress());

    expect(renderedText(root)).toContain("2 accounts will be retagged");

    await act(async () =>
      pressableByLabel(root, "Confirm currency change").props.onPress(),
    );

    expect(mocks.repository.changeWorkspaceCurrency).toHaveBeenCalledWith(
      "personal",
      "USD",
    );
    expect(mocks.reload).toHaveBeenCalledTimes(1);
    expect(renderedText(root)).toContain("Workspace currency changed to USD.");
  });

  it("disables the Change action with a visible reason when locked", async () => {
    mocks.repository.getCurrencyChangeStatus.mockResolvedValue(lockedStatus);
    const root = await renderScreen();

    const change = pressableByLabel(root, "Change currency");
    expect(change.props.disabled).toBe(true);
    expect(change.props.accessibilityState).toEqual({ disabled: true });
    expect(renderedText(root)).toContain(
      "Currency is locked because this workspace has 3 financial records.",
    );

    await act(async () => pressableByLabel(root, "View blocking items").props.onPress());
    expect(renderedText(root)).toContain("Transactions · 3");
    expect(renderedText(root)).not.toContain("transactions · 3");
  });

  it("shows an error and keeps the displayed currency when the change fails", async () => {
    mocks.repository.changeWorkspaceCurrency.mockRejectedValue(
      new Error("Database is busy"),
    );
    const root = await renderScreen();

    await act(async () => pressableByLabel(root, "Change currency").props.onPress());
    await act(async () => pressableByLabel(root, "Pick USD").props.onPress());
    await act(async () =>
      pressableByLabel(root, "Confirm currency change").props.onPress(),
    );

    const text = renderedText(root);
    expect(text).toContain("Currency was not changed. Database is busy");
    expect(text).toContain("Personal · INR");
    expect(text).not.toContain("Personal · USD");
    expect(mocks.reload).not.toHaveBeenCalled();
    expect(pressableByLabel(root, "Retry currency change")).toBeTruthy();
  });
});

