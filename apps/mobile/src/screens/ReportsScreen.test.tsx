import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PRIMARY_REPORT_KINDS,
  ADVANCED_REPORT_KINDS,
  buildReportDetailParams,
  ReportsScreen,
} from "./ReportsScreen";
import type { ReportFilterState } from "../navigation/types";
import { sourceAccountSpendingItems } from "../components/AccountSpendingChart";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  sourceAccountExpenses: vi.fn(),
  entryOptions: vi.fn(),
  paymentModes: vi.fn(),
  categories: vi.fn(),
  transactions: vi.fn(),
  accountActivity: vi.fn(),
  exportReportEnvelope: vi.fn(),
  shareAsync: vi.fn(),
  fileCreate: vi.fn(),
  fileWrite: vi.fn(),
  readFontBase64: vi.fn(),
  navigate: vi.fn(),
  setParams: vi.fn(),
  routeParams: undefined as undefined | {
    kind: "CASH_FLOW";
    filters: ReportFilterState;
  },
  financeState: {
    workspaceId: "workspace-1",
    refreshToken: 1,
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Modal: "Modal",
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: mocks.navigate,
    setParams: mocks.setParams,
  }),
  useRoute: () => ({
    key: "report-detail",
    name: "ReportDetail",
    params: mocks.routeParams,
  }),
}));

vi.mock("@react-navigation/bottom-tabs", () => ({
  useBottomTabBarHeight: () => 64,
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: () => null,
}));

vi.mock("expo", () => ({
  requireNativeModule: () => ({ Crypto: vi.fn() }),
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
}));

vi.mock("@expense/import-export", () => ({
  ExportError: class ExportError extends Error {
    readonly code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
  exportReportEnvelope: mocks.exportReportEnvelope,
}));

vi.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      uri: "asset://NotoSans-Regular.ttf",
      localUri: "file://cache/NotoSans-Regular.ttf",
      downloadAsync: vi.fn(async () => undefined),
    }),
  },
}));

vi.mock("expo-file-system", () => ({
  File: class {
    public readonly uri: string;
    public constructor(directory: unknown, name?: string) {
      this.uri =
        name === undefined ? String(directory) : `file://cache/${name}`;
    }
    public create(options: unknown): void {
      void options;
      mocks.fileCreate(options);
    }
    public write(contents: Uint8Array): void {
      mocks.fileWrite(contents);
    }
  },
  Paths: { cache: { uri: "file://cache" } },
}));

vi.mock("expo-file-system/legacy", () => ({
  EncodingType: { Base64: "base64" },
  readAsStringAsync: mocks.readFontBase64,
}));

