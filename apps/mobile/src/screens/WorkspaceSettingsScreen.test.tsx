import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSettingsScreen } from "./WorkspaceSettingsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  accounts: vi.fn(),
  financeState: {
    workspaceId: "personal",
    workspace: { id: "personal", name: "Personal", currency: "INR" },
  },
  repository: {
    accounts: vi.fn(),
    budgets: vi.fn(),
    archiveAccount: vi.fn(),
    archiveBudget: vi.fn(),
    setOpeningBalance: vi.fn(),
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: vi.fn() },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  View: "View",
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    Button: ({
      label,
      accessibilityLabel,
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          onPress,
        },
        label,
      ),
    Field: ({ label }: { label: string }) =>
      ReactModule.createElement(Native.View, null, label),
    LedgerGroup: ({ title, children }: { title: string; children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, { accessibilityLabel: title }, children),
    LedgerRow: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { lg: 20, md: 12, xl: 32 },
        colors: { text: "#111111", muted: "#666666" },
      },
    }),
  };
});

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement("Text", null, title),
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    workspace: mocks.financeState.workspace,
    workspaceId: mocks.financeState.workspaceId,
    refreshToken: 0,
    repository: mocks.repository,
    refresh: vi.fn(),
  }),
}));

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((item) => typeof item.props.children === "string")
    .flatMap((item) => item.props.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
  mocks.financeState.workspaceId = "personal";
  mocks.financeState.workspace = { id: "personal", name: "Personal", currency: "INR" };
});

describe("WorkspaceSettingsScreen", () => {
  it("identifies the active workspace and exposes existing workspace editors", async () => {
    mocks.repository.accounts.mockResolvedValue([
      { id: "account-1", name: "Cash", currency: "INR" },
    ]);
    mocks.repository.budgets.mockResolvedValue([]);

    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceSettingsScreen />);
    });

    const text = renderer!.root
      .findAll((item) => item.props.children)
      .flatMap((item) => item.props.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Workspace settings");
    expect(text).toContain("Personal");

    const labels = renderer!.root
      .findAll((item) => typeof item.props.accessibilityLabel === "string")
      .map((item) => item.props.accessibilityLabel);
    for (const label of [
      "Accounts",
      "Budgets",
      "Categories",
      "Payment modes",
      "Recurring transactions",
      "Reconciliation",
      "Goals",
      "App settings",
    ]) {
      expect(labels).toContain(label);
    }
  });

  it("navigates to existing routes and supplies reconciliation account context", async () => {
    mocks.repository.accounts.mockResolvedValue([
      { id: "account-1", name: "Cash", currency: "INR" },
    ]);
    mocks.repository.budgets.mockResolvedValue([]);
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceSettingsScreen />);
    });

    const press = async (label: string) => {
      const control = renderer!.root.findAll(
        (item) => item.props.accessibilityLabel === label,
      )[0];
      await act(async () => control?.props.onPress());
    };

    await press("Accounts");
    expect(mocks.navigate).toHaveBeenCalledWith("Tabs", { screen: "Accounts" });
    await press("Budgets");
    expect(mocks.navigate).toHaveBeenCalledWith("Tabs", { screen: "Budgets" });
    await press("Categories");
    expect(mocks.navigate).toHaveBeenCalledWith("Categories");
    await press("Payment modes");
    expect(mocks.navigate).toHaveBeenCalledWith("PaymentModes");
    await press("Recurring transactions");
    expect(mocks.navigate).toHaveBeenCalledWith("RecurringTransactions");
    await press("Reconciliation");
    expect(mocks.navigate).toHaveBeenCalledWith("Reconciliation", {
      accountId: "account-1",
    });
    await press("Goals");
    expect(mocks.navigate).toHaveBeenCalledWith("Goals");
    await press("App settings");
    expect(mocks.navigate).toHaveBeenCalledWith("Settings");
  });

  it("reloads workspace-scoped choices and does not leak the previous workspace name", async () => {
    mocks.repository.accounts.mockImplementation(async (workspaceId: string) =>
      workspaceId === "personal"
        ? [{ id: "personal-account", name: "Personal cash", currency: "INR" }]
        : [{ id: "business-account", name: "Business cash", currency: "USD" }],
    );
    mocks.repository.budgets.mockResolvedValue([]);

    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceSettingsScreen />);
      await Promise.resolve();
    });
    expect(renderedText(renderer!)).toContain("Personal");
    expect(renderedText(renderer!)).not.toContain("Business");

    mocks.financeState.workspaceId = "business";
    mocks.financeState.workspace = { id: "business", name: "Business", currency: "USD" };
    await act(async () => {
      renderer!.update(<WorkspaceSettingsScreen />);
      await Promise.resolve();
    });

    expect(mocks.repository.accounts).toHaveBeenCalledWith("business");
    expect(renderedText(renderer!)).toContain("Business");
    expect(renderedText(renderer!)).not.toContain("Personal");
  });
});
