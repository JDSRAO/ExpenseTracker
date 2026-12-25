import { AppText, Button, LedgerGroup, LedgerRow, Screen, useTheme } from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import {
  PixelRatio,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import type { AccountView, BudgetView } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type LoadState<T> =
  | { status: "loading" }
  | { status: "loaded"; items: readonly T[] }
  | { status: "error"; message: string };

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function messageFrom(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function accountSummary(state: LoadState<AccountView>): string {
  if (state.status === "loading") return "Loading…";
  if (state.status === "error") return state.message;
  if (state.items.length === 0) return "No accounts yet";
  const liabilities = state.items.filter(
    (account) => account.classification === "LIABILITY",
  ).length;
  const parts = [plural(state.items.length, "account")];
  if (liabilities > 0) {
    parts.push(plural(liabilities, "liability", "liabilities"));
  }
  return parts.join(" · ");
}

function budgetSummary(state: LoadState<BudgetView>): string {
  if (state.status === "loading") return "Loading…";
  if (state.status === "error") return state.message;
  if (state.items.length === 0) return "No budgets yet";
  return plural(state.items.length, "budget");
}

export function WorkspaceSettingsScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const wideLayout = width >= 768 && fontScale < 1.3;
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspace, workspaceId, refreshToken } = useFinance();
  const [accountState, setAccountState] = useState<LoadState<AccountView>>({
    status: "loading",
  });
  const [budgetState, setBudgetState] = useState<LoadState<BudgetView>>({
    status: "loading",
  });
  const [accountAttempt, setAccountAttempt] = useState(0);
  const [budgetAttempt, setBudgetAttempt] = useState(0);

  // Accounts and budgets load independently so each row can show its own error and retry.
  useEffect(() => {
    let active = true;
    setAccountState({ status: "loading" });
    void repository
      .accounts(workspaceId)
      .then((items) => {
        if (active) setAccountState({ status: "loaded", items });
      })
      .catch((cause: unknown) => {
        if (active) {
          setAccountState({
            status: "error",
            message: messageFrom(cause, "Could not load accounts."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [accountAttempt, refreshToken, repository, workspaceId]);

  useEffect(() => {
    let active = true;
    setBudgetState({ status: "loading" });
    void repository
      .budgets(workspaceId)
      .then((items) => {
        if (active) setBudgetState({ status: "loaded", items });
      })
      .catch((cause: unknown) => {
        if (active) {
          setBudgetState({
            status: "error",
            message: messageFrom(cause, "Could not load budgets."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [budgetAttempt, refreshToken, repository, workspaceId]);

  const openReconciliation = (): void => {
    if (accountState.status === "loading") return;
    if (accountState.status === "loaded" && accountState.items.length === 1) {
      navigation.navigate("Reconciliation", { accountId: accountState.items[0]!.id });
    } else {
      navigation.navigate("Tabs", { screen: "Accounts" });
    }
  };

  const accountSummaryText = accountSummary(accountState);
  const budgetSummaryText = budgetSummary(budgetState);

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          flexDirection: wideLayout ? "row" : "column",
          flexWrap: wideLayout ? "wrap" : "nowrap",
          columnGap: wideLayout ? theme.spacing.lg : undefined,
          rowGap: theme.spacing.md,
        }}
      >
        <WorkspaceHeader title="Workspace settings" />

        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="heading" accessibilityRole="header">
            Active workspace
          </AppText>
          <AppText>{`${workspace.name} · ${workspace.currency}`}</AppText>
        </View>

        <LedgerGroup
          title="Money"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <RowWithAction
            icon="wallet-outline"
            title="Accounts"
            summary={accountSummaryText}
            accessibilityLabel={`Accounts, ${accountSummaryText}`}
            onPress={() => navigation.navigate("Tabs", { screen: "Accounts" })}
            addLabel="Add account"
            onAdd={() => navigation.navigate("AccountEditor", {})}
          />
          {accountState.status === "error" ? (
            <Button
              label="Retry accounts"
              accessibilityLabel="Retry accounts"
              variant="secondary"
              onPress={() => setAccountAttempt((value) => value + 1)}
            />
          ) : null}
          <RowWithAction
            icon="chart-pie"
            title="Budgets"
            summary={budgetSummaryText}
            accessibilityLabel={`Budgets, ${budgetSummaryText}`}
            onPress={() => navigation.navigate("Tabs", { screen: "Budgets" })}
            addLabel="Add budget"
            onAdd={() => navigation.navigate("BudgetEditor", {})}
          />
          {budgetState.status === "error" ? (
            <Button
              label="Retry budgets"
              accessibilityLabel="Retry budgets"
              variant="secondary"
              onPress={() => setBudgetAttempt((value) => value + 1)}
            />
          ) : null}
          <SettingsRow
            icon="flag-outline"
            title="Goals"
            summary="Savings targets and progress"
            onPress={() => navigation.navigate("Goals")}
          />
        </LedgerGroup>

        <LedgerGroup
          title="Setup"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <SettingsRow
            icon="shape-outline"
            title="Categories"
            summary="Income and expense categories"
            onPress={() => navigation.navigate("Categories")}
          />
          <SettingsRow
            icon="credit-card-outline"
            title="Payment modes"
            summary="Cards, wallets and bank modes"
            onPress={() => navigation.navigate("PaymentModes")}
          />
          <SettingsRow
            icon="repeat"
            title="Recurring"
            summary="Scheduled and repeating transactions"
            onPress={() => navigation.navigate("RecurringTransactions")}
          />
        </LedgerGroup>

        <LedgerGroup
          title="Planning"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <SettingsRow
            icon="scale-balance"
            title="Reconciliation"
            summary={
              accountState.status === "loading"
                ? "Loading accounts…"
                : "Match account balances with statements"
            }
            accessibilityHint={
              accountState.status === "loading" ? "Loading accounts" : undefined
            }
            disabled={accountState.status === "loading"}
            onPress={openReconciliation}
          />
        </LedgerGroup>
      </ScrollView>
    </Screen>
  );
}

type SettingsRowProps = {
  icon: IconName;
  title: string;
  summary: string;
  accessibilityLabel?: string | undefined;
  accessibilityHint?: string | undefined;
  disabled?: boolean | undefined;
  onPress: () => void;
};

function SettingsRow({
  icon,
  title,
  summary,
  accessibilityLabel,
  accessibilityHint,
  disabled,
  onPress,
}: SettingsRowProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <LedgerRow
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? `${title}, ${summary}`}
      {...(accessibilityHint !== undefined ? { accessibilityHint } : {})}
      {...(disabled !== undefined ? { disabled } : {})}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: theme.spacing.md,
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={24}
          color={theme.colors.primary}
          accessible={false}
          importantForAccessibility="no"
        />
        <View style={{ flex: 1, gap: theme.spacing.xs }}>
          <AppText>{title}</AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {summary}
          </AppText>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={22}
          color={theme.colors.muted}
          accessible={false}
          importantForAccessibility="no"
        />
      </View>
    </LedgerRow>
  );
}

type RowWithActionProps = SettingsRowProps & {
  addLabel: string;
  onAdd: () => void;
};

function RowWithAction({
  addLabel,
  onAdd,
  ...rowProps
}: RowWithActionProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
      <View style={{ flex: 1 }}>
        <SettingsRow {...rowProps} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        onPress={onAdd}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.primary,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <MaterialCommunityIcons
          name="plus"
          size={22}
          color={theme.colors.onPrimary}
          accessible={false}
          importantForAccessibility="no"
        />
      </Pressable>
    </View>
  );
}
