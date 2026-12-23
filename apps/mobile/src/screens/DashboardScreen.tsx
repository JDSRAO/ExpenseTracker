import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import { TransactionRow } from "../components/TransactionRow";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

export function DashboardScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.dashboard(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={retry}
            tintColor={theme.colors.primary}
          />
        }
      >
        <WorkspaceHeader title="Dashboard" />
        {data ? (
          <Card style={{ marginBottom: theme.spacing.sm }}>
            <AppText variant="caption">
              {data.filterSummary}
            </AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              Updated {data.generatedAt}
            </AppText>
          </Card>
        ) : null}
        <Button
          label="+ Add transaction"
          onPress={() => navigation.navigate("FastEntry")}
        />
        <View style={{ marginTop: theme.spacing.sm }}>
          <Button
            label="Savings and debt goals"
            onPress={() => navigation.navigate("Goals")}
            accessibilityLabel="Open savings and debt goals"
          />
        </View>
        {error ? (
          <EmptyState
            title="Could not load dashboard"
            description={error}
            action={<Button label="Try again" onPress={retry} />}
          />
        ) : null}
        {loading && !data ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : null}
        {data ? (
          <>
            <View
              style={{
                marginTop: theme.spacing.lg,
                marginBottom: theme.spacing.md,
              }}
            >
              <AppText variant="caption" color={theme.colors.muted}>
                PRIVATE OVERVIEW
              </AppText>
              <Card
                accessibilityLabel={`Total wealth ${data.netWorthLabel}`}
                delay={0}
                style={{
                  marginBottom: 0,
                  backgroundColor: theme.dark
                    ? "#17140E"
                    : theme.colors.surface,
                  borderColor: theme.dark
                    ? "#3B3324"
                    : theme.colors.border,
                }}
              >
                <AppText variant="caption">Total wealth</AppText>
                <AppText
                  variant="title"
                  color={theme.dark ? theme.colors.primary : theme.colors.text}
                >
                  {data.netWorthLabel}
                </AppText>
                <AppText variant="caption" color={theme.colors.muted}>
                  Updated from your local ledger
                </AppText>
              </Card>
            </View>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: theme.spacing.sm,
              }}
            >
              <Metric
                title="Cash flow"
                value={data.netCashFlowLabel}
                positive
                delay={60}
              />
              <Metric
                title="Budget remaining"
                value={data.remainingBudgetLabel}
                delay={120}
              />
            </View>
            <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
              <Card delay={180}>
                <AppText variant="heading">Monthly movement</AppText>
                {data.trend.length > 0 ? (
                  <>
                    <TrendChart
                      values={data.trend.map((item) => item.netMinor)}
                    />
                    {data.trend.slice(-3).map((item) => (
                      <Row
                        key={item.month}
                        style={{ marginTop: theme.spacing.sm }}
                      >
                        <AppText>{item.month}</AppText>
                        <AppText variant="caption" color={theme.colors.muted}>
                          {item.expenseLabel} net
                        </AppText>
                      </Row>
                    ))}
                  </>
                ) : (
                  <AppText variant="caption" color={theme.colors.muted}>
                    No monthly trend data yet.
                  </AppText>
                )}
              </Card>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: theme.spacing.sm,
                }}
              >
                <Card
                  delay={240}
                  style={{
                    width: "47%",
                    marginBottom: 0,
                  }}
                >
                  <AppText variant="caption">Top category</AppText>
                  {data.categorySpending[0] ? (
                    <>
                      <AppText variant="amount">
                        {data.categorySpending[0].name}
                      </AppText>
                      <AppText variant="caption" color={theme.colors.muted}>
                        {data.categorySpending[0].amountLabel}
                      </AppText>
                    </>
                  ) : (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No spending yet
                    </AppText>
                  )}
                </Card>
                <Metric
                  title="Expenses"
                  value={data.expensesLabel}
                  delay={300}
                />
              </View>
              <Card
                delay={360}
                accessibilityLabel={`Balances: assets ${data.assetLabel}, liabilities ${data.liabilityLabel}, card outstanding ${data.cardOutstandingLabel}`}
              >
                <AppText variant="heading">Balances</AppText>
                <Row style={{ marginTop: theme.spacing.sm }}>
                  <AppText variant="caption">Assets</AppText>
                  <AppText>{data.assetLabel}</AppText>
                </Row>
                <Row style={{ marginTop: theme.spacing.sm }}>
                  <AppText variant="caption">Liabilities</AppText>
                  <AppText>{data.liabilityLabel}</AppText>
                </Row>
                <Row style={{ marginTop: theme.spacing.sm }}>
                  <AppText variant="caption">Card outstanding</AppText>
                  <AppText>{data.cardOutstandingLabel}</AppText>
                </Row>
              </Card>
            </View>
            <View style={{ marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
              <AppText variant="heading">Recent transactions</AppText>
            </View>
            {data.recentTransactions.map((item) => (
              <TransactionRow
                key={item.id}
                transaction={item}
                onPress={() =>
                  navigation.navigate("TransactionDetail", {
                    transactionId: item.id,
                  })
                }
              />
            ))}
          </>
        ) : null}
      </ScrollView>
    </Screen>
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

function TrendChart({ values }: { values: readonly number[] }): React.JSX.Element {
  const { theme } = useTheme();
  if (values.length === 0) {
    return <></>;
  }

  const width = 260;
  const height = 84;
  const padding = 12;
  const max = Math.max(...values.map((value) => Math.abs(value)), 1);
  const step =
    values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;
  const points = values
    .map((value, index) => {
      const x = padding + index * step;
      const y =
        height / 2 -
        (value / max) * ((height - padding * 2) / 2);
      return `${x},${Math.max(padding, Math.min(height - padding, y))}`;
    })
    .join(" ");

  return (
    <Svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      accessibilityLabel="Monthly net movement trend"
    >
      <Polyline
        points={points}
        fill="none"
        stroke={theme.colors.primary}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {values.map((value, index) => {
        const x = padding + index * step;
        const y =
          height / 2 -
          (value / max) * ((height - padding * 2) / 2);
        return (
          <Circle
            key={`${x}-${value}`}
            cx={x}
            cy={Math.max(padding, Math.min(height - padding, y))}
            r="2.5"
            fill={theme.colors.surface}
            stroke={theme.colors.primary}
            strokeWidth="1.5"
          />
        );
      })}
    </Svg>
  );
}
