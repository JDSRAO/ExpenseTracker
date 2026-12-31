import {
  AppText,
  Button,
  EmptyState,
  FloatingActionButton,
  HeroSurface,
  MotionCrossFade,
  Screen,
  useTheme,
} from "@expense/ui";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { ReportKind } from "@expense/reporting";
import type { EntryOptions } from "../data/types";
import type {
  ReportDetailParams,
  ReportDrillDownTarget,
  ReportFilterState,
  RootStackParamList,
} from "../navigation/types";
import {
  ADVANCED_REPORT_KINDS,
  PRIMARY_REPORT_KINDS,
} from "../navigation/types";

export { ADVANCED_REPORT_KINDS, PRIMARY_REPORT_KINDS };

export function buildReportDetailParams(
  kind: ReportKind,
  filters: ReportFilterState,
  drillDown?: ReportDrillDownTarget,
): ReportDetailParams {
  return drillDown ? { kind, filters, drillDown } : { kind, filters };
}
import { formatMoney } from "../data/money";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import { ReportFilterSheet } from "../components/ReportFilterSheet";
import {
  mobilePeriodHeading,
  resolveMobilePeriod,
} from "../data/period";

export function ReportsScreen(): React.JSX.Element {
  const { repository, workspaceId, workspace, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarHeight = useBottomTabBarHeight();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState<ReportKind>("CASH_FLOW");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<AppliedReportFilters>({
    date: { preset: "CURRENT_MONTH" },
    accountIds: [],
    categoryIds: [],
    paymentModeIds: [],
    refundPolicy: "ORIGINAL_DATE",
  });
  const previousWorkspaceId = useRef(workspaceId);
  useEffect(() => {
    if (previousWorkspaceId.current === workspaceId) return;
    previousWorkspaceId.current = workspaceId;
    setSelectedKind("CASH_FLOW");
    setAppliedFilters({
      date: { preset: "CURRENT_MONTH" },
      accountIds: [],
      categoryIds: [],
      paymentModeIds: [],
      refundPolicy: "ORIGINAL_DATE",
    });
    setAdvancedOpen(false);
    setFilterSheetOpen(false);
  }, [workspaceId]);
  const load = useCallback(() => {
    const dateRange =
      appliedFilters.date.preset === "ALL_TIME"
        ? { preset: "ALL_TIME" as const }
        : appliedFilters.date.preset === "CURRENT_MONTH"
          ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
          : appliedFilters.date.preset === "LAST_MONTH"
            ? resolveMobilePeriod({ kind: "LAST_MONTH" })
            : resolveMobilePeriod({
                kind: "CUSTOM",
                from: appliedFilters.date.from,
                through: appliedFilters.date.through,
              });
    return repository.reports(workspaceId, {
      kind: selectedKind,
      dateRange,
      ...(appliedFilters.accountIds.length
        ? { accountIds: appliedFilters.accountIds }
        : {}),
      ...(appliedFilters.categoryIds.length
        ? { categoryIds: appliedFilters.categoryIds }
        : {}),
      ...(appliedFilters.paymentModeIds.length
        ? { paymentModeIds: appliedFilters.paymentModeIds }
        : {}),
      refundPolicy: appliedFilters.refundPolicy,
    });
  }, [repository, workspaceId, selectedKind, appliedFilters]);
  const { data: reportData, loading, error, recovery, retry } = useRepositoryData(
    load,
    refreshToken,
  );
  const optionsLoad = useCallback(
    () => repository.entryOptions(workspaceId),
    [repository, workspaceId],
  );
  const modesLoad = useCallback(
    () => repository.paymentModes(workspaceId),
    [repository, workspaceId],
  );
  const { data: options } = useRepositoryData(optionsLoad, refreshToken);
  const { data: paymentModes } = useRepositoryData(modesLoad, refreshToken);
  const tileLoad = useCallback(
    () =>
      Promise.all([
        repository.sourceAccountExpenses(
          workspaceId,
          appliedFilters.date.preset === "ALL_TIME"
            ? { preset: "ALL_TIME" }
            : appliedFilters.date.preset === "CURRENT_MONTH"
              ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
              : appliedFilters.date.preset === "LAST_MONTH"
                ? resolveMobilePeriod({ kind: "LAST_MONTH" })
                : resolveMobilePeriod({
                    kind: "CUSTOM",
                    from: appliedFilters.date.from,
                    through: appliedFilters.date.through,
                  }),
          {
            ...(appliedFilters.accountIds.length
              ? { accountIds: appliedFilters.accountIds }
              : {}),
            ...(appliedFilters.categoryIds.length
              ? { categoryIds: appliedFilters.categoryIds }
              : {}),
            ...(appliedFilters.paymentModeIds.length
              ? { paymentModeIds: appliedFilters.paymentModeIds }
              : {}),
            refundPolicy: appliedFilters.refundPolicy,
          },
        ),
        repository.reports(workspaceId, {
          kind: "CASH_FLOW",
          dateRange:
            appliedFilters.date.preset === "ALL_TIME"
              ? { preset: "ALL_TIME" }
              : appliedFilters.date.preset === "CURRENT_MONTH"
                ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
                : appliedFilters.date.preset === "LAST_MONTH"
                  ? resolveMobilePeriod({ kind: "LAST_MONTH" })
                  : resolveMobilePeriod({
                      kind: "CUSTOM",
                      from: appliedFilters.date.from,
                      through: appliedFilters.date.through,
                    }),
          ...(appliedFilters.accountIds.length
            ? { accountIds: appliedFilters.accountIds }
            : {}),
          ...(appliedFilters.categoryIds.length
            ? { categoryIds: appliedFilters.categoryIds }
            : {}),
          ...(appliedFilters.paymentModeIds.length
            ? { paymentModeIds: appliedFilters.paymentModeIds }
            : {}),
          refundPolicy: appliedFilters.refundPolicy,
        }),
        repository.reports(workspaceId, {
          kind: "CATEGORY",
          dateRange:
            appliedFilters.date.preset === "ALL_TIME"
              ? { preset: "ALL_TIME" }
              : appliedFilters.date.preset === "CURRENT_MONTH"
                ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
                : appliedFilters.date.preset === "LAST_MONTH"
                  ? resolveMobilePeriod({ kind: "LAST_MONTH" })
                  : resolveMobilePeriod({
                      kind: "CUSTOM",
                      from: appliedFilters.date.from,
                      through: appliedFilters.date.through,
                    }),
          ...(appliedFilters.accountIds.length
            ? { accountIds: appliedFilters.accountIds }
            : {}),
          ...(appliedFilters.categoryIds.length
            ? { categoryIds: appliedFilters.categoryIds }
            : {}),
          ...(appliedFilters.paymentModeIds.length
            ? { paymentModeIds: appliedFilters.paymentModeIds }
            : {}),
          refundPolicy: appliedFilters.refundPolicy,
        }),
        repository.reports(workspaceId, {
          kind: "ACCOUNT_BALANCE",
          dateRange:
            appliedFilters.date.preset === "ALL_TIME"
              ? { preset: "ALL_TIME" }
              : appliedFilters.date.preset === "CURRENT_MONTH"
                ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
                : appliedFilters.date.preset === "LAST_MONTH"
                  ? resolveMobilePeriod({ kind: "LAST_MONTH" })
                  : resolveMobilePeriod({
                      kind: "CUSTOM",
                      from: appliedFilters.date.from,
                      through: appliedFilters.date.through,
                    }),
          ...(appliedFilters.accountIds.length
            ? { accountIds: appliedFilters.accountIds }
            : {}),
          ...(appliedFilters.categoryIds.length
            ? { categoryIds: appliedFilters.categoryIds }
            : {}),
          ...(appliedFilters.paymentModeIds.length
            ? { paymentModeIds: appliedFilters.paymentModeIds }
            : {}),
          refundPolicy: appliedFilters.refundPolicy,
        }),
      ]).then(([accountSpending, cashFlowReports, categoryReports, accountBalanceReports]) => ({
        accountSpending,
        cashFlowReport: cashFlowReports.find((report) => report.kind === "CASH_FLOW"),
        categoryReports,
        accountBalanceReport: accountBalanceReports.find((report) => report.kind === "ACCOUNT_BALANCE"),
      })),
    [repository, workspaceId, appliedFilters],
  );
  const tileState = useRepositoryData(tileLoad, refreshToken);
  const { data: tileData } = tileState;
  const openFilters = (): void => {
    setFilterSheetOpen(true);
  };
  const cancelFilters = (): void => {
    setFilterSheetOpen(false);
  };
  const applyFilters = (filters: ReportFilterState): void => {
    setAppliedFilters(filters);
    setFilterSheetOpen(false);
  };
  const periodLabel = reportPeriodLabel(appliedFilters.date);
  const activeFilterSummary = reportFilterSummary(appliedFilters, options);
  const activeFilterCount = reportActiveFilterCount(appliedFilters);
  const accountSpendingReport = tileData?.accountSpending;
  const cashFlowTileReport = tileData?.cashFlowReport;
  const categoryTileReport = tileData?.categoryReports.find(
    (report) => report.kind === "CATEGORY",
  );
  const accountBalanceTileReport = tileData?.accountBalanceReport;
  const incomeTile = cashFlowTileReport?.summary.income;
  const expenseTile = cashFlowTileReport?.summary.expenses;
  const netCashFlowTile = cashFlowTileReport?.summary.netCashFlow;
  const categoryPresentation =
    categoryTileReport?.categoryComposition ??
    categoryTileReport?.presentation?.categoryComposition;
  const highestCategory =
    categoryPresentation?.rows.find((row) => row.chartRatioBasisPoints > 0) ??
    categoryPresentation?.rows[0];
  const highestCategoryLabel = highestCategory
    ? archivedReportLabel(highestCategory.key, highestCategory.label, options)
    : null;
  const sourceAccountRows = accountSpendingReport?.rows ?? [];
  const highestSourceAccount = sourceAccountRows[0];
  const openReportDetail = (
    kind: ReportKind,
    drillDown?: ReportDrillDownTarget,
  ): void => {
    navigation.navigate(
      "ReportDetail",
      buildReportDetailParams(kind, appliedFilters, drillDown),
    );
  };
  const clearFilters = (): void => {
    setAppliedFilters((filters) => ({
      ...filters,
      accountIds: [],
      categoryIds: [],
      paymentModeIds: [],
      refundPolicy: "ORIGINAL_DATE",
    }));
  };
  const selectedReport = reportData?.find((item) => item.kind === selectedKind);
  const overviewEmpty =
    !loading && !error && !tileState.loading && !tileState.error
      ? selectedReport?.empty === true
      : false;
  const overviewNoFilterMatches = overviewEmpty && activeFilterCount > 0;
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: Math.max(112, tabBarHeight + 48),
          gap: theme.spacing.md,
        }}
      >
        <WorkspaceHeader title="Reports" />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: theme.spacing.sm,
          }}
        >
          <AppText
            variant="caption"
            color={theme.colors.muted}
          >
            {(workspace.name ?? "PERSONAL").toUpperCase()} WORKSPACE
          </AppText>
          <AppText
            variant="caption"
            color={theme.colors.muted}
          >
            {(workspace.currency ?? "INR").toUpperCase()} · {periodLabel.toUpperCase()}
          </AppText>
        </View>
        <MotionCrossFade
          testID="report-summary-cross-fade"
          stateKey={`${periodLabel}|${activeFilterSummary}|${activeFilterCount}|${netCashFlowTile?.amountMinor ?? "loading"}|${incomeTile?.amountMinor ?? "loading"}|${expenseTile?.amountMinor ?? "loading"}`}
        >
        <HeroSurface accessibilityLabel="Reports period and filters">
          <AppText
            variant="caption"
            color={theme.colors.muted}
          >
            MONTHLY SNAPSHOT
          </AppText>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: theme.spacing.md,
            }}
          >
            <View style={{ flex: 1, gap: theme.spacing.xs }}>
              <AppText variant="caption" color={theme.colors.muted}>
                Net cash flow
              </AppText>
              <AppText variant="amount" accessibilityRole="header">
                {netCashFlowTile
                  ? formatMoney(
                      netCashFlowTile.amountMinor,
                      netCashFlowTile.currency,
                      netCashFlowTile.scale,
                      workspace.numberFormat,
                    )
                  : "No data"}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Filters, ${activeFilterCount === 0 ? "no extra filters" : `${activeFilterCount} active`}`}
              onPress={openFilters}
              style={{
                minHeight: 44,
                minWidth: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: theme.spacing.xs,
                paddingHorizontal: theme.spacing.md,
                borderRadius: theme.radius.pill,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              }}
            >
              <MaterialCommunityIcons
                name={activeFilterCount > 0 ? "filter" : "filter-outline"}
                size={18}
                color={theme.colors.text}
              />
              <AppText variant="caption">
                Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}
              </AppText>
            </Pressable>
          </View>
          <AppText variant="caption" color={theme.colors.muted}>
            Active period · {periodLabel}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {activeFilterCount === 0
              ? "No extra filters"
              : `${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}`}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {activeFilterSummary}
          </AppText>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: theme.spacing.md,
              marginTop: theme.spacing.sm,
            }}
          >
            <View style={{ flexBasis: "45%", flexGrow: 1, gap: theme.spacing.xs }}>
              <AppText variant="caption" color={theme.colors.muted}>Income</AppText>
              <AppText variant="heading">
                {incomeTile
                  ? formatMoney(incomeTile.amountMinor, incomeTile.currency, incomeTile.scale, workspace.numberFormat)
                  : "No data"}
              </AppText>
            </View>
            <View style={{ flexBasis: "45%", flexGrow: 1, gap: theme.spacing.xs }}>
              <AppText variant="caption" color={theme.colors.muted}>Spending</AppText>
              <AppText variant="heading">
                {expenseTile
                  ? formatMoney(expenseTile.amountMinor, expenseTile.currency, expenseTile.scale, workspace.numberFormat)
                  : "No data"}
              </AppText>
            </View>
          </View>
          {highestCategoryLabel ? (
            <AppText variant="caption" color={theme.colors.muted}>
              {`${highestCategoryLabel} is the highest spending category`}
            </AppText>
          ) : highestSourceAccount ? (
            <AppText variant="caption" color={theme.colors.muted}>
              {`${archivedReportLabel(highestSourceAccount.key, highestSourceAccount.label, options)} is the highest source account`}
            </AppText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open cash flow"
            onPress={() => openReportDetail("CASH_FLOW")}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <AppText variant="caption">Open cash flow ›</AppText>
          </Pressable>
        </HeroSurface>
        </MotionCrossFade>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: theme.spacing.sm,
          }}
        >
          <AppText variant="heading" accessibilityRole="header">
            Explore reports
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={advancedOpen ? "Hide advanced reports" : "Show advanced reports"}
            onPress={() => setAdvancedOpen((open) => !open)}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: theme.spacing.sm,
            }}
          >
            <AppText variant="caption" color={theme.colors.muted}>
              View all
            </AppText>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open cash flow"
          onPress={() => openReportDetail("CASH_FLOW")}
          style={{
            minHeight: 96,
            justifyContent: "center",
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            padding: theme.spacing.lg,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
              <MaterialCommunityIcons
                name="swap-horizontal"
                size={18}
                color={theme.colors.primary}
              />
              <AppText variant="caption" color={theme.colors.muted}>Money flow</AppText>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={theme.colors.muted}
            />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="heading">Cash flow</AppText>
            <AppText variant="amount">
              {netCashFlowTile
                ? formatMoney(netCashFlowTile.amountMinor, netCashFlowTile.currency, netCashFlowTile.scale, workspace.numberFormat)
                : "No data"}
            </AppText>
          </View>
        </Pressable>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open categories"
            onPress={() => openReportDetail("CATEGORY")}
            style={{
              flexBasis: "48%",
              flexGrow: 1,
              minHeight: 160,
              borderRadius: theme.radius.lg,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              padding: theme.spacing.lg,
              gap: theme.spacing.sm,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
                <MaterialCommunityIcons
                  name="chart-donut"
                  size={18}
                  color={theme.colors.highlight}
                />
                <AppText variant="caption" color={theme.colors.muted}>Spending</AppText>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={18}
                color={theme.colors.muted}
              />
            </View>
            <AppText variant="heading">Categories</AppText>
            <AppText variant="amount">
              {expenseTile
                ? formatMoney(expenseTile.amountMinor, expenseTile.currency, expenseTile.scale, workspace.numberFormat)
                : "No data"}
            </AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              {highestCategoryLabel
                ? `${highestCategoryLabel} is the highest category`
                : "View category spending"}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open accounts"
            onPress={() => openReportDetail("ACCOUNT_BALANCE")}
            style={{
              flexBasis: "48%",
              flexGrow: 1,
              minHeight: 160,
              borderRadius: theme.radius.lg,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              padding: theme.spacing.lg,
              gap: theme.spacing.sm,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
                <MaterialCommunityIcons
                  name="bank-outline"
                  size={18}
                  color={theme.colors.primary}
                />
                <AppText variant="caption" color={theme.colors.muted}>Source accounts</AppText>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={18}
                color={theme.colors.muted}
              />
            </View>
            <AppText variant="heading">Accounts</AppText>
            <AppText variant="amount">
              {accountBalanceTileReport?.status === "available"
                ? `${(accountBalanceTileReport.accountPresentation?.assets.length ?? 0) + (accountBalanceTileReport.accountPresentation?.liabilities.length ?? 0)} accounts`
                : `${sourceAccountRows.length} used`}
            </AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              {highestSourceAccount
                ? `${archivedReportLabel(highestSourceAccount.key, highestSourceAccount.label, options)} has the highest spending`
                : "View exact account spending"}
            </AppText>
          </Pressable>
        </View>

        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="heading" accessibilityRole="header">More reports</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View budgets"
              onPress={() => openReportDetail("BUDGET_VS_ACTUAL")}
              style={{
                flexBasis: "48%",
                flexGrow: 1,
                minHeight: 112,
                justifyContent: "space-between",
                borderRadius: theme.radius.lg,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                padding: theme.spacing.lg,
                gap: theme.spacing.sm,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
                  <MaterialCommunityIcons
                    name="chart-arc"
                    size={18}
                    color={theme.colors.success}
                  />
                  <AppText variant="caption" color={theme.colors.muted}>Plan</AppText>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={18}
                  color={theme.colors.muted}
                />
              </View>
              <AppText variant="heading">Budgets</AppText>
              <AppText variant="caption" color={theme.colors.muted}>View budget progress</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View statements"
              onPress={() => openReportDetail("CREDIT_CARD_OUTSTANDING")}
              style={{
                flexBasis: "48%",
                flexGrow: 1,
                minHeight: 112,
                justifyContent: "space-between",
                borderRadius: theme.radius.lg,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                padding: theme.spacing.lg,
                gap: theme.spacing.sm,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
                  <MaterialCommunityIcons
                    name="credit-card-outline"
                    size={18}
                    color={theme.colors.warning}
                  />
                  <AppText variant="caption" color={theme.colors.muted}>Cards</AppText>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={18}
                  color={theme.colors.muted}
                />
              </View>
              <AppText variant="heading">Statements</AppText>
              <AppText variant="caption" color={theme.colors.muted}>View card context</AppText>
            </Pressable>
          </View>
          {advancedOpen ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
              {MORE_REPORT_OPTIONS.map((option) => (
                <View key={option.kind} style={{ flexBasis: "48%", flexGrow: 1 }}>
                  <Choice
                    label={option.label}
                    icon={option.icon}
                    tone={option.tone}
                    selected={selectedKind === option.kind}
                    onPress={() => openReportDetail(option.kind)}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </View>
        {loading || tileState.loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading reports"
            accessibilityLiveRegion="polite"
          />
        ) : null}
        {overviewEmpty ? (
          <EmptyState
            title={overviewNoFilterMatches ? "No report matches" : "No posted data"}
            description={
              overviewNoFilterMatches
                ? "The selected period and filters have no exact report rows."
                : "There are no posted transactions for reports yet."
            }
            action={
              overviewNoFilterMatches ? (
                <Button
                  label="Clear filters"
                  accessibilityLabel="Clear report filters"
                  variant="secondary"
                  onPress={clearFilters}
                />
              ) : (
                <Button
                  label="Add transaction"
                  accessibilityLabel="Add transaction"
                  onPress={() => navigation.navigate("FastEntry")}
                />
              )
            }
          />
        ) : null}
        {error || tileState.error ? (
          <EmptyState
            title={(error ? recovery?.title : tileState.recovery?.title) ?? "Reports unavailable"}
            description={`${error ? (recovery?.description ?? error) : (tileState.recovery?.description ?? tileState.error)} Retrying reloads report data. No saved data or report choices are changed.`}
            action={
              (error ? recovery?.retryability : tileState.recovery?.retryability) === "non_retryable" ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Restore a compatible backup
                </AppText>
              ) : (
                <Button
                  label="Try again"
                  onPress={error ? retry : tileState.retry}
                />
              )
            }
          />
        ) : null}
      </ScrollView>
      <FloatingActionButton
        onPress={() => navigation.navigate("FastEntry")}
        bottom={tabBarHeight + Math.max(theme.spacing.lg, insets.bottom)}
      />
      <ReportFilterSheet
        open={filterSheetOpen}
        appliedFilters={appliedFilters}
        options={options ?? null}
        paymentModes={paymentModes}
        onCancel={cancelFilters}
        onApply={applyFilters}
      />
    </Screen>
  );
}

type ReportDateFilter = ReportFilterState["date"];
type AppliedReportFilters = ReportFilterState;

type ReportIconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
type ReportIconTone = "primary" | "highlight" | "success" | "warning" | "danger";

const MORE_REPORT_OPTIONS: readonly { kind: ReportKind; label: string; icon: ReportIconName; tone: ReportIconTone }[] = [
  { kind: "INCOME", label: "Income", icon: "arrow-down-bold-circle-outline", tone: "success" },
  { kind: "EXPENSES", label: "Expenses", icon: "arrow-up-bold-circle-outline", tone: "danger" },
  { kind: "MONTHLY_COMPARISON", label: "Monthly comparison", icon: "calendar-month-outline", tone: "highlight" },
  { kind: "YEARLY_COMPARISON", label: "Yearly comparison", icon: "calendar-range", tone: "highlight" },
  { kind: "ACCOUNT_ACTIVITY", label: "Account activity", icon: "bank-outline", tone: "primary" },
  { kind: "PAYMENT_MODE", label: "Payment modes", icon: "credit-card-outline", tone: "warning" },
  { kind: "NET_WORTH", label: "Net worth", icon: "scale-balance", tone: "primary" },
  { kind: "CURRENCY_EXPOSURE", label: "Currency exposure", icon: "currency-usd", tone: "highlight" },
];

function archivedReportLabel(
  id: string,
  label: string,
  options: EntryOptions | null | undefined,
): string {
  if (!options) return label;
  const entry =
    options.accounts.find((item) => item.id === id) ??
    options.incomeCategories.find((item) => item.id === id) ??
    options.expenseCategories.find((item) => item.id === id) ??
    options.paymentModes.find((item) => item.id === id);
  if (entry?.active === false) return `${label} (Archived)`;
  if (
    options.categoryReferences?.some(
      (item) => item.id === id && item.status === "archived",
    )
  ) {
    return `${label} (Archived)`;
  }
  return label;
}

function reportPeriodLabel(date: ReportDateFilter): string {
  if (date.preset === "ALL_TIME") return "All time";
  if (date.preset === "CURRENT_MONTH") {
    return mobilePeriodHeading({ kind: "CURRENT_MONTH" }).heading;
  }
  if (date.preset === "LAST_MONTH") {
    return mobilePeriodHeading({ kind: "LAST_MONTH" }).heading;
  }
  return `${date.from} – ${date.through}`;
}

function reportActiveFilterCount(filters: AppliedReportFilters): number {
  return [
    filters.accountIds.length > 0,
    filters.categoryIds.length > 0,
    filters.paymentModeIds.length > 0,
    filters.refundPolicy !== "ORIGINAL_DATE",
  ].filter(Boolean).length;
}

function reportFilterSummary(
  filters: AppliedReportFilters,
  options: EntryOptions | null | undefined,
): string {
  const accountLabel =
    filters.accountIds.length === 0
      ? "All accounts"
      : (options?.accounts
          .filter((item) => filters.accountIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ?? `${filters.accountIds.length} accounts`);
  const categoryLabel =
    filters.categoryIds.length === 0
      ? "All categories"
      : (options?.incomeCategories
          .concat(options.expenseCategories)
          .filter((item) => filters.categoryIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ?? `${filters.categoryIds.length} categories`);
  const paymentLabel =
    filters.paymentModeIds.length === 0
      ? "All payment modes"
      : (options?.paymentModes
          .filter((item) => filters.paymentModeIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ?? `${filters.paymentModeIds.length} payment modes`);
  const refundLabel =
    filters.refundPolicy === "ORIGINAL_DATE"
      ? "Refunds by original date"
      : "Refunds by refund date";
  return `${accountLabel} · ${categoryLabel} · ${paymentLabel} · ${refundLabel}`;
}

function Choice({
  label,
  icon,
  tone,
  selected,
  onPress,
}: {
  label: string;
  icon: ReportIconName;
  tone: ReportIconTone;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const iconColor = {
    primary: theme.colors.primary,
    highlight: theme.colors.highlight,
    success: theme.colors.success,
    warning: theme.colors.warning,
    danger: theme.colors.danger,
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: theme.spacing.sm,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
        paddingHorizontal: theme.spacing.md,
      }}
    >
      <MaterialCommunityIcons
        name={icon}
        size={18}
        color={selected ? theme.colors.onPrimary : iconColor}
      />
      <AppText
        variant="caption"
        color={selected ? theme.colors.onPrimary : theme.colors.text}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
