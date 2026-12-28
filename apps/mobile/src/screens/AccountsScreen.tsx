import {
  AppText,
  Button,
  EmptyState,
  FloatingActionButton,
  LedgerGroup,
  LedgerRow,
  Screen,
  useTheme,
} from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import { useBottomTabBarHeight, type BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AccountActionsSheet } from "../components/AccountActionsSheet";
import { AccountSpendingChart } from "../components/AccountSpendingChart";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  ACCOUNT_TYPE_OPTIONS,
  accountClassificationLabel,
  accountTypeLabel,
} from "../data/accounts";
import { resolveMobilePeriod } from "../data/period";
import type { AccountView } from "../data/types";
import type { RootStackParamList, TabsParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function isManageableAccount(account: AccountView): boolean {
  return (
    (account.classification === "ASSET" ||
      account.classification === "LIABILITY") &&
    ACCOUNT_TYPE_OPTIONS.some((option) => option.id === account.type)
  );
}

export function AccountsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<
      CompositeNavigationProp<
        BottomTabNavigationProp<TabsParamList, "Accounts">,
        NativeStackNavigationProp<RootStackParamList>
      >
    >();
  const { repository, workspaceId, workspace, refreshToken } =
    useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const [actionAccount, setActionAccount] = useState<AccountView | null>(null);
  const [actionSheetOpen, setActionSheetOpen] = useState(false);

  const load = useCallback(
    () => repository.accounts(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);
  // Spending uses the current month, matching the Reports screen default period.
  const loadSpending = useCallback(
    () => repository.sourceAccountExpenses(
      workspaceId,
      resolveMobilePeriod({ kind: "CURRENT_MONTH" }),
    ),
    [repository, workspaceId],
  );
  const spending = useRepositoryData(loadSpending, refreshToken);

  const openActions = (account: AccountView): void => {
    setActionAccount(account);
    setActionSheetOpen(true);
  };

  const closeActions = (): void => {
    setActionSheetOpen(false);
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: Math.max(112, tabBarHeight + 48),
          gap: theme.spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <WorkspaceHeader title="Accounts" />
        <AppText variant="caption">
          Balances are derived from posted ledger activity. Creating, editing,
          or archiving an account never changes posted history.
        </AppText>

        <LedgerGroup
          title="Spending this month"
          description="Expense postings by source account for the current month."
        >
          {spending.loading ? (
            <ActivityIndicator
              accessibilityLabel="Loading spending by account"
              style={{ margin: 24 }}
            />
          ) : spending.error ? (
            <AppText variant="caption">Spending by account is unavailable right now.</AppText>
          ) : spending.data ? (
            <AccountSpendingChart rows={spending.data.rows} numberFormat={workspace.numberFormat} />
          ) : null}
        </LedgerGroup>

        {error ? (
          <EmptyState
            title={recovery?.title ?? "Accounts unavailable"}
            description={`${recovery?.description ?? error} Retrying reloads accounts. No saved account data or unsaved form values are changed.`}
            action={
              recovery?.retryability === "non_retryable"
                ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup</AppText>
                : <Button label="Try again" onPress={retry} />
            }
          />
        ) : null}

        <Button
          label="Manage accounts"
          accessibilityLabel="Manage accounts"
          onPress={() => navigation.navigate("WorkspaceSettings")}
        />

        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading accounts"
            style={{ margin: 24 }}
          />
        ) : null}

        {!loading && !error && data?.length === 0 ? (
          <EmptyState
            title="No accounts"
            description="Create an account to organize new activity. Existing transaction history is retained."
            action={
              <Button
                label="Manage accounts"
                accessibilityLabel="Manage accounts"
                onPress={() => navigation.navigate("WorkspaceSettings")}
              />
            }
          />
        ) : null}

        {data?.map((account) => (
          <LedgerGroup
            key={account.id}
            title={account.name}
            description={`${accountTypeLabel(account.type)} · ${accountClassificationLabel(account.classification)} · ${account.currency}`}
            action={
              <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.xs }}>
                <AppText>{account.balanceLabel}</AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Account actions"
                  accessibilityHint={`Opens actions for ${account.name}`}
                  onPress={() => openActions(account)}
                  style={styles.actionsButton}
                >
                  <MaterialCommunityIcons
                    name="dots-vertical"
                    size={24}
                    color={theme.colors.text}
                  />
                </Pressable>
              </View>
            }
          >
            {account.availableCreditLabel ? (
              <LedgerRow>
                <View style={{ gap: theme.spacing.xs }}>
                <AppText variant="caption">
                  {account.availableCreditLabel}
                </AppText>
                <AppText variant="caption">
                  Use Card purchase for spending and Card repayment for payments.
                  Outstanding and available credit come from ledger activity.
                </AppText>
                </View>
              </LedgerRow>
            ) : null}
            {isManageableAccount(account) &&
            account.type === "CREDIT_CARD" &&
            account.classification === "LIABILITY" ? (
              <LedgerRow
                onPress={() =>
                  navigation.navigate("CreditCardStatements", {
                    accountId: account.id,
                  })
                }
                accessibilityLabel={`View statements and reminders for ${account.name}`}
              >
                <AppText>View statements and reminders</AppText>
              </LedgerRow>
            ) : null}
            {!isManageableAccount(account) ? (
              <LedgerRow separator={false}>
                <AppText>{accountClassificationLabel(account.classification)}</AppText>
                <AppText variant="caption">
                  This account type is not directly editable or archivable here.
                </AppText>
              </LedgerRow>
            ) : null}
          </LedgerGroup>
        ))}
        <AccountActionsSheet
          visible={actionSheetOpen}
          accountName={actionAccount?.name ?? ""}
          showReconcile={actionAccount !== null && isManageableAccount(actionAccount)}
          onClose={closeActions}
          onViewSummary={() => {
            if (actionAccount) {
              navigation.navigate("AccountSummary", { accountId: actionAccount.id });
            }
          }}
          onReconcile={() => {
            if (actionAccount) {
              navigation.navigate("Reconciliation", { accountId: actionAccount.id });
            }
          }}
        />
      </ScrollView>
      <FloatingActionButton
        onPress={() => navigation.navigate("FastEntry")}
        bottom={
          tabBarHeight +
          Math.max(theme.spacing.lg, insets.bottom)
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionsButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
