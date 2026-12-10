import { ThemeProvider, useTheme } from "@expense/ui";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import type { RootStackParamList, TabsParamList } from "./navigation/types";
import { AccountsScreen } from "./screens/AccountsScreen";
import { BudgetsScreen } from "./screens/BudgetsScreen";
import { DashboardScreen } from "./screens/DashboardScreen";
import { FastEntryScreen } from "./screens/FastEntryScreen";
import { ReportsScreen } from "./screens/ReportsScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { TransactionDetailScreen } from "./screens/TransactionDetailScreen";
import { TransactionsScreen } from "./screens/TransactionsScreen";
import { FinanceProvider, useFinance } from "./state/FinanceProvider";

const Tab = createBottomTabNavigator<TabsParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function Tabs(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          minHeight: 64,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarItemStyle: { minWidth: 0 },
        tabBarAccessibilityLabel: "Primary navigation",
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Transactions" component={TransactionsScreen} />
      <Tab.Screen name="Budgets" component={BudgetsScreen} />
      <Tab.Screen name="Accounts" component={AccountsScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AppNavigation(): React.JSX.Element {
  const { theme } = useTheme();
  const { loading } = useFinance();
  const navigationTheme = theme.dark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: theme.colors.primary,
          background: theme.colors.background,
          card: theme.colors.surface,
          text: theme.colors.text,
          border: theme.colors.border,
          notification: theme.colors.danger,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: theme.colors.primary,
          background: theme.colors.background,
          card: theme.colors.surface,
          text: theme.colors.text,
          border: theme.colors.border,
          notification: theme.colors.danger,
        },
      };
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator
          accessibilityLabel="Loading local workspace"
          size="large"
          color={theme.colors.primary}
        />
      </View>
    );
  }
  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <Stack.Navigator
        screenOptions={{
          headerTintColor: theme.colors.text,
          headerStyle: { backgroundColor: theme.colors.surface },
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="Tabs"
          component={Tabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="FastEntry"
          component={FastEntryScreen}
          options={{ title: "New transaction", presentation: "modal" }}
        />
        <Stack.Screen
          name="TransactionDetail"
          component={TransactionDetailScreen}
          options={{ title: "Transaction" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <FinanceProvider>
        <AppNavigation />
      </FinanceProvider>
    </ThemeProvider>
  );
}
