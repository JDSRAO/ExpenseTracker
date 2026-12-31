import {
  AppText,
  Button,
  EmptyState,
  ReportBarChart,
  ReportBudgetProgress,
  ReportDonut,
  ReportExactTable,
  Screen,
  useTheme,
  type ReportExactValueRow,
} from "@expense/ui";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReportKind } from "@expense/reporting";
import type { EntryOptions } from "../data/types";
import { formatMoney } from "../data/money";
import { resolveMobilePeriod, mobilePeriodHeading } from "../data/period";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { AccountSpendingChart } from "../components/AccountSpendingChart";
import type {
  ReportDetailParams,
  ReportFilterState,
  RootStackParamList,
} from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { ReportFilterSheet } from "../components/ReportFilterSheet";
import { useReportExport } from "../hooks/useReportExport";
import { categoryPath } from "../data/categories";
import { displayCalendarDate } from "../data/displayFormat";
import { accountTypeLabel } from "../data/accounts";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const REPORT_NAMES: Readonly<Record<ReportKind, string>> = {
  INCOME: "Income",
  EXPENSES: "Expenses",
  CASH_FLOW: "Cash flow",
  ACCOUNT_BALANCE: "Account balances",
  ACCOUNT_ACTIVITY: "Account activity",
  CATEGORY: "Categories",
  PAYMENT_MODE: "Payment modes",
  BUDGET_VS_ACTUAL: "Budget vs actual",
  CREDIT_CARD_OUTSTANDING: "Card outstanding",
  NET_WORTH: "Net worth",
  CURRENCY_EXPOSURE: "Currency exposure",
  MONTHLY_COMPARISON: "Monthly comparison",
  YEARLY_COMPARISON: "Yearly comparison",
};

export function reportDetailTitle(kind: ReportKind): string {
  return REPORT_NAMES[kind];
}