vi.mock("expo-sharing", () => ({
  shareAsync: mocks.shareAsync,
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    MotionCrossFade: ({ children, stateKey, testID }: {
      children?: React.ReactNode;
      stateKey: string;
      testID?: string;
    }) =>
      ReactModule.createElement(Native.View, { testID, accessibilityLabel: `cross-fade:${stateKey}` }, children),
    useReduceMotion: () => false,
    getMotionDuration: (_name: string, reduceMotion: boolean) => reduceMotion ? 0 : 200,
    FloatingActionButton: ({
      onPress,
      bottom,
    }: {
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
    AppText: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, props, children),
    Button: ({
      label,
      onPress,
      disabled,
      busy,
      accessibilityLabel,
      accessibilityState,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityLabel?: string;
      accessibilityState?: { selected?: boolean; disabled?: boolean; busy?: boolean };
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityRole: "button",
          accessibilityState: {
            ...accessibilityState,
            disabled: disabled || busy,
            busy,
          },
          disabled: disabled || busy,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    HeroSurface: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    LedgerGroup: ({
      title,
      description,
      action,
      children,
    }: {
      title?: string;
      description?: string;
      action?: React.ReactNode;
      children?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        title ? ReactModule.createElement(Native.Text, null, title) : null,
        description
          ? ReactModule.createElement(Native.Text, null, description)
          : null,
        action,
        children,
      ),
    LedgerRow: ({
      children,
      onPress,
      accessibilityLabel,
    }: {
      children?: React.ReactNode;
      onPress?: () => void;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        onPress
          ? (Native.Pressable as React.ElementType)
          : (Native.View as React.ElementType),
        onPress
          ? { accessibilityLabel, accessibilityRole: "button", onPress }
          : null,
        children,
      ),
    Field: ({
      label,
      value,
      onChangeText,
      error,
    }: {
      label: string;
      value: string;
      onChangeText: (value: string) => void;
      error?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ReactModule.createElement(Native.TextInput, {
          value,
          onChangeText,
          accessibilityLabel: label,
        }),
        error ? ReactModule.createElement(Native.Text, null, error) : null,
      ),
    EmptyState: ({
      title,
      description,
      action,
    }: {
      title: string;
      description?: string;
      action?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        description
          ? ReactModule.createElement(Native.Text, null, description)
          : null,
        action,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    ReportBarChart: ({
      title,
      items,
    }: {
      title: string;
      items: readonly { label: string; exactText: string; cue: string }[];
    }) =>
      ReactModule.createElement(
        Native.View,
        { accessibilityLabel: title },
        items.map((item) =>
          ReactModule.createElement(
            Native.Text,
            { key: `${item.label}-${item.exactText}` },
            `${item.label}: ${item.exactText}, ${item.cue}`,
          ),
        ),
      ),
    ReportDonut: ({
      title,
      items,
      accessibilityLabel,
    }: {
      title?: string;
      items: readonly {
        key?: string;
        label: string;
        exactText: string;
        ratio: number;
        percentText?: string;
      }[];
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        {
          accessibilityLabel:
            accessibilityLabel ?? `${title ?? "Category composition"} donut`,
        },
        items.map((item) =>
          ReactModule.createElement(
            Native.Text,
            { key: `${item.key ?? item.label}-${item.exactText}` },
            `${item.label}: ${item.exactText}${item.percentText ? `, ${item.percentText}` : ""}`,
          ),
        ),
      ),
    ReportBudgetProgress: ({
      label,
      actualText,
      allocatedText,
      remainingText,
      status,
      statusText,
    }: {
      label: string;
      actualText?: string;
      allocatedText?: string;
      remainingText?: string;
      status: "ON_TRACK" | "WARNING" | "EXCEEDED";
      statusText?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        { accessibilityLabel: `${label} budget progress` },
        ReactModule.createElement(
          Native.Text,
          null,
          `${label}: Actual ${actualText}, Allocated ${allocatedText}, Remaining ${remainingText}, ${statusText ?? (status === "EXCEEDED" ? "Exceeded" : status === "WARNING" ? "Warning" : "On track")}`,
        ),
      ),
    ReportAccountBalance: ({
      title,
      assets,
      liabilities,
    }: {
      title?: string;
      assets?: readonly { label: string; exactText: string }[];
      liabilities?: readonly { label: string; exactText: string }[];
    }) =>
      ReactModule.createElement(
        Native.View,
        {
          accessibilityLabel: `${title ?? "Account balances"} account balance chart`,
        },
        (assets ?? []).map((item) =>
          ReactModule.createElement(
            Native.Text,
            { key: `asset-${item.label}` },
            `Asset ${item.label}: ${item.exactText}`,
          ),
        ),
        (liabilities ?? []).map((item) =>
          ReactModule.createElement(
            Native.Text,
            { key: `liability-${item.label}` },
            `Liability ${item.label}: ${item.exactText}`,
          ),
        ),
      ),
    ReportChartFrame: ({
      contract,
      chart,
    }: {
      chart?: React.ReactNode;
      contract: {
        title: string;
        currencyLabel: string;
        filterSummary: string;
        status: string;
        exactRows: readonly {
          label: string;
          exactText: string;
          cue?: string;
        }[];
      };
    }) =>
      ReactModule.createElement(
        Native.View,
        { accessibilityLabel: `${contract.title} exact report summary` },
        ReactModule.createElement(Native.Text, null, contract.title),
        ReactModule.createElement(
          Native.Text,
          null,
          `Currency: ${contract.currencyLabel} · ${contract.filterSummary}`,
        ),
        chart,
        contract.status === "ready"
          ? contract.exactRows.map((row) =>
              ReactModule.createElement(
                Native.Text,
                { key: `${row.label}-${row.exactText}` },
                `${row.label}: ${row.exactText}${row.cue ? `, ${row.cue}` : ""}`,
              ),
            )
          : null,
      ),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        colors: {
          text: "#111",
          muted: "#777",
          border: "#ddd",
          background: "#fff",
          danger: "#c00",
          surface: "#fff",
        },
        spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 24 },
        radius: { sm: 10, md: 18, lg: 24, pill: 999 },
      },
    }),
  };
});

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>) => {
      const [state, setState] = ReactModule.useState<{
        data: unknown;
        loading: boolean;
        error: string;
        recovery: unknown;
      }>({ data: null, loading: true, error: "", recovery: null });
      ReactModule.useEffect(() => {
        let active = true;
        setState((current) => ({
          ...current,
          loading: true,
          error: "",
          recovery: null,
        }));
        void load()
          .then((data) => {
            if (active)
              setState({ data, loading: false, error: "", recovery: null });
          })
          .catch((cause) => {
            if (active)
              setState({
                data: null,
                loading: false,
                error:
                  cause instanceof Error
                    ? cause.message
                    : "The local data could not be loaded.",
                recovery: {
                  category: "storage",
                  retryability: "retryable",
                  nextAction: "retry",
                  title: "Local data unavailable",
                  description: "The local data could not be loaded. Try again.",
                },
              });
          });
        return () => {
          active = false;
        };
      }, [load]);
      return {
        ...state,
        retry: () => {
          setState((current) => ({ ...current, loading: true, error: "" }));
          void load()
            .then((data) =>
              setState({ data, loading: false, error: "", recovery: null }),
            )
            .catch((cause) =>
              setState({
                data: null,
                loading: false,
                error:
                  cause instanceof Error
                    ? cause.message
                    : "The local data could not be loaded.",
                recovery: {
                  category: "storage",
                  retryability: "retryable",
                  nextAction: "retry",
                  title: "Local data unavailable",
                  description: "The local data could not be loaded. Try again.",
                },
              }),
            );
        },
      };
    },
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: (() => {
    const repository = {
      reports: mocks.reports,
      sourceAccountExpenses: mocks.sourceAccountExpenses,
      entryOptions: mocks.entryOptions,
      paymentModes: mocks.paymentModes,
      categories: mocks.categories,
      transactions: mocks.transactions,
      accountActivity: mocks.accountActivity,
    };
    return () => ({
      repository,
      workspace: {
        id: mocks.financeState.workspaceId,
        currency: "USD",
        numberFormat: "international",
      },
      workspaceId: mocks.financeState.workspaceId,
      refreshToken: mocks.financeState.refreshToken,
    });
  })(),
}));

let renderer: TestRenderer.ReactTestRenderer | undefined;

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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.financeState.workspaceId = "workspace-1";
  mocks.financeState.refreshToken = 1;
  mocks.routeParams = {
    kind: "CASH_FLOW",
    filters: {
      date: { preset: "CURRENT_MONTH" },
      accountIds: [],
      categoryIds: [],
      paymentModeIds: [],
      refundPolicy: "ORIGINAL_DATE",
    },
  };
  Object.assign(Platform, { OS: "android" });
  mocks.readFontBase64.mockResolvedValue("");
  mocks.shareAsync.mockResolvedValue(undefined);
  mocks.exportReportEnvelope.mockResolvedValue({
    bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    fileName: "Expenses-ALL_TIME.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    uti: "com.microsoft.Excel.xlsx",
    formatVersion: 1,
  });
  mocks.entryOptions.mockResolvedValue({
    accounts: [{ id: "account-1", name: "Bank" }],
    incomeCategories: [{ id: "income-1", name: "Salary" }],
    expenseCategories: [{ id: "expense-1", name: "Food" }],
    paymentModes: [{ id: "bank", name: "Bank transfer" }],
  });
  mocks.paymentModes.mockResolvedValue([{ id: "bank", name: "Bank transfer" }]);
  mocks.categories.mockResolvedValue([]);
  mocks.transactions.mockResolvedValue([]);
  mocks.accountActivity.mockResolvedValue([]);
  mocks.sourceAccountExpenses.mockResolvedValue({
    parameters: {},
    generatedAt: "2026-12-23T10:00:00.000Z",
    empty: true,
    rows: [],
  });
  mocks.reports.mockResolvedValue([
    {
      id: "cash-flow",
      kind: "CASH_FLOW",
      name: "Cash flow",
      description: "Ledger-derived income, expenses, and net cash flow.",
      status: "available",
      highlights: [
        "income: $50.00",
        "expenses: $12.50",
        "net cash flow: $37.50",
      ],
      parameters: {
        workspaceId: "workspace-1",
        kind: "CASH_FLOW",
        dateRange: { preset: "ALL_TIME" },
        reportingCurrency: "USD",
        refundPolicy: "ORIGINAL_DATE",
      },
      generatedAt: "2026-12-23T10:00:00.000Z",
      filterSummary: "all dates · USD",
      summary: {},
      rows: [
        {
          key: "income",
          label: "Income",
          amount: {
            originals: [],
            converted: { amountMinor: 5000, currency: "USD", scale: 2 },
          },
          sourceEntryIds: ["entry-1"],
        },
      ],
      empty: false,
      schemaVersion: 1,
    },
  ]);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("ReportsScreen floating action button", () => {
  it("renders one FAB above the tab bar that navigates to FastEntry", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await Promise.resolve();
    });
    const fabs = renderer!.root.findAll(
      (node) => node.props.testID === "floating-action-button",
    );
    expect(fabs).toHaveLength(1);
    expect(fabs[0]!.props.style.bottom).toBe(98);
    act(() => fabs[0]!.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("FastEntry");
  });

  it("pads scroll content so the last report row clears the FAB and tab bar", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await Promise.resolve();
    });
    const scroll = renderer!.root.findAll(
      (node) => String(node.type) === "ScrollView",
    )[0]!;
    expect(scroll.props.contentContainerStyle.paddingBottom).toBe(112);
  });
});

