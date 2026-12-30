import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  FloatingActionButton,
  HeroSurface,
  LedgerGroup,
  ReportAccountBalance,
  ReportBarChart,
  ReportBudgetProgress,
  ReportDonut,
  Row,
  ReportChartFrame,
  Screen,
  useTheme,
} from "@expense/ui";
import {
  exportReportEnvelope,
  ExportError,
  type ReportExportFormat,
} from "@expense/import-export";
import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import * as FileSystemLegacy from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { ExecutableReportRow, ReportKind } from "@expense/reporting";
import type { NumberFormatPreset } from "@expense/domain";
import type { EntryOptions, ReportView } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { formatMoney } from "../data/money";
import { categoryPath } from "../data/categories";
import { base64ToBytes } from "../data/mediaBackup";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { AccountSpendingChart } from "../components/AccountSpendingChart";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import {
  mobilePeriodHeading,
  resolveMobilePeriod,
  validateCustomRange,
} from "../data/period";

export function ReportsScreen(): React.JSX.Element {
  const { repository, workspaceId, workspace, refreshToken } = useFinance();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarHeight = useBottomTabBarHeight();
  const [expanded, setExpanded] = useState<string | null>(null);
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
  const [draftFilters, setDraftFilters] =
    useState<AppliedReportFilters>(appliedFilters);
  const [exportPhase, setExportPhase] = useState<
    "idle" | "generating" | "writing" | "sharing"
  >("idle");
  const [exportMessage, setExportMessage] = useState("");
  const [exportError, setExportError] = useState("");
  const [exportRetry, setExportRetry] = useState<{
    report: ReportView;
    format: ReportExportFormat;
  } | null>(null);
  const exportAttempt = useRef(0);
  const previousWorkspaceId = useRef(workspaceId);
  useEffect(() => {
    if (previousWorkspaceId.current === workspaceId) return;
    previousWorkspaceId.current = workspaceId;
    exportAttempt.current += 1;
    setSelectedKind("CASH_FLOW");
    setAppliedFilters({
      date: { preset: "CURRENT_MONTH" },
      accountIds: [],
      categoryIds: [],
      paymentModeIds: [],
      refundPolicy: "ORIGINAL_DATE",
    });
    setDraftFilters({
      date: { preset: "CURRENT_MONTH" },
      accountIds: [],
      categoryIds: [],
      paymentModeIds: [],
      refundPolicy: "ORIGINAL_DATE",
    });
    setExpanded(null);
    setAdvancedOpen(false);
    setFilterSheetOpen(false);
    setExportPhase("idle");
    setExportMessage("");
    setExportError("");
    setExportRetry(null);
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
  const { data, loading, error, recovery, retry } = useRepositoryData(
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
        ),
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
      ]).then(([accountSpending, categoryReports]) => ({
        accountSpending,
        categoryReports,
      })),
    [repository, workspaceId, appliedFilters],
  );
  const { data: tileData } = useRepositoryData(tileLoad, refreshToken);
  const exportReport = useCallback(
    async (report: ReportView, format: ReportExportFormat): Promise<void> => {
      if (Platform.OS === "web") {
        setExportError("Exports are supported on Android and iOS only.");
        setExportRetry(null);
        return;
      }
      const attempt = exportAttempt.current + 1;
      exportAttempt.current = attempt;
      setExportPhase("generating");
      setExportMessage("");
      setExportError("");
      setExportRetry({ report, format });
      let stage: "font" | "generate" | "write" | "share" = "generate";
      try {
        let fontBytes: Uint8Array | undefined;
        if (format === "pdf") {
          stage = "font";
          const fontAsset = Asset.fromModule(
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            require("../../assets/fonts/NotoSans-Regular.ttf"),
          );
          await fontAsset.downloadAsync();
          const fontUri = fontAsset.localUri ?? fontAsset.uri;
          const base64 = await FileSystemLegacy.readAsStringAsync(fontUri, {
            encoding: FileSystemLegacy.EncodingType.Base64,
          });
          fontBytes = base64ToBytes(base64);
        }
        if (exportAttempt.current !== attempt) return;
        stage = "generate";
        // Full category paths are metadata only (CATEGORY reports); row keys stay ledger category IDs.
        const categoryViews =
          report.parameters.kind === "CATEGORY"
            ? await repository.categories(workspaceId)
            : [];
        const categoryPaths = Object.fromEntries(
          categoryViews.map((category) => [
            category.id,
            categoryPath(category, categoryViews),
          ]),
        );
        const result = await exportReportEnvelope({
          envelope: {
            parameters: report.parameters,
            generatedAt: report.generatedAt,
            filterSummary: report.filterSummary,
            summary: report.summary,
            rows: report.rows,
            empty: report.empty,
            schemaVersion: report.schemaVersion ?? 1,
          },
          format,
          ...(fontBytes ? { fontBytes } : {}),
          ...(categoryViews.length > 0 ? { categoryPaths } : {}),
        });
        if (exportAttempt.current !== attempt) return;
        stage = "write";
        setExportPhase("writing");
        let temporaryFile: File | null = null;
        try {
          temporaryFile = new File(Paths.cache, result.fileName);
          temporaryFile.create({ overwrite: true });
          temporaryFile.write(result.bytes);
        } catch {
          throw new ExportError(
            "EXPORT_WRITE_FAILED",
            "Could not create or write the temporary export file.",
          );
        }
        if (exportAttempt.current !== attempt) return;
        stage = "share";
        setExportPhase("sharing");
        try {
          await Sharing.shareAsync(temporaryFile.uri, {
            dialogTitle: `Share ${report.name}`,
            mimeType: result.mimeType,
            UTI: result.uti,
          });
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "";
          if (/cancel|dismiss/i.test(message)) {
            throw new ExportError(
              "EXPORT_SHARE_CANCELLED",
              "Sharing was cancelled.",
            );
          }
          throw new ExportError(
            "EXPORT_SHARE_FAILED",
            "Sharing is unavailable or could not be opened.",
          );
        }
        if (exportAttempt.current !== attempt) return;
        setExportPhase("idle");
        setExportMessage(
          `${format.toUpperCase()} export is ready. Confirm that you saved or shared the file.`,
        );
        setExportRetry(null);
      } catch (cause) {
        if (exportAttempt.current !== attempt) return;
        setExportPhase("idle");
        if (cause instanceof ExportError) {
          if (cause.code === "EXPORT_SHARE_CANCELLED") {
            setExportMessage(
              "Sharing cancelled. The temporary export remains in app cache.",
            );
            setExportRetry(null);
            return;
          }
          if (cause.code === "EXPORT_FONT_MISSING" && stage === "font") {
            setExportError(
              "PDF font is unavailable. Retry after app resources are available.",
            );
            return;
          }
          const messages: Readonly<Record<ExportError["code"], string>> = {
            EXPORT_INVALID_REPORT:
              "The report is invalid. Regenerate the report before retrying.",
            EXPORT_LIMIT_EXCEEDED:
              "The report is too large. Narrow the filters and retry.",
            EXPORT_FONT_MISSING:
              "PDF font is unavailable. Retry after app resources are available.",
            EXPORT_SERIALIZATION_FAILED:
              "The export could not be created. Retry or report the app issue.",
            EXPORT_OUTPUT_TOO_LARGE:
              "The export is too large. Narrow the filters and retry.",
            EXPORT_WRITE_FAILED: "Check available storage, then retry.",
            EXPORT_SHARE_CANCELLED: "Sharing cancelled.",
            EXPORT_SHARE_FAILED:
              "Sharing is unavailable. Retry or save locally where supported.",
            EXPORT_PLATFORM_UNSUPPORTED:
              "Exports are supported on Android and iOS only.",
          };
          setExportError(messages[cause.code]);
        } else {
          setExportError(
            stage === "font"
              ? "PDF font is unavailable. Retry after app resources are available."
              : "The export could not be completed. Retry or narrow the report filters.",
          );
        }
      }
    },
    [repository, workspaceId],
  );
  const cancelExport = useCallback(() => {
    exportAttempt.current += 1;
    setExportPhase("idle");
    setExportMessage("Export cancelled.");
    setExportError("");
    setExportRetry(null);
  }, []);
  let customRangeError = "";
  if (draftFilters.date.preset === "CUSTOM") {
    const validation = validateCustomRange({
      kind: "CUSTOM",
      from: draftFilters.date.from,
      through: draftFilters.date.through,
    });
    if (!validation.valid) customRangeError = validation.error;
  }
  const openFilters = (): void => {
    setDraftFilters(appliedFilters);
    setFilterSheetOpen(true);
  };
  const cancelFilters = (): void => {
    setDraftFilters(appliedFilters);
    setFilterSheetOpen(false);
  };
  const applyFilters = (): void => {
    if (draftFilters.date.preset === "CUSTOM" && customRangeError) return;
    setAppliedFilters(draftFilters);
    setFilterSheetOpen(false);
  };
  const periodLabel = reportPeriodLabel(appliedFilters.date);
  const activeFilterSummary = reportFilterSummary(appliedFilters, options);
  const activeFilterCount = reportActiveFilterCount(appliedFilters);
  const selectedName =
    REPORT_OPTIONS.find((option) => option.kind === selectedKind)?.label ??
    "Report";
  const selectedReport = data?.find((report) => report.kind === selectedKind);
  const reportOutputAvailable =
    !loading && !error && selectedReport?.status === "available";
  const exportAvailable =
    reportOutputAvailable &&
    !selectedReport.empty &&
    selectedReport.rows.length > 0 &&
    Platform.OS !== "web";
  const accountSpendingReport = tileData?.accountSpending;
  const categoryTileReport = tileData?.categoryReports.find(
    (report) => report.kind === "CATEGORY",
  );
  const categoryTileValue = categoryTileReport
    ? reportTileExactValue(categoryTileReport, workspace.numberFormat)
    : "View category spending";
  const categoryPresentation = categoryTileReport
    ? selectedReportPresentation(
        categoryTileReport,
        workspace.numberFormat,
        options,
      )
    : null;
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
        <HeroSurface accessibilityLabel="Reports period and filters">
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
                Selected report
              </AppText>
              <AppText variant="heading">{selectedName}</AppText>
              {!loading &&
              !error &&
              selectedReport?.status === "available" &&
              selectedReport.highlights?.[0] ? (
                <AppText variant="amount">
                  {selectedReport.highlights[0]}
                </AppText>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Filters, ${activeFilterCount === 0 ? "no extra filters" : `${activeFilterCount} active`}`}
              onPress={openFilters}
              style={{
                minHeight: 44,
                minWidth: 44,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: theme.spacing.md,
                borderRadius: theme.radius.pill,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              }}
            >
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
        </HeroSurface>

        <Card>
          <View style={{ gap: theme.spacing.xs }}>
            <AppText variant="heading" accessibilityRole="header">
              Spending by category
            </AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              Selected period · {periodLabel}
            </AppText>
            {categoryTileReport ? (
              <AppText variant="caption" color={theme.colors.muted}>
                Currency: {mixedCurrencyLabel(categoryTileReport)}
              </AppText>
            ) : null}
          </View>
          {categoryPresentation?.chart ? (
            <View style={{ marginTop: theme.spacing.sm }}>
              {categoryPresentation.chart}
            </View>
          ) : categoryPresentation?.exactRows.length ? (
            <View
              style={{
                marginTop: theme.spacing.sm,
                gap: theme.spacing.sm,
              }}
            >
              {categoryPresentation.exactRows.map((row) => (
                <View
                  key={`${row.label}-${row.exactText}`}
                  style={{ gap: theme.spacing.xs }}
                >
                  <AppText>{row.label}</AppText>
                  <AppText variant="amount">{row.exactText}</AppText>
                  {row.cue ? (
                    <AppText variant="caption" color={theme.colors.muted}>
                      {row.cue}
                    </AppText>
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <View
              style={{
                minHeight: 88,
                justifyContent: "center",
                gap: theme.spacing.xs,
              }}
            >
              <AppText variant="amount">{categoryTileValue}</AppText>
              <AppText variant="caption" color={theme.colors.muted}>
                No category chart data matches these filters.
              </AppText>
              <Button
                label="Manage categories"
                variant="secondary"
                onPress={() => navigation.navigate("Categories")}
              />
            </View>
          )}
        </Card>

        <Card>
          <View style={{ gap: theme.spacing.xs }}>
            <AppText variant="heading" accessibilityRole="header">
              Accounts
            </AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              Spending · {periodLabel}
            </AppText>
          </View>
          {accountSpendingReport &&
          !accountSpendingReport.empty &&
          accountSpendingReport.rows.length > 0 ? (
            <View style={{ marginTop: theme.spacing.sm }}>
              <AccountSpendingChart
                rows={accountSpendingReport.rows}
                numberFormat={workspace.numberFormat}
                archivedAccountIds={
                  new Set(
                    (options?.accounts ?? [])
                      .filter((account) => account.active === false)
                      .map((account) => account.id),
                  )
                }
              />
            </View>
          ) : (
            <View
              style={{
                minHeight: 88,
                justifyContent: "center",
                gap: theme.spacing.xs,
              }}
            >
              <AppText variant="caption" color={theme.colors.muted}>
                No account spending matches this period and filters.
              </AppText>
              <Button
                label="Manage accounts"
                variant="secondary"
                onPress={() => navigation.navigate("Accounts")}
              />
            </View>
          )}
        </Card>

        <LedgerGroup title="Detailed reports">
          <View style={{ padding: theme.spacing.sm, gap: theme.spacing.sm }}>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: theme.spacing.sm,
              }}
            >
              {QUICK_REPORT_OPTIONS.map((option) => (
                <View
                  key={option.kind}
                  style={{ flexBasis: "48%", flexGrow: 1 }}
                >
                  <Choice
                    label={option.label}
                    selected={selectedKind === option.kind}
                    onPress={() => setSelectedKind(option.kind)}
                  />
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                advancedOpen ? "Hide advanced reports" : "Show advanced reports"
              }
              onPress={() => setAdvancedOpen((open) => !open)}
              style={{
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: theme.radius.md,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              }}
            >
              <AppText variant="caption">
                {advancedOpen ? "Hide advanced reports" : "More reports"}
              </AppText>
            </Pressable>
            {advancedOpen ? (
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: theme.spacing.sm,
                }}
              >
                {MORE_REPORT_OPTIONS.map((option) => (
                  <View
                    key={option.kind}
                    style={{ flexBasis: "48%", flexGrow: 1 }}
                  >
                    <Choice
                      label={option.label}
                      selected={selectedKind === option.kind}
                      onPress={() => {
                        setSelectedKind(option.kind);
                        setAdvancedOpen(false);
                      }}
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </LedgerGroup>
        {loading ? (
          <ActivityIndicator accessibilityLabel="Loading reports" />
        ) : null}
        {error ? (
          <EmptyState
            title={recovery?.title ?? "Reports unavailable"}
            description={`${recovery?.description ?? error} Retrying reloads report data. No saved data or report choices are changed.`}
            action={
              recovery?.retryability === "non_retryable" ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Restore a compatible backup
                </AppText>
              ) : (
                <Button label="Try again" onPress={retry} />
              )
            }
          />
        ) : null}
        {exportPhase !== "idle" ? (
          <Card>
            <AppText variant="caption">
              {exportPhase === "generating"
                ? "Generating export…"
                : exportPhase === "writing"
                  ? "Writing temporary export file…"
                  : "Opening share sheet…"}
            </AppText>
            <Button
              label="Cancel export"
              variant="secondary"
              onPress={cancelExport}
            />
          </Card>
        ) : null}
        {exportMessage ? (
          <EmptyState title="Export" description={exportMessage} />
        ) : null}
        {exportError ? (
          <EmptyState
            title="Export failed"
            description={exportError}
            action={
              exportRetry ? (
                <Button
                  label="Retry export"
                  variant="secondary"
                  onPress={() =>
                    void exportReport(exportRetry.report, exportRetry.format)
                  }
                />
              ) : undefined
            }
          />
        ) : null}
        {!loading && !error && selectedReport ? (
          <Card>
            {selectedReport.status === "available" && !selectedReport.empty ? (
              <Button
                label={
                  expanded === selectedReport.id
                    ? "Close summary"
                    : "View local summary"
                }
                variant="secondary"
                onPress={() =>
                  setExpanded(
                    expanded === selectedReport.id ? null : selectedReport.id,
                  )
                }
              />
            ) : null}
            {selectedReport.status === "requires-data" ? (
              <AppText variant="caption" color={theme.colors.muted}>
                No posted data is available for this report in the selected
                workspace.
              </AppText>
            ) : null}
            {selectedReport.status === "available" && selectedReport.empty ? (
              <View style={{ gap: theme.spacing.sm }}>
                <AppText variant="caption" color={theme.colors.muted}>
                  No posted data matches these report filters.
                </AppText>
                {selectedReport.kind === "CATEGORY" ? (
                  <Button
                    label="Manage categories"
                    accessibilityLabel="Manage categories"
                    variant="secondary"
                    onPress={() => navigation.navigate("Categories")}
                  />
                ) : null}
                {selectedReport.kind === "ACCOUNT_BALANCE" ? (
                  <Button
                    label="Manage accounts"
                    accessibilityLabel="Manage accounts"
                    variant="secondary"
                    onPress={() => navigation.navigate("Accounts")}
                  />
                ) : null}
              </View>
            ) : null}
            <View
              style={{
                paddingHorizontal: theme.spacing.sm,
                paddingBottom: theme.spacing.sm,
                gap: theme.spacing.sm,
              }}
            >
              {exportAvailable ? (
                <Row>
                  <Button
                    label="Export XLSX"
                    variant="secondary"
                    disabled={exportPhase !== "idle"}
                    onPress={() => void exportReport(selectedReport, "xlsx")}
                  />
                  <Button
                    label="Export PDF"
                    variant="secondary"
                    disabled={exportPhase !== "idle"}
                    onPress={() => void exportReport(selectedReport, "pdf")}
                  />
                </Row>
              ) : null}
              {Platform.OS === "web" &&
              selectedReport.status === "available" &&
              !selectedReport.empty &&
              selectedReport.rows.length > 0 ? (
                <AppText variant="caption">
                  XLSX and PDF exports are unavailable on web. Use Android or
                  iOS.
                </AppText>
              ) : null}
              {selectedReport.status === "available" &&
              (selectedReport.empty || selectedReport.rows.length === 0) ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Export is unavailable because this report has no data to
                  export.
                </AppText>
              ) : null}
              {selectedReport.status === "requires-data" ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Export is unavailable until the report has linked data.
                </AppText>
              ) : null}
            </View>
            {selectedReport.status === "available" &&
            (selectedReport.kind === "CASH_FLOW" ||
              selectedReport.kind === "BUDGET_VS_ACTUAL" ||
              selectedReport.kind === "ACCOUNT_BALANCE") &&
            !selectedReport.empty &&
            selectedReport.rows.length > 0
              ? (() => {
                  const presentation = selectedReportPresentation(
                    selectedReport,
                    workspace.numberFormat,
                    options,
                  );
                  return (
                    <View>
                      <ReportChartFrame
                        chart={presentation.chart}
                        contract={{
                          title: selectedReport.name,
                          currencyLabel: mixedCurrencyLabel(selectedReport),
                          filterSummary: selectedReport.filterSummary,
                          status: "ready",
                          readingLabel: `${selectedReport.name} chart and exact report summary`,
                          exactRows: presentation.exactRows,
                        }}
                      />
                    </View>
                  );
                })()
              : null}
            {expanded === selectedReport.id &&
            !(
              selectedReport.kind === "CASH_FLOW" ||
              selectedReport.kind === "CATEGORY" ||
              selectedReport.kind === "BUDGET_VS_ACTUAL" ||
              selectedReport.kind === "ACCOUNT_BALANCE"
            ) ? (
              <View>
                <ReportChartFrame
                  contract={{
                    title: selectedReport.name,
                    currencyLabel: mixedCurrencyLabel(selectedReport),
                    filterSummary: selectedReport.filterSummary,
                    status:
                      selectedReport.status === "requires-data"
                        ? "requires-data"
                        : selectedReport.empty
                          ? "empty"
                          : "ready",
                    readingLabel: `${selectedReport.name} exact report summary`,
                    exactRows: selectedReport.rows.map((row) => {
                      const exactText = formatMoney(
                        row.amount.converted.amountMinor,
                        row.amount.converted.currency,
                        row.amount.converted.scale,
                        workspace.numberFormat,
                      );
                      const sign =
                        row.amount.converted.amountMinor < 0
                          ? "Negative"
                          : row.amount.converted.amountMinor > 0
                            ? "Positive"
                            : "Zero";
                      return {
                        label: row.label,
                        exactText,
                        cue: `${sign} signed value`,
                        accessibilityLabel: `${row.label}: ${exactText}, ${sign} signed value`,
                      };
                    }),
                  }}
                />
              </View>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
      <FloatingActionButton
        onPress={() => navigation.navigate("FastEntry")}
        bottom={tabBarHeight + Math.max(theme.spacing.lg, insets.bottom)}
      />
      <Modal
        animationType="slide"
        presentationStyle="pageSheet"
        visible={filterSheetOpen}
        onRequestClose={cancelFilters}
      >
        <View
          accessibilityViewIsModal
          style={{
            flex: 1,
            backgroundColor: theme.colors.background,
            paddingHorizontal: theme.spacing.lg,
            paddingTop: Math.max(theme.spacing.lg, insets.top),
            paddingBottom: Math.max(theme.spacing.lg, insets.bottom),
          }}
        >
          <Row style={{ marginBottom: theme.spacing.md }}>
            <AppText variant="heading" accessibilityRole="header">
              Report filters
            </AppText>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={cancelFilters}
            />
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: 8 }}
          >
            <FilterChoices
              label="Date"
              choices={[
                {
                  label: "All time",
                  selected: draftFilters.date.preset === "ALL_TIME",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      date: { preset: "ALL_TIME" },
                    })),
                },
                {
                  label: "This month",
                  selected: draftFilters.date.preset === "CURRENT_MONTH",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      date: { preset: "CURRENT_MONTH" },
                    })),
                },
                {
                  label: "Last month",
                  selected: draftFilters.date.preset === "LAST_MONTH",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      date: { preset: "LAST_MONTH" },
                    })),
                },
                {
                  label: "Custom range",
                  selected: draftFilters.date.preset === "CUSTOM",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      date:
                        current.date.preset === "CUSTOM"
                          ? current.date
                          : { preset: "CUSTOM", from: "", through: "" },
                    })),
                },
              ]}
            />
            {draftFilters.date.preset === "CUSTOM" ? (
              <View style={{ gap: theme.spacing.sm }}>
                <Field
                  label="Start date"
                  value={draftFilters.date.from}
                  onChangeText={(value) =>
                    setDraftFilters((current) => ({
                      ...current,
                      date: {
                        preset: "CUSTOM",
                        from: value,
                        through:
                          current.date.preset === "CUSTOM"
                            ? current.date.through
                            : "",
                      },
                    }))
                  }
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                />
                <Field
                  label="End date"
                  value={draftFilters.date.through}
                  onChangeText={(value) =>
                    setDraftFilters((current) => ({
                      ...current,
                      date: {
                        preset: "CUSTOM",
                        from:
                          current.date.preset === "CUSTOM"
                            ? current.date.from
                            : "",
                        through: value,
                      },
                    }))
                  }
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  error={customRangeError}
                />
              </View>
            ) : null}
            {options ? (
              <FilterChoices
                label="Accounts"
                choices={[
                  {
                    label: "All accounts",
                    selected: draftFilters.accountIds.length === 0,
                    onPress: () =>
                      setDraftFilters((current) => ({
                        ...current,
                        accountIds: [],
                      })),
                  },
                  ...options.accounts.map((account) => ({
                    label: archivedEntryLabel(account.name, account.active),
                    selected: draftFilters.accountIds.includes(account.id),
                    onPress: () =>
                      setDraftFilters((current) => ({
                        ...current,
                        accountIds: toggleFilterValue(
                          current.accountIds,
                          account.id,
                        ),
                      })),
                  })),
                ]}
              />
            ) : null}
            {options ? (
              <View
                style={{ marginTop: theme.spacing.sm, gap: theme.spacing.sm }}
              >
                <AppText variant="caption">Categories</AppText>
                <Choice
                  label="All categories"
                  selected={draftFilters.categoryIds.length === 0}
                  onPress={() =>
                    setDraftFilters((current) => ({
                      ...current,
                      categoryIds: [],
                    }))
                  }
                />
                {options.incomeCategories.length > 0 ? (
                  <FilterChoices
                    label="Income categories"
                    choices={options.incomeCategories.map((category) => ({
                      label: archivedEntryLabel(category.name, category.active),
                      selected: draftFilters.categoryIds.includes(category.id),
                      onPress: () =>
                        setDraftFilters((current) => ({
                          ...current,
                          categoryIds: toggleFilterValue(
                            current.categoryIds,
                            category.id,
                          ),
                        })),
                    }))}
                  />
                ) : null}
                {options.expenseCategories.length > 0 ? (
                  <FilterChoices
                    label="Expense categories"
                    choices={options.expenseCategories.map((category) => ({
                      label: archivedEntryLabel(category.name, category.active),
                      selected: draftFilters.categoryIds.includes(category.id),
                      onPress: () =>
                        setDraftFilters((current) => ({
                          ...current,
                          categoryIds: toggleFilterValue(
                            current.categoryIds,
                            category.id,
                          ),
                        })),
                    }))}
                  />
                ) : null}
              </View>
            ) : null}
            {paymentModes ? (
              <FilterChoices
                label="Payment modes"
                choices={[
                  {
                    label: "All payment modes",
                    selected: draftFilters.paymentModeIds.length === 0,
                    onPress: () =>
                      setDraftFilters((current) => ({
                        ...current,
                        paymentModeIds: [],
                      })),
                  },
                  ...paymentModes.map((mode) => ({
                    label: archivedEntryLabel(mode.name, mode.active),
                    selected: draftFilters.paymentModeIds.includes(mode.id),
                    onPress: () =>
                      setDraftFilters((current) => ({
                        ...current,
                        paymentModeIds: toggleFilterValue(
                          current.paymentModeIds,
                          mode.id,
                        ),
                      })),
                  })),
                ]}
              />
            ) : null}
            <FilterChoices
              label="Refund reporting"
              choices={[
                {
                  label: "Original date",
                  selected: draftFilters.refundPolicy === "ORIGINAL_DATE",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      refundPolicy: "ORIGINAL_DATE",
                    })),
                },
                {
                  label: "Refund date",
                  selected: draftFilters.refundPolicy === "REFUND_DATE",
                  onPress: () =>
                    setDraftFilters((current) => ({
                      ...current,
                      refundPolicy: "REFUND_DATE",
                    })),
                },
              ]}
            />
          </ScrollView>
          <Row style={{ paddingTop: theme.spacing.md }}>
            <Button
              label="Apply filters"
              disabled={Boolean(customRangeError)}
              onPress={applyFilters}
            />
          </Row>
        </View>
      </Modal>
    </Screen>
  );
}

type ReportDateFilter =
  | { readonly preset: "ALL_TIME" }
  | { readonly preset: "CURRENT_MONTH" }
  | { readonly preset: "LAST_MONTH" }
  | {
      readonly preset: "CUSTOM";
      readonly from: string;
      readonly through: string;
    };

type AppliedReportFilters = {
  readonly date: ReportDateFilter;
  readonly accountIds: readonly string[];
  readonly categoryIds: readonly string[];
  readonly paymentModeIds: readonly string[];
  readonly refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
};

const QUICK_REPORT_OPTIONS: readonly { kind: ReportKind; label: string }[] = [
  { kind: "CASH_FLOW", label: "Cash flow" },
  { kind: "BUDGET_VS_ACTUAL", label: "Budget vs actual" },
  { kind: "ACCOUNT_BALANCE", label: "Account balances" },
  { kind: "CREDIT_CARD_OUTSTANDING", label: "Card outstanding" },
];

const MORE_REPORT_OPTIONS: readonly { kind: ReportKind; label: string }[] = [
  { kind: "INCOME", label: "Income" },
  { kind: "EXPENSES", label: "Expenses" },
  { kind: "MONTHLY_COMPARISON", label: "Monthly comparison" },
  { kind: "YEARLY_COMPARISON", label: "Yearly comparison" },
  { kind: "ACCOUNT_ACTIVITY", label: "Account activity" },
  { kind: "PAYMENT_MODE", label: "Payment modes" },
  { kind: "NET_WORTH", label: "Net worth" },
  { kind: "CURRENCY_EXPOSURE", label: "Currency exposure" },
];

const REPORT_OPTIONS = [...QUICK_REPORT_OPTIONS, ...MORE_REPORT_OPTIONS];

/**
 * Display-only: the share is computed by reporting (`chartRatioBasisPoints`); this only
 * formats the reporting-provided basis points as a one-decimal percentage.
 */
function formatCompositionPercent(basisPoints: number): string {
  return `${(basisPoints / 100).toFixed(1)}%`;
}

function reportTileExactValue(
  report: ReportView,
  numberFormat: NumberFormatPreset,
): string {
  if (report.status !== "available" || report.empty) return "No data";
  if (report.kind === "ACCOUNT_BALANCE") {
    const presentation =
      report.accountPresentation ?? report.presentation?.accountPresentation;
    const firstAsset = presentation?.assets[0];
    if (firstAsset) {
      return formatMoney(
        firstAsset.exact.amountMinor,
        firstAsset.exact.currency,
        firstAsset.exact.scale,
        numberFormat,
      );
    }
  }
  if (report.kind === "CATEGORY") {
    const presentation =
      report.categoryComposition ?? report.presentation?.categoryComposition;
    const firstCategory = presentation?.rows[0];
    if (firstCategory) {
      return formatMoney(
        firstCategory.amount.converted.amountMinor,
        firstCategory.amount.converted.currency,
        firstCategory.amount.converted.scale,
        numberFormat,
      );
    }
  }
  const highlight = report.highlights.find((value) => value.length > 0);
  if (highlight) return highlight;
  const firstRow = report.rows[0];
  if (!firstRow) return "No data";
  return formatMoney(
    firstRow.amount.converted.amountMinor,
    firstRow.amount.converted.currency,
    firstRow.amount.converted.scale,
    numberFormat,
  );
}

function statusText(status: ExecutableReportRow["status"]): string {
  if (status === "EXCEEDED") return "Exceeded";
  if (status === "WARNING") return "Warning";
  if (status === "ON_TRACK") return "On track";
  return "";
}

function mixedCurrencyLabel(report: ReportView): string {
  const context =
    report.categoryComposition?.context ??
    report.presentation?.categoryComposition?.context ??
    report.accountPresentation?.context ??
    report.presentation?.accountPresentation?.context ??
    report.budgetPresentation?.context ??
    report.presentation?.budgetPresentation?.context;
  const reportingCurrency =
    context?.reportingCurrency ?? report.parameters.reportingCurrency;
  if (!context?.mixed) return reportingCurrency;
  const originalCurrencies =
    context.originalCurrencies.length > 0
      ? context.originalCurrencies.join(", ")
      : reportingCurrency;
  return `${reportingCurrency} · Mixed original currencies: ${reportingCurrency}, ${originalCurrencies}`;
}

function selectedReportPresentation(
  report: ReportView,
  numberFormat: NumberFormatPreset,
  options?: EntryOptions | null,
): {
  readonly exactRows: readonly {
    readonly label: string;
    readonly exactText: string;
    readonly cue?: string;
  }[];
  readonly chart: ReactNode;
} {
  if (report.kind === "CASH_FLOW") {
    const exactRows = (["income", "expenses", "netCashFlow"] as const).flatMap(
      (key) => {
        const amount = report.summary[key];
        return amount
          ? [
              {
                label:
                  key === "netCashFlow"
                    ? "Net"
                    : key === "income"
                      ? "Income"
                      : "Expenses",
                exactText: formatMoney(
                  amount.amountMinor,
                  amount.currency,
                  amount.scale,
                  numberFormat,
                ),
                cue:
                  amount.amountMinor < 0
                    ? "Negative signed value"
                    : amount.amountMinor > 0
                      ? "Positive signed value"
                      : "Zero signed value",
              },
            ]
          : [];
      },
    );
    if (exactRows.length === 0) {
      const fallbackRows = report.rows.map((row) => {
        const amount = row.amount.converted;
        const exactText = formatMoney(
          amount.amountMinor,
          amount.currency,
          amount.scale,
          numberFormat,
        );
        const cue =
          amount.amountMinor < 0
            ? "Negative signed value"
            : amount.amountMinor > 0
              ? "Positive signed value"
              : "Zero signed value";
        return { label: row.label, exactText, cue };
      });
      return {
        exactRows: fallbackRows,
        chart: (
          <ReportBarChart
            title={report.name}
            items={fallbackRows.map((row) => ({
              label: row.label,
              exactText: row.exactText,
              ratio: 1,
              cue: row.cue,
            }))}
          />
        ),
      };
    }
    return {
      exactRows,
      chart: (
        <ReportBarChart
          title={report.name}
          items={exactRows.map((row) => ({
            label: row.label,
            exactText: row.exactText,
            ratio: 1,
            cue: row.cue ?? "",
          }))}
        />
      ),
    };
  }
  if (report.kind === "CATEGORY") {
    const presentation =
      report.categoryComposition ?? report.presentation?.categoryComposition;
    if (!presentation || presentation.rows.length === 0) {
      const exactRows = report.rows.map((row) => {
        const amount = row.amount.converted;
        const exactText = formatMoney(
          amount.amountMinor,
          amount.currency,
          amount.scale,
          numberFormat,
        );
        const cue =
          amount.amountMinor < 0
            ? "Negative signed value"
            : amount.amountMinor > 0
              ? "Positive signed value"
              : "Zero signed value";
        return { label: row.label, exactText, cue };
      });
      return { exactRows, chart: null };
    }
    const exactRows = presentation.rows.map((row) => {
      const amount = row.amount.converted;
      const exactText = formatMoney(
        amount.amountMinor,
        amount.currency,
        amount.scale,
        numberFormat,
      );
      return {
        label: archivedReportLabel(row.key, row.label, options),
        exactText,
        cue: "Positive composition value",
      };
    });
    return {
      exactRows,
      chart: (
        <ReportDonut
          title={report.name}
          items={presentation.rows.map((row) => {
            const amount = row.amount.converted;
            return {
              key: row.key,
              label: archivedReportLabel(row.key, row.label, options),
              exactText: formatMoney(
                amount.amountMinor,
                amount.currency,
                amount.scale,
                numberFormat,
              ),
              percentText: formatCompositionPercent(row.chartRatioBasisPoints),
              ratio: row.chartRatioBasisPoints / 10_000,
            };
          })}
        />
      ),
    };
  }
  if (report.kind === "BUDGET_VS_ACTUAL") {
    const presentation =
      report.budgetPresentation ?? report.presentation?.budgetPresentation;
    if (presentation) {
      const exactRows = presentation.bars.flatMap((bar) => [
        {
          label: `${bar.label} · Actual`,
          exactText: formatMoney(
            bar.actual.amountMinor,
            bar.actual.currency,
            bar.actual.scale,
            numberFormat,
          ),
          cue: statusText(bar.status),
        },
        {
          label: `${bar.label} · Allocated`,
          exactText: formatMoney(
            bar.allocated.amountMinor,
            bar.allocated.currency,
            bar.allocated.scale,
            numberFormat,
          ),
          cue: statusText(bar.status),
        },
        {
          label: `${bar.label} · Remaining`,
          exactText: formatMoney(
            bar.remaining.amountMinor,
            bar.remaining.currency,
            bar.remaining.scale,
            numberFormat,
          ),
          cue: statusText(bar.status),
        },
      ]);
      return {
        exactRows,
        chart: presentation.bars.map((bar) => (
          <ReportBudgetProgress
            key={bar.key}
            label={bar.label}
            actualText={formatMoney(
              bar.actual.amountMinor,
              bar.actual.currency,
              bar.actual.scale,
              numberFormat,
            )}
            allocatedText={formatMoney(
              bar.allocated.amountMinor,
              bar.allocated.currency,
              bar.allocated.scale,
              numberFormat,
            )}
            remainingText={formatMoney(
              bar.remaining.amountMinor,
              bar.remaining.currency,
              bar.remaining.scale,
              numberFormat,
            )}
            visualRatioBasisPoints={bar.visualRatioBasisPoints}
            status={bar.status}
          />
        )),
      };
    }
  }
  if (report.kind === "ACCOUNT_BALANCE") {
    const presentation =
      report.accountPresentation ?? report.presentation?.accountPresentation;
    if (presentation) {
      const exactRows = [
        ...presentation.assets.map((row) => ({
          label: `Asset · ${archivedReportLabel(row.key, row.label, options)}`,
          exactText: formatMoney(
            row.exact.amountMinor,
            row.exact.currency,
            row.exact.scale,
            numberFormat,
          ),
          cue: "Asset",
        })),
        ...presentation.liabilities.map((row) => ({
          label: `Liability · ${archivedReportLabel(row.key, row.label, options)}`,
          exactText: formatMoney(
            row.outstandingMinor,
            row.exact.currency,
            row.exact.scale,
            numberFormat,
          ),
          cue: "Outstanding debt",
        })),
      ];
      return {
        exactRows,
        chart: (
          <ReportAccountBalance
            title={report.name}
            assets={presentation.assets.map((row) => ({
              key: row.key,
              label: archivedReportLabel(row.key, row.label, options),
              exactText: formatMoney(
                row.exact.amountMinor,
                row.exact.currency,
                row.exact.scale,
                numberFormat,
              ),
              classification: "ASSET",
              chartRatioBasisPoints: row.chartRatioBasisPoints,
            }))}
            liabilities={presentation.liabilities.map((row) => ({
              key: row.key,
              label: archivedReportLabel(row.key, row.label, options),
              exactText: formatMoney(
                row.outstandingMinor,
                row.exact.currency,
                row.exact.scale,
                numberFormat,
              ),
              classification: "LIABILITY",
              chartRatioBasisPoints: row.chartRatioBasisPoints,
              accessibilityLabel: `Liability ${row.label}: ${formatMoney(row.outstandingMinor, row.exact.currency, row.exact.scale, numberFormat)}, Outstanding debt`,
            }))}
          />
        ),
      };
    }
  }
  const exactRows = report.rows.map((row) => {
    const amount = row.amount.converted;
    const exactText = formatMoney(
      amount.amountMinor,
      amount.currency,
      amount.scale,
      numberFormat,
    );
    const cue =
      row.classification === "LIABILITY"
        ? "Outstanding/debt"
        : row.classification === "ASSET"
          ? "Asset"
          : undefined;
    return {
      label: row.label,
      exactText,
      ...(cue ? { cue } : {}),
    };
  });
  return { exactRows, chart: null };
}

function toggleFilterValue(values: readonly string[], value: string): string[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function archivedEntryLabel(label: string, active?: boolean): string {
  return active === false ? `${label} (Archived)` : label;
}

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

function FilterChoices({
  label,
  choices,
}: {
  label: string;
  choices: readonly {
    label: string;
    selected: boolean;
    onPress: () => void;
  }[];
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ marginTop: theme.spacing.sm, gap: 8 }}>
      <AppText variant="caption">{label}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {choices.map((choice) => (
          <Choice
            key={choice.label}
            label={choice.label}
            selected={choice.selected}
            onPress={choice.onPress}
          />
        ))}
      </View>
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Button
      label={label}
      variant={selected ? "primary" : "secondary"}
      onPress={onPress}
    />
  );
}
