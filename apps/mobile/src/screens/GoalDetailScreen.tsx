import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { DateFormat } from "@expense/domain";
import { useCallback, useLayoutEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { displayCalendarDate } from "../data/displayFormat";
import type { DebtGoalView, SavingsGoalView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "GoalDetail">;

export function GoalDetailScreen({ route, navigation }: Props): React.JSX.Element {
  const { kind, goalId } = route.params;
  const { repository, workspace, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const [archiving, setArchiving] = useState(false);

  const load = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const goals = useRepositoryData(load, refreshToken);
  const goal: SavingsGoalView | DebtGoalView | undefined =
    kind === "savings"
      ? goals.data?.savingsGoals.find((item) => item.id === goalId)
      : goals.data?.debtGoals.find((item) => item.id === goalId);

  useLayoutEffect(() => {
    navigation.setOptions({ title: goal?.name ?? "Goal details" });
  }, [goal?.name, navigation]);

  const confirmArchive = (): void => {
    if (!goal) return;
    Alert.alert(
      `Archive ${kind} goal?`,
      kind === "savings"
        ? "Archiving releases the earmark and preserves funding and transaction history. It does not move money or change posted journals."
        : "Archiving preserves debt goal history and does not change posted journals.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive goal",
          style: "destructive",
          onPress: async () => {
            setArchiving(true);
            try {
              if (kind === "savings") {
                await repository.archiveSavingsGoal(goal.id);
              } else {
                await repository.archiveDebtGoal(goal.id);
              }
              refresh();
            } catch (cause) {
              Alert.alert(
                "Goal not archived",
                cause instanceof Error ? cause.message : "Could not archive the goal.",
              );
            } finally {
              setArchiving(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}>
        {goals.loading && !goals.data ? (
          <ActivityIndicator
            accessibilityLabel="Loading goal details"
            accessibilityHint="The goal and ledger context are being loaded."
            style={{ margin: 24 }}
          />
        ) : null}

        {goals.error ? (
          <EmptyState
            title={goals.recovery?.title ?? "Goal unavailable"}
            description={`${goals.error} Try again to reload this goal. No saved data is changed.`}
            action={
              goals.recovery?.retryability === "retryable" || goals.recovery === null
                ? <Button label="Try again" onPress={goals.retry} />
                : undefined
            }
          />
        ) : null}

        {!goals.loading && goals.data && !goal ? (
          <EmptyState
            title="Goal not found"
            description="This goal may have been archived or removed. Return to the Goals tab and try again."
            action={<Button label="Back to Goals" onPress={() => navigation.navigate("Tabs", { screen: "Goals" })} />}
          />
        ) : null}

        {goal && kind === "savings" ? (
          <SavingsDetail
            goal={goal as SavingsGoalView}
            dateFormat={workspace.dateFormat}
            archiving={archiving}
            onAdd={() => navigation.navigate("GoalFunding", { goalId: goal.id })}
            onEdit={() => navigation.navigate("GoalEditor", { kind: "savings", goalId: goal.id })}
            onArchive={confirmArchive}
          />
        ) : null}

        {goal && kind === "debt" ? (
          <DebtDetail
            goal={goal as DebtGoalView}
            dateFormat={workspace.dateFormat}
            archiving={archiving}
            onEdit={() => navigation.navigate("GoalEditor", { kind: "debt", goalId: goal.id })}
            onArchive={confirmArchive}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function SavingsDetail({
  goal,
  dateFormat,
  archiving,
  onAdd,
  onEdit,
  onArchive,
}: {
  goal: SavingsGoalView;
  dateFormat: DateFormat;
  archiving: boolean;
  onAdd: () => void;
  onEdit: () => void;
  onArchive: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View>
      <Card accessibilityLabel={`${goal.name}. Savings goal detail`}>
        <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
        <AppText variant="caption" color={theme.colors.muted}>Account: {goal.accountName}</AppText>
        <AppText variant="caption" color={theme.colors.muted}>Savings earmark allocation: {goal.allocationLabel}</AppText>
        <Row style={{ marginTop: theme.spacing.sm }}>
          <AppText variant="caption">Target</AppText>
          <AppText>{goal.targetAmountLabel}</AppText>
        </Row>
        {goal.targetRemainingLabel ? (
          <Row>
            <AppText variant="caption">Target remaining</AppText>
            <AppText>{goal.targetRemainingLabel}</AppText>
          </Row>
        ) : null}
        {goal.targetProgressLabel ? (
          <View
            accessibilityLabel={`Target progress: ${goal.targetProgressLabel}`}
            style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}
          >
            <AppText>{goal.targetProgressLabel}</AppText>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={`Savings target progress: ${goal.allocationLabel} of ${goal.targetAmountLabel}, ${goal.targetProgressPercent ?? 0} percent`}
              style={{ height: 10, borderRadius: 5, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.xs }}
            >
              <View style={{ height: 10, borderRadius: 5, width: `${goal.targetProgressPercent ?? 0}%`, backgroundColor: goal.derivedState === "SHORTFALL" ? theme.colors.danger : theme.colors.primary }} />
            </View>
            <AppText variant="caption">Progress exact: {goal.allocationLabel} of {goal.targetAmountLabel}</AppText>
          </View>
        ) : null}
        {goal.derivedState === "TARGET_REACHED" ? (
          <AppText color={theme.colors.success}>Target reached</AppText>
        ) : null}
        {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      </Card>

      <Card accessibilityLabel="Savings allocation and ledger context">
        <AppText variant="heading">Ledger and allocations</AppText>
        <Row><AppText variant="caption">Ledger asset balance</AppText><AppText>{goal.ledgerBalanceLabel}</AppText></Row>
        <Row><AppText variant="caption">All active allocations</AppText><AppText>{goal.allocatedTotalLabel}</AppText></Row>
        <Row><AppText variant="caption">Available to allocate</AppText><AppText>{goal.availableForIncreaseLabel}</AppText></Row>
        {goal.shortfallLabel ? (
          <AppText color={theme.colors.danger}>Allocation shortfall: {goal.shortfallLabel}. Allocations are preserved.</AppText>
        ) : null}
      </Card>

      {goal.accountArchived ? (
        <Card accessibilityLabel="Archived savings account">
          <AppText color={theme.colors.danger}>Archived account</AppText>
          <AppText variant="caption">Funding is unavailable while the account is archived. Restore the account before adding funds.</AppText>
        </Card>
      ) : null}

      <Card accessibilityLabel="Savings funding history">
        <AppText variant="heading">Funding history</AppText>
        {goal.fundingHistory && goal.fundingHistory.length > 0 ? goal.fundingHistory.map((item) => (
          <Card key={item.id} accessibilityLabel={`${item.financialDate}, ${item.sourceKind}, ${item.amountLabel}, ${item.stateLabel}`}>
            <AppText>{item.financialDate} — {item.sourceKind}: {item.amountLabel}</AppText>
            {item.accountLabel ? <AppText variant="caption">Account: {item.accountLabel}</AppText> : null}
            {item.transactionId ? <AppText variant="caption">Transaction: {item.transactionId}</AppText> : null}
            <AppText variant="caption">State: {item.stateLabel}</AppText>
          </Card>
        )) : (
          <AppText variant="caption">No funding history. Add to goal to create the first event.</AppText>
        )}
      </Card>

      <Card accessibilityLabel="Monthly savings funding">
        <AppText variant="heading">Monthly funding</AppText>
        {goal.monthlyFunding && goal.monthlyFunding.length > 0 ? goal.monthlyFunding.map((month) => (
          <Card key={month.month} accessibilityLabel={`${month.month}. Income ${month.incomeLabel}. Transfer ${month.transferLabel}. Existing-funds earmark ${month.existingFundsLabel}.`}>
            <AppText>{month.month}</AppText>
            {([
              { label: "Income", valueLabel: month.incomeLabel, percent: month.incomePercent, color: theme.colors.primary },
              { label: "Transfer", valueLabel: month.transferLabel, percent: month.transferPercent, color: theme.colors.success },
              { label: "Existing-funds earmark", valueLabel: month.existingFundsLabel, percent: month.existingFundsPercent, color: theme.colors.warning },
            ] as const).map((source) => (
              <View key={source.label} style={{ marginTop: theme.spacing.xs }}>
                <AppText variant="caption">{source.label}: {source.valueLabel}</AppText>
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel={`${month.month} ${source.label} funding: ${source.valueLabel}, ${source.percent} percent`}
                  style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.surfaceStrong, marginTop: 4 }}
                >
                  <View style={{ height: 8, borderRadius: 4, width: `${source.percent}%`, backgroundColor: source.color }} />
                </View>
              </View>
            ))}
          </Card>
        )) : (
          <AppText variant="caption">No monthly funding data for this goal.</AppText>
        )}
      </Card>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
        {!goal.accountArchived ? <Button label="Add Funds" onPress={onAdd} /> : null}
        <Button label="Edit" onPress={onEdit} variant="secondary" />
        <Button label={archiving ? "Archiving..." : "Archive"} onPress={onArchive} variant="secondary" disabled={archiving} busy={archiving} />
      </View>
    </View>
  );
}

function DebtDetail({
  goal,
  dateFormat,
  archiving,
  onEdit,
  onArchive,
}: {
  goal: DebtGoalView;
  dateFormat: DateFormat;
  archiving: boolean;
  onEdit: () => void;
  onArchive: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View>
      <Card accessibilityLabel={`${goal.name}. Debt goal detail`}>
        <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
        <AppText variant="caption" color={theme.colors.muted}>Account: {goal.accountName}</AppText>
        <Row style={{ marginTop: theme.spacing.sm }}><AppText variant="caption">Captured starting liability</AppText><AppText>{goal.startingBalanceLabel}</AppText></Row>
        <Row><AppText variant="caption">Target liability balance</AppText><AppText>{goal.targetBalanceLabel}</AppText></Row>
        <Row><AppText variant="caption">Current ledger liability</AppText><AppText>{goal.currentBalanceLabel}</AppText></Row>
        <View accessibilityLabel={`Debt target progress: ${goal.targetProgressLabel}. Starting ${goal.startingBalanceLabel}. Current ${goal.currentBalanceLabel}. Target ${goal.targetBalanceLabel}.`} style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}>
          <AppText>{goal.targetProgressLabel}</AppText>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Debt target progress: ${goal.remainingLabel} remaining of target ${goal.targetBalanceLabel}, ${goal.targetProgressPercent} percent`}
            style={{ height: 10, borderRadius: 5, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.xs }}
          >
            <View style={{ height: 10, borderRadius: 5, width: `${goal.targetProgressPercent}%`, backgroundColor: goal.targetReached ? theme.colors.success : goal.debtRegressed ? theme.colors.danger : theme.colors.primary }} />
          </View>
          <AppText variant="caption">Starting: {goal.startingBalanceLabel}</AppText>
          <AppText variant="caption">Current: {goal.currentBalanceLabel}</AppText>
          <AppText variant="caption">Target: {goal.targetBalanceLabel}</AppText>
        </View>
        {goal.targetReached ? <AppText color={theme.colors.success}>Target reached</AppText> : <AppText>Remaining: {goal.remainingLabel}</AppText>}
        {goal.balanceState === "CREDIT" ? <AppText color={theme.colors.success}>The account is in credit.</AppText> : null}
        {goal.balanceState === "ZERO" ? <AppText color={theme.colors.success}>The liability balance is zero.</AppText> : null}
        {goal.debtRegressed ? <AppText color={theme.colors.danger}>Debt regressed by {goal.netLiabilityChangeLabel} since the goal baseline.</AppText> : null}
        {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      </Card>

      {goal.accountArchived ? (
        <Card accessibilityLabel="Archived debt account">
          <AppText color={theme.colors.danger}>Archived account</AppText>
          <AppText variant="caption">Debt progress history remains available, but the account is archived.</AppText>
        </Card>
      ) : null}

      {goal.debtTrendState === "AVAILABLE" && goal.debtTrend && goal.debtTrend.length > 0 ? (
        <Card accessibilityLabel="Debt ledger-balance trend">
          <AppText>Debt ledger-balance trend</AppText>
          {goal.debtTrend.map((point) => (
            <View key={point.label} style={{ marginTop: theme.spacing.sm }}>
              <AppText variant="caption">{point.label}: {point.balanceLabel}</AppText>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={`${point.label} debt balance: ${point.balanceLabel}, ${point.balancePercent} percent`}
                style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.surfaceStrong, marginTop: 4 }}
              >
                <View style={{ height: 8, borderRadius: 4, width: `${point.balancePercent}%`, backgroundColor: point.label === "Target" ? theme.colors.success : theme.colors.primary }} />
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <Card accessibilityLabel="Insufficient ledger history for debt trend">
          <AppText>Insufficient ledger history</AppText>
          <AppText variant="caption">Starting: {goal.startingBalanceLabel}</AppText>
          <AppText variant="caption">Current: {goal.currentBalanceLabel}</AppText>
          <AppText variant="caption">Target: {goal.targetBalanceLabel}</AppText>
        </Card>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
        <Button label="Edit" onPress={onEdit} variant="secondary" />
        <Button label={archiving ? "Archiving..." : "Archive"} onPress={onArchive} variant="secondary" disabled={archiving} busy={archiving} />
      </View>
    </View>
  );
}
