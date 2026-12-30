import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { displayCalendarDate } from "../data/displayFormat";
import type { DateFormat } from "@expense/domain";
import type {
  DebtGoalView,
  SavingsGoalView,
} from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import type { RootStackParamList } from "../navigation/types";

type GoalKind = "savings" | "debt";

export function GoalsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh, workspace } = useFinance();
  const { theme } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const load = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  const [kind, setKind] = useState<GoalKind>("savings");
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const confirmArchive = (goalKind: GoalKind, goal: SavingsGoalView | DebtGoalView): void => {
    Alert.alert(
      `Archive ${goalKind} goal?`,
      goalKind === "savings"
        ? "Archiving releases the earmark and preserves funding and transaction history. It does not move money or change posted journals."
        : "Archiving preserves debt goal history and does not change posted journals.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive goal",
          style: "destructive",
          onPress: async () => {
            setArchivingId(goal.id);
            try {
              if (goalKind === "savings") await repository.archiveSavingsGoal(goal.id);
              else await repository.archiveDebtGoal(goal.id);
              refresh();
            } catch (cause) {
              Alert.alert(
                "Goal not archived",
                cause instanceof Error ? cause.message : "Could not archive the goal.",
              );
            } finally {
              setArchivingId(null);
            }
          },
        },
      ],
    );
  };


  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}>
        <WorkspaceHeader />
        {loading && !data ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {error ? (
          <EmptyState
            title="Goals unavailable"
            description={error}
            action={<Button label="Try again" onPress={retry} />}
          />
        ) : null}
        {data ? (
          <>
            <Row>
              <Button
                label="Savings"
                onPress={() => setKind("savings")}
                variant={kind === "savings" ? "primary" : "secondary"}
              />
              <Button
                label="Debt"
                onPress={() => setKind("debt")}
                variant={kind === "debt" ? "primary" : "secondary"}
              />
            </Row>
            {kind === "savings" ? (
              <>
                {(data.assetAccounts.length) === 0 ? (
                  <EmptyState
                    title="No available asset account"
                    description="Create or restore an active asset account before creating a savings goal."
                    action={<Button label="Refresh" onPress={retry} />}
                  />
                ) : (
                  <Button
                    label="+ New savings goal"
                    onPress={() => navigation.navigate("GoalEditor", { kind: "savings" })}
                    accessibilityLabel="Create savings goal"
                  />
                )}
                {data.savingsGoals.filter((goal) => !goal.archived).length === 0 ? (
                  <EmptyState
                    title="No active savings goals"
                    description="Savings allocations are earmarks, not account balances or transfers."
                  />
                ) : null}
                {data.savingsGoals.filter((goal) => !goal.archived).length > 0 ? (
                  <Card accessibilityLabel="Shared account allocation capacity">
                    <AppText variant="heading">Shared-account allocation capacity</AppText>
                    {data.assetAccounts.map((account) => {
                      const goals = data.savingsGoals.filter((goal) => !goal.archived && goal.accountId === account.id);
                      if (goals.length === 0) return null;
                      return (
                        <Card key={account.id} accessibilityLabel={`${account.name} stacked allocation capacity`}>
                          <AppText>{account.name}</AppText>
                          <View
                            accessibilityLabel={`${account.name} stacked allocation bar`}
                            style={{
                              height: 12,
                              borderRadius: 6,
                              overflow: "hidden",
                              flexDirection: "row",
                              backgroundColor: theme.colors.surfaceStrong,
                              marginTop: theme.spacing.sm,
                              marginBottom: theme.spacing.sm,
                            }}
                          >
                            <View
                              accessibilityLabel={`Active allocations ${account.savingsAllocatedLabel}`}
                              style={{
                                height: 12,
                                width: `${account.savingsStackAllocatedPercent ?? 0}%`,
                                backgroundColor: theme.colors.primary,
                              }}
                            />
                            <View
                              accessibilityLabel={`Unallocated capacity ${account.savingsAvailableForIncreaseLabel}`}
                              style={{
                                height: 12,
                                width: `${account.savingsStackUnallocatedPercent ?? 0}%`,
                                backgroundColor: theme.colors.success,
                              }}
                            />
                            {(account.savingsStackShortfallPercent ?? 0) > 0 ? (
                              <View
                                accessibilityLabel={`Allocation shortfall ${account.savingsShortfallMinor ?? 0}`}
                                style={{
                                  height: 12,
                                  width: `${account.savingsStackShortfallPercent ?? 0}%`,
                                  backgroundColor: theme.colors.danger,
                                }}
                              />
                            ) : null}
                          </View>
                          {goals.map((goal) => (
                            <AppText key={goal.id}>
                              {goal.name}: {goal.allocationLabel}
                            </AppText>
                          ))}
                          <AppText>Unallocated balance: {account.savingsAvailableForIncreaseLabel ?? "₹0"}</AppText>
                          {goals.map((goal) => goal.shortfallLabel ? (
                            <AppText key={`shortfall-${goal.id}`} color={theme.colors.danger}>
                              {goal.name} shortfall: {goal.shortfallLabel}
                            </AppText>
                          ) : null)}
                        </Card>
                      );
                    })}
                  </Card>
                ) : null}
                {data.savingsGoals.filter((goal) => !goal.archived).map((goal) => (
                  <SavingsGoalCard
                    key={goal.id}
                    goal={goal}
                    dateFormat={workspace.dateFormat}
                    archiving={archivingId === goal.id}
                    onEdit={() => navigation.navigate("GoalEditor", { kind: "savings", goalId: goal.id })}
                    onAdd={() => navigation.navigate("GoalFunding", { goalId: goal.id })}
                    onArchive={() => confirmArchive("savings", goal)}
                  />
                ))}
              </>
            ) : (
              <>
                {(data.liabilityAccounts.length) === 0 ? (
                  <EmptyState
                    title="No available liability account"
                    description="Create or restore an active liability account with a positive balance before creating a debt goal."
                    action={<Button label="Refresh" onPress={retry} />}
                  />
                ) : (
                  <Button
                    label="+ New debt goal"
                    onPress={() => navigation.navigate("GoalEditor", { kind: "debt" })}
                    accessibilityLabel="Create debt goal"
                  />
                )}
                {data.debtGoals.filter((goal) => !goal.archived).length === 0 ? (
                  <EmptyState
                    title="No active debt goals"
                    description="Debt progress is derived from immutable ledger postings."
                  />
                ) : null}
                {data.debtGoals.filter((goal) => !goal.archived).map((goal) => (
                  <DebtGoalCard
                    key={goal.id}
                    goal={goal}
                    dateFormat={workspace.dateFormat}
                    archiving={archivingId === goal.id}
                    onEdit={() => navigation.navigate("GoalEditor", { kind: "debt", goalId: goal.id })}
                    onArchive={() => confirmArchive("debt", goal)}
                  />
                ))}
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function SavingsGoalCard({
  goal,
  dateFormat,
  archiving,
  onEdit,
  onAdd,
  onArchive,
}: {
  goal: SavingsGoalView;
  dateFormat: DateFormat;
  archiving: boolean;
  onEdit: () => void;
  onAdd: () => void;
  onArchive: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Card
      accessibilityLabel={`${goal.name}. Savings earmark, not ledger balance. Account: ${goal.accountName}.`}
    >
      <Row>
        <AppText variant="heading">{goal.name}</AppText>
        {goal.accountArchived ? (
          <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
        ) : null}
      </Row>
      <AppText variant="caption" color={theme.colors.muted}>
        Savings earmark allocation: {goal.allocationLabel}
      </AppText>
      <AppText>Target: {goal.targetAmountLabel}</AppText>
      {goal.targetRemainingLabel ? (
        <AppText variant="caption">Target remaining: {goal.targetRemainingLabel}</AppText>
      ) : null}
      {goal.targetProgressLabel ? (
        <View
          accessibilityLabel={`Target progress: ${goal.targetProgressLabel}`}
          style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}
        >
          <AppText>{goal.targetProgressLabel}</AppText>
          <View
            accessibilityLabel={`Savings target progress bar: ${goal.targetProgressPercent ?? 0}%`}
            style={{
              height: 10,
              borderRadius: 5,
              backgroundColor: theme.colors.surfaceStrong,
              marginTop: theme.spacing.xs,
            }}
          >
            <View
              style={{
                height: 10,
                borderRadius: 5,
                width: `${goal.targetProgressPercent ?? 0}%`,
                backgroundColor: goal.derivedState === "SHORTFALL" ? theme.colors.danger : theme.colors.primary,
              }}
            />
          </View>
          <AppText variant="caption">Progress exact: {goal.allocationLabel} of {goal.targetAmountLabel}</AppText>
          {goal.derivedState ? <AppText variant="caption">State: {goal.derivedState}</AppText> : null}
        </View>
      ) : null}
      {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      <Row style={{ marginTop: theme.spacing.sm }}>
        <AppText variant="caption">Ledger asset balance</AppText>
        <AppText>{goal.ledgerBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">All active allocations</AppText>
        <AppText>{goal.allocatedTotalLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Available to allocate</AppText>
        <AppText>{goal.availableForIncreaseLabel}</AppText>
      </Row>
      {goal.shortfallLabel ? (
        <AppText color={theme.colors.danger}>
          Allocation shortfall: {goal.shortfallLabel}. Allocations are preserved.
        </AppText>
      ) : null}
      {goal.accountArchived ? (
        <AppText color={theme.colors.danger}>Funding unavailable: account is archived.</AppText>
      ) : null}
      <AppText variant="heading">Funding history</AppText>
      {goal.fundingHistory && goal.fundingHistory.length > 0 ? (
        goal.fundingHistory.map((item) => (
          <Card key={item.id} accessibilityLabel={`${item.financialDate}, ${item.sourceKind}, ${item.amountLabel}, ${item.stateLabel}`}>
            <AppText>{item.financialDate} — {item.sourceKind}: {item.amountLabel}</AppText>
            {item.accountLabel ? <AppText variant="caption">Account: {item.accountLabel}</AppText> : null}
            {item.transactionId ? <AppText variant="caption">Transaction: {item.transactionId}</AppText> : null}
            <AppText variant="caption">State: {item.stateLabel}</AppText>
          </Card>
        ))
      ) : (
        <AppText variant="caption">No funding history. Add to goal to create the first event.</AppText>
      )}
      <AppText variant="heading">Monthly funding</AppText>
      {goal.monthlyFunding && goal.monthlyFunding.length > 0 ? (
        goal.monthlyFunding.map((month) => (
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
                  accessibilityLabel={`${month.month} ${source.label} funding bar: ${source.valueLabel}`}
                  style={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: theme.colors.surfaceStrong,
                    marginTop: 4,
                  }}
                >
                  <View style={{ height: 8, borderRadius: 4, width: `${source.percent}%`, backgroundColor: source.color }} />
                </View>
              </View>
            ))}
          </Card>
        ))
      ) : (
        <AppText variant="caption">No monthly funding data for this goal.</AppText>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
        {!goal.accountArchived ? (
          <Button label="Add to goal" onPress={onAdd} />
        ) : null}
        <Button label="Edit" onPress={onEdit} variant="secondary" />
        <Button
          label={archiving ? "Archiving..." : "Archive"}
          onPress={onArchive}
          variant="secondary"
          disabled={archiving}
          busy={archiving}
        />
      </View>
    </Card>
  );
}

function DebtGoalCard({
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
    <Card accessibilityLabel={`${goal.name}. Debt goal ledger liability balance: ${goal.currentBalanceLabel}.`}>
      <Row>
        <AppText variant="heading">{goal.name}</AppText>
        {goal.accountArchived ? (
          <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
        ) : null}
      </Row>
      <AppText variant="caption" color={theme.colors.muted}>Account: {goal.accountName}</AppText>
      <Row style={{ marginTop: theme.spacing.sm }}>
        <AppText variant="caption">Captured starting liability</AppText>
        <AppText>{goal.startingBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Target liability balance</AppText>
        <AppText>{goal.targetBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Current ledger liability</AppText>
        <AppText>{goal.currentBalanceLabel}</AppText>
      </Row>
      <View
        accessibilityLabel={`Debt target progress: ${goal.targetProgressLabel}. Starting ${goal.startingBalanceLabel}. Current ${goal.currentBalanceLabel}. Target ${goal.targetBalanceLabel}.`}
        style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}
      >
        <AppText>{goal.targetProgressLabel}</AppText>
        <View
          accessibilityLabel={`Debt target progress bar: ${goal.targetProgressPercent}%`}
          style={{
            height: 10,
            borderRadius: 5,
            backgroundColor: theme.colors.surfaceStrong,
            marginTop: theme.spacing.xs,
          }}
        >
          <View
            style={{
              height: 10,
              borderRadius: 5,
              width: `${goal.targetProgressPercent}%`,
              backgroundColor: goal.targetReached ? theme.colors.success : goal.netLiabilityChangeMinor > 0 ? theme.colors.danger : theme.colors.primary,
            }}
          />
        </View>
        <AppText variant="caption">Starting: {goal.startingBalanceLabel}</AppText>
        <AppText variant="caption">Current: {goal.currentBalanceLabel}</AppText>
        <AppText variant="caption">Target: {goal.targetBalanceLabel}</AppText>
      </View>
      {goal.debtTrendState === "AVAILABLE" && goal.debtTrend && goal.debtTrend.length > 0 ? (
        <Card accessibilityLabel="Debt ledger-balance trend">
          <AppText>Debt ledger-balance trend</AppText>
          {goal.debtTrend.map((point) => (
            <View key={point.label} style={{ marginTop: theme.spacing.sm }}>
              <AppText variant="caption">{point.label}: {point.balanceLabel}</AppText>
              <View
                accessibilityLabel={`${point.label} debt balance bar: ${point.balanceLabel}`}
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.colors.surfaceStrong,
                  marginTop: 4,
                }}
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
      {goal.targetReached ? (
        <AppText color={theme.colors.success}>Target reached</AppText>
      ) : (
        <AppText>Remaining: {goal.remainingLabel}</AppText>
      )}
      {goal.balanceState === "CREDIT" ? (
        <AppText color={theme.colors.success}>The account is in credit.</AppText>
      ) : goal.balanceState === "ZERO" ? (
        <AppText color={theme.colors.success}>The liability balance is zero.</AppText>
      ) : goal.netLiabilityChangeMinor > 0 ? (
        <AppText color={theme.colors.danger}>
          Debt regressed by {goal.netLiabilityChangeLabel} since the goal baseline.
        </AppText>
      ) : null}
      {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
        <Button label="Edit" onPress={onEdit} variant="secondary" />
        <Button
          label={archiving ? "Archiving..." : "Archive"}
          onPress={onArchive}
          variant="secondary"
          disabled={archiving}
          busy={archiving}
        />
      </View>
    </Card>
  );
}
