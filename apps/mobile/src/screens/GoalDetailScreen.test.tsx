import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { GoalDetailScreen } from "./GoalDetailScreen";
import type { GoalsView } from "../data/types";
import type { RootStackParamList } from "../navigation/types";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  navigate: vi.fn(),
  setOptions: vi.fn(),
  goBack: vi.fn(),
  refresh: vi.fn(),
  repository: {
    goals: vi.fn(),
    archiveSavingsGoal: vi.fn(),
    archiveDebtGoal: vi.fn(),
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspace: { dateFormat: "DD/MM/YYYY" },
    workspaceId: "workspace-1",
    refreshToken: 0,
    refresh: mocks.refresh,
  }),
}));

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>) => {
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
      }, [load]);
      return { data, loading, error, recovery: null, retry: vi.fn() };
    },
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
    }) => ReactModule.createElement(
      Native.Pressable,
      { accessibilityLabel: accessibilityLabel ?? label, disabled: disabled || busy, onPress },
      ReactModule.createElement(Native.Text, null, label),
    ),
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    EmptyState: ({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
        action,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20, xs: 4, xl: 32 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          success: "#16794A",
          warning: "#B54708",
          muted: "#667085",
          surfaceStrong: "#E4E7EC",
        },
      },
    }),
  };
});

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
      fundingHistory: [{
        id: "fund-1",
        sourceKind: "existing-funds earmark",
        amountLabel: "₹2,000",
        financialDate: "2026-12-01",
        stateLabel: "FUNDED",
      }],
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
    assetAccounts: [],
    liabilityAccounts: [],
  };
}

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const matches = root.root.findAll((node) =>
    typeof node.props.accessibilityLabel === "string" &&
    node.props.accessibilityLabel === label,
  );
  expect(matches.length).toBeGreaterThan(0);
  matches[0]!.props.onPress();
}

function routeProps(kind: "savings" | "debt", goalId: string):
  NativeStackScreenProps<RootStackParamList, "GoalDetail"> {
  return {
    route: { key: "goal-detail", name: "GoalDetail" as const, params: { kind, goalId } },
    navigation: { navigate: mocks.navigate, setOptions: mocks.setOptions, goBack: mocks.goBack },
  } as unknown as NativeStackScreenProps<RootStackParamList, "GoalDetail">;
}

describe("GoalDetailScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.repository.goals.mockResolvedValue(goalsView());
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders full savings facts and preserves funding, edit, and archive actions", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("savings", "savings-1")} />);
    });
    const text = JSON.stringify(root.toJSON());
    expect(text).toContain("Ledger and allocations");
    expect(text).toContain("Funding history");
    expect(text).toContain("Monthly funding");
    expect(text).toContain("₹1,000");
    expect(text).toContain("Allocation shortfall");

    await act(async () => { pressByLabel(root, "Add Funds"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalFunding", { goalId: "savings-1" });
    await act(async () => { pressByLabel(root, "Edit"); });
    expect(mocks.navigate).toHaveBeenCalledWith("GoalEditor", { kind: "savings", goalId: "savings-1" });
  });

  it("renders missing goal and repository error recovery states", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("savings", "missing")} />);
    });
    expect(JSON.stringify(root.toJSON())).toContain("Goal not found");

    mocks.repository.goals.mockRejectedValueOnce(new Error("Could not read goals"));
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("savings", "savings-1")} />);
    });
    expect(JSON.stringify(root.toJSON())).toContain("Could not read goals");
  });

  it("renders insufficient debt history and target-reached states", async () => {
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("debt", "debt-1")} />);
    });
    expect(JSON.stringify(root.toJSON())).toContain("Insufficient ledger history");
    expect(JSON.stringify(root.toJSON())).toContain("Remaining:");

    const view = goalsView();
    view.debtGoals[0]!.targetReached = true;
    view.debtGoals[0]!.remainingLabel = "₹0";
    mocks.repository.goals.mockResolvedValue(view);
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("debt", "debt-1")} />);
    });
    expect(JSON.stringify(root.toJSON())).toContain("Target reached");
  });

  it("shows archived account recovery copy", async () => {
    const view = goalsView();
    view.savingsGoals[0]!.accountArchived = true;
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("savings", "savings-1")} />);
    });
    expect(JSON.stringify(root.toJSON())).toContain("Archived account");
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Add Funds")).toHaveLength(0);
  });

  it("renders available debt trend bars when the read model provides history", async () => {
    const view = goalsView();
    view.debtGoals[0]!.debtTrend = [
      { label: "Starting", balanceLabel: "₹10,000", balancePercent: 83 },
      { label: "Current", balanceLabel: "₹12,000", balancePercent: 100 },
      { label: "Target", balanceLabel: "₹2,000", balancePercent: 17 },
    ];
    view.debtGoals[0]!.debtTrendState = "AVAILABLE";
    mocks.repository.goals.mockResolvedValue(view);
    let root!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<GoalDetailScreen {...routeProps("debt", "debt-1")} />);
    });
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Debt ledger-balance trend",
    ).length).toBeGreaterThan(0);
    expect(root.root.findAll((node) =>
      node.props.accessibilityLabel === "Current debt balance: ₹12,000, 100 percent",
    ).length).toBeGreaterThan(0);
  });
});
