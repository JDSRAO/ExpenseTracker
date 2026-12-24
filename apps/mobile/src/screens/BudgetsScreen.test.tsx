import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { BudgetsScreen } from "./BudgetsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  budgets: vi.fn(),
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
    repository: { budgets: mocks.budgets },
    workspaceId: "workspace-1",
    refreshToken: 0,
  }),
}));

vi.mock("../hooks/useRepositoryData", () => ({
  useRepositoryData: () => ({
    data: budgetsData,
    loading: false,
    error: "",
    retry: vi.fn(),
  }),
}));

let budgetsData: readonly unknown[] = [];
let renderer: TestRenderer.ReactTestRenderer | undefined;

beforeEach(() => {
  budgetsData = [];
  vi.clearAllMocks();
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("BudgetsScreen monitoring", () => {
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
});
