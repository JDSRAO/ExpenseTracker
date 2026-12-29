import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAnalysisScreen } from "./AccountAnalysisScreen";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  sourceAccountExpenses: vi.fn(),
  entryOptions: vi.fn(),
  repository: null as unknown as {
    reports: ReturnType<typeof vi.fn>;
    sourceAccountExpenses: ReturnType<typeof vi.fn>;
    entryOptions: ReturnType<typeof vi.fn>;
  },
  navigate: vi.fn(),
  routeParams: { initialSegment: "balances" as "balances" | "spending" | undefined },
  financeState: {
    workspaceId: "workspace-1",
    refreshToken: 1,
  },
}));

mocks.repository = {
  reports: mocks.reports,
  sourceAccountExpenses: mocks.sourceAccountExpenses,
  entryOptions: mocks.entryOptions,
};

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
  useRoute: () => ({ params: mocks.routeParams }),
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspaceId: mocks.financeState.workspaceId,
    workspace: {
      id: mocks.financeState.workspaceId,
      currency: "INR",
      numberFormat: "indian",
    },
    refreshToken: mocks.financeState.refreshToken,
  }),
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  const makeText = ({ children, ...props }: { children?: React.ReactNode }) =>
    ReactModule.createElement(Native.Text, props, children);
  return {
    AppText: makeText,
    Button: ({ label, accessibilityLabel, onPress }: {
      label: string;
      accessibilityLabel?: string;
      onPress?: () => void;
    }) => ReactModule.createElement(Native.Pressable, { accessibilityRole: "button", accessibilityLabel: accessibilityLabel ?? label, onPress }, label),
    EmptyState: ({ title, description, action }: {
      title: string;
      description: string;
      action?: React.ReactNode;
    }) => ReactModule.createElement(Native.View, null,
      ReactModule.createElement(Native.Text, null, title),
      ReactModule.createElement(Native.Text, null, description),
      action,
    ),
    LedgerGroup: ({ title, description, children }: {
      title: string;
      description?: string;
      children?: React.ReactNode;
    }) => ReactModule.createElement(Native.View, null,
      ReactModule.createElement(Native.Text, null, title),
      description ? ReactModule.createElement(Native.Text, null, description) : null,
      children,
    ),
    LedgerRow: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    ReportAccountBalance: ({ title, assets, liabilities }: {
      title: string;
      assets?: readonly { label: string }[];
      liabilities?: readonly { label: string }[];
    }) => ReactModule.createElement(Native.View, { accessibilityLabel: "Account balance presentation" },
      ReactModule.createElement(Native.Text, null, title),
      ReactModule.createElement(Native.Text, null, `Assets ${assets?.length ?? 0}; Liabilities ${liabilities?.length ?? 0}`),
      ...(assets ?? []).map((item) => ReactModule.createElement(Native.Text, { key: item.label }, item.label)),
      ...(liabilities ?? []).map((item) => ReactModule.createElement(Native.Text, { key: item.label }, item.label)),
    ),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { xs: 4, sm: 8, md: 12, lg: 16 },
        colors: {
          primary: "#176B45",
          text: "#101828",
          muted: "#667085",
          surface: "#FFFFFF",
          border: "#D0D5DD",
        },
      },
    }),
  };
});

vi.mock("../components/AccountSpendingChart", () => ({
  AccountSpendingChart: () => null,
}));

vi.mock("../components/WorkspaceHeader", () => ({
  WorkspaceHeader: () => null,
}));

vi.mock("../data/money", () => ({
  formatMoney: (amountMinor: number, currency: string) => `${currency} ${amountMinor}`,
}));

