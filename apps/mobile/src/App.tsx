import {
  MOTION_EASING,
  ThemeProvider,
  ToastProvider,
  getMotionDuration,
  useReduceMotion,
  useTheme,
} from "@expense/ui";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  createNavigationContainerRef,
  NavigationContainer,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NavigationBar } from "expo-navigation-bar";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  Component,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import type { RootStackParamList, TabsParamList } from "./navigation/types";
import type { NotificationResponseMetadata } from "./reminders/notificationAdapter";
import { AccountsScreen } from "./screens/AccountsScreen";
import { CategoriesScreen } from "./screens/CategoriesScreen";
import { BudgetsScreen } from "./screens/BudgetsScreen";
import { FastEntryScreen } from "./screens/FastEntryScreen";
import { ReportsScreen } from "./screens/ReportsScreen";
import {
  ReportDetailScreen,
  reportDetailTitle,
} from "./screens/ReportDetailScreen";
import { AccountAnalysisScreen } from "./screens/AccountAnalysisScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { PaymentModesScreen } from "./screens/PaymentModesScreen";
import { TransactionDetailScreen } from "./screens/TransactionDetailScreen";
import { TransactionsScreen } from "./screens/TransactionsScreen";
import { GuidedCsvImportScreen } from "./screens/GuidedCsvImportScreen";
import { ReconciliationScreen } from "./screens/ReconciliationScreen";
import { AccountSummaryScreen } from "./screens/AccountSummary";
import { CreditCardStatementsScreen } from "./screens/CreditCardStatementsScreen";
import { GoalsScreen } from "./screens/GoalsScreen";
import { GoalEditorScreen } from "./screens/GoalEditorScreen";
import { GoalFundingScreen } from "./screens/GoalFundingScreen";
import { GoalDetailScreen } from "./screens/GoalDetailScreen";
import { RecurringTransactionsScreen } from "./screens/RecurringTransactionsScreen";
import { AboutScreen } from "./screens/AboutScreen";
import { AccountEditorScreen } from "./screens/AccountEditorScreen";
import { BudgetEditorScreen } from "./screens/BudgetEditorScreen";
import { CategoryEditorScreen } from "./screens/CategoryEditorScreen";
import { WorkspaceSettingsScreen } from "./screens/WorkspaceSettingsScreen";
import { WorkspaceSwitcherSheet } from "./components/WorkspaceSwitcherSheet";
import { FinanceProvider, useFinance } from "./state/FinanceProvider";

const Tab = createBottomTabNavigator<TabsParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();
export const expenseReminderNavigationRef =
  createNavigationContainerRef<RootStackParamList>();

let lastExpenseReminderResponseKey: string | null = null;
let pendingExpenseReminderResponse: NotificationResponseMetadata | null = null;

export function resetExpenseReminderNavigationForTests(): void {
  lastExpenseReminderResponseKey = null;
  pendingExpenseReminderResponse = null;
}

export function handleExpenseReminderResponse(
  metadata: NotificationResponseMetadata,
): boolean {
  if (metadata.notificationType !== "expense-entry") return false;

  if (!expenseReminderNavigationRef.isReady()) {
    pendingExpenseReminderResponse = metadata;
    return true;
  }

  const responseKey = `${metadata.notificationIdentifier}:${metadata.actionIdentifier}:${metadata.responseDate}`;
  if (responseKey === lastExpenseReminderResponseKey) return false;
  lastExpenseReminderResponseKey = responseKey;
  pendingExpenseReminderResponse = null;
  expenseReminderNavigationRef.navigate("FastEntry", {
    initialType: "expense",
  });
  return true;
}

export function flushPendingExpenseReminderResponse(): void {
  if (!pendingExpenseReminderResponse) return;
  const pending = pendingExpenseReminderResponse;
  pendingExpenseReminderResponse = null;
  handleExpenseReminderResponse(pending);
}

// The Workspace tab never renders: its tabPress listener opens the switcher sheet instead.
function WorkspaceTabPlaceholder(): React.JSX.Element | null {
  return null;
}

function PrimaryTabIcon({
  focused,
  color,
  size,
  name,
}: {
  focused: boolean;
  color: string;
  size: number;
  name: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
}): React.JSX.Element {
  const reduceMotion = useReduceMotion();
  const selection = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      selection.setValue(focused ? 1 : 0);
      return;
    }
    Animated.timing(selection, {
      toValue: focused ? 1 : 0,
      duration: getMotionDuration("state", reduceMotion),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start();
  }, [focused, reduceMotion, selection]);

  const scale = selection.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.04],
  });
  const opacity = selection.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });

  return (
    <Animated.View
      style={reduceMotion ? undefined : { transform: [{ scale }], opacity }}
    >
      <MaterialCommunityIcons name={name} size={size} color={color} />
    </Animated.View>
  );
}

