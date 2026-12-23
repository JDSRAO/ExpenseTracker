import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("react-native", () => {
  return {
    ActivityIndicator: "ActivityIndicator",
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

vi.mock("@expense/ui", () => {
  return {
    ThemeProvider: ({ children }: { children?: React.ReactNode }) => children,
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
          options?: { tabBarLabel?: string };
        }>[];
        const [selected, setSelected] = ReactModule.useState("Dashboard");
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
                  accessibilityLabel: screen.props.options?.tabBarLabel ?? screen.props.name,
                  onPress: () => setSelected(screen.props.name),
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

vi.mock("@react-navigation/native", () => ({
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));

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
    loading: false,
    error: null,
    retry: vi.fn(),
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
vi.mock("./screens/DashboardScreen", mockScreenModule("DashboardScreen"));
vi.mock("./screens/FastEntryScreen", mockScreenModule("FastEntryScreen"));
vi.mock("./screens/ReportsScreen", mockScreenModule("ReportsScreen"));
vi.mock("./screens/SettingsScreen", mockScreenModule("SettingsScreen"));
vi.mock("./screens/PaymentModesScreen", mockScreenModule("PaymentModesScreen"));
vi.mock("./screens/TransactionDetailScreen", mockScreenModule("TransactionDetailScreen"));
vi.mock("./screens/TransactionsScreen", mockScreenModule("TransactionsScreen"));
vi.mock("./screens/GuidedCsvImportScreen", mockScreenModule("GuidedCsvImportScreen"));
vi.mock("./screens/ReconciliationScreen", mockScreenModule("ReconciliationScreen"));
vi.mock("./screens/CreditCardStatementsScreen", mockScreenModule("CreditCardStatementsScreen"));
vi.mock("./screens/GoalsScreen", mockScreenModule("GoalsScreen"));
vi.mock("./screens/RecurringTransactionsScreen", mockScreenModule("RecurringTransactionsScreen"));

import { AppNavigation, Tabs } from "./App";

let renderer: TestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("bottom navigation behavior", () => {
  it("renders exactly five primary tabs and updates the selected tab", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<Tabs />);
    });

    const tabs = renderer!.root.findAll(
      (item) => item.props.accessibilityRole === "tab",
    );
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([
      "Overview",
      "Transactions",
      "Budgets",
      "Accounts",
      "Reports",
    ]);
    expect(tabs[0]!.props.accessibilityState.selected).toBe(true);

    await act(async () => {
      tabs.find((tab) => tab.props.accessibilityLabel === "Accounts")?.props.onPress();
    });

    const selected = renderer!.root.findAll(
      (item) => item.props.accessibilityRole === "tab",
    );
    expect(
      selected.find((tab) => tab.props.accessibilityLabel === "Accounts")?.props
        .accessibilityState.selected,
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
