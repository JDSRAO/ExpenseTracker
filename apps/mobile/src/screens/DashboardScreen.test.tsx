import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardScreen } from "./DashboardScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  dashboard: vi.fn(),
  mode: "data" as "data" | "loading" | "empty" | "error",
  periods: [] as unknown[],
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  RefreshControl: "RefreshControl",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("react-native-svg", () => ({
  default: "Svg",
  Circle: "Circle",
  Polyline: "Polyline",
}));

vi.mock("@react-navigation/bottom-tabs", () => ({
  useBottomTabBarHeight: () => 64,
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("../components/TransactionRow", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    TransactionRow: ({
      transaction,
      onPress,
    }: {
      transaction: { id: string; merchant: string };
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: `Open ${transaction.merchant}`,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, transaction.merchant),
      ),
  };
});

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    Button: ({
      label,
      onPress,
      disabled,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        { accessibilityLabel: label, accessibilityRole: "button", disabled, onPress },
        ReactModule.createElement(Native.Text, null, label),
      ),
    FloatingActionButton: ({
      onPress,
      accessibilityLabel = "Add transaction",
    }: {
      onPress: () => void;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, "+"),
      ),
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    HeroSurface: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    MetricStrip: ({
      items,
    }: {
      items: readonly { label: string; value: string }[];
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ...items.map((item) =>
          ReactModule.createElement(
            Native.View,
            { accessibilityLabel: `${item.label}: ${item.value}` },
            ReactModule.createElement(Native.Text, null, item.label),
            ReactModule.createElement(Native.Text, null, item.value),
          ),
        ),
      ),
    LedgerGroup: ({
      title,
      description,
      children,
    }: {
      title?: string;
      description?: string;
      children?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        title
          ? ReactModule.createElement(Native.Text, null, title)
          : null,
        description
          ? ReactModule.createElement(Native.Text, null, description)
          : null,
        children,
      ),
    LedgerRow: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
    }) => ReactModule.createElement(Native.View, props, children),
    SectionHeader: ({
      title,
      description,
    }: {
      title: string;
      description?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        description
          ? ReactModule.createElement(Native.Text, null, description)
          : null,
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
      value,
      onChangeText,
      error,
    }: {
      label: string;
      value?: string;
      onChangeText?: (value: string) => void;
      error?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ReactModule.createElement(Native.TextInput, {
          accessibilityLabel: label,
          value,
          onChangeText,
        }),
        error ? ReactModule.createElement(Native.Text, null, error) : null,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        dark: false,
        spacing: { sm: 8, md: 12, lg: 20 },
        radius: { pill: 999 },
        colors: {
          text: "#111",
          muted: "#777",
          primary: "#176B45",
          onPrimary: "#fff",
          surface: "#fff",
          surfaceStrong: "#eee",
          border: "#ddd",
          success: "#176B45",
        },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", () => ({
  useRepositoryData: (load: () => Promise<unknown>) => {
    void load().then((result) => result);
    if (mocks.mode === "loading") {
      return { data: null, loading: true, error: "", retry: vi.fn() };
    }
    if (mocks.mode === "error") {
      return {
        data: null,
        loading: false,
        error: "Local database unavailable",
        retry: mocks.dashboard,
      };
    }
    if (mocks.mode === "empty") {
      return {
        data: {
          ...dashboardData(),
          empty: true,
        },
        loading: false,
        error: "",
        retry: mocks.dashboard,
      };
    }
    return {
      data: dashboardData(),
      loading: false,
      error: "",
      retry: mocks.dashboard,
    };
  },
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: {
      dashboard: (workspaceId: string, period?: unknown) => {
        mocks.periods.push(period);
        mocks.dashboard(workspaceId, period);
        return Promise.resolve(dashboardData());
      },
    },
    workspaceId: "workspace-1",
    refreshToken: 1,
  }),
}));

function dashboardData(): Record<string, unknown> {
  return {
    filterSummary: "December 2026",
    generatedAt: "2026-12-23T10:00:00.000Z",
    empty: false,
    budgetEmpty: false,
    cardOutstandingEmpty: false,
    netWorthEmpty: false,
    monthlyEmpty: false,
    incomeLabel: "$3,000.00",
    expensesLabel: "$1,250.00",
    netCashFlowLabel: "$1,750.00",
    netWorthLabel: "$12,500.00",
    assetLabel: "$15,000.00",
    liabilityLabel: "$2,500.00",
    cardOutstandingLabel: "$900.00",
    remainingBudgetLabel: "$750.00",
    categorySpending: [{ name: "Groceries", amountLabel: "$300.00" }],
    trend: [
      { month: "November", incomeLabel: "Net", expenseLabel: "$1,100.00", netMinor: 110000 },
      { month: "December", incomeLabel: "Net", expenseLabel: "$1,250.00", netMinor: 125000 },
    ],
    recentTransactions: [
      {
        id: "transaction-1",
        merchant: "Coffee Shop",
        amountLabel: "$12.50",
        category: "Dining",
        date: "2026-12-20",
        status: "posted",
        account: "Visa",
        type: "expense",
        direction: "out",
      },
    ],
  };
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

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const node = root.root.findAll(
    (item) =>
      item.props.accessibilityLabel === label &&
      typeof item.props.onPress === "function",
  )[0];
  if (!node) throw new Error(`Missing press target: ${label}`);
  act(() => node.props.onPress());
}