export function ReportDetailScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<{ key: string; name: "ReportDetail"; params: ReportDetailParams }>();
  const { repository, workspaceId, workspace, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { kind, filters, drillDown } = route.params;
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const load = useCallback(
    () => {
      const dateRange =
        filters.date.preset === "ALL_TIME"
          ? { preset: "ALL_TIME" as const }
          : filters.date.preset === "CURRENT_MONTH"
            ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
            : filters.date.preset === "LAST_MONTH"
              ? resolveMobilePeriod({ kind: "LAST_MONTH" })
              : resolveMobilePeriod({
                  kind: "CUSTOM",
                  from: filters.date.from,
                  through: filters.date.through,
                });
      return repository.reports(workspaceId, {
        kind,
        dateRange,
        ...(filters.accountIds.length ? { accountIds: filters.accountIds } : {}),
        ...(filters.categoryIds.length ? { categoryIds: filters.categoryIds } : {}),
        ...(filters.paymentModeIds.length
          ? { paymentModeIds: filters.paymentModeIds }
          : {}),
        refundPolicy: filters.refundPolicy,
      });
    },
    [repository, workspaceId, kind, filters],
  );
  const reportState = useRepositoryData(load, refreshToken);
  const optionsState = useRepositoryData(
    useCallback(
      () => repository.entryOptions(workspaceId),
      [repository, workspaceId],
    ),
    refreshToken,
  );
  const accountsState = useRepositoryData(
    useCallback(
      () => repository.accounts(workspaceId),
      [repository, workspaceId],
    ),
    refreshToken,
  );
  const loadCategoryPaths = useCallback(
    async (report: { parameters: { kind: ReportKind } }): Promise<Record<string, string>> => {
      if (report.parameters.kind !== "CATEGORY") return {};
      const categories = await repository.categories(workspaceId);
      return Object.fromEntries(categories.map((category) => [
        category.id,
        categoryPath(category, categories),
      ]));
    },
    [repository, workspaceId],
  );
  const reportExport = useReportExport(loadCategoryPaths);
  const dateRange =
    filters.date.preset === "ALL_TIME"
      ? { preset: "ALL_TIME" as const }
      : filters.date.preset === "CURRENT_MONTH"
        ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
        : filters.date.preset === "LAST_MONTH"
          ? resolveMobilePeriod({ kind: "LAST_MONTH" })
          : resolveMobilePeriod({
              kind: "CUSTOM",
              from: filters.date.from,
              through: filters.date.through,
            });
  const sourceAccountState = useRepositoryData(
    useCallback(
      () =>
        kind === "ACCOUNT_BALANCE"
          ? repository.sourceAccountExpenses(workspaceId, dateRange, {
              ...(filters.accountIds.length ? { accountIds: filters.accountIds } : {}),
              ...(filters.categoryIds.length ? { categoryIds: filters.categoryIds } : {}),
              ...(filters.paymentModeIds.length ? { paymentModeIds: filters.paymentModeIds } : {}),
              refundPolicy: filters.refundPolicy,
            })
          : Promise.resolve(null),
      [repository, workspaceId, kind, dateRange, filters],
    ),
    refreshToken,
  );
  const transactionState = useRepositoryData(
    useCallback(
      () =>
        kind === "CATEGORY"
          ? repository.transactions(workspaceId, {
              search: "",
              ...(filters.categoryIds.length
                ? { categoryIds: filters.categoryIds }
                : {}),
              ...(filters.accountIds.length
                ? { accountId: filters.accountIds[0] }
                : {}),
              ...(filters.date.preset !== "ALL_TIME"
                ? filters.date.preset === "CUSTOM"
                  ? { startDate: filters.date.from, endDate: filters.date.through }
                  : (() => {
                      const resolved =
                        filters.date.preset === "CURRENT_MONTH"
                          ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
                          : resolveMobilePeriod({ kind: "LAST_MONTH" });
                      return resolved.preset === "CUSTOM"
                        ? { startDate: resolved.from, endDate: resolved.through }
                        : {};
                    })()
                : {}),
              direction: "all",
              sort: "newest",
            })
          : kind === "ACCOUNT_BALANCE"
            ? repository.transactions(workspaceId, {
                search: "",
                ...(filters.accountIds.length
                  ? { accountId: filters.accountIds[0] }
                  : {}),
                ...(filters.categoryIds.length
                  ? { categoryIds: filters.categoryIds }
                  : {}),
                ...(filters.date.preset !== "ALL_TIME"
                  ? filters.date.preset === "CUSTOM"
                    ? { startDate: filters.date.from, endDate: filters.date.through }
                    : (() => {
                        const resolved =
                          filters.date.preset === "CURRENT_MONTH"
                            ? resolveMobilePeriod({ kind: "CURRENT_MONTH" })
                            : resolveMobilePeriod({ kind: "LAST_MONTH" });
                        return resolved.preset === "CUSTOM"
                          ? { startDate: resolved.from, endDate: resolved.through }
                          : {};
                      })()
                  : {}),
                direction: "all",
                sort: "newest",
              })
            : Promise.resolve([]),
      [repository, workspaceId, kind, filters],
    ),
    refreshToken,
  );
  const selectedAccountId =
    drillDown?.kind === "account"
      ? drillDown.accountId
      : filters.accountIds[0];
  const accountActivityState = useRepositoryData(
    useCallback(
      () =>
        kind === "ACCOUNT_BALANCE" && selectedAccountId
          ? repository.accountActivity(selectedAccountId)
          : Promise.resolve([]),
      [repository, kind, selectedAccountId],
    ),
    refreshToken,
  );

  const report = reportState.data?.find((item) => item.kind === kind);
  const options = optionsState.data;
  const periodLabel = reportPeriodLabel(filters);
  const activeFilterCount = reportActiveFilterCount(filters);
  const filterSummary = reportFilterSummary(filters, options);
  const openSourceTransaction = async (
    key: string,
    sourceEntryIds: readonly string[],
    sourceKeys?: readonly string[],
  ): Promise<void> => {
    const reportContext = {
      period: periodLabel,
      reportingCurrency: workspace.currency,
      filters: filterSummary,
    };
    if (kind === "ACCOUNT_BALANCE" && sourceEntryIds.length > 0) {
      try {
        const activity = await repository.accountActivity(key);
        const match = activity.find((item) => sourceEntryIds.includes(item.entryId));
        if (match) {
          navigation.navigate("TransactionDetail", {
            transactionId: match.transactionId,
            reportContext,
          });
          return;
        }
      } catch {
        // Fall through to the transaction-list lookup below.
      }
    }
    const matchingKeys = sourceKeys?.length ? sourceKeys : [key];
    const transaction = transactionState.data?.find((item) =>
      kind === "CATEGORY"
        ? matchingKeys.some((categoryId) => item.categoryIds.includes(categoryId))
        : item.accountIds.includes(key),
    );
    if (transaction) {
      navigation.navigate("TransactionDetail", {
        transactionId: transaction.id,
        reportContext,
      });
    }
  };

  const categoryPresentation =
    report?.categoryComposition ?? report?.presentation?.categoryComposition;
  const accountPresentation =
    report?.accountPresentation ?? report?.presentation?.accountPresentation;
  const budgetPresentation =
    report?.budgetPresentation ?? report?.presentation?.budgetPresentation;
  const categoryRows =
    categoryPresentation?.rows ?? [];
  const selectedCategoryId =
    drillDown?.kind === "category"
      ? drillDown.categoryId
      : filters.categoryIds[0] ??
        categoryRows[0]?.key;
  const selectedCategoryRow =
    categoryRows.find((row) => row.key === selectedCategoryId) ??
    categoryRows[0];
  const selectedCategoryLabel = selectedCategoryRow
    ? archivedReportLabel(
        selectedCategoryRow.key,
        selectedCategoryRow.label,
        options,
      )
    : "All categories";
  const selectedCategoryTransactions =
    transactionState.data?.filter((transaction) =>
      selectedCategoryRow
        ? transaction.categoryIds.includes(selectedCategoryRow.key)
        : true,
    ) ?? [];
  const accountRows = accountPresentation
    ? [...accountPresentation.assets, ...accountPresentation.liabilities]
    : [];
  const selectedAccountRow =
    accountRows.find((row) => row.key === selectedAccountId) ??
    accountRows.find((row) => row.key === sourceAccountState.data?.rows[0]?.key) ??
    accountRows[0];
  const selectedAccount =
    selectedAccountRow
      ? accountsState.data?.find((account) => account.id === selectedAccountRow.key)
      : undefined;

  const exactRows: ReportExactValueRow[] = [];
  if (report) {
    for (const [label, money] of Object.entries(report.summary)) {
      exactRows.push({
        label,
        exactText: formatMoney(
          money.amountMinor,
          money.currency,
          money.scale,
          workspace.numberFormat,
        ),
      });
    }
    if (kind === "ACCOUNT_BALANCE" && accountPresentation) {
      for (const row of [...accountPresentation.assets, ...accountPresentation.liabilities]) {
        const selected = drillDown?.kind === "account" && drillDown.accountId === row.key;
        exactRows.push({
          label: archivedReportLabel(row.key, row.label, options),
          exactText: formatMoney(
            row.exact.amountMinor,
            row.exact.currency,
            row.exact.scale,
            workspace.numberFormat,
          ),
          cue: row.classification === "LIABILITY"
            ? `${selected ? "Selected · " : ""}Liability balance — not period spending`
            : `${selected ? "Selected · " : ""}${row.classification === "ASSET" ? "Asset" : "Account"} balance`,
          ...(row.sourceEntryIds.length > 0
            ? {
                onPress: () => {
                  void openSourceTransaction(row.key, row.sourceEntryIds);
                },
              }
            : {}),
        });
      }
    } else {
      for (const row of report.rows) {
        const money = row.amount.converted;
        const selected = drillDown && (
          (drillDown.kind === "category" && drillDown.categoryId === row.key) ||
          (drillDown.kind === "account" && drillDown.accountId === row.key)
        );
        exactRows.push({
          label: kind === "CATEGORY"
            ? archivedReportLabel(row.key, row.label, options)
            : row.label,
          exactText: formatMoney(
            money.amountMinor,
            money.currency,
            money.scale,
            workspace.numberFormat,
          ),
          ...(selected ? { cue: "Selected drill-down" } : {}),
          ...(kind === "CATEGORY" && row.sourceEntryIds.length > 0
            ? {
                onPress: () => {
                  void openSourceTransaction(row.key, row.sourceEntryIds);
                },
              }
            : kind === "ACCOUNT_BALANCE" && row.sourceEntryIds.length > 0
              ? {
                  onPress: () => {
                    void openSourceTransaction(row.key, row.sourceEntryIds);
                  },
                }
              : {}),
        });
        for (const child of row.childRows ?? []) {
          const childMoney = child.amount.converted;
          exactRows.push({
            label: `${row.label} · ${child.label}`,
            exactText: formatMoney(
              childMoney.amountMinor,
              childMoney.currency,
              childMoney.scale,
              workspace.numberFormat,
            ),
            ...(kind === "CATEGORY" && child.sourceEntryIds.length > 0
              ? {
                  onPress: () => {
                    void openSourceTransaction(child.key, child.sourceEntryIds);
                  },
                }
              : {}),
          });
        }
      }
    }
  }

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
          accessibilityLabel="Report detail"
          style={{
            gap: theme.spacing.xs,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            padding: theme.spacing.lg,
          }}
        >
          <AppText variant="caption" color={theme.colors.muted}>
            Report
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {reportDetailTitle(kind)}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            Reporting currency · {workspace.currency}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            Period · {periodLabel}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            Active filters · {activeFilterCount}
          </AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {filterSummary}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Filters, ${activeFilterCount === 0 ? "no extra filters" : `${activeFilterCount} active`}`}
            onPress={() => setFilterSheetOpen(true)}
            style={{
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: theme.spacing.xs,
              marginTop: theme.spacing.sm,
              borderRadius: theme.radius.pill,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.background,
              paddingHorizontal: theme.spacing.md,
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

        {Platform.OS !== "web" &&
        !reportState.loading &&
        !reportState.error &&
        report &&
        report.status === "available" &&
        !report.empty ? (
          <View
            accessibilityLabel="Report exports"
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: theme.spacing.sm,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export XLSX"
              accessibilityState={{
                disabled: reportExport.phase !== "idle",
                busy: reportExport.phase !== "idle",
              }}
              disabled={reportExport.phase !== "idle"}
              onPress={() => {
                void reportExport.exportReport(report, "xlsx");
              }}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: theme.spacing.sm,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.primary,
                paddingHorizontal: theme.spacing.lg,
                opacity: reportExport.phase !== "idle" ? 0.5 : 1,
              }}
            >
              {reportExport.phase !== "idle" ? (
                <ActivityIndicator color={theme.colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name="file-excel-outline"
                  size={18}
                  color={theme.colors.onPrimary}
                />
              )}
              <AppText variant="caption" color={theme.colors.onPrimary}>Export XLSX</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export PDF"
              accessibilityState={{
                disabled: reportExport.phase !== "idle",
                busy: reportExport.phase !== "idle",
              }}
              disabled={reportExport.phase !== "idle"}
              onPress={() => {
                void reportExport.exportReport(report, "pdf");
              }}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: theme.spacing.sm,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.primary,
                paddingHorizontal: theme.spacing.lg,
                opacity: reportExport.phase !== "idle" ? 0.5 : 1,
              }}
            >
              {reportExport.phase !== "idle" ? (
                <ActivityIndicator color={theme.colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name="file-pdf-box"
                  size={18}
                  color={theme.colors.onPrimary}
                />
              )}
              <AppText variant="caption" color={theme.colors.onPrimary}>Export PDF</AppText>
            </Pressable>
            {reportExport.phase !== "idle" ? (
              <Button
                label="Cancel export"
                accessibilityLabel="Cancel export"
                variant="secondary"
                onPress={reportExport.cancelExport}
              />
            ) : null}
            {reportExport.message ? (
              <AppText
                variant="caption"
                color={theme.colors.muted}
                accessibilityLiveRegion="polite"
              >
                {reportExport.message}
              </AppText>
            ) : null}
            {reportExport.error ? (
              <View style={{ width: "100%", gap: theme.spacing.sm }}>
                <AppText
                  variant="caption"
                  color={theme.colors.danger}
                  accessibilityLiveRegion="assertive"
                >
                  {reportExport.error}
                </AppText>
                {reportExport.retry ? (
                  <Button
                    label="Retry export"
                    accessibilityLabel="Retry export"
                    variant="secondary"
                    onPress={() => {
                      void reportExport.exportReport(
                        reportExport.retry!.report,
                        reportExport.retry!.format,
                      );
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {reportState.loading ? (
          <ActivityIndicator
            accessibilityLabel={`Loading ${reportDetailTitle(kind)}`}
            accessibilityLiveRegion="polite"
          />
        ) : null}

        {reportState.error ? (
          <EmptyState
            title={reportState.recovery?.title ?? "Report unavailable"}
            description={`${reportState.recovery?.description ?? reportState.error} Retry to reload this report.`}
            action={
              reportState.recovery?.retryability === "non_retryable" ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Restore a compatible backup
                </AppText>
              ) : (
                <Button label="Try again" onPress={reportState.retry} />
              )
            }
          />
        ) : null}

        {!reportState.loading &&
        !reportState.error &&
        report?.status === "requires-data" ? (
          <EmptyState
            title={`${reportDetailTitle(kind)} unavailable`}
            description="More report data is needed before this view can be shown."
            action={
              kind === "CATEGORY" ? (
                <Button
                  label="Manage categories"
                  accessibilityLabel="Manage categories"
                  variant="secondary"
                  onPress={() => navigation.navigate("Categories")}
                />
              ) : kind === "ACCOUNT_BALANCE" ? (
                <Button
                  label="Manage accounts"
                  accessibilityLabel="Manage accounts"
                  variant="secondary"
                  onPress={() => navigation.navigate("Accounts")}
                />
              ) : (
                <Button
                  label="Review filters"
                  accessibilityLabel="Review report filters"
                  variant="secondary"
                  onPress={() => setFilterSheetOpen(true)}
                />
              )
            }
          />
        ) : null}

        {!reportState.loading &&
        !reportState.error &&
        report?.status !== "requires-data" &&
        report?.empty ? (
          <EmptyState
            title={activeFilterCount > 0 ? "No report matches" : "No posted data"}
            description={
              activeFilterCount > 0
                ? "The selected period and filters have no exact report rows."
                : "There are no posted transactions for this report yet."
            }
            action={
              activeFilterCount > 0 ? (
                <Button
                  label="Clear filters"
                  accessibilityLabel="Clear report filters"
                  variant="secondary"
                  onPress={() => navigation.setParams({
                    kind,
                    filters: {
                      ...filters,
                      accountIds: [],
                      categoryIds: [],
                      paymentModeIds: [],
                      refundPolicy: "ORIGINAL_DATE",
                    },
                  })}
                />
              ) : kind === "CATEGORY" ? (
                <Button
                  label="Manage categories"
                  accessibilityLabel="Manage categories"
                  variant="secondary"
                  onPress={() => navigation.navigate("Categories")}
                />
              ) : kind === "ACCOUNT_BALANCE" ? (
                <Button
                  label="Manage accounts"
                  accessibilityLabel="Manage accounts"
                  variant="secondary"
                  onPress={() => navigation.navigate("Accounts")}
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

        {!reportState.loading &&
        !reportState.error &&
        report &&
        !report.empty &&
        report.status === "available" ? (
          <View style={{ gap: theme.spacing.md }}>
            {kind === "CATEGORY" && categoryPresentation ? (
              <View style={{ gap: theme.spacing.sm }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose category"
                  onPress={() => setFilterSheetOpen(true)}
                  style={{
                    minHeight: 56,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: theme.spacing.sm,
                    borderRadius: theme.radius.md,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    paddingHorizontal: theme.spacing.lg,
                  }}
                >
                  <AppText variant="heading">{selectedCategoryLabel}</AppText>
                  <MaterialCommunityIcons
                    name="chevron-down"
                    size={20}
                    color={theme.colors.muted}
                  />
                </Pressable>
                {selectedCategoryRow ? (
                  <View
                    accessibilityLabel="Selected category summary"
                    style={{
                      gap: theme.spacing.xs,
                      borderRadius: theme.radius.lg,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface,
                      padding: theme.spacing.lg,
                    }}
                  >
                    <AppText variant="amount" accessibilityRole="header">
                      {formatMoney(
                        selectedCategoryRow.amount.converted.amountMinor,
                        selectedCategoryRow.amount.converted.currency,
                        selectedCategoryRow.amount.converted.scale,
                        workspace.numberFormat,
                      )}
                    </AppText>
                    <AppText variant="caption" color={theme.colors.muted}>
                      {`${Math.round(selectedCategoryRow.chartRatioBasisPoints / 100)}% of total spending`}
                    </AppText>
                  </View>
                ) : null}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: theme.spacing.sm,
                  }}
                >
                  <AppText variant="heading" accessibilityRole="header">
                    Where money went
                  </AppText>
                  <AppText variant="caption" color={theme.colors.muted}>
                    Exact amounts
                  </AppText>
                </View>
                <ReportDonut
                  title="Category composition"
                  items={categoryPresentation.rows.map((row) => ({
                    key: row.key,
                    label: archivedReportLabel(row.key, row.label, options),
                    exactText: formatMoney(
                      row.amount.converted.amountMinor,
                      row.amount.converted.currency,
                      row.amount.converted.scale,
                      workspace.numberFormat,
                    ),
                    ratio: row.chartRatioBasisPoints / 10_000,
                  }))}
                />
                <View style={{ gap: theme.spacing.sm }}>
                  <AppText variant="heading" accessibilityRole="header">
                    Transactions
                  </AppText>
                  {selectedCategoryTransactions.length === 0 ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No matching posted transactions.
                    </AppText>
                  ) : (
                    selectedCategoryTransactions.slice(0, 8).map((transaction) => (
                      <Pressable
                        key={transaction.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${transaction.merchant}, ${transaction.amountLabel}`}
                        onPress={() =>
                          navigation.navigate("TransactionDetail", {
                            transactionId: transaction.id,
                            reportContext: {
                              period: periodLabel,
                              reportingCurrency: workspace.currency,
                              filters: filterSummary,
                            },
                          })
                        }
                        style={{
                          minHeight: 72,
                          justifyContent: "center",
                          borderRadius: theme.radius.md,
                          borderWidth: 1,
                          borderColor: theme.colors.border,
                          backgroundColor: theme.colors.surface,
                          paddingHorizontal: theme.spacing.lg,
                          gap: theme.spacing.xs,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: theme.spacing.sm,
                          }}
                        >
                          <AppText>{transaction.merchant}</AppText>
                          <AppText>{transaction.amountLabel}</AppText>
                        </View>
                        <AppText variant="caption" color={theme.colors.muted}>
                          {displayCalendarDate(transaction.date, workspace.dateFormat)}
                        </AppText>
                      </Pressable>
                    ))
                  )}
                </View>
              </View>
            ) : kind === "ACCOUNT_BALANCE" && accountPresentation ? (
              <View style={{ gap: theme.spacing.md }}>
                <View
                  accessibilityLabel="Selected account summary"
                  style={{
                    gap: theme.spacing.md,
                    borderRadius: theme.radius.lg,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    padding: theme.spacing.lg,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: theme.spacing.md,
                    }}
                  >
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 24,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: theme.colors.primary,
                      }}
                    >
                      <MaterialCommunityIcons
                        name={selectedAccount?.classification === "LIABILITY"
                          ? "credit-card-outline"
                          : "bank"}
                        size={24}
                        color={theme.colors.onPrimary}
                      />
                    </View>
                    <View style={{ flex: 1, gap: theme.spacing.xs }}>
                      <AppText variant="heading">
                        {selectedAccount?.name ??
                          selectedAccountRow?.label ??
                          "Selected account"}
                      </AppText>
                      <AppText variant="caption" color={theme.colors.muted}>
                        {selectedAccount
                          ? `${accountTypeLabel(selectedAccount.type)} · ${selectedAccount.currency}`
                          : workspace.currency}
                      </AppText>
                    </View>
                  </View>
                  {selectedAccountRow ? (
                    <View style={{ gap: theme.spacing.xs }}>
                      <AppText variant="amount" accessibilityRole="header">
                        {formatMoney(
                          selectedAccountRow.exact.amountMinor,
                          selectedAccountRow.exact.currency,
                          selectedAccountRow.exact.scale,
                          workspace.numberFormat,
                        )}
                      </AppText>
                      <AppText variant="caption" color={theme.colors.muted}>
                        {selectedAccount?.classification === "LIABILITY"
                          ? "Outstanding balance"
                          : selectedAccount?.availableCreditLabel
                            ? "Available credit"
                            : "Available balance"}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <View style={{ gap: theme.spacing.sm }}>
                  <AppText variant="heading" accessibilityRole="header">
                    Recent activity
                  </AppText>
                  {accountActivityState.loading ? (
                    <ActivityIndicator
                      accessibilityLabel="Loading account activity"
                    />
                  ) : accountActivityState.data?.length === 0 ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      No posted account activity yet.
                    </AppText>
                  ) : (
                    accountActivityState.data?.slice(0, 8).map((activity) => (
                      <Pressable
                        key={activity.entryId}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${activity.memo || activity.kind}, ${activity.amountLabel}`}
                        onPress={() =>
                          navigation.navigate("TransactionDetail", {
                            transactionId: activity.transactionId,
                            reportContext: {
                              period: periodLabel,
                              reportingCurrency: workspace.currency,
                              filters: filterSummary,
                            },
                          })
                        }
                        style={{
                          minHeight: 72,
                          justifyContent: "center",
                          borderRadius: theme.radius.md,
                          borderWidth: 1,
                          borderColor: theme.colors.border,
                          backgroundColor: theme.colors.surface,
                          paddingHorizontal: theme.spacing.lg,
                          gap: theme.spacing.xs,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: theme.spacing.sm,
                          }}
                        >
                          <AppText>{activity.memo || activity.kind}</AppText>
                          <AppText>{activity.amountLabel}</AppText>
                        </View>
                        <AppText variant="caption" color={theme.colors.muted}>
                          {displayCalendarDate(activity.financialDate, workspace.dateFormat)}
                        </AppText>
                      </Pressable>
                    ))
                  )}
                </View>
                {selectedAccountRow ? (
                  <Button
                    label="Account details"
                    accessibilityLabel="Account details"
                    variant="secondary"
                    onPress={() =>
                      navigation.navigate("AccountSummary", {
                        accountId: selectedAccountRow.key,
                      })
                    }
                  />
                ) : null}
                {sourceAccountState.data ? (
                  <View
                    accessibilityLabel="Source account spending context"
                    style={{ gap: theme.spacing.sm }}
                  >
                    <AppText variant="heading" accessibilityRole="header">
                      Source-account spending
                    </AppText>
                    <AccountSpendingChart
                      rows={sourceAccountState.data.rows}
                      numberFormat={workspace.numberFormat}
                      archivedAccountIds={
                        new Set(
                          options?.accounts
                            .filter((item) => item.active === false)
                            .map((item) => item.id) ?? [],
                        )
                      }
                      onItemPress={(row) => {
                        void openSourceTransaction(row.key, row.sourceEntryIds);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : kind === "BUDGET_VS_ACTUAL" && budgetPresentation ? (
              <View style={{ gap: theme.spacing.sm }}>
                {budgetPresentation.bars.map((row) => (
                  <ReportBudgetProgress
                    key={row.key}
                    label={archivedReportLabel(row.key, row.label, options)}
                    actualText={formatMoney(
                      row.actual.amountMinor,
                      row.actual.currency,
                      row.actual.scale,
                      workspace.numberFormat,
                    )}
                    allocatedText={formatMoney(
                      row.allocated.amountMinor,
                      row.allocated.currency,
                      row.allocated.scale,
                      workspace.numberFormat,
                    )}
                    remainingText={formatMoney(
                      row.remaining.amountMinor,
                      row.remaining.currency,
                      row.remaining.scale,
                      workspace.numberFormat,
                    )}
                    visualRatioBasisPoints={row.visualRatioBasisPoints}
                    status={row.status}
                  />
                ))}
              </View>
            ) : (
              <ReportBarChart
                title={`${reportDetailTitle(kind)} chart`}
                items={report.rows.map((row) => {
                  const money = row.amount.converted;
                  return {
                    label: row.label,
                    exactText: formatMoney(
                      money.amountMinor,
                      money.currency,
                      money.scale,
                      workspace.numberFormat,
                    ),
                    ratio: (row.chartRatioBasisPoints ?? 0) / 10_000,
                    cue:
                      drillDown &&
                      ((drillDown.kind === "category" &&
                        drillDown.categoryId === row.key) ||
                        (drillDown.kind === "account" &&
                          drillDown.accountId === row.key))
                        ? "Selected drill-down"
                        : "Exact value",
                  };
                })}
              />
            )}

            <ReportExactTable
              rows={exactRows}
              currencyLabel={workspace.currency}
              accessibilityLabel={`Exact values for ${reportDetailTitle(kind)} in ${workspace.currency}`}
            />

            {kind === "CATEGORY" ? (
              <Button
                label="Manage categories"
                accessibilityLabel="Manage categories"
                variant="secondary"
                onPress={() => navigation.navigate("Categories")}
              />
            ) : kind === "ACCOUNT_BALANCE" ? (
              <Button
                label="Manage accounts"
                accessibilityLabel="Manage accounts"
                variant="secondary"
                onPress={() => navigation.navigate("Accounts")}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <ReportFilterSheet
        open={filterSheetOpen}
        appliedFilters={filters}
        options={optionsState.data ?? null}
        paymentModes={optionsState.data?.paymentModes}
        onCancel={() => setFilterSheetOpen(false)}
        onApply={(nextFilters) => {
          setFilterSheetOpen(false);
          navigation.setParams({ kind, filters: nextFilters, drillDown });
        }}
      />
    </Screen>
  );
}

function reportPeriodLabel(filters: ReportFilterState): string {
  if (filters.date.preset === "ALL_TIME") return "All time";
  if (filters.date.preset === "CURRENT_MONTH") {
    return mobilePeriodHeading({ kind: "CURRENT_MONTH" }).heading;
  }
  if (filters.date.preset === "LAST_MONTH") {
    return mobilePeriodHeading({ kind: "LAST_MONTH" }).heading;
  }
  return `${filters.date.from} – ${filters.date.through}`;
}

function reportActiveFilterCount(filters: ReportFilterState): number {
  return [
    filters.accountIds.length > 0,
    filters.categoryIds.length > 0,
    filters.paymentModeIds.length > 0,
    filters.refundPolicy !== "ORIGINAL_DATE",
  ].filter(Boolean).length;
}

function reportFilterSummary(
  filters: ReportFilterState,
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
      : (options?.expenseCategories
          .filter((item) => filters.categoryIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ??
        options?.incomeCategories
          .filter((item) => filters.categoryIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ??
        `${filters.categoryIds.length} categories`);
  const paymentLabel =
    filters.paymentModeIds.length === 0
      ? "All payment modes"
      : (options?.paymentModes
          .filter((item) => filters.paymentModeIds.includes(item.id))
          .map((item) => item.name)
          .join(", ") ?? `${filters.paymentModeIds.length} payment modes`);
  return `${accountLabel} · ${categoryLabel} · ${paymentLabel} · ${
    filters.refundPolicy === "ORIGINAL_DATE"
      ? "Refunds by original date"
      : "Refunds by refund date"
  }`;
}

function archivedReportLabel(
  id: string,
  label: string,
  options: EntryOptions | null | undefined,
): string {
  if (!options) return label;
  const entry =
    options.accounts.find((item) => item.id === id) ??
    options.expenseCategories.find((item) => item.id === id) ??
    options.incomeCategories.find((item) => item.id === id) ??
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
