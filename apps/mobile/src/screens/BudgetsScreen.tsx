import { AppText, Card, EmptyState, Row, Screen, useTheme } from "@expense/ui";
import { useCallback } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

export function BudgetsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error } = useRepositoryData(load, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Budgets" />
        <AppText variant="caption">
          Amounts come from the ledger-derived budget read model. Transfers and
          card repayments are excluded.
        </AppText>
        {loading ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {error ? (
          <EmptyState title="Budgets unavailable" description={error} />
        ) : null}
        {!loading && data?.length === 0 ? (
          <EmptyState
            title="No budgets yet"
            description="This workspace has no active budgets. Budget setup is provided when a ledger-backed repository is connected."
          />
        ) : null}
        {data?.map((budget) => (
          <Card key={budget.id}>
            <Row>
              <AppText variant="heading">{budget.name}</AppText>
              <Status state={budget.state} />
            </Row>
            <AppText variant="caption">{budget.period}</AppText>
            <View
              style={{
                height: 10,
                borderRadius: 5,
                backgroundColor: theme.colors.surfaceStrong,
                marginVertical: 12,
              }}
            >
              <View
                accessibilityLabel={`${budget.utilization}% of budget used`}
                style={{
                  height: 10,
                  width: `${Math.min(budget.utilization, 100)}%`,
                  borderRadius: 5,
                  backgroundColor:
                    budget.state === "exceeded"
                      ? theme.colors.danger
                      : budget.state === "warning"
                        ? theme.colors.warning
                        : theme.colors.primary,
                }}
              />
            </View>
            <Row>
              <AppText>
                {budget.spentLabel} of {budget.limitLabel}
              </AppText>
              <AppText>{budget.remainingLabel}</AppText>
            </Row>
          </Card>
        ))}
        <Card>
          <AppText variant="heading">Budget details</AppText>
          <AppText>
            Overall, category, monthly, weekly, yearly, rollover, and custom
            periods are represented in the domain roadmap. Advanced budget
            editing is intentionally omitted until the validated Phase 2 budget
            service is available.
          </AppText>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function Status({
  state,
}: {
  state: "on-track" | "warning" | "exceeded";
}): React.JSX.Element {
  const { theme } = useTheme();
  const color =
    state === "exceeded"
      ? theme.colors.danger
      : state === "warning"
        ? theme.colors.warning
        : theme.colors.success;
  return (
    <AppText variant="caption" color={color}>
      {state.replace("-", " ")}
    </AppText>
  );
}
