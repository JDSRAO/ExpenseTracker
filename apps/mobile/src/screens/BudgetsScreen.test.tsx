import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { BudgetsScreen } from "./BudgetsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  budgets: vi.fn(),
  dashboard: vi.fn(),
  loadKind: "" as string,
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  View: "View",
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("@react-navigation/bottom-tabs", () => ({
  useBottomTabBarHeight: () => 64,
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.View, null, title),
  };
});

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
    AnimatedProgressBar: ({ ratio, accessibilityLabel, testID }: {
      ratio: number;
      accessibilityLabel?: string;
      testID?: string;
    }) =>
      ReactModule.createElement(Native.View, {
        accessibilityLabel,
        accessibilityRole: "progressbar",
        accessibilityValue: { min: 0, max: 100, now: Math.round(ratio * 100) },
        testID,
      }),
    useReduceMotion: () => false,
    getMotionDuration: (_name: string, reduceMotion: boolean) => reduceMotion ? 0 : 200,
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
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Button: ({ label, accessibilityLabel, onPress }: {
      label: string;
      accessibilityLabel?: string;
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        { accessibilityRole: "button", accessibilityLabel: accessibilityLabel ?? label, onPress },
        ReactModule.createElement(Native.View, null, label),
      ),
    EmptyState: ({ title, description, action }: {
      title: string;
      description: string;
      action?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.View, null, title),
        ReactModule.createElement(Native.View, null, description),
        action,
      ),
    LedgerGroup: ({ title, description, action, children }: {
      title: string;
      description?: string;
      action?: React.ReactNode;
      children?: React.ReactNode;
    }) =>
      ReactModule.createElement(Native.View, null, title, description, action, children),
    LedgerRow: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    HeroSurface: ({ accessibilityLabel, children }: {
      accessibilityLabel?: string;
      children?: React.ReactNode;
    }) => ReactModule.createElement(Native.View, { accessibilityLabel }, children),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20, xl: 24 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          warning: "#B54708",
          success: "#067647",
          muted: "#667085",
          surfaceStrong: "#F1F4F2",
        },
      },
    }),
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: {
      budgets: (id: string) => {
        mocks.loadKind = "budgets";
        return mocks.budgets(id);
      },
      dashboard: (id: string, period: unknown) => {
        mocks.loadKind = "dashboard";
        return mocks.dashboard(id, period);
      },
    },
    workspaceId: "workspace-1",
    workspace: { id: "workspace-1", name: "Personal", currency: "USD" },
    refreshToken: 0,
  }),
}));

// Each loader is invoked synchronously so the mock can tell which hook call
// is for budgets and which is for the available-to-spend value.
vi.mock("../hooks/useRepositoryData", () => ({
  useRepositoryData: (load: () => unknown) => {
    mocks.loadKind = "";
    void load();
    if (mocks.loadKind === "dashboard") {
      return {
        data: availableState.data,
        loading: availableState.loading,
        error: availableState.error,
        recovery: availableState.recovery,
        retry: availableState.retry,
      };
    }
    return {
      data: budgetsData,
      loading: false,
      error: "",
      retry: vi.fn(),
    };
  },
}));

type AvailableState = {
  data: Record<string, unknown> | null;
  loading: boolean;
  error: string;
  recovery: Record<string, unknown> | null;
  retry: () => void;
};

function availableFixture(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    budgetEmpty: false,
    empty: false,
    remainingBudgetLabel: "$750.00",
    recentTransactions: [
      { id: "transaction-1", merchant: "Coffee Shop", amountLabel: "$12.50" },
    ],
    ...overrides,
  };
}

let budgetsData: readonly unknown[] = [];
let availableState: AvailableState;
let renderer: TestRenderer.ReactTestRenderer | undefined;

beforeEach(() => {
  budgetsData = [];
  availableState = {
    data: availableFixture(),
    loading: false,
    error: "",
    recovery: null,
    retry: vi.fn(),
  };
  vi.clearAllMocks();
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("BudgetsScreen floating action button", () => {
  it("renders one FAB above the tab bar that navigates to FastEntry", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
      await Promise.resolve();
    });
    const fabs = renderer!.root.findAll((node) => node.props.testID === "floating-action-button");
    expect(fabs).toHaveLength(1);
    expect(fabs[0]!.props.style.bottom).toBe(98);
    act(() => fabs[0]!.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("FastEntry");
  });

  it("pads scroll content so the last budget clears the FAB and tab bar", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
      await Promise.resolve();
    });
    const scroll = renderer!.root.findAll((node) => String(node.type) === "ScrollView")[0]!;
    expect(scroll.props.contentContainerStyle.paddingBottom).toBe(112);
  });
});

