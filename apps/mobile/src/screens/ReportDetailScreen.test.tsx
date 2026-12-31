import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportDetailScreen } from "./ReportDetailScreen";
import type { ReportFilterState } from "../navigation/types";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  setParams: vi.fn(),
  reports: vi.fn(),
  transactions: vi.fn(),
  accountActivity: vi.fn(),
  sourceAccountExpenses: vi.fn(),
  entryOptions: vi.fn(),
  categories: vi.fn(),
  accounts: vi.fn(),
  routeParams: undefined as undefined | {
    kind: "CATEGORY" | "ACCOUNT_BALANCE";
    filters: ReportFilterState;
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate, setParams: mocks.setParams }),
  useRoute: () => ({
    key: "report-detail",
    name: "ReportDetail",
    params: mocks.routeParams,
  }),
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: () => null,
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  const text = (props: { children?: React.ReactNode; accessibilityLabel?: string }) =>
    ReactModule.createElement(Native.View, props, props.children);
  return {
    AppText: text,
    Button: ({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel?: string; onPress?: () => void }) =>
      ReactModule.createElement(Native.Pressable, { accessibilityRole: "button", accessibilityLabel: accessibilityLabel ?? label, onPress },
        ReactModule.createElement(Native.View, null, label)),
    EmptyState: ({ title, action }: { title: string; action?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, ReactModule.createElement(Native.View, null, title), action),
    Screen: ({ children }: { children?: React.ReactNode }) => ReactModule.createElement(Native.View, null, children),
    ReportBarChart: () => ReactModule.createElement(Native.View),
    ReportDonut: ({ title, items }: { title: string; items: readonly { label: string; exactText: string }[] }) =>
      ReactModule.createElement(Native.View, { accessibilityLabel: title }, items.map((item) =>
        ReactModule.createElement(Native.View, { key: item.label }, `${item.label}: ${item.exactText}`))),
    ReportAccountBalance: () => ReactModule.createElement(Native.View),
    ReportBudgetProgress: () => ReactModule.createElement(Native.View),
    ReportExactTable: ({ rows, accessibilityLabel }: { rows: readonly { label: string; exactText: string; onPress?: () => void }[]; accessibilityLabel: string }) =>
      ReactModule.createElement(Native.View, { accessibilityLabel }, rows.map((row) =>
        ReactModule.createElement(Native.Pressable, {
          key: row.label,
          accessibilityRole: "button",
          accessibilityLabel: row.label,
          onPress: row.onPress,
        }, row.label))),
    useTheme: () => ({
      theme: {
        colors: { text: "#111", muted: "#777", border: "#ddd", background: "#fff", danger: "#c00", surface: "#fff", primary: "#246", onPrimary: "#fff" },
        spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 24 },
        radius: { sm: 10, md: 18, lg: 24, pill: 999 },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>) => {
      const [state, setState] = ReactModule.useState<{ data: unknown; loading: boolean; error: string; recovery: unknown }>({
        data: null,
        loading: true,
        error: "",
        recovery: null,
      });
      ReactModule.useEffect(() => {
        void load().then((data) => setState({ data, loading: false, error: "", recovery: null }));
      }, []);
      return { ...state, retry: vi.fn() };
    },
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: {
      reports: mocks.reports,
      transactions: mocks.transactions,
      accountActivity: mocks.accountActivity,
      sourceAccountExpenses: mocks.sourceAccountExpenses,
      entryOptions: mocks.entryOptions,
      categories: mocks.categories,
      accounts: mocks.accounts,
    },
    workspaceId: "workspace-1",
    workspace: { id: "workspace-1", currency: "USD", numberFormat: "international" },
    refreshToken: 1,
  }),
}));

vi.mock("../components/ReportFilterSheet", () => ({
  ReportFilterSheet: () => null,
}));

vi.mock("../components/AccountSpendingChart", () => ({
  AccountSpendingChart: () => null,
}));

vi.mock("../hooks/useReportExport", () => ({
  useReportExport: () => ({
    phase: "idle",
    message: "",
    error: "",
    retry: null,
    exportReport: vi.fn(),
    cancelExport: vi.fn(),
  }),
}));

let renderer: TestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  if (renderer) act(() => renderer?.unmount());
  renderer = undefined;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.routeParams = {
    kind: "CATEGORY",
    filters: {
      date: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
      accountIds: ["account-1"],
      categoryIds: ["expense-1"],
      paymentModeIds: ["bank"],
      refundPolicy: "ORIGINAL_DATE",
    },
  };
  mocks.entryOptions.mockResolvedValue({
    accounts: [{ id: "account-1", name: "Chase Checking", type: "CURRENT", classification: "ASSET", currency: "USD", balanceLabel: "$5,230", availableCreditLabel: null, active: true }],
    incomeCategories: [],
    expenseCategories: [{ id: "expense-1", name: "Food", active: true }],
    paymentModes: [],
  });
  mocks.categories.mockResolvedValue([]);
  mocks.accounts.mockResolvedValue([{
    id: "account-1",
    name: "Chase Checking",
    type: "CURRENT",
    classification: "ASSET",
    currency: "USD",
    balanceLabel: "$5,230",
    availableCreditLabel: null,
    archived: false,
  }]);
  mocks.transactions.mockResolvedValue([
    { id: "transaction-1", merchant: "Restaurants", date: "2026-01-24", amountLabel: "$426", accountIds: ["account-1"], categoryIds: ["expense-1"] },
  ]);
  mocks.accountActivity.mockResolvedValue([]);
  mocks.sourceAccountExpenses.mockResolvedValue({ empty: true, rows: [] });
});

