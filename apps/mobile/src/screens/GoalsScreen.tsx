import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  getMotionDuration,
  MOTION_EASING,
  useReduceMotion,
  useTheme,
} from "@expense/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ActivityIndicator, Alert, Animated, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const load = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);
  const [kind, setKind] = useState<GoalKind>("savings");
  const [actionKind, setActionKind] = useState<GoalKind | null>(null);
  const [actionGoal, setActionGoal] = useState<SavingsGoalView | DebtGoalView | null>(null);
  const reduceMotion = useReduceMotion();
  const tabOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      tabOpacity.setValue(1);
      return;
    }
    tabOpacity.stopAnimation();
    tabOpacity.setValue(0.72);
    Animated.timing(tabOpacity, {
      toValue: 1,
      duration: getMotionDuration("state", reduceMotion),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start();
  }, [kind, reduceMotion, tabOpacity]);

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

  const openGoalActions = (goalKind: GoalKind, goal: SavingsGoalView | DebtGoalView): void => {
    setActionKind(goalKind);
    setActionGoal(goal);
  };

  const closeGoalActions = (): void => {
    setActionKind(null);
    setActionGoal(null);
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
            <View
              style={{
                flexDirection: "row",
                alignSelf: "stretch",
                minHeight: 48,
                marginBottom: theme.spacing.lg,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surfaceStrong,
                borderWidth: 1,
                borderColor: theme.colors.border,
                padding: 4,
              }}
            >
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel="Savings"
                accessibilityState={{ selected: kind === "savings" }}
                onPress={() => setKind("savings")}
                style={{
                  flex: 1,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: theme.radius.sm,
                  backgroundColor: kind === "savings" ? theme.colors.primary : "transparent",
                }}
              >
                <AppText
                  variant="body"
                  color={kind === "savings" ? theme.colors.onPrimary : theme.colors.muted}
                >
                  Savings
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel="Debt"
                accessibilityState={{ selected: kind === "debt" }}
                onPress={() => setKind("debt")}
                style={{
                  flex: 1,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: theme.radius.sm,
                  backgroundColor: kind === "debt" ? theme.colors.primary : "transparent",
                }}
              >
                <AppText
                  variant="body"
                  color={kind === "debt" ? theme.colors.onPrimary : theme.colors.muted}
                >
                  Debt
                </AppText>
              </Pressable>
            </View>
            <Animated.View
              key={kind}
              style={reduceMotion ? undefined : { opacity: tabOpacity }}
            >
            {kind === "savings" ? (
              <>
                {(data.assetAccounts.length) === 0 ? (
                  <EmptyState
                    title="No available asset account"
                    description="Create or restore an active asset account before creating a savings goal."
                    action={<Button label="Refresh" onPress={retry} />}
                  />
                ) : (
                  <View style={{ alignItems: "flex-end", marginBottom: theme.spacing.lg }}>
                    <Button
                      label="+ New goal"
                      onPress={() => navigation.navigate("GoalEditor", { kind: "savings" })}
                      accessibilityLabel="Create savings goal"
                    />
                  </View>
                )}
                {data.savingsGoals.filter((goal) => !goal.archived).length === 0 ? (
                  <EmptyState
                    title="No active savings goals"
                    description="Savings allocations are earmarks, not account balances or transfers."
                  />
                ) : null}
                {data.savingsGoals.filter((goal) => !goal.archived).length > 0 ? (
                  <Card
                    accessibilityLabel="Shared account allocation capacity"
                    style={{ marginBottom: theme.spacing.lg }}
                  >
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
                            <AnimatedAllocationBar
                              accessibilityLabel={`Allocated ${account.savingsAllocatedLabel}, ${account.savingsStackAllocatedPercent ?? 0} percent`}
                              percent={account.savingsStackAllocatedPercent ?? 0}
                              height={12}
                              color={theme.colors.primary}
                            />
                            <AnimatedAllocationBar
                              accessibilityLabel={`Available ${account.savingsAvailableForIncreaseLabel ?? "₹0"}, ${account.savingsStackUnallocatedPercent ?? 0} percent`}
                              percent={account.savingsStackUnallocatedPercent ?? 0}
                              height={12}
                              color={theme.colors.success}
                            />
                            {(account.savingsStackShortfallPercent ?? 0) > 0 ? (
                              <AnimatedAllocationBar
                                accessibilityLabel={`Shortfall ${shortfallText}, ${account.savingsStackShortfallPercent ?? 0} percent`}
                                percent={account.savingsStackShortfallPercent ?? 0}
                                height={12}
                                color={theme.colors.danger}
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
                    onAdd={() => navigation.navigate("GoalFunding", { goalId: goal.id })}
                    onActions={() => openGoalActions("savings", goal)}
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
                  <View style={{ alignItems: "flex-end", marginBottom: theme.spacing.lg }}>
                    <Button
                      label="+ New goal"
                      onPress={() => navigation.navigate("GoalEditor", { kind: "debt" })}
                      accessibilityLabel="Create debt goal"
                    />
                  </View>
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
                    onActions={() => openGoalActions("debt", goal)}
                    onDetail={() => navigation.navigate("GoalDetail", { kind: "debt", goalId: goal.id })}
                  />
                ))}
              </>
            )}
            </Animated.View>
          </>
        ) : null}
      </ScrollView>
      <Modal
        animationType="slide"
        transparent
        visible={actionKind !== null && actionGoal !== null}
        onRequestClose={closeGoalActions}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss goal actions"
            onPress={closeGoalActions}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: "rgba(0,0,0,0.4)",
            }}
          />
          <View
            style={{
              backgroundColor: theme.colors.background,
              borderTopLeftRadius: theme.radius.lg,
              borderTopRightRadius: theme.radius.lg,
              paddingTop: theme.spacing.lg,
              paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              paddingHorizontal: theme.spacing.lg,
              gap: theme.spacing.sm,
            }}
          >
            <View style={{ minHeight: 44, justifyContent: "center" }}>
              <AppText variant="heading" accessibilityRole="header">
                {actionGoal?.name ?? "Goal"} actions
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${actionGoal?.name ?? "goal"}`}
              onPress={() => {
                if (!actionKind || !actionGoal) return;
                const goalId = actionGoal.id;
                const kindToEdit = actionKind;
                closeGoalActions();
                navigation.navigate("GoalEditor", { kind: kindToEdit, goalId });
              }}
              style={{
                minHeight: 48,
                justifyContent: "center",
                paddingHorizontal: theme.spacing.md,
                borderRadius: theme.radius.md,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              }}
            >
              <AppText>Edit goal</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Archive ${actionGoal?.name ?? "goal"}`}
              onPress={() => {
                if (!actionKind || !actionGoal) return;
                const kindToArchive = actionKind;
                const goalToArchive = actionGoal;
                closeGoalActions();
                confirmArchive(kindToArchive, goalToArchive);
              }}
              style={{
                minHeight: 48,
                justifyContent: "center",
                paddingHorizontal: theme.spacing.md,
                borderRadius: theme.radius.md,
                borderWidth: 1,
                borderColor: theme.colors.danger,
                backgroundColor: theme.colors.surface,
              }}
            >
              <AppText color={theme.colors.danger}>Archive goal</AppText>
            </Pressable>
            <View style={{ alignItems: "flex-end", marginTop: theme.spacing.xs }}>
              <Button label="Cancel" variant="secondary" onPress={closeGoalActions} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function AnimatedAllocationBar({
  percent,
  color,
  height,
  accessibilityLabel,
}: {
  percent: number;
  color: string;
  height: number;
  accessibilityLabel?: string;
}): React.JSX.Element {
  const reduceMotion = useReduceMotion();
  const width = useRef(new Animated.Value(percent)).current;
  const previousPercent = useRef(percent);

  useEffect(() => {
    if (reduceMotion) {
      width.stopAnimation();
      width.setValue(percent);
      previousPercent.current = percent;
      return;
    }
    if (previousPercent.current === percent) return;
    width.stopAnimation();
    width.setValue(previousPercent.current);
    Animated.timing(width, {
      toValue: percent,
      duration: getMotionDuration("state", reduceMotion),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: false,
    }).start();
    previousPercent.current = percent;
  }, [percent, reduceMotion, width]);

  return (
    <Animated.View
      accessibilityLabel={accessibilityLabel}
      style={{
        height,
        borderRadius: height / 2,
        width: reduceMotion ? `${percent}%` : width.interpolate({
          inputRange: [0, 100],
          outputRange: ["0%", "100%"],
        }),
        backgroundColor: color,
      }}
    />
  );
}

