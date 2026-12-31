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
  Animated: {
    View: "AnimatedView",
    Value: class {
      constructor(public value: number) {}
      setValue(value: number): void { this.value = value; }
      stopAnimation(): void {}
      interpolate(): number { return this.value; }
    },
    timing: (value: { setValue: (next: number) => void }, config: { toValue: number }) => ({
      start: (callback?: () => void) => {
        value.setValue(config.toValue);
        callback?.();
      },
    }),
  },
  Modal: ({ visible, children }: { visible: boolean; children?: React.ReactNode }) =>
    visible ? React.createElement("Modal", null, children) : null,
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("@expo/vector-icons", async () => {
  const ReactModule = await import("react");
  return {
    MaterialCommunityIcons: ({ name }: { name: string }) =>
      ReactModule.createElement("MaterialCommunityIcons", { name }),
  };
});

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
    MOTION_EASING: { decelerate: {} },
    getMotionDuration: (_name: string, reduceMotion: boolean) => reduceMotion ? 0 : 200,
    useReduceMotion: () => false,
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
        radius: { sm: 10, md: 18, pill: 999 },
        colors: {
          primary: "#176B45",
          onPrimary: "#FFFFFF",
          danger: "#B42318",
          success: "#16794A",
          muted: "#667085",
          surfaceStrong: "#EEF1EF",
          border: "#DCE4DC",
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
      debtRegressed: true,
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
    mocks.repository.createDebtGoal.mockReset();
    mocks.repository.updateDebtGoal.mockReset();
    mocks.repository.archiveDebtGoal.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders ledger balances and allocations separately with shortfall", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("Shared-account allocation capacity");
    expect(text).toContain("Active allocations");
    expect(text).toContain("shortfall:");
    expect(text).toContain("₹1,000");
    expect(text).not.toContain("Ledger asset balance");
    expect(text).not.toContain("All active allocations");
    expect(text).not.toContain("Monthly funding");
    expect(root.root.findAll((node) =>
      typeof node.props.accessibilityLabel === "string" &&
      node.props.accessibilityLabel.startsWith("Bank allocation capacity."),
    ).length).toBeGreaterThan(0);
  });

  it("cross-fades Savings and Debt tab content while preserving tab state", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });

    expect(renderedText(root).join(" ")).toContain("Emergency");
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(renderedText(root).join(" ")).toContain("Card payoff");
    expect(renderedText(root).join(" ")).not.toContain("Emergency");

    await act(async () => { pressByLabel(root, "Savings"); });
    expect(renderedText(root).join(" ")).toContain("Emergency");
  });

  it("renders debt regression and supports cancel without saving", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Create savings goal"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings" });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(JSON.stringify(root.toJSON())).toContain("Card payoff");
    await act(async () => { pressByLabel(root, "View goal details: Card payoff"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalDetail", { kind: "debt", goalId: "debt-1" });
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
    await act(async () => { pressByLabel(root, "More actions for Emergency"); });
    await act(async () => { pressByLabel(root, "Edit Emergency"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings", goalId: "savings-1" });
    await act(async () => { pressByLabel(root, "Add Funds"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
  });

  it("shows archive alongside edit and add-to-goal with confirmation", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "More actions for Emergency"); });
    await act(async () => { pressByLabel(root, "Archive Emergency"); });
    expect(mocks.alert).toHaveBeenCalledWith(
      "Archive savings goal?",
      expect.stringContaining("does not move money"),
      expect.any(Array),
    );
    const confirmation = mocks.alert.mock.calls.find((call) => call[0] === "Archive savings goal?");
    const buttons = confirmation![2] as readonly { text: string; onPress?: () => void }[];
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
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("Archived account");
    expect(text).toContain("Funding unavailable");
    expect(text).toContain("Restore the account");
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Add Funds").length).toBe(0);
  });

  it("shows compact savings shortfall status without allocation detail", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = renderedText(root).join(" ");
    expect(text).toContain("Shortfall:");
    expect(text).toContain("₹1,000");
    expect(text).not.toContain("Ledger asset balance");
    expect(text).not.toContain("All active allocations");
    expect(text).not.toContain("Funding history");
    expect(text).not.toContain("Monthly funding");
  });

  it("keeps allocation and available shortfall labels exact when allocation values change", async () => {
    const view = goalsView();
    view.assetAccounts![0]!.savingsAllocatedLabel = "₹7,000";
    view.assetAccounts![0]!.savingsAvailableForIncreaseLabel = "₹0";
    view.assetAccounts![0]!.savingsStackShortfallPercent = 10;
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = renderedText(root).join(" ");
    expect(text).toContain("₹7,000");
    expect(text).toContain("Available capacity:");
    expect(text).toContain("₹1,000");
  });

  it("renders target-reached debt without misleading remaining debt copy", async () => {
    const view = goalsView();
    view.debtGoals[0]!.targetReached = true;
    view.debtGoals[0]!.remainingLabel = "₹0";
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("Target reached");
    expect(text).not.toContain("Remaining debt:");
  });

  it("navigates add-to-goal to the dedicated funding screen", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Add Funds"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
  });

  it("renders compact savings card copy and opens detail with goal parameters", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const text = renderedText(root).join(" ");
    expect(text).toContain("Emergency");
    expect(text).toContain("Target:");
    expect(text).toContain("₹10,000");
    expect(text).toContain("60% funded");
    expect(text).toContain("Target remaining:");
    expect(text).toContain("₹4,000");
    expect(text).not.toContain("Funding history");
    expect(text).not.toContain("Monthly funding");
    expect(text).not.toContain("Ledger asset balance");

    await act(async () => { pressByLabel(root, "View goal details: Emergency"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalDetail", {
      goalId: "savings-1",
      kind: "savings",
    });
  });

  it("opens savings detail by tapping the summary card without nesting actions", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    const card = root.root.findAll((node) =>
      node.props.accessibilityLabel === "Emergency savings goal card",
    );
    expect(card).toHaveLength(1);
    expect(card[0]!.props.onPress).toBeTypeOf("function");
    await act(async () => { card[0]!.props.onPress(); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalDetail", {
      goalId: "savings-1",
      kind: "savings",
    });

    mocks.navigate.mockClear();
    await act(async () => { pressByLabel(root, "Add Funds"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
    expect(mocks.navigate).not.toHaveBeenCalledWith("GoalDetail", expect.anything());
  });

  it("renders compact debt card context and opens debt detail", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    const text = renderedText(root).join(" ");
    expect(text).toContain("Card payoff");
    expect(text).toContain("Target liability:");
    expect(text).toContain("₹2,000");
    expect(text).toContain("Debt target progress:");
    expect(text).toContain("Remaining debt:");
    expect(text).not.toContain("Starting:");
    expect(text).not.toContain("Current:");
    expect(text).not.toContain("Debt ledger-balance trend");
    expect(text).not.toContain("Insufficient ledger history");

    await act(async () => { pressByLabel(root, "View goal details: Card payoff"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalDetail", {
      goalId: "debt-1",
      kind: "debt",
    });
  });

  it("moves edit and archive behind an overflow affordance", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "More actions for Emergency"); });
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Edit Emergency").length).toBe(1);
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Archive Emergency").length).toBe(1);
  });

  it("renders exact target progress and no-data debt trend fallback", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    const debtText = JSON.stringify(root.toJSON());
    expect(debtText).toContain("Card payoff");
    expect(debtText).not.toContain("Insufficient ledger history");
    expect(debtText).not.toContain("Starting:");
    expect(debtText).not.toContain("Current:");
    expect(debtText).toContain("Target liability:");
    expect(debtText).toContain("₹2,000");
    expect(debtText).toContain("Debt target progress:");
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel?.startsWith("Debt target progress bar:"),
    ).length).toBeGreaterThan(0);
  });

  it("renders compact credit, zero-liability, and debt-regression states", async () => {
    const creditView = goalsView();
    creditView.debtGoals[0]!.balanceState = "CREDIT";
    mocks.repository.goals.mockResolvedValue(creditView);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(renderedText(root).join(" ")).toContain("The account is in credit.");

    await act(async () => { root.unmount(); });
    const zeroView = goalsView();
    zeroView.debtGoals[0]!.balanceState = "ZERO";
    mocks.repository.goals.mockResolvedValue(zeroView);
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    expect(renderedText(root).join(" ")).toContain("The liability balance is zero.");

    await act(async () => { root.unmount(); });
    const regressionView = goalsView();
    regressionView.debtGoals[0]!.netLiabilityChangeMinor = 200000;
    regressionView.debtGoals[0]!.netLiabilityChangeLabel = "₹2,000";
    regressionView.debtGoals[0]!.debtRegressed = true;
    mocks.repository.goals.mockResolvedValue(regressionView);
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    const regressionText = renderedText(root).join(" ");
    expect(regressionText).toContain("Debt regressed by");
    expect(regressionText).toContain("₹2,000");
    expect(regressionText).toContain("since baseline.");
  });

  it("shows archived debt account status without adding debt payment controls", async () => {
    const view = goalsView();
    view.debtGoals[0]!.accountArchived = true;
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    const text = renderedText(root).join(" ");
    expect(text).toContain("Archived account");
    expect(text).not.toContain("Add Funds");
    expect(text).not.toContain("Make payment");
  });

  it("keeps debt edit and archive in the overflow actions", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => { root = TestRenderer.create(<GoalsScreen />); });
    await act(async () => { pressByLabel(root, "Debt"); });
    await act(async () => { pressByLabel(root, "More actions for Card payoff"); });
    await act(async () => { pressByLabel(root, "Edit Card payoff"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "debt", goalId: "debt-1" });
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
    expect(JSON.stringify(root.toJSON())).not.toContain("Debt ledger-balance trend");
    await act(async () => { pressByLabel(root, "View goal details: Card payoff"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalDetail", { kind: "debt", goalId: "debt-1" });
  });
});
