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
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from "react-native";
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
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);
  const [kind, setKind] = useState<GoalKind>("savings");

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
            try {
              if (goalKind === "savings") await repository.archiveSavingsGoal(goal.id);
              else await repository.archiveDebtGoal(goal.id);
              refresh();
            } catch (cause) {
              Alert.alert(
                "Goal not archived",
                cause instanceof Error ? cause.message : "Could not archive the goal.",
              );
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
        {loading && !data ? (
          <ActivityIndicator
            accessibilityLabel="Loading goals"
            accessibilityHint="The savings and debt goals are being loaded."
            style={{ margin: 24 }}
          />
        ) : null}
        {error ? (
          <EmptyState
            title={recovery?.title ?? "Goals unavailable"}
            description={`${error} Try again to reload goals. No saved data is changed.`}
            action={
              recovery?.retryability === "non_retryable"
                ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup, then retry.</AppText>
                : <Button label="Try again" onPress={retry} accessibilityLabel="Try loading goals again" />
            }
          />
        ) : null}
        {data ? (
          <>
            <Row>
              <Button
                label="Savings"
                onPress={() => setKind("savings")}
                variant={kind === "savings" ? "primary" : "secondary"}
                accessibilityRole="tab"
                accessibilityLabel="Savings"
                accessibilityState={{ selected: kind === "savings" }}
              />
              <Button
                label="Debt"
                onPress={() => setKind("debt")}
                variant={kind === "debt" ? "primary" : "secondary"}
                accessibilityRole="tab"
                accessibilityLabel="Debt"
                accessibilityState={{ selected: kind === "debt" }}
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
                    <AppText variant="heading" accessibilityRole="header">Shared-account allocation capacity</AppText>
                    {data.assetAccounts.map((account) => {
                      const goals = data.savingsGoals.filter((goal) => !goal.archived && goal.accountId === account.id);
                      if (goals.length === 0) return null;
                      const shortfallLabels = goals
                        .map((goal) => goal.shortfallLabel)
                        .filter((label): label is string => Boolean(label));
                      const shortfallText = shortfallLabels.length > 0
                        ? shortfallLabels.join(", ")
                        : "None";
                      return (
                        <View
                          key={account.id}
                          accessibilityLabel={`${account.name}. Allocated ${account.savingsAllocatedLabel}. Available ${account.savingsAvailableForIncreaseLabel ?? "₹0"}. Shortfall ${shortfallText}.`}
                          style={{ marginTop: theme.spacing.sm, gap: theme.spacing.xs }}
                        >
                          <AppText variant="heading">{account.name}</AppText>
                          <View
                            accessibilityLabel={`${account.name} allocation capacity. Allocated ${account.savingsAllocatedLabel}, ${account.savingsStackAllocatedPercent ?? 0} percent. Available ${account.savingsAvailableForIncreaseLabel ?? "₹0"}, ${account.savingsStackUnallocatedPercent ?? 0} percent. Shortfall ${shortfallText}, ${account.savingsStackShortfallPercent ?? 0} percent.`}
                            accessibilityRole="progressbar"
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
                              accessibilityLabel={`Allocated ${account.savingsAllocatedLabel}, ${account.savingsStackAllocatedPercent ?? 0} percent`}
                              style={{
                                height: 12,
                                width: `${account.savingsStackAllocatedPercent ?? 0}%`,
                                backgroundColor: theme.colors.primary,
                              }}
                            />
                            <View
                              accessibilityLabel={`Available ${account.savingsAvailableForIncreaseLabel ?? "₹0"}, ${account.savingsStackUnallocatedPercent ?? 0} percent`}
                              style={{
                                height: 12,
                                width: `${account.savingsStackUnallocatedPercent ?? 0}%`,
                                backgroundColor: theme.colors.success,
                              }}
                            />
                            {(account.savingsStackShortfallPercent ?? 0) > 0 ? (
                              <View
                                accessibilityLabel={`Shortfall ${shortfallText}, ${account.savingsStackShortfallPercent ?? 0} percent`}
                                style={{
                                  height: 12,
                                  width: `${account.savingsStackShortfallPercent ?? 0}%`,
                                  backgroundColor: theme.colors.danger,
                                }}
                              />
                            ) : null}
                          </View>
                          <AppText variant="caption">Active allocations: {account.savingsAllocatedLabel}</AppText>
                          <AppText variant="caption">Available capacity: {account.savingsAvailableForIncreaseLabel ?? "₹0"}</AppText>
                          {shortfallLabels.length > 0 ? (
                            <AppText variant="caption" accessibilityRole="alert" color={theme.colors.danger}>
                              Account shortfall: {shortfallLabels.join(", ")}
                            </AppText>
                          ) : (
                            <AppText variant="caption" color={theme.colors.success}>No allocation shortfall</AppText>
                          )}
                        </View>
                      );
                    })}
                  </Card>
                ) : null}
                {data.savingsGoals.filter((goal) => !goal.archived).map((goal) => (
                  <SavingsGoalCard
                    key={goal.id}
                    goal={goal}
                    dateFormat={workspace.dateFormat}
                    onEdit={() => navigation.navigate("GoalEditor", { kind: "savings", goalId: goal.id })}
                    onAdd={() => navigation.navigate("GoalFunding", { goalId: goal.id })}
                    onArchive={() => confirmArchive("savings", goal)}
                    onDetail={() => navigation.navigate("GoalDetail", { kind: "savings", goalId: goal.id })}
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
                    onEdit={() => navigation.navigate("GoalEditor", { kind: "debt", goalId: goal.id })}
                    onArchive={() => confirmArchive("debt", goal)}
                    onDetail={() => navigation.navigate("GoalDetail", { kind: "debt", goalId: goal.id })}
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
  onEdit,
  onAdd,
  onArchive,
  onDetail,
}: {
  goal: SavingsGoalView;
  dateFormat: DateFormat;
  onEdit: () => void;
  onAdd: () => void;
  onArchive: () => void;
  onDetail: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const fundingUnavailable = goal.accountArchived || goal.derivedState === "ACCOUNT_ARCHIVED";
  const openActions = (): void => {
    Alert.alert(
      `${goal.name} goal actions`,
      "Choose an action",
      [
        { text: "Edit goal", onPress: onEdit },
        { text: "Archive goal", style: "destructive", onPress: onArchive },
        { text: "Cancel", style: "cancel" },
      ],
    );
  };
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${goal.name} savings goal card`}
        accessibilityHint="Open full savings goal details"
        accessibilityState={{ disabled: false }}
        hitSlop={6}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: theme.colors.primary }}
        onPress={onDetail}
        style={({ pressed }) => ({
          opacity: pressed ? 0.88 : 1,
          marginBottom: theme.spacing.sm,
        })}
      >
        <Card style={focused ? { borderWidth: 2, borderColor: theme.colors.primary } : undefined}>
          <Row style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
            <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
            {goal.accountArchived ? <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText> : null}
          </Row>
          <AppText>Target: {goal.targetAmountLabel}</AppText>
          {goal.targetProgressLabel ? <AppText>{goal.targetProgressLabel}</AppText> : null}
          {goal.targetRemainingLabel ? <AppText variant="caption">Target remaining: {goal.targetRemainingLabel}</AppText> : null}
          {goal.targetProgressLabel ? (
            <View
              accessibilityLabel={`Savings target progress bar: ${goal.allocationLabel} of ${goal.targetAmountLabel}, ${goal.targetProgressPercent ?? 0} percent`}
              accessibilityRole="progressbar"
              style={{ height: 10, borderRadius: 5, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.xs }}
            >
              <View style={{ height: 10, borderRadius: 5, width: `${goal.targetProgressPercent ?? 0}%`, backgroundColor: goal.derivedState === "SHORTFALL" ? theme.colors.danger : theme.colors.primary }} />
            </View>
          ) : null}
          {goal.derivedState === "SHORTFALL" && goal.shortfallLabel ? (
            <AppText variant="caption" color={theme.colors.danger}>Shortfall: {goal.shortfallLabel}</AppText>
          ) : null}
          {goal.derivedState === "TARGET_REACHED" ? (
            <AppText variant="caption" color={theme.colors.success}>Target reached</AppText>
          ) : null}
          {fundingUnavailable ? (
            <AppText variant="caption" color={theme.colors.danger}>
              Funding unavailable: account is archived. Restore the account to add funds.
            </AppText>
          ) : null}
          {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
        </Card>
      </Pressable>
      <Row style={{ marginTop: theme.spacing.sm, flexWrap: "wrap", alignItems: "stretch" }}>
        {!fundingUnavailable ? <Button label="Add Funds" onPress={onAdd} /> : null}
        <Button label="More" accessibilityLabel={`More actions for ${goal.name}`} onPress={openActions} variant="secondary" />
      </Row>
      <Button label={`View goal details: ${goal.name}`} onPress={onDetail} variant="secondary" />
    </View>
  );
}

function DebtGoalCard({
  goal,
  onEdit,
  onArchive,
  onDetail,
}: {
  goal: DebtGoalView;
  onEdit: () => void;
  onArchive: () => void;
  onDetail: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const openActions = (): void => {
    Alert.alert(
      `${goal.name} goal actions`,
      "Choose an action",
      [
        { text: "Edit goal", onPress: onEdit },
        { text: "Archive goal", style: "destructive", onPress: onArchive },
        { text: "Cancel", style: "cancel" },
      ],
    );
  };
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${goal.name} debt goal card`}
        accessibilityHint="Open full debt goal details"
        accessibilityState={{ disabled: false }}
        hitSlop={6}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: theme.colors.primary }}
        onPress={onDetail}
        style={({ pressed }) => ({
          opacity: pressed ? 0.88 : 1,
          marginBottom: theme.spacing.sm,
        })}
      >
        <Card style={focused ? { borderWidth: 2, borderColor: theme.colors.primary } : undefined}>
          <Row style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
            <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
            {goal.accountArchived ? <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText> : null}
          </Row>
          <AppText variant="caption">Target liability: {goal.targetBalanceLabel}</AppText>
          <AppText variant="caption">{`${goal.targetProgressLabel}: ${goal.targetProgressPercent}%`}</AppText>
          {goal.targetReached ? (
            <AppText color={theme.colors.success}>Target reached</AppText>
          ) : (
            <AppText>Remaining debt: {goal.remainingLabel}</AppText>
          )}
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Debt target progress bar: ${goal.remainingLabel} remaining of target ${goal.targetBalanceLabel}, ${goal.targetProgressPercent} percent`}
            style={{ height: 10, borderRadius: 5, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.xs }}
          >
            <View style={{ height: 10, borderRadius: 5, width: `${goal.targetProgressPercent}%`, backgroundColor: goal.targetReached ? theme.colors.success : theme.colors.primary }} />
          </View>
          {goal.balanceState === "CREDIT" ? (
            <AppText variant="caption" color={theme.colors.success}>The account is in credit.</AppText>
          ) : null}
          {goal.balanceState === "ZERO" ? (
            <AppText variant="caption" color={theme.colors.success}>The liability balance is zero.</AppText>
          ) : null}
          {goal.debtRegressed ? (
            <AppText variant="caption" color={theme.colors.danger}>
              Debt regressed by {goal.netLiabilityChangeLabel} since baseline.
            </AppText>
          ) : null}
        </Card>
      </Pressable>
      <Row style={{ marginTop: theme.spacing.sm }}>
        <Button label="More" accessibilityLabel={`More actions for ${goal.name}`} onPress={openActions} variant="secondary" />
      </Row>
      <Button label={`View goal details: ${goal.name}`} onPress={onDetail} variant="secondary" />
    </View>
  );
}
