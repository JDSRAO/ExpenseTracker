import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  FloatingActionButton,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TransactionRow } from "../components/TransactionRow";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  mobilePeriodHeading,
  resolveMobilePeriod,
  validateCustomRange,
} from "../data/period";
import type { MobilePeriod } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

export function DashboardScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const [period, setPeriod] = useState<MobilePeriod>({ kind: "CURRENT_MONTH" });
  const [control, setControl] = useState<MobilePeriod["kind"]>("CURRENT_MONTH");
  const currentRange = resolveMobilePeriod({ kind: "CURRENT_MONTH" });
  const [customFrom, setCustomFrom] = useState(
    currentRange.preset === "CUSTOM" ? currentRange.from : "",
  );
  const [customThrough, setCustomThrough] = useState(
    currentRange.preset === "CUSTOM" ? currentRange.through : "",
  );
  const [customError, setCustomError] = useState("");

  const load = useCallback(
    () => repository.dashboard(workspaceId, period),
    [repository, workspaceId, period],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  const periodLabel = mobilePeriodHeading(period);

  const selectPreset = (next: Extract<MobilePeriod["kind"], "CURRENT_MONTH" | "LAST_MONTH">): void => {
    setControl(next);
    setCustomError("");
    setPeriod({ kind: next });
  };

  const applyCustom = (): void => {
    const next: Extract<MobilePeriod, { kind: "CUSTOM" }> = {
      kind: "CUSTOM",
      from: customFrom,
      through: customThrough,
    };
    const validation = validateCustomRange(next);
    if (!validation.valid) {
      setCustomError(validation.error);
      return;
    }
    setCustomError("");
    setControl("CUSTOM");
    setPeriod(next);
  };

  const resetToCurrentMonth = (): void => {
    setControl("CURRENT_MONTH");
    setCustomError("");
    setPeriod({ kind: "CURRENT_MONTH" });
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: Math.max(112, tabBarHeight + 48),
        }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={retry}
            tintColor={theme.colors.primary}
          />
        }
      >
        <WorkspaceHeader title="Overview" />

        <Card
          style={{ marginBottom: theme.spacing.lg }}
          accessibilityLabel={`${periodLabel.heading}. ${periodLabel.rangeLabel}`}
        >
          <AppText variant="caption" color={theme.colors.muted}>
            Planning period
          </AppText>
          <AppText variant="heading">{periodLabel.heading}</AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {periodLabel.rangeLabel}
          </AppText>
          <View style={{ marginTop: theme.spacing.md, gap: theme.spacing.sm }}>
            <Row style={{ flexWrap: "wrap", gap: theme.spacing.sm }}>
              <PeriodButton
                label="This month"
                selected={control === "CURRENT_MONTH"}
                onPress={() => selectPreset("CURRENT_MONTH")}
              />
              <PeriodButton
                label="Last month"
                selected={control === "LAST_MONTH"}
                onPress={() => selectPreset("LAST_MONTH")}
              />
              <PeriodButton
                label="Custom"
                selected={control === "CUSTOM"}
                onPress={() => setControl("CUSTOM")}
              />
            </Row>
            {control === "CUSTOM" ? (
              <View style={{ gap: theme.spacing.sm }}>
                <Field
                  label="Start date"
                  value={customFrom}
                  onChangeText={setCustomFrom}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                />
                <Field
                  label="End date"
                  value={customThrough}
                  onChangeText={setCustomThrough}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  error={customError}
                />
                <Button
                  label="Apply range"
                  variant="secondary"
                  onPress={applyCustom}
                />
              </View>
            ) : null}
          </View>
        </Card>

        {error ? (
          <EmptyState
            title="Could not load overview"
            description={error}
            action={<Button label="Try again" onPress={retry} />}
          />
        ) : null}
        {loading && !data ? (
          <ActivityIndicator
            accessibilityLabel="Loading overview"
            style={{ marginTop: 32 }}
          />
        ) : null}
        {data ? (
          data.empty ? (
            <EmptyState
              title="No activity in this period"
              description="No posted transactions or ledger activity matches the selected period."
              action={
                <Button
                  label="Reset to current month"
                  variant="secondary"
                  onPress={resetToCurrentMonth}
                />
              }
            />
          ) : (
            <>
              <Card
                delay={0}
                accessibilityLabel={`Available to spend ${data.remainingBudgetLabel}`}
                style={{
                  marginBottom: theme.spacing.sm,
                  backgroundColor: theme.dark
                    ? "#17140E"
                    : theme.colors.surface,
                  borderColor: theme.dark
                    ? "#3B3324"
                    : theme.colors.border,
                }}
              >
                <AppText variant="caption" color={theme.colors.muted}>
                  Available to spend
                </AppText>
                <AppText
                  variant="title"
                  color={theme.dark ? theme.colors.primary : theme.colors.text}
                >
                  {data.remainingBudgetLabel}
                </AppText>
                <AppText variant="caption" color={theme.colors.muted}>
                  Ledger-derived remaining budget
                </AppText>
              </Card>

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: theme.spacing.sm,
                }}
              >
                <Metric
                  title="Income"
                  value={data.incomeLabel}
                  positive
                  delay={60}
                />
                <Metric
                  title="Spending"
                  value={data.expensesLabel}
                  delay={120}
                />
              </View>

              <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                <Card delay={180}>
                  <AppText variant="heading">Monthly movement</AppText>
                  {!data.monthlyEmpty ? (
                    data.trend.length > 0 ? (
                      data.trend.slice(-3).map((item) => (
                        <Row
                          key={item.month}
                          style={{ marginTop: theme.spacing.sm }}
                        >
                          <AppText>{item.month}</AppText>
                          <AppText
                            variant="caption"
                            color={theme.colors.muted}
                          >
                            {item.expenseLabel}
                          </AppText>
                        </Row>
                      ))
                    ) : (
                      <AppText variant="caption" color={theme.colors.muted}>
                        No monthly movement data yet.
                      </AppText>
                    )
                  ) : (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No monthly movement data yet.
                    </AppText>
                  )}
                  <AppText
                    variant="caption"
                    color={theme.colors.muted}
                    accessibilityRole="text"
                  >
                    Net cash flow: {data.netCashFlowLabel}
                  </AppText>
                </Card>

                <Card delay={240}>
                  <AppText variant="heading">Budget health</AppText>
                  {data.budgetEmpty ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No active budget data in this period.
                    </AppText>
                  ) : (
                    <>
                      <AppText variant="amount">
                        {data.remainingBudgetLabel}
                      </AppText>
                      <AppText variant="caption" color={theme.colors.muted}>
                        Remaining in period
                      </AppText>
                    </>
                  )}
                </Card>

                <Card
                  delay={300}
                  accessibilityLabel={
                    data.cardOutstandingEmpty
                      ? "Card outstanding: no card data"
                      : `Card outstanding ${data.cardOutstandingLabel}`
                  }
                >
                  <AppText variant="heading">Card outstanding</AppText>
                  <AppText
                    variant="amount"
                    color={data.cardOutstandingEmpty ? theme.colors.muted : theme.colors.text}
                  >
                    {data.cardOutstandingEmpty
                      ? "No card data"
                      : data.cardOutstandingLabel}
                  </AppText>
                </Card>

                <Card
                  delay={360}
                  accessibilityLabel={
                    data.netWorthEmpty
                      ? "Net worth and balances: no balance data"
                      : `Net worth ${data.netWorthLabel}, assets ${data.assetLabel}, liabilities ${data.liabilityLabel}`
                  }
                >
                  <AppText variant="heading">Net worth and balances</AppText>
                  {data.netWorthEmpty ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No balance context for this period.
                    </AppText>
                  ) : (
                    <>
                      <Row style={{ marginTop: theme.spacing.sm }}>
                        <AppText variant="caption">Net worth</AppText>
                        <AppText>{data.netWorthLabel}</AppText>
                      </Row>
                      <Row style={{ marginTop: theme.spacing.sm }}>
                        <AppText variant="caption">Assets</AppText>
                        <AppText>{data.assetLabel}</AppText>
                      </Row>
                      <Row style={{ marginTop: theme.spacing.sm }}>
                        <AppText variant="caption">Liabilities</AppText>
                        <AppText>{data.liabilityLabel}</AppText>
                      </Row>
                    </>
                  )}
                </Card>
              </View>

              <View
                style={{
                  marginTop: theme.spacing.lg,
                  marginBottom: theme.spacing.sm,
                }}
              >
                <AppText variant="heading">Recent transactions</AppText>
              </View>
              {data.recentTransactions.length > 0 ? (
                data.recentTransactions.map((item) => (
                  <TransactionRow
                    key={item.id}
                    transaction={item}
                    onPress={() =>
                      navigation.navigate("TransactionDetail", {
                        transactionId: item.id,
                      })
                    }
                  />
                ))
              ) : (
                <EmptyState
                  title="No recent transactions"
                  description="Transactions in this period will appear here."
                />
              )}
            </>
          )
        ) : null}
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

function PeriodButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: 44,
        justifyContent: "center",
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected
          ? theme.colors.primary
          : theme.colors.surfaceStrong,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.sm,
      }}
    >
      <AppText
        variant="caption"
        color={selected ? theme.colors.onPrimary : theme.colors.text}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

function Metric({
  title,
  value,
  positive = false,
  delay = 0,
}: {
  title: string;
  value: string;
  positive?: boolean;
  delay?: number;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Card delay={delay} style={{ width: "47%", marginBottom: 0 }}>
      <AppText variant="caption">{title}</AppText>
      <AppText
        variant="amount"
        color={positive ? theme.colors.success : theme.colors.text}
      >
        {value}
      </AppText>
    </Card>
  );
}