describe("ReportDetailScreen journeys", () => {
  it("renders exact category values and navigates to the source transaction with report context", async () => {
    mocks.reports.mockResolvedValue([{
      id: "category",
      kind: "CATEGORY",
      name: "Categories",
      status: "available",
      empty: false,
      highlights: [],
      parameters: {
        workspaceId: "workspace-1",
        kind: "CATEGORY",
        dateRange: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
        reportingCurrency: "USD",
        refundPolicy: "ORIGINAL_DATE",
      },
      generatedAt: "2026-12-23T10:00:00.000Z",
      filterSummary: "2026-01-01 through 2026-01-31 · USD",
      summary: {},
      rows: [{
        key: "expense-1",
        label: "Food",
        amount: { originals: [], converted: { amountMinor: 46860, currency: "USD", scale: 2 } },
        sourceEntryIds: ["entry-1"],
      }],
      schemaVersion: 1,
      categoryComposition: {
        context: { reportingCurrency: "USD", mixed: false, originalCurrencies: ["USD"] },
        rows: [{
          key: "expense-1",
          label: "Food",
          amount: { originals: [], converted: { amountMinor: 46860, currency: "USD", scale: 2 } },
          sourceEntryIds: ["entry-1"],
          chartRatioBasisPoints: 10000,
        }],
        positiveRowCount: 1,
        positiveTotal: { amountMinor: 46860, currency: "USD", scale: 2 },
      },
    }]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportDetailScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(
      renderer!.root.findAll(
        (item) => item.props.children === "Where money went",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      renderer!.root.findAll(
        (item) => item.props.children === "Exact amounts",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      renderer!.root.findAll(
        (item) => item.props.children === "Transactions",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      renderer!.root.findAll(
        (item) => item.props.accessibilityLabel === "Open Restaurants, $426",
      ).length,
    ).toBeGreaterThan(0);
    const exactRow = renderer!.root
      .findAll((item) => item.props.accessibilityLabel === "Food")[0];
    expect(exactRow).toBeDefined();
    await act(async () => {
      exactRow?.props.onPress();
      await Promise.resolve();
    });
    expect(mocks.navigate).toHaveBeenCalledWith(
      "TransactionDetail",
      expect.objectContaining({
        transactionId: "transaction-1",
        reportContext: expect.objectContaining({
          period: "2026-01-01 – 2026-01-31",
          reportingCurrency: "USD",
          filters: expect.stringContaining("Chase Checking"),
        }),
      }),
    );
  });

  it("navigates exact account rows to the matching source transaction", async () => {
    mocks.routeParams = {
      kind: "ACCOUNT_BALANCE",
      filters: mocks.routeParams!.filters,
    };
    mocks.accountActivity.mockResolvedValue([{
      entryId: "entry-1",
      transactionId: "transaction-1",
      financialDate: "2026-01-24",
      postedAt: "2026-01-24T12:00:00.000Z",
      kind: "INCOME",
      amountLabel: "+$2,800",
      memo: "Direct Deposit",
      relationLabel: null,
    }]);
    mocks.reports.mockResolvedValue([{
      id: "account-balance",
      kind: "ACCOUNT_BALANCE",
      name: "Account balances",
      status: "available",
      empty: false,
      highlights: [],
      parameters: {
        workspaceId: "workspace-1",
        kind: "ACCOUNT_BALANCE",
        dateRange: { preset: "CUSTOM", from: "2026-01-01", through: "2026-01-31" },
        reportingCurrency: "USD",
        refundPolicy: "ORIGINAL_DATE",
      },
      generatedAt: "2026-12-23T10:00:00.000Z",
      filterSummary: "2026-01-01 through 2026-01-31 · USD",
      summary: {},
      rows: [{
        key: "account-1",
        label: "Bank",
        amount: { originals: [], converted: { amountMinor: 46860, currency: "USD", scale: 2 } },
        sourceEntryIds: ["entry-1"],
      }],
      accountPresentation: {
        context: { reportingCurrency: "USD", mixed: false },
        assets: [{
          key: "account-1",
          label: "Chase Checking",
          exact: { amountMinor: 523000, currency: "USD", scale: 2 },
          outstandingMinor: 523000,
          classification: "ASSET",
          chartRatioBasisPoints: 10000,
          sourceEntryIds: ["entry-1"],
        }],
        liabilities: [],
      },
      schemaVersion: 1,
    }]);
    await act(async () => {
      renderer = TestRenderer.create(<ReportDetailScreen />);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(
      renderer!.root.findAll(
        (item) => item.props.children === "Recent activity",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      renderer!.root.findAll(
        (item) => item.props.accessibilityLabel === "Account details",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      renderer!.root.findAll(
        (item) => item.props.accessibilityLabel === "Open Direct Deposit, +$2,800",
      ).length,
    ).toBeGreaterThan(0);
    const bankRow = renderer!.root.findAll((item) => item.props.accessibilityLabel === "Chase Checking")[0];
    expect(bankRow).toBeDefined();
    await act(async () => {
      bankRow?.props.onPress();
      await Promise.resolve();
    });
    expect(mocks.navigate).toHaveBeenCalledWith(
      "TransactionDetail",
      expect.objectContaining({
        transactionId: "transaction-1",
        reportContext: expect.objectContaining({ reportingCurrency: "USD" }),
      }),
    );
  });
});