export function Tabs(): React.JSX.Element {
  const { theme } = useTheme();
  const [workspaceSheetOpen, setWorkspaceSheetOpen] = useState(false);
  return (
    <>
      <Tab.Navigator
        initialRouteName="Reports"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.muted,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: "transparent",
            borderTopWidth: 0,
            minHeight: 72,
            paddingBottom: 6,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
          tabBarItemStyle: { minWidth: 0, paddingHorizontal: 2 },
          tabBarAccessibilityLabel: "Primary navigation",
          tabBarLabel: ({ focused, children, color }) => (
            <Text
              accessibilityRole="text"
              numberOfLines={2}
              style={{
                color,
                fontSize: 12,
                fontWeight: focused ? "800" : "600",
                ...(theme.fonts.interLoaded
                  ? { fontFamily: focused ? "Inter-Bold" : "Inter-SemiBold" }
                  : {}),
                textAlign: "center",
                textDecorationLine: focused ? "underline" : "none",
              }}
            >
              {children}
            </Text>
          ),
        }}
      >
        <Tab.Screen
          name="Reports"
          component={ReportsScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <PrimaryTabIcon
                focused={focused}
                color={color}
                size={size}
                name="chart-bar"
              />
            ),
          }}
        />
        <Tab.Screen
          name="Transactions"
          component={TransactionsScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <PrimaryTabIcon
                focused={focused}
                color={color}
                size={size}
                name="swap-horizontal"
              />
            ),
          }}
        />
        <Tab.Screen
          name="Budgets"
          component={BudgetsScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <PrimaryTabIcon
                focused={focused}
                color={color}
                size={size}
                name="chart-arc"
              />
            ),
          }}
        />
        <Tab.Screen
          name="Goals"
          component={GoalsScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <PrimaryTabIcon
                focused={focused}
                color={color}
                size={size}
                name="target"
              />
            ),
          }}
        />
        <Tab.Screen
          name="Workspace"
          component={WorkspaceTabPlaceholder}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              setWorkspaceSheetOpen(true);
            },
          }}
          options={{
            tabBarAccessibilityLabel: "Open workspace switcher",
            tabBarIcon: ({ focused, color, size }) => (
              <PrimaryTabIcon
                focused={focused}
                color={color}
                size={size}
                name="briefcase-outline"
              />
            ),
          }}
        />
      </Tab.Navigator>
      <WorkspaceSwitcherSheet
        visible={workspaceSheetOpen}
        onClose={() => setWorkspaceSheetOpen(false)}
      />
    </>
  );
}

