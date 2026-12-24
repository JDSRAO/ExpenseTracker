import { AppText, Button, Card, EmptyState, LedgerGroup, LedgerRow, Row, Screen, useTheme } from "@expense/ui";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import type { BudgetView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import type { RootStackParamList } from "../navigation/types";

export function BudgetsScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const budgets = useRepositoryData(load, refreshToken);
  const [formError, setFormError] = useState("");

  const confirmArchive = (budget: BudgetView): void => {
    Alert.alert(
      "Archive budget?",
      "Archiving hides this budget while preserving its history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            try {
              await repository.archiveBudget(budget.id);
              refresh();
            } catch (cause) {
              setFormError(cause instanceof Error ? cause.message : "Could not archive the budget.");
            }
          },
        },
      ],
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}>
        <WorkspaceHeader title="Budgets" />
        <AppText variant="caption">Amounts come from ledger-posted expense splits and refunds. Transfers and card repayments are excluded.</AppText>
        <Row>
          <Button
            label="Add budget"
            onPress={() => navigation.navigate("BudgetEditor", {})}
            variant="primary"
          />
        </Row>
        {budgets.loading ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {budgets.error ? <EmptyState title="Budgets unavailable" description={budgets.error} action={<Button label="Try again" onPress={budgets.retry} />} /> : null}
        {formError ? <Card><AppText color={theme.colors.danger}>{formError}</AppText></Card> : null}
        {!budgets.loading && budgets.data?.length === 0 ? (
          <EmptyState title="No budgets yet" description="Create an overall or category budget for this workspace." />
        ) : null}
        {budgets.data?.map((budget) => (
          <LedgerGroup
            key={budget.id}
            title={budget.name}
            description={`${budget.categoryName} · ${budget.period}`}
            action={<Status state={budget.state} />}
          >
            <LedgerRow>
              <View
                style={{
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: theme.colors.surfaceStrong,
                }}
              >
                <View
                  accessibilityLabel={`${budget.utilization}% of budget used`}
                  style={{
                    height: 10,
                    width: `${Math.min(budget.utilization, 100)}%`,
                    borderRadius: 5,
                    backgroundColor: budget.state === "exceeded" ? theme.colors.danger : budget.state === "warning" ? theme.colors.warning : theme.colors.primary,
                  }}
                />
              </View>
            </LedgerRow>
            <LedgerRow>
              <Row>
                <AppText>{budget.spentLabel} of {budget.limitLabel}</AppText>
                <AppText>{budget.remainingLabel} left</AppText>
              </Row>
            </LedgerRow>
            <LedgerRow
              onPress={() =>
                navigation.navigate("BudgetEditor", { budgetId: budget.id })
              }
              accessibilityLabel={`Edit ${budget.name}`}
            >
              <AppText>Edit</AppText>
            </LedgerRow>
            <LedgerRow
              onPress={() => confirmArchive(budget)}
              accessibilityLabel={`Archive ${budget.name}`}
              separator={false}
            >
              <AppText color={theme.colors.danger}>Archive</AppText>
            </LedgerRow>
          </LedgerGroup>
        ))}
      </ScrollView>
    </Screen>
  );
}

function Status({ state }: { state: "on-track" | "warning" | "exceeded" }): React.JSX.Element {
  const { theme } = useTheme();
  const color = state === "exceeded" ? theme.colors.danger : state === "warning" ? theme.colors.warning : theme.colors.success;
  return <AppText variant="caption" color={color}>{state.replace("-", " ")}</AppText>;
}
