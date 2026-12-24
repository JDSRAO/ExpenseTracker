import { AppText, Button, EmptyState, LedgerGroup, LedgerRow, Row, Screen, useTheme } from "@expense/ui";
import { useCallback } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import type { RootStackParamList } from "../navigation/types";

export function BudgetsScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const budgets = useRepositoryData(load, refreshToken);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}>
        <WorkspaceHeader title="Budgets" />
        <AppText variant="caption">Amounts come from ledger-posted expense splits and refunds. Transfers and card repayments are excluded.</AppText>
        <Row>
          <Button
            label="Manage budgets"
            accessibilityLabel="Manage budgets"
            onPress={() => navigation.navigate("WorkspaceSettings")}
            variant="primary"
          />
        </Row>
        {budgets.loading ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {budgets.error ? <EmptyState title="Budgets unavailable" description={budgets.error} action={<Button label="Try again" onPress={budgets.retry} />} /> : null}
        {!budgets.loading && budgets.data?.length === 0 ? (
          <EmptyState
            title="No budgets yet"
            description="Create an overall or category budget for this workspace."
            action={
              <Button
                label="Manage budgets"
                accessibilityLabel="Manage budgets"
                onPress={() => navigation.navigate("WorkspaceSettings")}
              />
            }
          />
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
            <LedgerRow separator={false}>
              <AppText variant="caption">
                Rollover: {budget.rollover ? "enabled" : "disabled"}
              </AppText>
              <AppText variant="caption">
                Status: {StatusText(budget.state)}
              </AppText>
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

function StatusText(state: "on-track" | "warning" | "exceeded"): string {
  return state === "on-track" ? "On track" : state === "warning" ? "Warning" : "Exceeded";
}
