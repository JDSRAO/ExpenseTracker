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
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  ACCOUNT_TYPE_OPTIONS,
  accountTypeLabel,
} from "../data/accounts";
import type {
  AccountActivityView,
  AccountView,
} from "../data/types";
import type { RootStackParamList, TabsParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function accountClassificationLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Asset";
    case "LIABILITY":
      return "Liability";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
    case "EQUITY":
      return "Equity";
  }
}

function accountBalanceKindLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Owned asset";
    case "LIABILITY":
      return "Amount owed";
    case "INCOME":
      return "Income category";
    case "EXPENSE":
      return "Expense category";
    case "EQUITY":
      return "Equity balance";
  }
}

function journalKindLabel(kind: AccountActivityView["kind"]): string {
  switch (kind) {
    case "OPENING_BALANCE":
      return "Opening balance";
    case "ADJUSTMENT":
      return "Reconciliation adjustment";
    case "REVERSAL":
      return "Reversal";
    case "CORRECTION":
      return "Corrected opening balance";
    case "CARD_REPAYMENT":
      return "Card repayment";
    case "CARD_PURCHASE":
      return "Card purchase";
    case "CARD_INTEREST":
      return "Card interest";
    case "CARD_FEE":
      return "Card fee";
    case "TRANSFER_FEE":
      return "Transfer fee";
    case "TRANSFER":
      return "Transfer";
    case "REFUND":
      return "Refund";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
  }
}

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
  const { repository, workspaceId, refreshToken } =
    useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const [selected, setSelected] = useState<string | null>(null);
  const [activityAccountId, setActivityAccountId] = useState<string | null>(null);
  const [activity, setActivity] = useState<readonly AccountActivityView[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");

  const load = useCallback(
    () => repository.accounts(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);

  const toggleActivity = async (account: AccountView): Promise<void> => {
    if (activityAccountId === account.id) {
      setActivityAccountId(null);
      return;
    }
    setActivityAccountId(account.id);
    setActivity([]);
    setActivityError("");
    setActivityLoading(true);
    try {
      const rows = await repository.accountActivity(account.id);
      setActivity(rows);
    } catch (cause) {
      setActivityError(
        cause instanceof Error
          ? cause.message
          : "Account history could not be loaded.",
      );
    } finally {
      setActivityLoading(false);
    }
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
              <AppText>{account.balanceLabel}</AppText>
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
            <LedgerRow
              onPress={() => setSelected(selected === account.id ? null : account.id)}
              accessibilityLabel={
                selected === account.id
                  ? "Hide activity summary"
                  : "View account summary"
              }
            >
              <AppText>
                {selected === account.id ? "Hide activity summary" : "View account summary"}
              </AppText>
            </LedgerRow>
            {selected === account.id ? (
              <View>
                <LedgerRow>
                  <AppText>
                  {accountBalanceKindLabel(account.classification)}
                  : {account.balanceLabel}
                  </AppText>
                  <AppText variant="caption">
                  Activity is derived from immutable journal postings for this
                  account.
                  </AppText>
                  <AppText variant="caption">
                  Historical corrections remain traceable; posted balances are
                  never directly editable.
                  </AppText>
                </LedgerRow>
                <LedgerRow
                  onPress={() => void toggleActivity(account)}
                  accessibilityLabel={
                    activityAccountId === account.id
                      ? "Hide account history"
                      : "View account history"
                  }
                >
                  <AppText>
                    {activityAccountId === account.id
                      ? "Hide account history"
                      : "View account history"}
                  </AppText>
                </LedgerRow>
                {activityAccountId === account.id ? (
                  <View style={{ gap: theme.spacing.sm }}>
                    {activityLoading ? (
                      <ActivityIndicator accessibilityLabel="Loading account history" />
                    ) : null}
                    {activityError ? (
                      <AppText accessibilityRole="alert" color={theme.colors.danger}>
                        {activityError}
                      </AppText>
                    ) : null}
                    {!activityLoading && !activityError && activity.length === 0 ? (
                      <AppText variant="caption">
                        No posted account activity yet.
                      </AppText>
                    ) : null}
                    {activity.map((item) => (
                      <LedgerRow key={item.entryId}>
                        <AppText>
                          {journalKindLabel(item.kind)} · {item.amountLabel}
                        </AppText>
                        <AppText variant="caption">
                          {item.financialDate}
                          {item.memo ? ` · ${item.memo}` : ""}
                        </AppText>
                        {item.relationLabel ? (
                          <AppText variant="caption">
                            {item.relationLabel}
                          </AppText>
                        ) : null}
                      </LedgerRow>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
            {isManageableAccount(account) ? (
              <View>
                <LedgerRow
                  onPress={() =>
                    navigation.navigate("Reconciliation", {
                      accountId: account.id,
                    })
                  }
                  accessibilityLabel={`Reconcile ${account.name}`}
                >
                  <AppText>Reconcile account</AppText>
                </LedgerRow>
                {account.type === "CREDIT_CARD" &&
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
              </View>
            ) : (
              <LedgerRow separator={false}>
                <AppText>{accountClassificationLabel(account.classification)}</AppText>
                <AppText variant="caption">
                  This account type is not directly editable or archivable here.
                </AppText>
              </LedgerRow>
            )}
          </LedgerGroup>
        ))}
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
