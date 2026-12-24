import { AppText, Button, Field, LedgerGroup, LedgerRow, Screen, useTheme } from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import type { AccountView, BudgetView } from "../data/types";
import { validateOpeningBalance } from "../data/accounts";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

export function WorkspaceSettingsScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspace, workspaceId, refreshToken, refresh } = useFinance();
  const [accounts, setAccounts] = useState<readonly AccountView[]>([]);
  const [budgets, setBudgets] = useState<readonly BudgetView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openingAccountId, setOpeningAccountId] = useState<string | null>(null);
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingDate, setOpeningDate] = useState("");
  const [openingError, setOpeningError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void Promise.all([
      repository.accounts(workspaceId),
      repository.budgets(workspaceId),
    ])
      .then(([accountResult, budgetResult]) => {
        if (active) {
          setAccounts(accountResult);
          setBudgets(budgetResult);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load accounts for reconciliation.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken, repository, workspaceId]);

  const openReconciliation = (): void => {
    if (accounts.length === 1) {
      navigation.navigate("Reconciliation", { accountId: accounts[0]!.id });
    } else {
      navigation.navigate("Tabs", { screen: "Accounts" });
    }
  };

  const confirmArchiveAccount = (account: AccountView): void => {
    Alert.alert(
      `Archive ${account.name}?`,
      "The account will be hidden from new activity. Existing posted transactions and ledger history will remain unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive account",
          style: "destructive",
          onPress: () => {
            void repository.archiveAccount(account.id).then(() => refresh()).catch((cause) => {
              setError(cause instanceof Error ? cause.message : "The account could not be archived.");
            });
          },
        },
      ],
    );
  };

  const openOpeningBalance = (account: AccountView): void => {
    setOpeningAccountId((current) => current === account.id ? null : account.id);
    setOpeningAmount("");
    const now = new Date();
    setOpeningDate(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    );
    setOpeningError("");
  };

  const saveOpeningBalance = (account: AccountView): void => {
    const result = validateOpeningBalance(openingAmount, openingDate, account.currency);
    if (!result.valid) {
      setOpeningError(result.error);
      return;
    }
    Alert.alert(
      "Post opening balance?",
      "This records the balance against opening equity, not income or expense. If an opening balance already exists, the app will add a reversal and replacement; posted entries are never edited.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Post balance",
          onPress: () => {
            void repository.setOpeningBalance({
              accountId: account.id,
              amountMinor: result.value.amountMinor,
              financialDate: result.value.financialDate,
            }).then(() => {
              setOpeningAccountId(null);
              refresh();
            }).catch((cause) => {
              setOpeningError(
                cause instanceof Error
                  ? `${cause.message} You can review the amount and retry.`
                  : "The opening balance could not be saved. Review the amount and retry.",
              );
            });
          },
        },
      ],
    );
  };

  const confirmArchiveBudget = (budget: BudgetView): void => {
    Alert.alert(
      `Archive ${budget.name}?`,
      "Archiving hides this budget while preserving its history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => {
            void repository.archiveBudget(budget.id).then(() => refresh()).catch((cause) => {
              setError(cause instanceof Error ? cause.message : "The budget could not be archived.");
            });
          },
        },
      ],
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          gap: theme.spacing.md,
        }}
      >
        <WorkspaceHeader title="Workspace settings" />
        <AppText variant="caption">
          Configuration for {workspace.name}. App preferences remain in App settings.
        </AppText>

        <LedgerGroup title="Workspace">
          <AppText variant="heading" accessibilityRole="header">
            Active workspace
          </AppText>
          <AppText>{workspace.name}</AppText>
          <AppText variant="caption">{workspace.currency}</AppText>
        </LedgerGroup>

        <LedgerGroup title="Finance setup">
          <Button
            label="Accounts"
            accessibilityLabel="Accounts"
            variant="secondary"
            onPress={() => navigation.navigate("Tabs", { screen: "Accounts" })}
          />
          <Button
            label="Add account"
            accessibilityLabel="Add account"
            onPress={() => navigation.navigate("AccountEditor", {})}
          />
          {accounts.map((account) => (
            <LedgerRow key={account.id}>
              <AppText>{account.name}</AppText>
              <AppText variant="caption">{account.balanceLabel}</AppText>
              <Button
                label={`Edit ${account.name}`}
                accessibilityLabel={`Edit ${account.name}`}
                variant="secondary"
                onPress={() =>
                  navigation.navigate("AccountEditor", { accountId: account.id })
                }
              />
              {account.classification === "ASSET" ||
              account.classification === "LIABILITY" ? (
                <>
                  <Button
                    label="Set or correct opening balance"
                    accessibilityLabel={`Set or correct opening balance for ${account.name}`}
                    variant="secondary"
                    onPress={() => openOpeningBalance(account)}
                  />
                  {openingAccountId === account.id ? (
                    <LedgerRow>
                      <Field
                        label={`Opening balance amount in ${account.currency}`}
                        value={openingAmount}
                        onChangeText={setOpeningAmount}
                        placeholder="125.00 or -125.00"
                        autoCorrect={false}
                      />
                      <Field
                        label="Opening balance date"
                        value={openingDate}
                        onChangeText={setOpeningDate}
                        placeholder="YYYY-MM-DD"
                        autoCorrect={false}
                      />
                      {openingError ? (
                        <AppText accessibilityRole="alert" color={theme.colors.danger}>
                          {openingError}
                        </AppText>
                      ) : null}
                      <Button
                        label="Post opening balance"
                        onPress={() => saveOpeningBalance(account)}
                      />
                    </LedgerRow>
                  ) : null}
                  <Button
                    label={`Archive ${account.name}`}
                    accessibilityLabel={`Archive ${account.name}`}
                    variant="danger"
                    onPress={() => confirmArchiveAccount(account)}
                  />
                </>
              ) : null}
            </LedgerRow>
          ))}
          <Button
            label="Budgets"
            accessibilityLabel="Budgets"
            variant="secondary"
            onPress={() => navigation.navigate("Tabs", { screen: "Budgets" })}
          />
          <Button
            label="Add budget"
            accessibilityLabel="Add budget"
            onPress={() => navigation.navigate("BudgetEditor", {})}
          />
          {budgets.map((budget) => (
            <LedgerRow key={budget.id}>
              <AppText>{budget.name}</AppText>
              <AppText variant="caption">
                {budget.spentLabel} of {budget.limitLabel} · {budget.remainingLabel} left
              </AppText>
              <Button
                label={`Edit ${budget.name}`}
                accessibilityLabel={`Edit ${budget.name}`}
                variant="secondary"
                onPress={() =>
                  navigation.navigate("BudgetEditor", { budgetId: budget.id })
                }
              />
              <Button
                label={`Archive ${budget.name}`}
                accessibilityLabel={`Archive ${budget.name}`}
                variant="danger"
                onPress={() => confirmArchiveBudget(budget)}
              />
            </LedgerRow>
          ))}
          <Button
            label="Categories"
            accessibilityLabel="Categories"
            variant="secondary"
            onPress={() => navigation.navigate("Categories")}
          />
          <Button
            label="Payment modes"
            accessibilityLabel="Payment modes"
            variant="secondary"
            onPress={() => navigation.navigate("PaymentModes")}
          />
          <Button
            label="Recurring transactions"
            accessibilityLabel="Recurring transactions"
            variant="secondary"
            onPress={() => navigation.navigate("RecurringTransactions")}
          />
          {loading ? <ActivityIndicator /> : null}
          {error ? (
            <AppText accessibilityRole="alert" color={theme.colors.danger}>
              {error}
            </AppText>
          ) : null}
          <Button
            label="Reconciliation"
            accessibilityLabel="Reconciliation"
            variant="secondary"
            disabled={loading}
            onPress={openReconciliation}
          />
          <Button
            label="Goals"
            accessibilityLabel="Goals"
            variant="secondary"
            onPress={() => navigation.navigate("Goals")}
          />
        </LedgerGroup>

        <LedgerGroup title="App scope">
          <Button
            label="App settings"
            accessibilityLabel="App settings"
            variant="secondary"
            onPress={() => navigation.navigate("Settings")}
          />
        </LedgerGroup>
      </ScrollView>
    </Screen>
  );
}
