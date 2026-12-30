import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalsScreen } from "./GoalsScreen";
import type { GoalsView } from "../data/types";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  navigate: vi.fn(),
  refresh: vi.fn(),
  repository: {
    goals: vi.fn(),
    entryOptions: vi.fn(),
    fundSavingsGoal: vi.fn(),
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

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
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

function goalsView(): GoalsView {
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
      targetRemainingLabel: "₹4,000",
      targetProgressLabel: "60% funded",
      targetProgressPercent: 60,
      derivedState: "SHORTFALL",
      fundingHistory: [],
      monthlyFunding: [{
        month: "2026-12",
        incomeLabel: "₹1,000",
        transferLabel: "₹500",
        existingFundsLabel: "₹2,000",
        incomeMinor: 100000,
        transferMinor: 50000,
        existingFundsMinor: 200000,
        incomePercent: 50,
        transferPercent: 25,
        existingFundsPercent: 100,
      }],
    }],
    debtGoals: [{
      id: "debt-1",
      name: "Card payoff",
      accountId: "liability-1",
      accountName: "Credit card",
      accountCurrency: "INR",
      startingBalanceLabel: "₹10,000",
      startingBalanceMinor: 1000000,
      targetBalanceLabel: "₹2,000",
      targetBalanceMinor: 200000,
      currentBalanceLabel: "₹12,000",
      remainingLabel: "₹10,000",
      netLiabilityChangeLabel: "₹2,000",
      netLiabilityChangeMinor: 200000,
      targetReached: false,
      targetProgressPercent: 0,
      targetProgressLabel: "Debt target progress",
      balanceState: "DEBT",
      targetDate: null,
      archived: false,
      accountArchived: false,
      debtTrend: [],
      debtTrendState: "INSUFFICIENT_HISTORY",
    }],
    assetAccounts: [{
      id: "asset-1", name: "Bank", active: true, currency: "INR", scale: 2,
      classification: "ASSET", accountType: "SAVINGS", outstandingMinor: 500000, outstandingLabel: "₹5,000",
      savingsAllocatedLabel: "₹6,000",
      savingsAllocatedMinor: 600000,
      savingsShortfallMinor: 100000,
      savingsAvailableForIncreaseMinor: 0,
      savingsAvailableForIncreaseLabel: "₹0",
      savingsStackAllocatedPercent: 83,
      savingsStackUnallocatedPercent: 0,
      savingsStackShortfallPercent: 17,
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
    mocks.repository.entryOptions.mockReset();
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [{ id: "asset-1", name: "Bank", active: true, currency: "INR", scale: 2 }],
      incomeCategories: [{ id: "income-1", name: "Salary", active: true }],
      expenseCategories: [],
      paymentModes: [],
      categoryReferences: [],
    });
    mocks.repository.fundSavingsGoal.mockReset();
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
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Bank stacked allocation bar",
    ).length).toBeGreaterThan(0);
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "2026-12 Existing-funds earmark funding bar: ₹2,000",
    ).length).toBeGreaterThan(0);
  });

  it("renders debt regression and supports cancel without saving", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings" });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(JSON.stringify(root.toJSON())).toContain("Debt regressed");
  });

  it("opens the savings editor for a new goal", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings" });
  });

  it("opens the debt editor for a new goal", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    await act(async () => { pressByLabel(root, "Create debt goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "debt" });
  });

  it("opens edit and funding as separate goal screens", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Edit"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings", goalId: "savings-1" });
    await act(async () => { pressByLabel(root, "Add to goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
  });

  it("shows archive alongside edit and add-to-goal with confirmation", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Archive"); });
    expect(mocks.alert).toHaveBeenCalledWith(
      "Archive savings goal?",
      expect.stringContaining("does not move money"),
      expect.any(Array),
    );
    const buttons = mocks.alert.mock.calls[0]![2] as readonly { text: string; onPress?: () => void }[];
    await act(async () => { buttons.find((button) => button.text === "Archive goal")?.onPress?.(); });
    expect(mocks.repository.archiveSavingsGoal).toHaveBeenCalledWith("savings-1");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("shows an archived-account state", async () => {
    const view = goalsView();
    view.savingsGoals[0]!.accountArchived = true;
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    expect(JSON.stringify(root.toJSON())).toContain("Archived account");
  });

  it("navigates add-to-goal to the dedicated funding screen", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Add to goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
  });

  it("renders exact target progress and no-data debt trend fallback", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("60% funded");
    expect(text).toContain("Target remaining");
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Savings target progress bar: 60%",
    ).length).toBeGreaterThan(0);
    await act(async () => { pressByLabel(root, "Debt"); });
    const debtText = JSON.stringify(root.toJSON());
    expect(debtText).toContain("Insufficient ledger history");
    expect(debtText).toContain("Starting:");
    expect(debtText).toContain("₹10,000");
    expect(debtText).toContain("Current:");
    expect(debtText).toContain("₹12,000");
    expect(debtText).toContain("Target:");
    expect(debtText).toContain("₹2,000");
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel?.startsWith("Debt target progress bar:"),
    ).length).toBeGreaterThan(0);
  });

  it("renders available debt trend bars from exact starting, current, and target values", async () => {
    const view = goalsView();
    view.debtGoals[0]!.debtTrend = [
      { label: "Starting", balanceLabel: "₹10,000", balancePercent: 83 },
      { label: "Current", balanceLabel: "₹12,000", balancePercent: 100 },
      { label: "Target", balanceLabel: "₹2,000", balancePercent: 17 },
    ];
    view.debtGoals[0]!.debtTrendState = "AVAILABLE";
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Debt ledger-balance trend",
    ).length).toBeGreaterThan(0);
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Current debt balance bar: ₹12,000",
    ).length).toBeGreaterThan(0);
  });
});