describe("BudgetsScreen monitoring", () => {
  it("opens an existing budget in the edit screen", async () => {
    budgetsData = [{
      id: "budget-1",
      name: "Groceries",
      categoryName: "Overall",
      period: "2026-12-01 to 2026-12-31",
      spentLabel: "$500",
      limitLabel: "$2,500",
      remainingLabel: "$2,000",
      utilization: 20,
      state: "on-track",
      rollover: false,
    }];
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const edit = renderer!.root.findAll(
      (item) => item.props.accessibilityLabel === "Edit Groceries",
    )[0];
    expect(edit).toBeDefined();
    await act(async () => edit?.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("BudgetEditor", { budgetId: "budget-1" });
  });

  it("offers management from the empty state", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const controls = renderer!.root.findAll(
      (item) => item.props.accessibilityLabel === "Manage budgets",
    );
    expect(controls.length).toBeGreaterThan(0);
    await act(async () => controls[0]!.props.onPress());
    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
  });

  it("shows package-derived progress and visible rollover/status text", async () => {
    budgetsData = [{
      id: "budget-1",
      name: "Groceries",
      categoryName: "Overall",
      period: "2026-12-01 to 2026-12-31",
      spentLabel: "₹500",
      limitLabel: "₹2,500",
      remainingLabel: "₹2,000",
      utilization: 20,
      state: "warning",
      rollover: true,
    }];
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const collectStrings = (value: unknown): string[] => {
      if (typeof value === "string") return [value];
      if (Array.isArray(value)) return value.flatMap(collectStrings);
      return [];
    };
    const text = renderer!.root
      .findAll((node) => node.props.children !== undefined)
      .flatMap((node) => collectStrings(node.props.children))
      .join(" ");
    expect(text).toContain("₹500");
    expect(text).toContain("₹2,500");
    expect(text).toContain("Rollover:");
    expect(text).toContain("enabled");
    expect(text).toContain("Status:");
    expect(text).toContain("Warning");
  });

  it("renders utilization from the read model and animates to its exact value once", async () => {
    budgetsData = [{
      id: "budget-1",
      name: "Dining",
      categoryName: "Food",
      period: "2026-12-01 to 2026-12-31",
      spentLabel: "₹125",
      limitLabel: "₹100",
      remainingLabel: "₹-25",
      utilization: 125,
      state: "exceeded",
      rollover: false,
    }];
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const progress = renderer!.root.findAll(
      (item) => item.props.testID === "budget-progress-budget-1"
        && item.props.accessibilityRole === "progressbar"
    )[0];
    expect(progress).toBeDefined();
    expect(progress!.props.accessibilityValue.now).toBe(100);
    expect(progress!.props.accessibilityLabel).toBe("125% of budget used");
  });
});

function renderedText(): string {
  const collectStrings = (value: unknown): string[] => {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(collectStrings);
    return [];
  };
  return renderer!.root
    .findAll((node) => node.props.children !== undefined)
    .flatMap((node) => collectStrings(node.props.children))
    .join(" ");
}

describe("BudgetsScreen available to spend", () => {
  it("renders the repository remaining-budget label with currency and the current period", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).toContain("Available to spend");
    expect(text).toContain("$750.00");
    expect(text).toContain("Reporting currency: USD");
    expect(mocks.dashboard).toHaveBeenCalledWith("workspace-1", { kind: "CURRENT_MONTH" });
  });

  it("does not render the recent transactions list on Budgets", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).not.toContain("Recent transactions");
    expect(text).not.toContain("Coffee Shop");
  });

  it("shows an accessible loading state without an amount", async () => {
    availableState = { ...availableState, data: null, loading: true };
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).toContain("Loading available to spend");
    expect(text).not.toContain("$750.00");
    expect(renderer!.root.findAll((item) => item.props.accessibilityLabel === "Loading available to spend").length).toBeGreaterThan(0);
  });

  it("shows an error with a retry action that reloads the amount", async () => {
    const retry = vi.fn();
    availableState = {
      ...availableState,
      data: null,
      error: "Local database unavailable",
      retry,
    };
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).toContain("Available to spend unavailable");
    expect(text).toContain("Local database unavailable");
    expect(text).toContain("No saved data is changed.");
    expect(text).not.toContain("$750.00");
    const retryButton = renderer!.root.findAll(
      (item) => item.props.accessibilityLabel === "Try again" && typeof item.props.onPress === "function",
    );
    expect(retryButton.length).toBeGreaterThan(0);
    await act(async () => retryButton[0]!.props.onPress());
    expect(retry).toHaveBeenCalled();
  });

  it("offers a backup restore hint instead of retry for non-retryable recovery", async () => {
    availableState = {
      ...availableState,
      data: null,
      error: "Incompatible data",
      recovery: {
        title: "Local data needs a compatible backup",
        description: "This data cannot be opened by this app version.",
        retryability: "non_retryable",
      },
    };
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).toContain("Local data needs a compatible backup");
    expect(text).toContain("Restore a compatible backup");
    expect(
      renderer!.root.findAll((item) => item.props.accessibilityLabel === "Try again"),
    ).toHaveLength(0);
  });

  it("explains the empty state instead of showing a zero amount when no budget is active", async () => {
    availableState = {
      ...availableState,
      data: availableFixture({ budgetEmpty: true, remainingBudgetLabel: "$0.00" }),
    };
    await act(async () => {
      renderer = TestRenderer.create(<BudgetsScreen />);
    });
    const text = renderedText();
    expect(text).toContain("No available amount yet");
    expect(text).toContain("No amount is shown until a budget exists.");
    expect(text).not.toContain("$0.00");
  });
});