let renderer: TestRenderer.ReactTestRenderer | undefined;

function currentRenderer(): TestRenderer.ReactTestRenderer {
  if (!renderer) throw new Error("Test renderer was not created.");
  return renderer;
}

beforeEach(() => {
  mocks.mode = "data";
  mocks.navigate.mockReset();
  mocks.dashboard.mockReset();
  mocks.periods.length = 0;
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("DashboardScreen Overview", () => {
  it("renders one accessible FAB and opens FastEntry", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<DashboardScreen />);
    });
    const root = currentRenderer();
    const addTargets = root.root.findAll(
      (item) =>
        item.props.accessibilityLabel === "Add transaction" &&
        typeof item.props.onPress === "function",
    );
    expect(addTargets).toHaveLength(1);
    expect(renderedText(root)).toContain("+");

    pressByLabel(root, "Add transaction");
    expect(mocks.navigate).toHaveBeenCalledWith("FastEntry");
  });

  it("renders the default current month and package-derived planning content", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<DashboardScreen />);
    });
    const root = currentRenderer();
    const text = renderedText(root);
    expect(text).toContain("Overview");
    expect(text).toContain("Planning period");
    expect(text).toContain("This month");
    expect(text).toContain("Available to spend");
    expect(text).toContain("$750.00");
    expect(text).toContain("Income");
    expect(text).toContain("$3,000.00");
    expect(text).toContain("Spending");
    expect(text).toContain("$1,250.00");
    expect(text).toContain("Net cash flow");
    expect(text).toContain("$1,750.00");
    expect(text).toContain("Monthly movement");
    expect(text).toContain("Budget health");
    expect(text).toContain("Card outstanding");
    expect(text).toContain("Net worth and balances");
    expect(text).toContain("Recent transactions");
    expect(text).toContain("Coffee Shop");
  });

  it("selects last month and custom ranges, rejecting invalid custom ranges", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<DashboardScreen />);
    });
    const root = currentRenderer();
    pressByLabel(root, "Last month");
    expect(mocks.periods.at(-1)).toEqual({ kind: "LAST_MONTH" });

    pressByLabel(root, "Custom");
    const start = root.root.findAll(
      (item) => item.props.accessibilityLabel === "Start date",
    )[0];
    const end = root.root.findAll(
      (item) => item.props.accessibilityLabel === "End date",
    )[0];
    if (!start || !end) throw new Error("Custom date fields missing.");
    act(() => {
      start.props.onChangeText("2026-05-10");
      end.props.onChangeText("2026-05-09");
    });
    pressByLabel(root, "Apply range");
    expect(renderedText(root)).toContain("Start date must not be after end date.");
    expect(mocks.periods.at(-1)).not.toEqual({
      kind: "CUSTOM",
      from: "2026-05-10",
      through: "2026-05-09",
    });

    act(() => end.props.onChangeText("2026-05-20"));
    pressByLabel(root, "Apply range");
    expect(mocks.periods.at(-1)).toEqual({
      kind: "CUSTOM",
      from: "2026-05-10",
      through: "2026-05-20",
    });
  });

  it("renders loading, empty, error, retry and transaction detail navigation", async () => {
    mocks.mode = "loading";
    await act(async () => {
      renderer = TestRenderer.create(<DashboardScreen />);
    });
    const root = currentRenderer();
    expect(
      root.root.findAll(
        (item) => item.props.accessibilityLabel === "Loading overview",
      ).length,
    ).toBe(1);

    mocks.mode = "empty";
    await act(async () => {
      root.update(<DashboardScreen />);
    });
    expect(renderedText(root)).toContain("No activity in this period");
    expect(renderedText(root)).toContain("Reset to current month");

    mocks.mode = "error";
    await act(async () => {
      root.update(<DashboardScreen />);
    });
    expect(renderedText(root)).toContain("Could not load overview");
    expect(renderedText(root)).toContain("Local database unavailable");
    expect(renderedText(root)).toContain("Try again");

    mocks.mode = "data";
    await act(async () => {
      root.update(<DashboardScreen />);
    });
    pressByLabel(root, "Open Coffee Shop");
    expect(mocks.navigate).toHaveBeenCalledWith("TransactionDetail", {
      transactionId: "transaction-1",
    });
  });
});
