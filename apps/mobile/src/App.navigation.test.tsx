import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const financeMocks = vi.hoisted(() => ({
  retry: vi.fn(),
  state: {
    loading: false,
    error: null as string | null,
    recovery: null as {
      category: "migration" | "storage" | "unsupported_schema";
      retryability: "retryable" | "non_retryable";
      nextAction: "retry" | "restore_supported_backup";
      title: string;
      description: string;
    } | null,
  },
}));

const navigationMocks = vi.hoisted(() => ({
  isReady: true,
  navigate: vi.fn(),
}));

vi.mock("react-native", () => {
  return {
    ActivityIndicator: "ActivityIndicator",
    Platform: { OS: "ios" },
    Pressable: "Pressable",
    Text: "Text",
    View: "View",
  };
});

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));

vi.mock("expo-status-bar", () => ({
  StatusBar: "StatusBar",
}));

vi.mock("expo-navigation-bar", () => ({
  NavigationBar: "NavigationBar",
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  SafeAreaView: "SafeAreaView",
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@expense/ui", () => {
  return {
    ThemeProvider: ({ children }: { children?: React.ReactNode }) => children,
    ToastProvider: ({ children }: { children?: React.ReactNode }) => children,
    useTheme: () => ({
      theme: {
        dark: false,
        colors: {
          primary: "#176B45",
          muted: "#667085",
          surface: "#FFFFFF",
          background: "#F5F5F5",
          text: "#17211B",
          border: "#D0D5DD",
          danger: "#B42318",
        },
      },
    }),
  };
});

vi.mock("@react-navigation/bottom-tabs", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    createBottomTabNavigator: () => ({
      Navigator: ({ children }: { children: React.ReactNode }) => {
        const screens = ReactModule.Children.toArray(children) as React.ReactElement<{
          name: string;
          component: React.ComponentType;
          listeners?: { tabPress?: (event: { preventDefault: () => void }) => void };
          options?: { tabBarLabel?: string; tabBarAccessibilityLabel?: string };
        }>[];
        const [selected, setSelected] = ReactModule.useState("Reports");
        const active = screens.find((screen) => screen.props.name === selected);
        const ActiveComponent = active?.props.component;
        return ReactModule.createElement(
          Native.View,
          null,
          ReactModule.createElement(
            Native.View,
            null,
            ...screens.map((screen) =>
              ReactModule.createElement(
                Native.Pressable,
                {
                  key: screen.props.name,
                  accessibilityRole: "tab",
                  accessibilityState: { selected: screen.props.name === selected },
                  accessibilityLabel:
                    screen.props.options?.tabBarAccessibilityLabel ??
                    screen.props.options?.tabBarLabel ??
                    screen.props.name,
                  onPress: () => {
                    let prevented = false;
                    screen.props.listeners?.tabPress?.({
                      preventDefault: () => {
                        prevented = true;
                      },
                    });
                    if (!prevented) setSelected(screen.props.name);
                  },
                },
                ReactModule.createElement(
                  Native.Text,
                  null,
                  screen.props.options?.tabBarLabel ?? screen.props.name,
                ),
              ),
            ),
          ),
          ActiveComponent
            ? ReactModule.createElement(ActiveComponent)
            : null,
        );
      },
      Screen: () => null,
    }),
  };
});

vi.mock("@react-navigation/native", async () => {
  const ReactModule = await import("react");
  return {
    DarkTheme: { colors: {} },
    DefaultTheme: { colors: {} },
    createNavigationContainerRef: () => ({
      isReady: () => navigationMocks.isReady,
      navigate: (...args: unknown[]) => navigationMocks.navigate(...args),
    }),
    NavigationContainer: ({
      children,
      onReady,
    }: {
      children: React.ReactNode;
      onReady?: () => void;
    }) => {
      ReactModule.useEffect(() => {
        onReady?.();
      }, [onReady]);
      return children;
    },
  };
});

