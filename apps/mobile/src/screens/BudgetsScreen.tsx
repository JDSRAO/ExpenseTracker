import {
  AnimatedProgressBar,
  AppText,
  Button,
  EmptyState,
  FloatingActionButton,
  HeroSurface,
  LedgerGroup,
  LedgerRow,
  MotionCrossFade,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { mobilePeriodHeading } from "../data/period";
import type { MobilePeriod } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import type { RootStackParamList } from "../navigation/types";

// Available to spend is the current-month remaining budget.
const AVAILABLE_TO_SPEND_PERIOD: MobilePeriod = { kind: "CURRENT_MONTH" };

export function BudgetsScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, workspace, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const load = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const budgets = useRepositoryData(load, refreshToken);
  const loadAvailable = useCallback(
    () => repository.dashboard(workspaceId, AVAILABLE_TO_SPEND_PERIOD),
    [repository, workspaceId],
  );
  const available = useRepositoryData(loadAvailable, refreshToken);
  const availablePeriod = mobilePeriodHeading(AVAILABLE_TO_SPEND_PERIOD);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: Math.max(112, tabBarHeight + 48) }}>
        <WorkspaceHeader title="Budgets" />
        <View style={{ marginBottom: theme.spacing.lg }}>
          {available.error ? (
            <EmptyState
              title={available.recovery?.title ?? "Available to spend unavailable"}
              description={`${available.recovery?.description ?? `Could not load available to spend. ${available.error}`} Retrying reloads this amount. No saved data is changed.`}
              action={
                available.recovery?.retryability === "non_retryable"
                  ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup</AppText>
                  : <Button label="Try again" onPress={available.retry} />
              }
            />
          ) : available.loading && !available.data ? (
            <View style={{ alignItems: "center", gap: theme.spacing.sm, paddingVertical: theme.spacing.md }}>
              <ActivityIndicator
                accessibilityLabel="Loading available to spend"
                color={theme.colors.primary}
              />
              <AppText variant="heading">Loading available to spend</AppText>
              <AppText variant="caption" color={theme.colors.muted}>
                Loading local ledger values for {availablePeriod.heading}.
              </AppText>
            </View>
          ) : available.data?.budgetEmpty ? (
            <EmptyState
              title="No available amount yet"
              description={`Create an overall or category budget for ${availablePeriod.heading} to see what is left to spend. No amount is shown until a budget exists.`}
            />
          ) : available.data ? (
            <MotionCrossFade
              stateKey={`${available.data.remainingBudgetLabel}|${availablePeriod.heading}`}
            >
              <HeroSurface
                delay={0}
                accessibilityLabel={`Available to spend ${available.data.remainingBudgetLabel}`}
              >
              <AppText variant="caption" color={theme.colors.muted}>
                Available to spend
              </AppText>
              <AppText role="hero" color={theme.colors.primary}>
                {available.data.remainingBudgetLabel}
              </AppText>
              <AppText variant="caption" color={theme.colors.muted}>
                {availablePeriod.heading} · Ledger-derived remaining budget
                {workspace?.currency ? ` · Reporting currency: ${workspace.currency}` : ""}
              </AppText>
              </HeroSurface>
            </MotionCrossFade>
          ) : null}
        </View>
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
              <AnimatedProgressBar
                testID={`budget-progress-${budget.id}`}
                ratio={Math.min(budget.utilization, 100) / 100}
                backgroundColor={theme.colors.surfaceStrong}
                fillColor={budget.state === "exceeded" ? theme.colors.danger : budget.state === "warning" ? theme.colors.warning : theme.colors.primary}
                height={10}
                borderRadius={5}
                accessibilityLabel={`${budget.utilization}% of budget used`}
              />
            </LedgerRow>
            <LedgerRow>
              <Row>
                <AppText>{budget.spentLabel} of {budget.limitLabel}</AppText>
                <AppText>{budget.remainingLabel} left</AppText>
              </Row>
            </LedgerRow>
            <LedgerRow separator={false}>
              <View style={{ gap: theme.spacing.sm }}>
                <AppText variant="caption">
                  Rollover: {budget.rollover ? "enabled" : "disabled"}
                </AppText>
                <AppText variant="caption">
                  Status: {StatusText(budget.state)}
                </AppText>
                <Button
                  label="Edit budget"
                  accessibilityLabel={`Edit ${budget.name}`}
                  variant="secondary"
                  onPress={() =>
                    navigation.navigate("BudgetEditor", { budgetId: budget.id })
                  }
                />
              </View>
            </LedgerRow>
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

function Status({ state }: { state: "on-track" | "warning" | "exceeded" }): React.JSX.Element {
  const { theme } = useTheme();
  const color = state === "exceeded" ? theme.colors.danger : state === "warning" ? theme.colors.warning : theme.colors.success;
  return <AppText variant="caption" color={color}>{state.replace("-", " ")}</AppText>;
}

function StatusText(state: "on-track" | "warning" | "exceeded"): string {
  return state === "on-track" ? "On track" : state === "warning" ? "Warning" : "Exceeded";
}