describe("ReportsScreen", () => {
  it("renders the monthly snapshot and primary report cards without overview export controls", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "cash-flow",
        kind: "CASH_FLOW",
        name: "Cash flow",
        description: "Ledger-derived income, expenses, and net cash flow.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CASH_FLOW",
          dateRange: { preset: "CURRENT_MONTH" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "December 2026 · USD",
        summary: {
          income: { amountMinor: 65280, currency: "USD", scale: 2 },
          expenses: { amountMinor: 46860, currency: "USD", scale: 2 },
          netCashFlow: { amountMinor: 18420, currency: "USD", scale: 2 },
        },
        rows: [],
        empty: false,
        schemaVersion: 1,
      },
      {
        id: "category",
        kind: "CATEGORY",
        name: "Categories",
        description: "Ledger-derived category spending.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CATEGORY",
          dateRange: { preset: "CURRENT_MONTH" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "December 2026 · USD",
        summary: {},
        rows: [],
        categoryComposition: {
          context: { reportingCurrency: "USD", mixed: false, originalCurrencies: ["USD"] },
          rows: [
            {
              key: "food",
              label: "Food",
              amount: {
                originals: [],
                converted: { amountMinor: 46860, currency: "USD", scale: 2 },
              },
              sourceEntryIds: [],
              chartRatioBasisPoints: 10000,
            },
          ],
          positiveRowCount: 1,
          positiveTotal: { amountMinor: 46860, currency: "USD", scale: 2 },
        },
        empty: false,
        schemaVersion: 1,
      },
    ]);
    mocks.sourceAccountExpenses.mockResolvedValue({
      parameters: {},
      generatedAt: "2026-12-23T10:00:00.000Z",
      empty: false,
      rows: [
        {
          key: "bank",
          label: "Bank",
          amount: {
            originals: [],
            converted: { amountMinor: 46860, currency: "USD", scale: 2 },
          },
          sourceEntryIds: ["entry-1"],
        },
      ],
    });

    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Net cash flow");
    expect(text).toContain("MONTHLY SNAPSHOT");
    expect(text).toContain("$184.20");
    expect(text).toContain("Income");
    expect(text).toContain("$652.80");
    expect(text).toContain("Spending");
    expect(text).toContain("$468.60");
    expect(text).toContain("Cash flow");
    expect(text).toContain("Categories");
    expect(text).toContain("Accounts");
    expect(text).toContain("Food is the highest spending category");
    expect(text).toContain("View all");
    expect(text).not.toContain("Export XLSX");
    expect(text).not.toContain("Export PDF");
  });

  it("navigates each primary report card with the matching detail kind", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    for (const [label, kind] of [
      ["Open cash flow", "CASH_FLOW"],
      ["Open categories", "CATEGORY"],
      ["Open accounts", "ACCOUNT_BALANCE"],
    ] as const) {
      const control = (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === label)
        .find((item) => String(item.type) === "Pressable");
      await act(async () => {
        control?.props.onPress();
      });
      expect(mocks.navigate).toHaveBeenLastCalledWith(
        "ReportDetail",
        expect.objectContaining({ kind }),
      );
    }
  });

  it("preserves applied period and filters when navigating to report detail", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    await act(async () => {
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "All time")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Bank")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Food")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
    });
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      apply?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    mocks.navigate.mockClear();
    const category = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Open categories")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      category?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenCalledWith(
      "ReportDetail",
      expect.objectContaining({
        kind: "CATEGORY",
        filters: {
          date: { preset: "ALL_TIME" },
          accountIds: ["account-1"],
          categoryIds: ["expense-1"],
          paymentModeIds: [],
          refundPolicy: "ORIGINAL_DATE",
        },
      }),
    );
  });

  it("renders accessible primary report actions with 44pt-or-larger targets", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    for (const label of ["Open cash flow", "Open categories", "Open accounts"]) {
      const control = (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === label)
        .find((item) => String(item.type) === "Pressable");
      expect(control).toBeDefined();
      expect(control!.props.accessibilityRole).toBe("button");
      expect(control!.props.style.minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  it("defines complete report sets and preserves applied filters for detail navigation", () => {
    expect(PRIMARY_REPORT_KINDS).toEqual([
      "CASH_FLOW",
      "CATEGORY",
      "ACCOUNT_BALANCE",
    ]);
    const allKinds = [...PRIMARY_REPORT_KINDS, ...ADVANCED_REPORT_KINDS];
    expect(new Set(allKinds).size).toBe(allKinds.length);
    expect(allKinds).toEqual(
      expect.arrayContaining([
        "INCOME",
        "EXPENSES",
        "CASH_FLOW",
        "ACCOUNT_BALANCE",
        "ACCOUNT_ACTIVITY",
        "CATEGORY",
        "PAYMENT_MODE",
        "BUDGET_VS_ACTUAL",
        "CREDIT_CARD_OUTSTANDING",
        "NET_WORTH",
        "CURRENCY_EXPOSURE",
        "MONTHLY_COMPARISON",
        "YEARLY_COMPARISON",
      ]),
    );

    const filters: ReportFilterState = {
      date: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
      accountIds: ["account-1"],
      categoryIds: ["expense-1"],
      paymentModeIds: ["bank"],
      refundPolicy: "REFUND_DATE",
    };
    expect(
      buildReportDetailParams("CATEGORY", filters, {
        kind: "category",
        categoryId: "expense-1",
      }),
    ).toEqual({
      kind: "CATEGORY",
      filters,
      drillDown: { kind: "category", categoryId: "expense-1" },
    });
    expect(
      buildReportDetailParams("ACCOUNT_BALANCE", filters, {
        kind: "account",
        accountId: "account-1",
      }),
    ).toEqual({
      kind: "ACCOUNT_BALANCE",
      filters,
      drillDown: { kind: "account", accountId: "account-1" },
    });
    expect(
      sourceAccountSpendingItems(
        [
          {
            key: "bank",
            label: "Bank",
            amount: {
              originals: [],
              converted: { amountMinor: 46860, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            chartRatioBasisPoints: 10000,
          },
          {
            key: "card",
            label: "Card",
            amount: {
              originals: [],
              converted: { amountMinor: -100, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-2"],
            chartRatioBasisPoints: 0,
          },
        ],
        "international",
        new Set(["archived-account"]),
      ),
    ).toEqual([
      expect.objectContaining({
        key: "bank",
        exactText: "$468.60",
        cue: "Expense amount",
      }),
    ]);
  });

  it("cross-fades report totals and filter summaries by period/filter state", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "cash-flow",
        kind: "CASH_FLOW",
        name: "Cash flow",
        description: "Ledger-derived cash flow.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CASH_FLOW",
          dateRange: { preset: "CURRENT_MONTH" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "December 2026 · USD",
        summary: {
          income: { amountMinor: 100000, currency: "USD", scale: 2 },
          expenses: { amountMinor: 40000, currency: "USD", scale: 2 },
          netCashFlow: { amountMinor: 60000, currency: "USD", scale: 2 },
        },
        rows: [],
        empty: false,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(
      renderer!.root.findAll(
        (item) => item.props.testID === "report-summary-cross-fade",
      ),
    ).toHaveLength(2);
    expect(
      renderer!.root.findAll(
        (item) => typeof item.props.accessibilityLabel === "string"
          && item.props.accessibilityLabel.startsWith("cross-fade:"),
      )[0]?.props.accessibilityLabel,
    ).toContain("All accounts");
  });

  it("shows an explicit loading state while report data is pending", async () => {
    mocks.reports.mockImplementationOnce(() => new Promise(() => undefined));
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root.findAll(
        (item) => item.props.accessibilityLabel === "Loading reports",
      ),
    ).toHaveLength(1);
  });

  it("names no-posted-data recovery without offering false success", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "cash-flow",
        kind: "CASH_FLOW",
        name: "Cash flow",
        description: "Ledger-derived cash flow.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CASH_FLOW",
          dateRange: { preset: "CURRENT_MONTH" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "December 2026 · USD",
        summary: {},
        rows: [],
        empty: true,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("No posted data");
    expect(text).toContain("There are no posted transactions for reports yet.");
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Add transaction")
        .filter((item) =>
          String(item.type) === "Pressable" &&
          item.props.testID !== "floating-action-button",
        ),
    ).toHaveLength(1);
  });

  it("offers clear filters for an empty filtered report", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "cash-flow",
        kind: "CASH_FLOW",
        name: "Cash flow",
        description: "Ledger-derived cash flow.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CASH_FLOW",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [],
        empty: true,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    await act(async () => {
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "All time")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Bank")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
    });
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      apply?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "No report matches",
    );
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Clear report filters")
        .filter((item) => String(item.type) === "Pressable"),
    ).toHaveLength(1);
  });

  it("labels archived source accounts in the overview insight", async () => {
    mocks.entryOptions.mockResolvedValue({
      accounts: [{ id: "archived-account", name: "Old bank", active: false }],
      incomeCategories: [
        { id: "archived-category", name: "Old salary", active: false },
      ],
      expenseCategories: [],
      paymentModes: [],
    });
    mocks.sourceAccountExpenses.mockResolvedValue({
      parameters: {},
      generatedAt: "2026-12-23T10:00:00.000Z",
      empty: false,
      rows: [
        {
          key: "archived-account",
          label: "Old bank",
          amount: {
            originals: [],
            converted: { amountMinor: 1000, currency: "USD", scale: 2 },
          },
          sourceEntryIds: ["entry-1"],
        },
      ],
    });
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Old bank (Archived)",
    );
  });

  it("discloses advanced reports while keeping them selectable", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const more = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll(
        (item) => item.props.accessibilityLabel === "Show advanced reports",
      )
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      more?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Income");
    expect(text).toContain("Expenses");
    expect(text).toContain("Monthly comparison");
    expect(text).toContain("Yearly comparison");
    expect(text).toContain("Net worth");
    expect(text).toContain("Currency exposure");
  });

  it("stages filters and cancels draft changes", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    mocks.reports.mockClear();
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    const refund = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Refund date")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      refund?.props.onPress();
    });
    expect(
      renderedText(renderer as TestRenderer.ReactTestRenderer),
    ).not.toContain("Refunds by refund date");
    const cancel = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Cancel")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      cancel?.props.onPress();
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Refunds by original date",
    );
    expect(mocks.reports).not.toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ refundPolicy: "REFUND_DATE" }),
    );
  });

  it("groups income and expense categories in the filter sheet", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Income categories");
    expect(text).toContain("Expense categories");
    expect(text).toContain("Salary");
    expect(text).toContain("Food");
  });

  it("blocks invalid custom ranges", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    const custom = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Custom range")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      custom?.props.onPress();
    });
    const start = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Start date")
      .find((item) => String(item.type) === "TextInput");
    await act(async () => {
      start?.props.onChangeText("2026-12-31");
    });
    const end = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "End date")
      .find((item) => String(item.type) === "TextInput");
    await act(async () => {
      end?.props.onChangeText("2026-12-01");
    });
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    expect(apply?.props.disabled).toBe(true);
  });

  it("applies draft filters and shows the active count and period summary", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    await act(async () => {
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "All time")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
    });
    for (const label of ["Bank", "Food", "Bank transfer", "Refund date"]) {
      await act(async () => {
        (renderer as TestRenderer.ReactTestRenderer).root
          .findAll((item) => item.props.accessibilityLabel === label)
          .find((item) => String(item.type) === "Pressable")
          ?.props.onPress();
      });
    }
    mocks.reports.mockClear();
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      apply?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Active period · All time");
    expect(text).toContain("4 active filters");
    expect(text).toContain("Bank");
    expect(text).toContain("Food");
    expect(text).toContain("Bank transfer");
    expect(text).toContain("Refunds by refund date");
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({
        dateRange: { preset: "ALL_TIME" },
        accountIds: ["account-1"],
        categoryIds: ["expense-1"],
        paymentModeIds: ["bank"],
        refundPolicy: "REFUND_DATE",
      }),
    );
  });

  it("shows unavailable and retry states for a report load failure", async () => {
    mocks.reports.mockRejectedValue(new Error("Could not read report data"));
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const root = renderer as TestRenderer.ReactTestRenderer;
    expect(
      root.root.findAll((item) => item.props.accessibilityLabel === "Try again")
        .length,
    ).toBeGreaterThan(0);
    const text = root.root
      .findAll((node) => String(node.type) === "Text")
      .flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Local data unavailable");
    expect(text).not.toContain("Could not read report data");
    expect(text).not.toContain("SELECT");
    expect(text).not.toContain("FROM ");
  });

  it("resets stale report and filter state when the workspace switches", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const category = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Category spending")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      category?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    await act(async () => {
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "All time")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll((item) => item.props.accessibilityLabel === "Food")
        .find((item) => String(item.type) === "Pressable")
        ?.props.onPress();
    });
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      apply?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "1 active filter",
    );

    mocks.reports.mockClear();
    mocks.financeState.workspaceId = "workspace-2";
    mocks.financeState.refreshToken = 2;
    await act(async () => {
      renderer!.update(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).not.toContain("1 active filter");
    expect(text).not.toContain("Refunds by refund date");
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-2",
      expect.objectContaining({
        kind: "CASH_FLOW",
        dateRange: expect.objectContaining({ preset: "CUSTOM" }),
      }),
    );
    const lastCall = mocks.reports.mock.calls.at(-1)?.[1] as
      | {
          accountIds?: string[];
          categoryIds?: string[];
          paymentModeIds?: string[];
        }
      | undefined;
    expect(lastCall).not.toHaveProperty("accountIds");
    expect(lastCall).not.toHaveProperty("categoryIds");
    expect(lastCall).not.toHaveProperty("paymentModeIds");
  });

  it("passes the selected refund policy to report generation", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const filters = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      filters?.props.onPress();
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Refund date")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const apply = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Apply filters")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      apply?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ refundPolicy: "REFUND_DATE" }),
    );
  });
});