vi.mock("@react-navigation/native-stack", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    createNativeStackNavigator: () => ({
      Navigator: ({ children }: { children: React.ReactNode }) => {
        const screens = ReactModule.Children.toArray(children) as React.ReactElement<{
          name: string;
          component: React.ComponentType;
        }>[];
        const [route, setRoute] = ReactModule.useState("Tabs");
        const active = screens.find((screen) => screen.props.name === route);
        const ActiveComponent = active?.props.component;
        return ReactModule.createElement(
          Native.View,
          null,
          ...screens.map((screen) =>
            ReactModule.createElement(
              Native.Pressable,
              {
                key: screen.props.name,
                accessibilityLabel: `Open ${screen.props.name}`,
                onPress: () => setRoute(screen.props.name),
              },
              ReactModule.createElement(Native.Text, null, `Open ${screen.props.name}`),
            ),
          ),
          route !== "Tabs"
            ? ReactModule.createElement(
                Native.Pressable,
                {
                  accessibilityRole: "button",
                  accessibilityLabel: "Back",
                  onPress: () => setRoute("Tabs"),
                },
                ReactModule.createElement(Native.Text, null, "Back"),
              )
            : null,
          ActiveComponent
            ? ReactModule.createElement(ActiveComponent)
            : null,
        );
      },
      Screen: () => null,
    }),
  };
});

vi.mock("./state/FinanceProvider", () => ({
  FinanceProvider: ({ children }: { children?: React.ReactNode }) => children,
  useFinance: () => ({
    loading: financeMocks.state.loading,
    error: financeMocks.state.error,
    recovery: financeMocks.state.recovery,
    retry: financeMocks.retry,
  }),
}));

function mockScreenModule(name: string) {
  return async () => {
    const ReactModule = await import("react");
    return {
      [name]: () =>
        ReactModule.createElement("Text", null, `${name} screen`),
    };
  };
}

vi.mock("./screens/AccountsScreen", mockScreenModule("AccountsScreen"));
vi.mock("./screens/CategoriesScreen", mockScreenModule("CategoriesScreen"));
vi.mock("./screens/BudgetsScreen", mockScreenModule("BudgetsScreen"));
vi.mock("./screens/FastEntryScreen", mockScreenModule("FastEntryScreen"));
vi.mock("./screens/ReportsScreen", mockScreenModule("ReportsScreen"));
vi.mock("./screens/SettingsScreen", mockScreenModule("SettingsScreen"));
vi.mock("./screens/PaymentModesScreen", mockScreenModule("PaymentModesScreen"));
vi.mock("./screens/TransactionDetailScreen", mockScreenModule("TransactionDetailScreen"));
vi.mock("./screens/TransactionsScreen", mockScreenModule("TransactionsScreen"));
vi.mock("./screens/GuidedCsvImportScreen", mockScreenModule("GuidedCsvImportScreen"));
vi.mock("./screens/ReconciliationScreen", mockScreenModule("ReconciliationScreen"));
vi.mock("./screens/AccountSummary", mockScreenModule("AccountSummaryScreen"));
vi.mock("./screens/CreditCardStatementsScreen", mockScreenModule("CreditCardStatementsScreen"));
vi.mock("./screens/GoalsScreen", mockScreenModule("GoalsScreen"));
vi.mock("./screens/RecurringTransactionsScreen", mockScreenModule("RecurringTransactionsScreen"));
vi.mock("./screens/AboutScreen", mockScreenModule("AboutScreen"));
vi.mock("./screens/AccountEditorScreen", mockScreenModule("AccountEditorScreen"));
vi.mock("./screens/BudgetEditorScreen", mockScreenModule("BudgetEditorScreen"));
vi.mock("./screens/WorkspaceSettingsScreen", mockScreenModule("WorkspaceSettingsScreen"));
vi.mock("./components/WorkspaceSwitcherSheet", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceSwitcherSheet: ({
      visible,
      onClose,
    }: {
      visible: boolean;
      onClose: () => void;
    }) =>
      visible
        ? ReactModule.createElement(
            Native.Pressable,
            { accessibilityLabel: "Close workspace switcher", onPress: onClose },
            ReactModule.createElement(Native.Text, null, "Workspace switcher sheet"),
          )
        : null,
  };
});

