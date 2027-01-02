import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountsScreen } from "./AccountsScreen";
import { formatMoney } from "../data/money";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  navigate: vi.fn(),
  repository: {
    accounts: vi.fn(),
    accountActivity: vi.fn(),
    sourceAccountExpenses: vi.fn(),
    setOpeningBalance: vi.fn(),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    archiveAccount: vi.fn(),
  },
  refresh: vi.fn(),
}));

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(false),
    setAccessibilityFocus: vi.fn(),
  },
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Modal: "Modal",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: {
    absoluteFill: {},
    create: <T,>(styles: T) => styles,
  },
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  findNodeHandle: () => null,
  useWindowDimensions: () => ({ width: 360, height: 640 }),
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("@react-navigation/bottom-tabs", async () => {
  const ReactModule = await import("react");
  return {
    BottomTabBarHeightContext: ReactModule.createContext<number | undefined>(64),
  };
});

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspaceId: "workspace-1",
    workspace: { id: "workspace-1", name: "Personal", currency: "INR", numberFormat: "indian" },
    refreshToken: 0,
    refresh: mocks.refresh,
  }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    FloatingActionButton: ({ onPress, bottom }: {
      onPress: () => void;
      bottom: number;
    }) =>
      ReactModule.createElement(Native.Pressable, {
        accessibilityRole: "button",
        accessibilityLabel: "Add transaction",
        onPress,
        style: { bottom },
        testID: "floating-action-button",
      }),
    AppText: ({
      children,
    }: {
      children?: React.ReactNode;
    }) => ReactModule.createElement(Native.Text, null, children),
    ReportBarChart: ({ title, items }: {
      title: string;
      items: readonly { key: string; label: string; exactText?: string; ratio: number }[];
    }) =>
      ReactModule.createElement(
        Native.View,
        { accessibilityLabel: title },
        ReactModule.createElement(Native.Text, null, title),
        ...items.map((item) =>
          ReactModule.createElement(
            Native.Text,
            { key: item.key },
            `${item.label}: ${item.exactText ?? ""}`,
          ),
        ),
      ),
    Button: ({
      label,
      onPress,
      disabled,
      busy,
      accessibilityLabel,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: accessibilityLabel ?? label,
          disabled: disabled || busy,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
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
    LedgerRow: ({ children, onPress, accessibilityLabel, style }: {
      children?: React.ReactNode;
      onPress?: () => void;
      accessibilityLabel?: string;
      style?: unknown;
    }) =>
      ReactModule.createElement(
        onPress
          ? (Native.Pressable as React.ElementType)
          : (Native.View as React.ElementType),
        onPress ? { accessibilityLabel, accessibilityRole: "button", onPress, style } : { style },
        children,
      ),
    DropdownField: ({
      label,
      options,
      onSelect,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      onSelect: (id: string) => void;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ...options.map((option) =>
          ReactModule.createElement(
            Native.Pressable,
            {
              key: option.id,
              accessibilityLabel: `Choose ${label}: ${option.name}`,
              onPress: () => onSelect(option.id),
            },
            ReactModule.createElement(Native.Text, null, option.name),
          ),
        ),
      ),
    EmptyState: ({
      title,
      description,
      action,
    }: {
      title: string;
      description: string;
      action?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
        action,
      ),
    Field: ({
      label,
      error,
      ...props
    }: {
      label: string;
      error?: string;
      value?: string;
      onChangeText?: (value: string) => void;
      placeholder?: string;
      editable?: boolean;
      maxLength?: number;
      autoCapitalize?: "none" | "sentences" | "words" | "characters";
      autoCorrect?: boolean;
      returnKeyType?: "done" | "next" | "search" | "send";
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.TextInput, {
          ...props,
          accessibilityLabel: label,
        }),
        error ? ReactModule.createElement(Native.Text, null, error) : null,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { xs: 4, sm: 8, md: 12, lg: 20 },
        radius: { md: 8, lg: 16 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          muted: "#667085",
          surfaceStrong: "#F1F4F2",
          surface: "#FFFFFF",
          background: "#F7F7F7",
          border: "#D0D5DD",
          text: "#101828",
        },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (
      load: () => Promise<unknown>,
      refreshKey = 0,
    ) => {
      const [data, setData] = ReactModule.useState<unknown>(null);
      const [loading, setLoading] = ReactModule.useState(true);
      const [error, setError] = ReactModule.useState("");
      const [recovery, setRecovery] = ReactModule.useState<unknown>(null);
      ReactModule.useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError("");
        setRecovery(null);
        void load()
          .then((value) => {
            if (mounted) setData(value);
          })
          .catch((cause: unknown) => {
            if (mounted) {
              setRecovery({
                category: "storage",
                retryability: "retryable",
                nextAction: "retry",
                title: "Local data unavailable",
                description: "The local data could not be loaded. Try again.",
              });
              setError(cause instanceof Error ? cause.message : "Could not load.");
            }
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
        return () => {
          mounted = false;
        };
      }, [load, refreshKey]);
      return {
        data,
        loading,
        error,
        recovery,
        retry: () => {
          setLoading(true);
          setRecovery(null);
          void load()
            .then((value) => {
              setData(value);
              setError("");
            })
            .catch((cause: unknown) => {
              setRecovery({
                category: "storage",
                retryability: "retryable",
                nextAction: "retry",
                title: "Local data unavailable",
                description: "The local data could not be loaded. Try again.",
              });
              setError(cause instanceof Error ? cause.message : "Could not load.");
            })
            .finally(() => setLoading(false));
        },
      };
    },
  };
});

const account = {
  id: "account-1",
  name: "Everyday account",
  type: "CASH" as const,
  classification: "ASSET" as const,
  currency: "INR",
  balanceLabel: "₹0.00",
  availableCreditLabel: null,
  archived: false,
};

let renderer: TestRenderer.ReactTestRenderer | undefined;

function findPressable(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): TestRenderer.ReactTestInstance | undefined {
  return root.root.findAll(
    (item) => String(item.type) === "Pressable",
  ).find((item) => item.props.accessibilityLabel === label);
}

function modalOf(
  root: TestRenderer.ReactTestRenderer,
): TestRenderer.ReactTestInstance {
  const modal = root.root.findAll(
    (item) => String(item.type) === "Modal",
  )[0];
  if (!modal) throw new Error("Account actions modal is not mounted");
  return modal;
}

function sheetOf(
  root: TestRenderer.ReactTestRenderer,
): TestRenderer.ReactTestInstance {
  const sheet = root.root.findAll(
    (item) => typeof item.props.onViewSummary === "function",
  )[0];
  if (!sheet) throw new Error("Account actions sheet is not mounted");
  return sheet;
}

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const control = root.root.findAll(
    (item) => String(item.type) === "Pressable",
  ).find(
    (item) => item.props.accessibilityLabel === label,
  );
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.accountActivity.mockResolvedValue([]);
  mocks.repository.sourceAccountExpenses.mockResolvedValue({
    parameters: {},
    generatedAt: "2026-01-01T00:00:00.000Z",
    empty: true,
    rows: [],
  });
  mocks.repository.setOpeningBalance.mockResolvedValue(undefined);
  mocks.repository.createAccount.mockResolvedValue(undefined);
  mocks.repository.updateAccount.mockResolvedValue(undefined);
  mocks.repository.archiveAccount.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("AccountsScreen floating action button", () => {
  it("renders one FAB above the tab bar that navigates to FastEntry", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const fabs = renderer!.root.findAll((node) => node.props.testID === "floating-action-button");
    expect(fabs).toHaveLength(1);
    expect(fabs[0]!.props.style.bottom).toBe(98);
    act(() => fabs[0]!.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("FastEntry");
  });

  it("pads scroll content so the last account clears the FAB and tab bar", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const scroll = renderer!.root.findAll((node) => String(node.type) === "ScrollView")[0]!;
    expect(scroll.props.contentContainerStyle.paddingBottom).toBe(112);
  });
});

describe("AccountsScreen lifecycle", () => {
  it("offers management from the empty state", async () => {
    mocks.repository.accounts.mockResolvedValue([]);
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    act(() => pressByLabel(renderer!, "Manage accounts"));
    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
  });

  it("shows primary recovery copy and a retry action when account choices fail", async () => {
    mocks.repository.accounts
      .mockRejectedValueOnce(new Error("SELECT * FROM accounts"))
      .mockResolvedValueOnce([account]);

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const text = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((node) => String(node.type) === "Text")
      .flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Local data unavailable");
    expect(text).toContain("Try again");
    expect(text).not.toContain("SELECT");
    expect(text).not.toContain("FROM ");
  });

  it("opens account management without lifecycle setup on the monitoring screen", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;

    act(() => pressByLabel(root, "Manage accounts"));
    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
    expect(root.root.findAll((item) =>
      String(item.type) === "Pressable" &&
      item.props.accessibilityLabel === "Add a new account"
    )).toHaveLength(0);
  });

  it("opens account actions from the ellipsis and exposes its labels", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    expect(sheetOf(root).props.visible).toBe(false);
    expect(findPressable(root, "Reconcile Everyday account")).toBeUndefined();

    act(() => pressByLabel(root, "Account actions"));
    expect(sheetOf(root).props.visible).toBe(true);
    expect(findPressable(root, "View account summary")).toBeDefined();
    expect(findPressable(root, "Reconcile account")).toBeDefined();
    expect(findPressable(root, "Cancel")).toBeDefined();
  });

  it("navigates to the account summary with the account id from the sheet", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Account actions"));
    act(() => pressByLabel(root, "View account summary"));
    expect(mocks.navigate).toHaveBeenCalledWith("AccountSummary", {
      accountId: "account-1",
    });
    expect(sheetOf(root).props.visible).toBe(false);
  });

  it("closes the sheet on Cancel and on Android back without navigating", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;

    act(() => pressByLabel(root, "Account actions"));
    expect(sheetOf(root).props.visible).toBe(true);
    act(() => pressByLabel(root, "Cancel"));
    expect(sheetOf(root).props.visible).toBe(false);

    act(() => pressByLabel(root, "Account actions"));
    expect(sheetOf(root).props.visible).toBe(true);
    act(() => modalOf(root).props.onRequestClose());
    expect(sheetOf(root).props.visible).toBe(false);
    expect(mocks.navigate).not.toHaveBeenCalledWith("AccountSummary", expect.anything());
    expect(mocks.navigate).not.toHaveBeenCalledWith("Reconciliation", expect.anything());
  });

  it("shows unsupported category accounts accurately without lifecycle controls", async () => {
    mocks.repository.accounts.mockResolvedValue([
      {
        ...account,
        id: "income-1",
        name: "Salary",
        type: "INCOME",
        classification: "INCOME",
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const root = renderer!;
    const labels = root.root
      .findAll((item) => String(item.type) === "Pressable")
      .map((item) => item.props.accessibilityLabel);

    expect(labels).not.toContain("Edit Salary");
    expect(labels).not.toContain("Archive Salary");
    expect(labels).not.toContain(
      "Set or correct opening balance for Salary",
    );
    expect(
      root.root.findAll((node) => String(node.type) === "Text").some((node) =>
        node.children.some(
          (child) => typeof child === "string" && child === "Income",
        ),
      ),
    ).toBe(true);
    expect(
      root.root.findAll((node) => String(node.type) === "Text").some((node) =>
        node.children.some(
          (child) =>
            typeof child === "string" &&
            child.includes("not directly editable or archivable"),
        ),
      ),
    ).toBe(true);
  });

  it("navigates to reconciliation from the account actions sheet", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;

    act(() => pressByLabel(root, "Account actions"));
    act(() => pressByLabel(root, "Reconcile account"));
    expect(mocks.navigate).toHaveBeenCalledWith("Reconciliation", {
      accountId: "account-1",
    });
    expect(sheetOf(root).props.visible).toBe(false);
  });

  it("navigates to card statements for a credit-card liability account", async () => {
    mocks.repository.accounts.mockResolvedValue([
      {
        ...account,
        id: "card-1",
        name: "Travel card",
        type: "CREDIT_CARD",
        classification: "LIABILITY",
        availableCreditLabel: "Available credit: ₹5,000.00",
      },
    ]);

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const root = renderer!;
    act(() =>
      pressByLabel(root, "View statements and reminders for Travel card"),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("CreditCardStatements", {
      accountId: "card-1",
    });
  });
});

describe("AccountsScreen spending chart", () => {
  function spendingRow(key: string, label: string, amountMinor: number, ratio: number) {
    return {
      key,
      label,
      amount: {
        originals: [],
        converted: { amountMinor, currency: "INR", scale: 2 },
      },
      sourceEntryIds: [],
      chartRatioBasisPoints: ratio,
    };
  }

  function textsOf(root: TestRenderer.ReactTestRenderer): string[] {
    return root.root
      .findAll((node) => String(node.type) === "Text")
      .flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string");
  }

  it("renders the chart and legend for loaded spending, excluding zero and negative rows, largest first", async () => {
    mocks.repository.sourceAccountExpenses.mockResolvedValue({
      parameters: {},
      generatedAt: "2026-01-01T00:00:00.000Z",
      empty: false,
      rows: [
        spendingRow("account-small", "Small card", 2_500, 1_000),
        spendingRow("account-refund", "Refund card", -4_000, -5_000),
        spendingRow("account-zero", "Idle account", 0, 0),
        spendingRow("account-big", "Everyday account", 12_345, 10_000),
      ],
    });

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    const texts = textsOf(root);
    const bigAmount = formatMoney(12_345, "INR", 2, "indian");
    const smallAmount = formatMoney(2_500, "INR", 2, "indian");

    expect(texts).toContain("Spending this month");
    expect(texts).toContain("Expenses by source account");
    expect(texts).toContain("Everyday account");
    expect(texts).toContain("Small card");
    expect(texts).toContain(bigAmount);
    expect(texts).toContain(smallAmount);
    expect(texts.join(" ")).not.toContain("Refund card");
    expect(texts.join(" ")).not.toContain("Idle account");
    expect(texts).not.toContain("No expenses in this period");

    expect(texts.indexOf("Everyday account")).toBeLessThan(texts.indexOf("Small card"));
    expect(
      root.root.findAll((node) => node.props.accessibilityLabel === "Expenses by source account"),
    ).toHaveLength(1);
  });

  it("shows the empty state when no account has positive spending", async () => {
    mocks.repository.sourceAccountExpenses.mockResolvedValue({
      parameters: {},
      generatedAt: "2026-01-01T00:00:00.000Z",
      empty: true,
      rows: [spendingRow("account-zero", "Idle account", 0, 0)],
    });

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    const texts = textsOf(root);

    expect(texts).toContain("No expenses in this period");
    expect(texts).not.toContain("Expenses by source account");
    expect(
      root.root.findAll((node) => node.props.accessibilityLabel === "Expense legend"),
    ).toHaveLength(0);
  });
});