export function AppNavigation(): React.JSX.Element {
  const { theme } = useTheme();
  const { loading, error, recovery, retry } = useFinance();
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
      <SafeAreaView
        edges={["top", "right", "bottom", "left"]}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.background,
          paddingHorizontal: 24,
        }}
      >
        <ActivityIndicator
          accessibilityLabel="Loading local workspace"
          size="large"
          color={theme.colors.primary}
        />
      </SafeAreaView>
    );
  }
  if (error) {
    const title = recovery?.title ?? "Could not open the local database";
    const nextAction =
      recovery?.nextAction === "restore_supported_backup"
        ? "Restore a compatible backup"
        : "Try again";
    return (
      <SafeAreaView
        edges={["top", "right", "bottom", "left"]}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          paddingHorizontal: 24,
          backgroundColor: theme.colors.background,
        }}
      >
        <Text
          style={{
            color: theme.colors.text,
            fontSize: 18,
            fontWeight: "700",
            textAlign: "center",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: theme.colors.muted,
            lineHeight: 20,
            textAlign: "center",
          }}
        >
          {error}
        </Text>
        {recovery?.retryability === "retryable" || recovery === undefined ? (
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={{
              backgroundColor: theme.colors.primary,
              borderRadius: 8,
              paddingHorizontal: 18,
              paddingVertical: 12,
            }}
          >
            <Text
              style={{ color: theme.colors.onPrimary, fontWeight: "700" }}
            >
              {nextAction}
            </Text>
          </Pressable>
        ) : (
          <Text style={{ color: theme.colors.muted, textAlign: "center" }}>
            {nextAction}
          </Text>
        )}
      </SafeAreaView>
    );
  }
  return (
    <NavigationContainer
      ref={expenseReminderNavigationRef}
      theme={navigationTheme}
      onReady={flushPendingExpenseReminderResponse}
    >
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <NavigationBar style={theme.dark ? "dark" : "light"} />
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
          name="Settings"
          component={SettingsScreen}
          options={{ title: "Settings" }}
        />
        <Stack.Screen
          name="WorkspaceSettings"
          component={WorkspaceSettingsScreen}
          options={{ title: "Workspace settings" }}
        />
        <Stack.Screen
          name="About"
          component={AboutScreen}
          options={{ title: "About" }}
        />
        <Stack.Screen
          name="AccountEditor"
          component={AccountEditorScreen}
          options={({ route }) => ({
            title: route.params.accountId ? "Edit account" : "New account",
          })}
        />
        <Stack.Screen
          name="BudgetEditor"
          component={BudgetEditorScreen}
          options={({ route }) => ({
            title: route.params.budgetId ? "Edit budget" : "New budget",
          })}
        />
        <Stack.Screen
          name="CategoryEditor"
          component={CategoryEditorScreen}
          options={({ route }) => ({
            title: route.params.categoryId ? "Edit category" : "New category",
          })}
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
        <Stack.Screen
          name="ReportDetail"
          component={ReportDetailScreen}
          options={({ route }) => ({
            title: reportDetailTitle(route.params.kind),
          })}
        />
        <Stack.Screen
          name="Categories"
          component={CategoriesScreen}
          options={{ title: "Manage categories" }}
        />
        <Stack.Screen
          name="Accounts"
          component={AccountsScreen}
          options={{ title: "Manage accounts" }}
        />
        <Stack.Screen
          name="AccountAnalysis"
          component={AccountAnalysisScreen}
          options={{ title: "Account analysis" }}
        />
        <Stack.Screen
          name="PaymentModes"
          component={PaymentModesScreen}
          options={{ title: "Manage payment modes" }}
        />
        <Stack.Screen
          name="GuidedCsvImport"
          component={GuidedCsvImportScreen}
          options={{ title: "Import CSV", presentation: "modal" }}
        />
        <Stack.Screen
          name="Reconciliation"
          component={ReconciliationScreen}
          options={{ title: "Account reconciliation" }}
        />
        <Stack.Screen
          name="AccountSummary"
          component={AccountSummaryScreen}
          options={{ title: "Account summary" }}
        />
        <Stack.Screen
          name="CreditCardStatements"
          component={CreditCardStatementsScreen}
          options={{ title: "Card statements and reminders" }}
        />
        <Stack.Screen
          name="Goals"
          component={GoalsScreen}
          options={{ title: "Savings and debt goals" }}
        />
        <Stack.Screen
          name="GoalEditor"
          component={GoalEditorScreen}
          options={({ route }) => ({
            title: route.params.goalId
              ? `Edit ${route.params.kind} goal`
              : `New ${route.params.kind} goal`,
          })}
        />
        <Stack.Screen
          name="GoalFunding"
          component={GoalFundingScreen}
          options={{ title: "Add to goal" }}
        />
        <Stack.Screen
          name="GoalDetail"
          component={GoalDetailScreen}
          options={{ title: "Goal details" }}
        />
        <Stack.Screen
          name="RecurringTransactions"
          component={RecurringTransactionsScreen}
          options={{ title: "Recurring transactions" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function AppContent(): React.JSX.Element {
  const [interFontsLoaded] = useFonts({
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    "Inter-Regular": require("../assets/fonts/Inter-Regular.ttf"),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    "Inter-Medium": require("../assets/fonts/Inter-Medium.ttf"),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    "Inter-SemiBold": require("../assets/fonts/Inter-SemiBold.ttf"),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    "Inter-Bold": require("../assets/fonts/Inter-Bold.ttf"),
  });

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void import("./reminders/expenseReminderAdapter").then(
      ({ expenseReminderService }) => {
        void expenseReminderService.reconcile("startup");
        void expenseReminderService
          .getLastResponseMetadata()
          .then((metadata) => {
            if (metadata) handleExpenseReminderResponse(metadata);
          });
        cleanup = expenseReminderService.addResponseListener((metadata) => {
          handleExpenseReminderResponse(metadata);
        });
      },
    );
    return () => cleanup?.();
  }, []);

  return (
    <ThemeProvider interFontsLoaded={interFontsLoaded}>
      <FinanceProvider>
        <ToastProvider>
          <AppNavigation />
        </ToastProvider>
      </FinanceProvider>
    </ThemeProvider>
  );
}

type ErrorBoundaryState = { error: Error | null };

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Finora startup failed", error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <SafeAreaView
          edges={["top", "right", "bottom", "left"]}
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            paddingHorizontal: 24,
            backgroundColor: "#F7F5EF",
          }}
        >
          <Text
            style={{
              color: "#17130A",
              fontSize: 18,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            Finora startup failed
          </Text>
          <Text
            style={{ color: "#625F57", lineHeight: 20, textAlign: "center" }}
          >
            {this.state.error.message}
          </Text>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AppContent />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