import {
  AppNavigation,
  Tabs,
  flushPendingExpenseReminderResponse,
  handleExpenseReminderResponse,
  resetExpenseReminderNavigationForTests,
} from "./App";

let renderer: TestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  financeMocks.state.loading = false;
  financeMocks.state.error = null;
  financeMocks.state.recovery = null;
  financeMocks.retry.mockReset();
  navigationMocks.isReady = true;
  navigationMocks.navigate.mockReset();
  resetExpenseReminderNavigationForTests();
});

describe("bottom navigation behavior", () => {
  it("shows retryable database recovery copy and runs the retry action", async () => {
    financeMocks.state.error = "The local database update could not be completed. Try again.";
    financeMocks.state.recovery = {
      category: "migration",
      retryability: "retryable",
      nextAction: "retry",
      title: "Local database update failed",
      description: financeMocks.state.error,
    };

    await act(async () => {
      renderer = TestRenderer.create(<AppNavigation />);
    });

    const text = renderer!.root
      .findAll((item) => String(item.type) === "Text")
      .flatMap((item) => item.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Local database update failed");
    expect(text).toContain("Try again");
    expect(text).not.toContain("SELECT");
    expect(text).not.toContain("CREATE TABLE");

    const retry = renderer!.root.findAll(
      (item) =>
        item.props.accessibilityRole === "button" &&
        item.props.onPress === financeMocks.retry,
    )[0];
    expect(retry).toBeDefined();
    act(() => retry!.props.onPress());
    expect(financeMocks.retry).toHaveBeenCalledOnce();
  });

  it("renders permanent unsupported-schema failures without a retry control", async () => {
    financeMocks.state.error =
      "This database was created with a newer format. Restore a compatible backup or update the app.";
    financeMocks.state.recovery = {
      category: "unsupported_schema",
      retryability: "non_retryable",
      nextAction: "restore_supported_backup",
      title: "Unsupported local database",
      description: financeMocks.state.error,
    };

    await act(async () => {
      renderer = TestRenderer.create(<AppNavigation />);
    });

    const text = renderer!.root
      .findAll((item) => String(item.type) === "Text")
      .flatMap((item) => item.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Unsupported local database");
    expect(text).toContain("Restore a compatible backup");
    expect(
      renderer!.root.findAll(
        (item) =>
          item.props.accessibilityRole === "button" &&
          item.props.onPress === financeMocks.retry,
      ),
    ).toHaveLength(0);
  });

  it("renders exactly five primary tabs and updates the selected tab", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<Tabs />);
    });

    const tabs = renderer!.root.findAll(
      (item) => item.props.accessibilityRole === "tab",
    );
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([
      "Reports",
      "Transactions",
      "Budgets",
      "Accounts",
      "Open workspace switcher",
    ]);
    expect(tabs[0]!.props.accessibilityState.selected).toBe(true);

    for (const label of ["Reports", "Transactions", "Budgets", "Accounts"]) {
      await act(async () => {
        renderer!.root
          .findAll((item) => item.props.accessibilityRole === "tab")
          .find((tab) => tab.props.accessibilityLabel === label)
          ?.props.onPress();
      });
      const selected = renderer!.root.findAll(
        (item) => item.props.accessibilityRole === "tab",
      );
      expect(
        selected.find((tab) => tab.props.accessibilityLabel === label)?.props
          .accessibilityState.selected,
      ).toBe(true);
    }
  });

  it("opens the workspace switcher from the Workspace tab without selecting it", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<Tabs />);
    });

    const workspaceTab = () =>
      renderer!.root
        .findAll((item) => item.props.accessibilityRole === "tab")
        .find((tab) => tab.props.accessibilityLabel === "Open workspace switcher")!;
    const sheetText = () =>
      renderer!.root
        .findAll((item) => item.props.children === "Workspace switcher sheet")
        .length;

    expect(sheetText()).toBe(0);
    await act(async () => {
      workspaceTab().props.onPress();
    });
    expect(sheetText()).toBeGreaterThan(0);
    expect(workspaceTab().props.accessibilityState.selected).toBe(false);
    expect(
      renderer!.root
        .findAll((item) => item.props.accessibilityRole === "tab")
        .find((tab) => tab.props.accessibilityLabel === "Reports")!
        .props.accessibilityState.selected,
    ).toBe(true);

    await act(async () => {
      renderer!.root
        .findAll((item) => item.props.accessibilityLabel === "Close workspace switcher")[0]!
        .props.onPress();
    });
    expect(sheetText()).toBe(0);
    expect(
      renderer!.root
        .findAll((item) => item.props.accessibilityRole === "tab")
        .find((tab) => tab.props.accessibilityLabel === "Reports")!
        .props.accessibilityState.selected,
    ).toBe(true);
  });

  it("opens direct root-stack routes and back navigation returns to Tabs", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AppNavigation />);
    });

    await act(async () => {
      renderer!.root
        .findAll((item) => item.props.accessibilityLabel === "Open Settings")[0]
        ?.props.onPress();
    });
    expect(
      renderer!.root.findAll((item) =>
        item.props.accessibilityLabel === "Open Settings",
      ),
    ).not.toHaveLength(0);
    expect(
      renderer!.root
        .findAll((node) => node.props.children === "SettingsScreen screen")
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      renderer!.root
        .findAll((item) => item.props.accessibilityLabel === "Back")[0]
        ?.props.onPress();
    });
    expect(renderer!.root.findAll((item) =>
      item.props.accessibilityLabel === "Open Tabs",
    )).not.toHaveLength(0);
  });
});