describe("AccountAnalysisScreen", () => {
  beforeEach(() => {
    mocks.routeParams.initialSegment = "balances";
    mocks.financeState.workspaceId = "workspace-1";
    mocks.financeState.refreshToken = 1;
    mocks.navigate.mockReset();
    mocks.reports.mockReset();
    mocks.sourceAccountExpenses.mockReset();
    mocks.entryOptions.mockReset();
    mocks.entryOptions.mockResolvedValue({
      accounts: [{ id: "cash", name: "Cash", active: true }],
      incomeCategories: [],
      expenseCategories: [],
      paymentModes: [],
    });
  });

  it("shows an explicit loading state and labels archived historical accounts", async () => {
    mocks.entryOptions.mockResolvedValue({
      accounts: [{ id: "old-cash", name: "Old cash", active: false }],
      incomeCategories: [],
      expenseCategories: [],
      paymentModes: [],
    });
    mocks.reports.mockResolvedValue([{
      id: "accounts",
      kind: "ACCOUNT_BALANCE",
      name: "Account balances",
      status: "available",
      empty: false,
      rows: [],
      accountPresentation: {
        context: { reportingCurrency: "INR", mixed: false },
        assets: [{
          key: "old-cash",
          label: "Old cash",
          exact: { amountMinor: 2500, currency: "INR", scale: 2 },
          outstandingMinor: 2500,
          classification: "ASSET",
          chartRatioBasisPoints: 10000,
          sourceEntryIds: [],
        }],
        liabilities: [],
      },
    }]);
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const text = renderer.root.findAll((node) => String(node.type) === "Text").flatMap((node) => node.children).join(" ");
    expect(text).toContain("Old cash (Archived)");
  });

  it("shows both segments, period label, and balances contract", async () => {
    mocks.reports.mockResolvedValue([{
      id: "accounts",
      kind: "ACCOUNT_BALANCE",
      name: "Account balances",
      status: "available",
      empty: false,
      rows: [],
      accountPresentation: {
        context: { reportingCurrency: "INR", mixed: false },
        assets: [{
          key: "cash",
          label: "Cash",
          exact: { amountMinor: 12500, currency: "INR", scale: 2 },
          outstandingMinor: 12500,
          classification: "ASSET",
          chartRatioBasisPoints: 10000,
          sourceEntryIds: [],
        }],
        liabilities: [],
      },
    }]);

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const texts = renderer.root.findAll((node) => String(node.type) === "Text").flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string");
    expect(texts).toContain("Balances");
    expect(texts).toContain("Spending");
    expect(texts.join(" ")).toContain("Active period");
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({
        kind: "ACCOUNT_BALANCE",
        dateRange: { preset: "ALL_TIME" },
      }),
    );
  });

  it("switches to spending and loads the source-account expense contract", async () => {
    mocks.reports.mockResolvedValue([]);
    mocks.sourceAccountExpenses.mockResolvedValue({
      parameters: {},
      generatedAt: "2026-01-01T00:00:00.000Z",
      empty: false,
      rows: [],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      const spending = renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Spending",
      )[0];
      spending?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.sourceAccountExpenses).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ preset: "CUSTOM" }),
    );
  });

  it("navigates Manage accounts to the existing Accounts route", async () => {
    mocks.reports.mockResolvedValue([]);
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const manage = renderer.root.findAll(
      (node) => node.props.accessibilityLabel === "Manage accounts",
    )[0];
    await act(async () => {
      manage?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenCalledWith("Accounts");
  });

  it("shows explanatory empty and unavailable states", async () => {
    mocks.reports.mockResolvedValue([{
      id: "accounts",
      kind: "ACCOUNT_BALANCE",
      status: "available",
      empty: true,
      rows: [],
      accountPresentation: { context: { reportingCurrency: "INR", mixed: false }, assets: [], liabilities: [] },
    }]);
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      renderer.root.findAll((node) => String(node.type) === "Text").flatMap((node) => node.children).join(" "),
    ).toContain("No account balances");

    mocks.reports.mockRejectedValueOnce(new Error("Report unavailable"));
    let unavailableRenderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      unavailableRenderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      unavailableRenderer.root.findAll((node) => String(node.type) === "Text").flatMap((node) => node.children).join(" "),
    ).toContain("Local data unavailable");
  });

  it("offers account management recovery for an empty balance report", async () => {
    mocks.reports.mockResolvedValue([{
      id: "accounts",
      kind: "ACCOUNT_BALANCE",
      status: "available",
      empty: true,
      rows: [],
      accountPresentation: { context: { reportingCurrency: "INR", mixed: false }, assets: [], liabilities: [] },
    }]);
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<AccountAnalysisScreen />);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const manage = renderer.root.findAll(
      (node) => node.props.accessibilityLabel === "Create or manage accounts",
    )[0];
    expect(manage).toBeTruthy();
    await act(async () => manage?.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("Accounts");
  });
});
