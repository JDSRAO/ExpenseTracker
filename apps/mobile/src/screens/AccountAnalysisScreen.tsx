import {
  AppText,
  Button,
  EmptyState,
  ReportAccountBalance,
  Screen,
  useTheme,
} from "@expense/ui";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccountSpendingChart } from "../components/AccountSpendingChart";
import { formatMoney } from "../data/money";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { mobilePeriodHeading, resolveMobilePeriod } from "../data/period";
import type { ReportView, SourceAccountExpenseReport } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type AccountAnalysisSegment = "balances" | "spending";
type AccountAnalysisLoad =
  | { readonly segment: "balances"; readonly reports: readonly ReportView[] }
  | { readonly segment: "spending"; readonly report: SourceAccountExpenseReport };

export function AccountAnalysisScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<{ key: string; name: "AccountAnalysis"; params?: { initialSegment?: AccountAnalysisSegment } }>();
  const { repository, workspaceId, workspace, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const initialSegment = route.params?.initialSegment ?? "balances";
  const [segment, setSegment] = useState<AccountAnalysisSegment>(initialSegment);
  const previousWorkspaceId = useRef(workspaceId);

  useEffect(() => {
    if (previousWorkspaceId.current === workspaceId) return;
    previousWorkspaceId.current = workspaceId;
    setSegment(route.params?.initialSegment ?? "balances");
  }, [route.params?.initialSegment, workspaceId]);

  useEffect(() => {
    setSegment(initialSegment);
  }, [initialSegment]);

  const period = mobilePeriodHeading({ kind: "CURRENT_MONTH" });
  const load = useCallback(async (): Promise<AccountAnalysisLoad> => {
    if (segment === "spending") {
      const report = await repository.sourceAccountExpenses(
        workspaceId,
        resolveMobilePeriod({ kind: "CURRENT_MONTH" }),
      );
      return { segment: "spending", report };
    }
    const reports = await repository.reports(workspaceId, {
      kind: "ACCOUNT_BALANCE",
      dateRange: { preset: "ALL_TIME" },
    });
    return { segment: "balances", reports };
  }, [repository, segment, workspaceId]);
  const state = useRepositoryData(load, refreshToken);
  const optionsState = useRepositoryData(
    useCallback(
      () => repository.entryOptions(workspaceId),
      [repository, workspaceId],
    ),
    refreshToken,
  );

  const balanceReport =
    state.data?.segment === "balances"
      ? state.data.reports.find((report) => report.kind === "ACCOUNT_BALANCE")
      : undefined;
  const balancePresentation =
    balanceReport?.accountPresentation ?? balanceReport?.presentation?.accountPresentation;
  const spendingReport =
    state.data?.segment === "spending" ? state.data.report : undefined;
  const archivedAccountIds = new Set(
    (optionsState.data?.accounts ?? [])
      .filter((account) => account.active === false)
      .map((account) => account.id),
  );
  const archivedLabel = (id: string, label: string): string =>
    archivedAccountIds.has(id) ? `${label} (Archived)` : label;

  const segmentButton = (value: AccountAnalysisSegment): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === "balances" ? "Balances" : "Spending"}
      accessibilityState={{ selected: segment === value }}
      onPress={() => setSegment(value)}
      style={{
        flexBasis: "48%",
        flexGrow: 1,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: theme.spacing.sm,
        borderRadius: 12,
        backgroundColor:
          segment === value ? theme.colors.primary : theme.colors.surface,
        borderWidth: 1,
        borderColor:
          segment === value ? theme.colors.primary : theme.colors.border,
      }}
    >
      <AppText
        variant="caption"
        color={
          segment === value ? theme.colors.onPrimary : theme.colors.text
        }
      >
        {value === "balances" ? "Balances" : "Spending"}
      </AppText>
    </Pressable>
  );

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingTop: theme.spacing.md,
          paddingBottom: Math.max(112, insets.bottom + 48),
          gap: theme.spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: theme.spacing.xs,
            padding: theme.spacing.xs,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
          }}
        >
          {segmentButton("balances")}
          {segmentButton("spending")}
        </View>

        <AppText variant="caption" color={theme.colors.muted}>
          Active period · {period.heading}
        </AppText>

        <Button
          label="Manage accounts"
          accessibilityLabel="Manage accounts"
          variant="secondary"
          onPress={() => navigation.navigate("Accounts")}
        />

        {state.loading ? (
          <ActivityIndicator
            accessibilityLabel={`Loading ${segment}`}
            style={{ margin: 24 }}
          />
        ) : null}

        {state.error ? (
          <EmptyState
            title={state.recovery?.title ?? "Report unavailable"}
            description={`${state.recovery?.description ?? state.error} Retry to reload this analysis.`}
            action={
              state.recovery?.retryability === "non_retryable"
                ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup</AppText>
                : <Button label="Try again" onPress={state.retry} />
            }
          />
        ) : null}

        {!state.loading && !state.error && segment === "balances" ? (
          balanceReport?.status === "requires-data" ? (
            <EmptyState
              title="Account balances unavailable"
              description="More account or posting data is needed before current balances can be shown."
              action={
                <Button
                  label="Manage accounts"
                  accessibilityLabel="Create or manage accounts"
                  variant="secondary"
                  onPress={() => navigation.navigate("Accounts")}
                />
              }
            />
          ) : balanceReport?.status === "available" &&
            !balanceReport.empty &&
            balancePresentation &&
            (balancePresentation.assets.length > 0 ||
              balancePresentation.liabilities.length > 0) ? (
              <ReportAccountBalance
                title="Account balances"
                accessibilityLabel="Current account balances"
                assets={balancePresentation.assets.map((row) => ({
                  key: row.key,
                  label: archivedLabel(row.key, row.label),
                  exactText: formatMoney(
                    row.exact.amountMinor,
                    row.exact.currency,
                    row.exact.scale,
                    workspace.numberFormat,
                  ),
                  classification: "ASSET",
                  chartRatioBasisPoints: row.chartRatioBasisPoints,
                }))}
                liabilities={balancePresentation.liabilities.map((row) => ({
                  key: row.key,
                  label: archivedLabel(row.key, row.label),
                  exactText: formatMoney(
                    row.outstandingMinor,
                    row.exact.currency,
                    row.exact.scale,
                    workspace.numberFormat,
                  ),
                  classification: "LIABILITY",
                  chartRatioBasisPoints: row.chartRatioBasisPoints,
                }))}
              />
            ) : (
            <EmptyState
              title="No account balances"
              description="Create or fund an account to see current balances."
              action={
                <Button
                  label="Manage accounts"
                  accessibilityLabel="Create or manage accounts"
                  variant="secondary"
                  onPress={() => navigation.navigate("Accounts")}
                />
              }
            />
          )
        ) : null}

        {!state.loading && !state.error && segment === "spending" ? (
          spendingReport && !spendingReport.empty ? (
            <View style={{ gap: theme.spacing.xs }}>
              <AppText variant="heading">Spending</AppText>
              <AccountSpendingChart
                rows={spendingReport.rows}
                numberFormat={workspace.numberFormat}
                archivedAccountIds={archivedAccountIds}
              />
            </View>
          ) : (
            <EmptyState
              title="No expenses in this period"
              description={`No expense postings by source account in ${period.heading}.`}
            />
          )
        ) : null}
      </ScrollView>
    </Screen>
  );
}