describe("expense reminder navigation", () => {
  const expenseResponse = {
    notificationIdentifier: "expense-entry-daily-reminder-v1",
    actionIdentifier: "expo.modules.notifications.actions.DEFAULT",
    notificationType: "expense-entry" as const,
    title: "Add today’s expenses",
    body: "Record purchases and payments while they are fresh.",
    responseDate: 1700000000000,
  };

  it("opens empty expense Fast Entry for a cold-start or live expense response", () => {
    expect(handleExpenseReminderResponse(expenseResponse)).toBe(true);
    expect(navigationMocks.navigate).toHaveBeenCalledWith("FastEntry", {
      initialType: "expense",
    });
    expect(navigationMocks.navigate.mock.calls[0]?.[1]).not.toHaveProperty(
      "repeatDraft",
    );
  });

  it("deduplicates the same response without creating or saving data", () => {
    expect(handleExpenseReminderResponse(expenseResponse)).toBe(true);
    expect(handleExpenseReminderResponse(expenseResponse)).toBe(false);
    expect(navigationMocks.navigate).toHaveBeenCalledOnce();
    expect(navigationMocks.navigate).toHaveBeenCalledWith("FastEntry", {
      initialType: "expense",
    });
    expect(navigationMocks.navigate.mock.calls[0]?.[1]).not.toHaveProperty(
      "repeatDraft",
    );
    expect(navigationMocks.navigate.mock.calls[0]?.[1]).not.toHaveProperty(
      "transaction",
    );
  });

  it("defers a cold response until the navigation container is ready", () => {
    navigationMocks.isReady = false;
    expect(handleExpenseReminderResponse(expenseResponse)).toBe(true);
    expect(navigationMocks.navigate).not.toHaveBeenCalled();

    navigationMocks.isReady = true;
    flushPendingExpenseReminderResponse();
    expect(navigationMocks.navigate).toHaveBeenCalledWith("FastEntry", {
      initialType: "expense",
    });
  });

  it("ignores unrelated notification responses", () => {
    expect(
      handleExpenseReminderResponse({
        ...expenseResponse,
        notificationType: "other",
      }),
    ).toBe(false);
    expect(navigationMocks.navigate).not.toHaveBeenCalled();
  });
});
