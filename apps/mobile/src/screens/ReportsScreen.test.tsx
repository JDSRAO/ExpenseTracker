import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportsScreen } from "./ReportsScreen";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  sourceAccountExpenses: vi.fn(),
  entryOptions: vi.fn(),
  paymentModes: vi.fn(),
  exportReportEnvelope: vi.fn(),
  shareAsync: vi.fn(),
  fileCreate: vi.fn(),
  fileWrite: vi.fn(),
  readFontBase64: vi.fn(),
  navigate: vi.fn(),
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
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("@react-navigation/bottom-tabs", () => ({
  useBottomTabBarHeight: () => 64,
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
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: label,
          accessibilityRole: "button",
          disabled,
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

  it("labels archived accounts and categories in report choices and historical rows", async () => {
    mocks.entryOptions.mockResolvedValue({
      accounts: [{ id: "archived-account", name: "Old bank", active: false }],
      incomeCategories: [
        { id: "archived-category", name: "Old salary", active: false },
      ],
      expenseCategories: [],
      paymentModes: [],
    });
    mocks.reports.mockResolvedValue([
      {
        id: "accounts",
        kind: "ACCOUNT_BALANCE",
        name: "Account balances",
        status: "available",
        empty: false,
        rows: [],
        accountPresentation: {
          context: { reportingCurrency: "USD", mixed: false },
          assets: [
            {
              key: "archived-account",
              label: "Old bank",
              exact: { amountMinor: 1000, currency: "USD", scale: 2 },
              outstandingMinor: 1000,
              classification: "ASSET",
              chartRatioBasisPoints: 10000,
              sourceEntryIds: [],
            },
          ],
          liabilities: [],
        },
        parameters: {
          workspaceId: "workspace-1",
          kind: "ACCOUNT_BALANCE",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const accountBalance = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Account balances")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      accountBalance?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Old bank (Archived)",
    );
  });

  it("renders the Category and Account charts as stacked report sections", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Active period");
    expect(text).toContain("Spending by category");
    expect(text).toContain("Accounts");
    expect(text).toContain("Spending ·");
  });

  it("provides direct management actions from the Account and Category sections", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    const manageAccounts = (
      renderer as TestRenderer.ReactTestRenderer
    ).root.findAll(
      (item) => item.props.accessibilityLabel === "Manage accounts",
    );
    const manageCategories = (
      renderer as TestRenderer.ReactTestRenderer
    ).root.findAll(
      (item) => item.props.accessibilityLabel === "Manage categories",
    );

    expect(manageAccounts.length).toBeGreaterThanOrEqual(1);
    expect(manageCategories.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      manageAccounts[0]?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenLastCalledWith("Accounts");
    await act(async () => {
      manageCategories[0]?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenLastCalledWith("Categories");
  });

  it("selects the existing CATEGORY report from detailed reports", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const categoryReport = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Category spending")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      categoryReport?.props.onPress();
    });
    expect(
      mocks.reports.mock.calls.some((call) => {
        const parameters = call[1] as { kind?: string } | undefined;
        return parameters?.kind === "CATEGORY";
      }),
    ).toBe(true);
  });

  it("leads with one selected report title and its primary summary", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Cash flow");
    expect(text).toContain("income: $50.00");
  });

  it("shows exact currency and signed fallback values when local summary is opened", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const view = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "View local summary")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      view?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Currency: USD");
    expect(text).toContain("Income: $50.00");
    expect(text).toContain("Positive signed value");
  });

  it("hides export controls when the selected report has no data", async () => {
    mocks.reports.mockResolvedValueOnce([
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
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "food",
            label: "Food",
            amount: {
              originals: [],
              converted: { amountMinor: 1250, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            chartRatioBasisPoints: 6250,
          },
          {
            key: "travel",
            label: "Travel",
            amount: {
              originals: [],
              converted: { amountMinor: 750, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-2"],
            chartRatioBasisPoints: 3750,
          },
        ],
        empty: true,
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("No posted data matches these report filters.");
    expect(text).toContain(
      "Export is unavailable because this report has no data to export.",
    );
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root.findAll(
        (item) => item.props.accessibilityLabel === "Export XLSX",
      ),
    ).toHaveLength(0);
  });

  it("renders four quick reports and keeps advanced reports disclosed", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Cash flow");
    expect(text).toContain("Account balances");
    expect(text).toContain("Card outstanding");
    expect(text).toContain("More reports");
    expect(text).not.toContain("Yearly comparison");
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

  it("renders ledger report rows with filter context", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const [workspaceId, parameters] = mocks.reports.mock.calls.find((call) => {
      const reportParameters = call[1] as { kind?: string } | undefined;
      return reportParameters?.kind === "CASH_FLOW";
    }) as [
      string,
      {
        kind: string;
        dateRange: { preset: string; from?: string; through?: string };
        refundPolicy: string;
      },
    ];
    expect(workspaceId).toBe("workspace-1");
    expect(Object.keys(parameters).sort()).toEqual([
      "dateRange",
      "kind",
      "refundPolicy",
    ]);
    expect(parameters.kind).toBe("CASH_FLOW");
    expect(parameters.dateRange.preset).toBe("CUSTOM");
    expect(parameters.dateRange.from).toMatch(/^\d{4}-\d{2}-01$/);
    expect(parameters.dateRange.through).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(parameters.refundPolicy).toBe("ORIGINAL_DATE");
    const view = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "View local summary")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      view?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Cash flow");
    expect(text).toContain("all dates");
  });

  it("passes a selected report kind to the repository", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Cash flow")
      .find((item) => String(item.type) === "Pressable");
    expect(control).toBeDefined();
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ kind: "CASH_FLOW" }),
    );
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

  it("creates and shares an XLSX export from the report DTO", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Export XLSX")
      .find((item) => String(item.type) === "Pressable");
    expect(control).toBeDefined();
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(mocks.exportReportEnvelope).toHaveBeenCalledWith(
      expect.objectContaining({
        format: "xlsx",
        envelope: expect.objectContaining({
          parameters: expect.objectContaining({ kind: "CASH_FLOW" }),
        }),
      }),
    );
    expect(mocks.fileWrite).toHaveBeenCalledWith(expect.any(Uint8Array));
    expect(mocks.shareAsync).toHaveBeenCalledWith(
      "file://cache/Expenses-ALL_TIME.xlsx",
      expect.objectContaining({
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
  });

  it("selects a quick report and sends its kind to the repository", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "category",
        kind: "CATEGORY",
        name: "Category spending",
        description: "Ledger-derived category spending.",
        status: "available",
        highlights: ["Food: $12.50"],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CATEGORY",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "food",
            label: "Food",
            amount: {
              originals: [],
              converted: { amountMinor: 1250, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            chartRatioBasisPoints: 6250,
          },
          {
            key: "travel",
            label: "Travel",
            amount: {
              originals: [],
              converted: { amountMinor: 750, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-2"],
            chartRatioBasisPoints: 3750,
          },
        ],
        empty: false,
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    mocks.reports.mockClear();
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Budget vs actual")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ kind: "BUDGET_VS_ACTUAL" }),
    );
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Food",
    );
  });

  it("renders category and budget chart fallbacks from reporting rows", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "category",
        kind: "CATEGORY",
        name: "Category spending",
        description: "Ledger-derived category spending.",
        status: "available",
        highlights: ["Food: $12.50"],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CATEGORY",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "food",
            label: "Food",
            amount: {
              originals: [{ amountMinor: 1250, currency: "USD", scale: 2 }],
              converted: { amountMinor: 1250, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            chartRatioBasisPoints: 10000,
          },
        ],
        empty: false,
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Food");
    expect(text).toContain("$12.50");
    expect(text).toContain("Positive signed value");
  });

  it("renders reporting-owned category composition with an exact legend", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "category",
        kind: "CATEGORY",
        name: "Category spending",
        description: "Ledger-derived category spending.",
        status: "available",
        highlights: ["Food: $12.50"],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CATEGORY",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "food",
            label: "Food",
            amount: {
              originals: [],
              converted: { amountMinor: 1250, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            chartRatioBasisPoints: 6250,
          },
          {
            key: "travel",
            label: "Travel",
            amount: {
              originals: [],
              converted: { amountMinor: 750, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-2"],
            chartRatioBasisPoints: 3750,
          },
        ],
        empty: false,
        schemaVersion: 1,
        categoryComposition: {
          context: {
            reportingCurrency: "USD",
            mixed: true,
            originalCurrencies: ["EUR"],
          },
          rows: [
            {
              key: "food",
              label: "Food",
              amount: {
                originals: [],
                converted: { amountMinor: 1250, currency: "USD", scale: 2 },
              },
              sourceEntryIds: ["entry-1"],
              chartRatioBasisPoints: 6250,
            },
            {
              key: "travel",
              label: "Travel",
              amount: {
                originals: [],
                converted: { amountMinor: 750, currency: "USD", scale: 2 },
              },
              sourceEntryIds: ["entry-2"],
              chartRatioBasisPoints: 3750,
            },
          ],
          positiveRowCount: 2,
          positiveTotal: { amountMinor: 2000, currency: "USD", scale: 2 },
        },
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Category spending")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Food: $12.50");
    expect(text).toContain("Travel: $7.50");
    expect(text).toContain("Mixed original currencies");
    expect(text).toContain("Food: $12.50, 62.5%");
    expect(text).toContain("Travel: $7.50, 37.5%");
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root.findAll(
        (item) => item.props.accessibilityLabel === "Category spending donut",
      ),
    ).toHaveLength(1);
  });

  it("shows the category donut once and hides it for an empty category report", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "category",
        kind: "CATEGORY",
        name: "Category spending",
        description: "Ledger-derived category spending.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "CATEGORY",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [],
        empty: true,
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("No category chart data matches these filters.");
    const manageCategories = (
      renderer as TestRenderer.ReactTestRenderer
    ).root.findAll(
      (item) => item.props.accessibilityLabel === "Manage categories",
    );
    expect(manageCategories.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      manageCategories[0]?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenLastCalledWith("Categories");
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root.findAll(
        (item) => item.props.accessibilityLabel === "Category spending donut",
      ),
    ).toHaveLength(0);
  });

  it("renders reporting-owned budget progress and exact status values", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "budget",
        kind: "BUDGET_VS_ACTUAL",
        name: "Budget vs actual",
        description: "Ledger-derived budget progress.",
        status: "available",
        highlights: ["Groceries: Exceeded"],
        parameters: {
          workspaceId: "workspace-1",
          kind: "BUDGET_VS_ACTUAL",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "groceries",
            label: "Groceries",
            amount: {
              originals: [],
              converted: { amountMinor: 6000, currency: "USD", scale: 2 },
            },
            sourceEntryIds: [],
          },
        ],
        empty: false,
        schemaVersion: 1,
        budgetPresentation: {
          context: {
            reportingCurrency: "USD",
            mixed: false,
            originalCurrencies: [],
          },
          bars: [
            {
              key: "groceries",
              label: "Groceries",
              actual: { amountMinor: 6000, currency: "USD", scale: 2 },
              allocated: { amountMinor: 5000, currency: "USD", scale: 2 },
              remaining: { amountMinor: -1000, currency: "USD", scale: 2 },
              exactRemainingMinor: -1000,
              visualRatioBasisPoints: 10000,
              exceeded: true,
              status: "EXCEEDED",
              context: {
                reportingCurrency: "USD",
                mixed: false,
                originalCurrencies: [],
              },
            },
          ],
        },
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Budget vs actual")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Groceries:");
    expect(text).toContain("Actual $60.00");
    expect(text).toContain("Allocated $50.00");
    expect(text).toContain("Remaining");
    expect(text).toContain("Exceeded");
  });

  it("renders separate asset and liability account bars", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "accounts",
        kind: "ACCOUNT_BALANCE",
        name: "Account balances",
        description: "Ledger-derived account balances.",
        status: "available",
        highlights: [],
        parameters: {
          workspaceId: "workspace-1",
          kind: "ACCOUNT_BALANCE",
          dateRange: { preset: "ALL_TIME" },
          reportingCurrency: "USD",
          refundPolicy: "ORIGINAL_DATE",
        },
        generatedAt: "2026-12-23T10:00:00.000Z",
        filterSummary: "all dates · USD",
        summary: {},
        rows: [
          {
            key: "bank",
            label: "Bank",
            amount: {
              originals: [],
              converted: { amountMinor: 9000, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
            classification: "ASSET",
          },
          {
            key: "card",
            label: "Card",
            amount: {
              originals: [],
              converted: { amountMinor: -3000, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-2"],
            classification: "LIABILITY",
          },
        ],
        empty: false,
        schemaVersion: 1,
        accountPresentation: {
          context: {
            reportingCurrency: "USD",
            mixed: false,
            originalCurrencies: [],
          },
          assets: [
            {
              key: "bank",
              label: "Bank",
              exact: { amountMinor: 9000, currency: "USD", scale: 2 },
              outstandingMinor: 9000,
              classification: "ASSET",
              chartRatioBasisPoints: 10000,
              sourceEntryIds: ["entry-1"],
            },
          ],
          liabilities: [
            {
              key: "card",
              label: "Card",
              exact: { amountMinor: -3000, currency: "USD", scale: 2 },
              outstandingMinor: 3000,
              classification: "LIABILITY",
              chartRatioBasisPoints: 3333,
              sourceEntryIds: ["entry-2"],
            },
          ],
        },
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Account balances")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Asset Bank: $90.00");
    expect(text).toContain("Liability Card: $30.00");
  });

  it("selects an advanced report from the disclosed More path", async () => {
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
    mocks.reports.mockClear();
    const netWorth = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Net worth")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      netWorth?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ kind: "NET_WORTH" }),
    );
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

  it("shows the requires-data state for linked report availability", async () => {
    mocks.reports.mockResolvedValue([
      {
        id: "cash-flow",
        kind: "CASH_FLOW",
        name: "Cash flow",
        description: "Ledger-derived income, expenses, and net cash flow.",
        status: "requires-data",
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
        empty: false,
        schemaVersion: 1,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain(
      "No posted data is available for this report in the selected workspace.",
    );
    expect(text).toContain(
      "Export is unavailable until the report has linked data.",
    );
  });

  it("shows export progress and allows cancellation", async () => {
    let resolveExport!: (value: unknown) => void;
    mocks.exportReportEnvelope.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveExport = resolve;
        }),
    );
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Export XLSX")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Generating export…",
    );
    const cancel = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Cancel export")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      cancel?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Export cancelled.",
    );
    await act(async () => {
      resolveExport({
        bytes: new Uint8Array([1]),
        fileName: "report.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        uti: "com.microsoft.Excel.xlsx",
        formatVersion: 1,
      });
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.shareAsync).not.toHaveBeenCalled();
  });

  it("shows a visible share-cancellation result", async () => {
    mocks.shareAsync.mockRejectedValue(new Error("Share sheet cancelled"));
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Export XLSX")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Sharing cancelled. The temporary export remains in app cache.",
    );
  });

  it("shows the web export constraint and hides export actions", async () => {
    Object.assign(Platform, { OS: "web" });
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain(
      "XLSX and PDF exports are unavailable on web. Use Android or iOS.",
    );
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root.findAll(
        (item) => item.props.accessibilityLabel === "Export XLSX",
      ),
    ).toHaveLength(0);
  });

  it("shows an export failure and retries safely", async () => {
    mocks.exportReportEnvelope
      .mockRejectedValueOnce(new Error("Could not create export"))
      .mockResolvedValueOnce({
        bytes: new Uint8Array([0x50, 0x4b]),
        fileName: "Expenses-ALL_TIME.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        uti: "com.microsoft.Excel.xlsx",
        formatVersion: 1,
      });
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const exportButton = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Export XLSX")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      exportButton?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(renderedText(renderer as TestRenderer.ReactTestRenderer)).toContain(
      "Export failed",
    );
    expect(mocks.shareAsync).not.toHaveBeenCalled();
    const retry = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Retry export")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      retry?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(mocks.exportReportEnvelope).toHaveBeenCalledTimes(2);
    expect(mocks.shareAsync).toHaveBeenCalledOnce();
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
