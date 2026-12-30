import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalsScreen } from "./GoalsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  refresh: vi.fn(),
  repository: {
    goals: vi.fn(),
    createSavingsGoal: vi.fn(),
    updateSavingsGoal: vi.fn(),
    archiveSavingsGoal: vi.fn(),
    createDebtGoal: vi.fn(),
    updateDebtGoal: vi.fn(),
    archiveDebtGoal: vi.fn(),
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspace: { dateFormat: "DD/MM/YYYY", numberFormat: "indian" },
    workspaceId: "workspace-1",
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
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    Button: ({ label, onPress, disabled, busy, accessibilityLabel }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        { accessibilityLabel: accessibilityLabel ?? label, disabled: disabled || busy, onPress },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    DropdownField: ({ label, options, onSelect }: {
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
            { key: option.id, accessibilityLabel: `Choose ${label}: ${option.name}`, onPress: () => onSelect(option.id) },
            ReactModule.createElement(Native.Text, null, option.name),
          ),
        ),
      ),
    EmptyState: ({ title, description }: { title: string; description: string }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
      ),
    Field: ({ label, value, onChangeText }: {
      label: string;
      value?: string;
      onChangeText?: (value: string) => void;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.TextInput, { accessibilityLabel: label, value, onChangeText }),
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          success: "#16794A",
          muted: "#667085",
        },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>, refreshKey = 0) => {
      const [data, setData] = ReactModule.useState<unknown>(null);
      const [loading, setLoading] = ReactModule.useState(true);
      const [error, setError] = ReactModule.useState("");
      ReactModule.useEffect(() => {
        let mounted = true;
        void load()
          .then((value) => { if (mounted) setData(value); })
          .catch((cause: unknown) => { if (mounted) setError(cause instanceof Error ? cause.message : "Could not load."); })
          .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
      }, [load, refreshKey]);
      return { data, loading, error, retry: vi.fn() };
    },
  };
});

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const matches = root.root.findAll((node) =>
    typeof node.props.accessibilityLabel === "string" &&
    node.props.accessibilityLabel === label,
  );
  expect(matches.length).toBeGreaterThan(0);
  matches[0]!.props.onPress();
}

function input(root: TestRenderer.ReactTestRenderer, label: string): TestRenderer.ReactTestInstance {
  return root.root.findAll((node) =>
    typeof node.props.accessibilityLabel === "string" &&
    node.props.accessibilityLabel === label,
  )[0]!;
}

function goalsView() {
  return {
    savingsGoals: [{
      id: "savings-1",
      name: "Emergency",
      accountId: "asset-1",
      accountName: "Bank",
      accountCurrency: "INR",
      targetAmountLabel: "₹10,000",
      allocationLabel: "₹6,000",
      targetAmountMinor: 1000000,
      allocationMinor: 600000,
      targetDate: null,
      archived: false,
      ledgerBalanceLabel: "₹5,000",
      allocatedTotalLabel: "₹6,000",
      availableForIncreaseLabel: "₹0",
      shortfallLabel: "₹1,000",
      accountArchived: false,
    }],
    debtGoals: [{
      id: "debt-1",
      name: "Card payoff",
      accountId: "liability-1",
      accountName: "Credit card",
      accountCurrency: "INR",
      startingBalanceLabel: "₹10,000",
      targetBalanceLabel: "₹2,000",
      targetBalanceMinor: 200000,
      currentBalanceLabel: "₹12,000",
      remainingLabel: "₹10,000",
      netLiabilityChangeLabel: "₹2,000",
      netLiabilityChangeMinor: 200000,
      targetReached: false,
      balanceState: "DEBT",
      targetDate: null,
      archived: false,
      accountArchived: false,
    }],
    assetAccounts: [{
      id: "asset-1", name: "Bank", active: true, currency: "INR", scale: 2,
      classification: "ASSET", accountType: "SAVINGS", outstandingMinor: 500000, outstandingLabel: "₹5,000",
      savingsAllocatedLabel: "₹6,000",
      savingsAvailableForIncreaseMinor: 0,
      savingsAvailableForIncreaseLabel: "₹0",
    }],
    liabilityAccounts: [{
      id: "liability-1", name: "Credit card", active: true, currency: "INR", scale: 2,
      classification: "LIABILITY", accountType: "CREDIT_CARD", outstandingMinor: 1200000, outstandingLabel: "₹12,000",
    }],
  };
}

function renderedText(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("GoalsScreen header", () => {
  it("renders no in-body title; the native header is the only title", async () => {
    let instance: TestRenderer.ReactTestRenderer | undefined;
    mocks.repository.goals.mockResolvedValue(goalsView());
    await act(async () => {
      instance = TestRenderer.create(<GoalsScreen />);
    });
    const texts = renderedText(instance!);
    act(() => instance?.unmount());
    expect(texts).not.toContain("Savings and debt goals");
  });
});

describe("GoalsScreen", () => {
  beforeEach(() => {
    mocks.repository.goals.mockReset();
    mocks.repository.goals.mockResolvedValue(goalsView());
    mocks.repository.createSavingsGoal.mockReset();
    mocks.repository.updateSavingsGoal.mockReset();
    mocks.repository.archiveSavingsGoal.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders ledger balances and allocations separately with shortfall", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("Ledger asset balance");
    expect(text).toContain("All active allocations");
    expect(text).toContain("Allocation shortfall");
  });

  it("renders debt regression and supports cancel without saving", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Cancel").length).toBeGreaterThan(0);
    await act(async () => { pressByLabel(root, "Cancel"); });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(JSON.stringify(root.toJSON())).toContain("Debt regressed");
  });

  it("shows persistence failure and keeps cancel recovery available", async () => {
    mocks.repository.createSavingsGoal.mockRejectedValue(new Error("Could not save the goal."));
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    await act(async () => {
      input(root, "Goal name").props.onChangeText("Emergency");
      input(root, "Target amount").props.onChangeText("10000");
      input(root, "Allocation from ledger asset balance").props.onChangeText("1000");
    });
    await act(async () => { pressByLabel(root, "Save goal"); });
    expect(JSON.stringify(root.toJSON())).toContain("Could not save the goal.");
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Cancel").length).toBeGreaterThan(0);
  });

  it("shows available allocation and translates the balance conflict", async () => {
    mocks.repository.createSavingsGoal.mockRejectedValue(
      new Error("Savings allocation increase would exceed the ledger-derived account balance"),
    );
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    const textBeforeSave = JSON.stringify(root.toJSON());
    expect(textBeforeSave).toContain("Available to allocate");
    expect(textBeforeSave).toContain("₹0");
    await act(async () => {
      input(root, "Goal name").props.onChangeText("Emergency");
      input(root, "Target amount").props.onChangeText("10000");
      input(root, "Allocation from ledger asset balance").props.onChangeText("1000");
    });
    await act(async () => { pressByLabel(root, "Save goal"); });
    expect(JSON.stringify(root.toJSON())).toContain("This allocation is too high");
    expect(JSON.stringify(root.toJSON())).toContain("maximum available");
  });

  it("shows an archived-account state", async () => {
    const view = goalsView();
    view.savingsGoals[0]!.accountArchived = true;
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    expect(JSON.stringify(root.toJSON())).toContain("Archived account");
  });
});
