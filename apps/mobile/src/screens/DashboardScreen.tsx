import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  FloatingActionButton,
  HeroSurface,
  LedgerGroup,
  LedgerRow,
  MetricStrip,
  Row,
  Screen,
  SectionHeader,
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
          role="supporting"
          style={{ marginBottom: theme.spacing.lg }}
          accessibilityLabel={`${periodLabel.heading}. ${periodLabel.rangeLabel}`}
        >
          <Row>
            <View>
              <AppText variant="caption" color={theme.colors.muted}>
                Planning period
              </AppText>
              <AppText variant="heading">{periodLabel.heading}</AppText>
            </View>
            <AppText variant="caption" color={theme.colors.muted}>
              {periodLabel.rangeLabel}
            </AppText>
          </Row>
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
              <HeroSurface
                delay={0}
                accessibilityLabel={`Available to spend ${data.remainingBudgetLabel}`}
                style={{ marginBottom: theme.spacing.md }}
              >
                <AppText variant="caption" color={theme.colors.muted}>
                  Available to spend
                </AppText>
                <AppText
                  role="hero"
                  color={theme.colors.primary}
                >
                  {data.remainingBudgetLabel}
                </AppText>
                <AppText variant="caption" color={theme.colors.muted}>
                  Ledger-derived remaining budget
                </AppText>
              </HeroSurface>

              <MetricStrip
                items={[
                  { label: "Income", value: data.incomeLabel },
                  { label: "Spending", value: data.expensesLabel },
                  { label: "Net cash flow", value: data.netCashFlowLabel },
                ]}
                style={{ marginBottom: theme.spacing.lg }}
              />

              <View style={{ gap: theme.spacing.lg }}>
                <LedgerGroup title="Monthly movement" description="Recent period totals">
                  {!data.monthlyEmpty ? (
                    data.trend.length > 0 ? (
                      data.trend.slice(-3).map((item) => (
                        <LedgerRow
                          key={item.month}
                        >
                          <Row>
                            <AppText>{item.month}</AppText>
                            <AppText
                              variant="caption"
                              color={theme.colors.muted}
                            >
                              {item.expenseLabel}
                            </AppText>
                          </Row>
                        </LedgerRow>
                      ))
                    ) : (
                      <LedgerRow>
                        <AppText variant="caption" color={theme.colors.muted}>
                          No monthly movement data yet.
                        </AppText>
                      </LedgerRow>
                    )
                  ) : (
                    <LedgerRow>
                      <AppText variant="caption" color={theme.colors.muted}>
                        No monthly movement data yet.
                      </AppText>
                    </LedgerRow>
                  )}
                </LedgerGroup>

                <LedgerGroup title="Net worth and balances">
                  {data.budgetEmpty ? (
                    <LedgerRow>
                      <Row>
                        <AppText>Budget health</AppText>
                        <AppText variant="caption" color={theme.colors.muted}>
                          No active budget
                        </AppText>
                      </Row>
                    </LedgerRow>
                  ) : (
                    <LedgerRow>
                      <Row>
                        <AppText>Budget health</AppText>
                        <AppText>{data.remainingBudgetLabel}</AppText>
                      </Row>
                    </LedgerRow>
                  )}
                  <LedgerRow
                    accessibilityLabel={
                      data.cardOutstandingEmpty
                        ? "Card outstanding: no card data"
                        : `Card outstanding ${data.cardOutstandingLabel}`
                    }
                  >
                    <Row>
                      <AppText>Card outstanding</AppText>
                      <AppText
                        color={
                          data.cardOutstandingEmpty
                            ? theme.colors.muted
                            : theme.colors.text
                        }
                      >
                        {data.cardOutstandingEmpty
                          ? "No card data"
                          : data.cardOutstandingLabel}
                      </AppText>
                    </Row>
                  </LedgerRow>
                  {data.netWorthEmpty ? (
                    <LedgerRow
                      accessibilityLabel="Net worth and balances: no balance data"
                    >
                      <Row>
                        <AppText>Net worth</AppText>
                        <AppText variant="caption" color={theme.colors.muted}>
                          No balance data
                        </AppText>
                      </Row>
                    </LedgerRow>
                  ) : (
                    <>
                      <LedgerRow
                        accessibilityLabel={`Net worth ${data.netWorthLabel}, assets ${data.assetLabel}, liabilities ${data.liabilityLabel}`}
                      >
                        <Row>
                          <AppText>Net worth</AppText>
                          <AppText>{data.netWorthLabel}</AppText>
                        </Row>
                      </LedgerRow>
                      <LedgerRow>
                        <Row>
                          <AppText variant="caption">Assets</AppText>
                          <AppText>{data.assetLabel}</AppText>
                        </Row>
                      </LedgerRow>
                      <LedgerRow separator={false}>
                        <Row>
                          <AppText variant="caption">Liabilities</AppText>
                          <AppText>{data.liabilityLabel}</AppText>
                        </Row>
                      </LedgerRow>
                    </>
                  )}
                </LedgerGroup>
              </View>

              <View style={{ marginTop: theme.spacing.lg }}>
                <SectionHeader
                  title="Recent transactions"
                  description="Latest activity in this period"
                />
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

