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
        <Button
          label="+ Add transaction"
          onPress={() => navigation.navigate("FastEntry")}
        />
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
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 16,
              }}
            >
              <Metric title="Income" value={data.incomeLabel} positive />
              <Metric title="Expenses" value={data.expensesLabel} />
              <Metric
                title="Net cash flow"
                value={data.netCashFlowLabel}
                positive
              />
              <Metric title="Net worth" value={data.netWorthLabel} />
            </View>
            <Card
              accessibilityLabel={`Balances: assets ${data.assetLabel}, liabilities ${data.liabilityLabel}`}
            >
              <AppText variant="heading">Balances</AppText>
              <Row>
                <AppText>Assets</AppText>
                <AppText>{data.assetLabel}</AppText>
              </Row>
              <Row>
                <AppText>Liabilities</AppText>
                <AppText>{data.liabilityLabel}</AppText>
              </Row>
              <Row>
                <AppText>Card outstanding</AppText>
                <AppText>{data.cardOutstandingLabel}</AppText>
              </Row>
              <Row>
                <AppText>Budget remaining</AppText>
                <AppText>{data.remainingBudgetLabel}</AppText>
              </Row>
            </Card>
            <Card>
              <AppText variant="heading">Top categories</AppText>
              {data.categorySpending.map((item) => (
                <Row key={item.name}>
                  <AppText>{item.name}</AppText>
                  <AppText>{item.amountLabel}</AppText>
                </Row>
              ))}
            </Card>
            <Card>
              <AppText variant="heading">Monthly trend</AppText>
              {data.trend.map((item) => (
                <Row key={item.month}>
                  <AppText>{item.month}</AppText>
                  <AppText variant="caption">
                    {item.incomeLabel}: {item.expenseLabel}
                  </AppText>
                </Row>
              ))}
            </Card>
            <AppText variant="heading">Recent transactions</AppText>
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
}: {
  title: string;
  value: string;
  positive?: boolean;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Card style={{ width: "47%", marginBottom: 0 }}>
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