function SavingsGoalCard({
  goal,
  dateFormat,
  onAdd,
  onActions,
  onDetail,
}: {
  goal: SavingsGoalView;
  dateFormat: DateFormat;
  onAdd: () => void;
  onActions: () => void;
  onDetail: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const fundingUnavailable = goal.accountArchived || goal.derivedState === "ACCOUNT_ARCHIVED";
  return (
    <Card
      accessibilityLabel={`${goal.name}. Savings goal summary`}
      style={{
        marginBottom: theme.spacing.md,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? theme.colors.primary : theme.colors.border,
      }}
    >
      <Row style={{ alignItems: "flex-start", marginBottom: theme.spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${goal.name} savings goal card`}
          accessibilityHint="Open full savings goal details"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          android_ripple={{ color: theme.colors.primary }}
          onPress={onDetail}
          style={({ pressed }) => ({
            flex: 1,
            opacity: pressed ? 0.88 : 1,
          })}
        >
          <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
          {goal.accountArchived ? (
            <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${goal.name}`}
          hitSlop={8}
          onPress={onActions}
          style={{
            width: 44,
            height: 44,
            marginTop: -theme.spacing.sm,
            marginRight: -theme.spacing.sm,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name="dots-horizontal"
            size={22}
            color={theme.colors.muted}
          />
        </Pressable>
      </Row>
      <View>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: theme.spacing.sm }}>
          <AppText variant="caption" color={theme.colors.muted}>
            Target: {goal.targetAmountLabel}
          </AppText>
          {goal.targetProgressLabel ? (
            <AppText variant="caption" color={theme.colors.primary}>
              {goal.targetProgressLabel}
            </AppText>
          ) : null}
        </View>
          {goal.targetProgressLabel ? (
            <View
              accessibilityLabel={`Savings target progress bar: ${goal.allocationLabel} of ${goal.targetAmountLabel}, ${goal.targetProgressPercent ?? 0} percent`}
              accessibilityRole="progressbar"
              style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.sm }}
            >
              <AnimatedAllocationBar
                percent={goal.targetProgressPercent ?? 0}
                height={8}
                color={goal.derivedState === "SHORTFALL" ? theme.colors.danger : theme.colors.primary}
              />
            </View>
          ) : null}
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: theme.spacing.md }}>
          <View style={{ flexShrink: 1, paddingRight: theme.spacing.sm }}>
            {goal.targetRemainingLabel ? (
              <AppText variant="caption" color={theme.colors.muted}>Target remaining:</AppText>
            ) : null}
            {goal.targetRemainingLabel ? <AppText>{goal.targetRemainingLabel}</AppText> : null}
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
          </View>
          {!fundingUnavailable ? (
            <Button label="+ Add funds" onPress={onAdd} accessibilityLabel="Add Funds" />
          ) : null}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View goal details: ${goal.name}`}
        onPress={onDetail}
        style={{
          minHeight: 44,
          marginTop: theme.spacing.md,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          paddingTop: theme.spacing.sm,
        }}
      >
        <AppText variant="caption" color={theme.colors.muted}>View goal details</AppText>
        <MaterialCommunityIcons name="chevron-right" size={18} color={theme.colors.muted} />
      </Pressable>
    </Card>
  );
}

function DebtGoalCard({
  goal,
  onActions,
  onDetail,
}: {
  goal: DebtGoalView;
  onActions: () => void;
  onDetail: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Card
      accessibilityLabel={`${goal.name}. Debt goal summary`}
      style={{
        marginBottom: theme.spacing.md,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? theme.colors.primary : theme.colors.border,
      }}
    >
      <Row style={{ alignItems: "flex-start", marginBottom: theme.spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${goal.name} debt goal card`}
          accessibilityHint="Open full debt goal details"
          hitSlop={6}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          android_ripple={{ color: theme.colors.primary }}
          onPress={onDetail}
          style={({ pressed }) => ({
            flex: 1,
            opacity: pressed ? 0.88 : 1,
          })}
        >
          <AppText variant="heading" accessibilityRole="header">{goal.name}</AppText>
          {goal.accountArchived ? (
            <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${goal.name}`}
          hitSlop={8}
          onPress={onActions}
          style={{
            width: 44,
            height: 44,
            marginTop: -theme.spacing.sm,
            marginRight: -theme.spacing.sm,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name="dots-horizontal"
            size={22}
            color={theme.colors.muted}
          />
        </Pressable>
      </Row>
      <View>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: theme.spacing.sm }}>
          <AppText variant="caption" color={theme.colors.muted}>Target liability: {goal.targetBalanceLabel}</AppText>
          <AppText variant="caption" color={goal.targetReached ? theme.colors.success : theme.colors.primary}>
            {`${goal.targetProgressPercent}%`}
          </AppText>
        </View>
        <AppText variant="caption" color={theme.colors.muted}>{`${goal.targetProgressLabel}: ${goal.targetProgressPercent}%`}</AppText>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Debt target progress bar: ${goal.remainingLabel} remaining of target ${goal.targetBalanceLabel}, ${goal.targetProgressPercent} percent`}
            style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.surfaceStrong, marginTop: theme.spacing.sm }}
          >
            <View style={{ height: 8, borderRadius: 4, width: `${goal.targetProgressPercent}%`, backgroundColor: goal.targetReached ? theme.colors.success : theme.colors.primary }} />
          </View>
        <View style={{ marginTop: theme.spacing.md }}>
          {goal.targetReached ? (
            <AppText color={theme.colors.success}>Target reached</AppText>
          ) : (
            <AppText>Remaining debt: {goal.remainingLabel}</AppText>
          )}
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
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View goal details: ${goal.name}`}
        onPress={onDetail}
        style={{
          minHeight: 44,
          marginTop: theme.spacing.md,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          paddingTop: theme.spacing.sm,
        }}
      >
        <AppText variant="caption" color={theme.colors.muted}>View goal details</AppText>
        <MaterialCommunityIcons name="chevron-right" size={18} color={theme.colors.muted} />
      </Pressable>
    </Card>
  );
}
