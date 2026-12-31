import { Fragment, type PropsWithChildren, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Rect, Text as SvgText } from "react-native-svg";
import { AppText } from "./components";
import { useTheme } from "./theme";
import {
  chartSummaryAccessibilityLabel,
  reportAccountBalancesAccessibilityLabel,
  reportBudgetProgressAccessibilityLabel,
  reportBudgetStatusText,
  reportStatusDescription,
  type ReportAccountBalanceRow,
  type ReportBudgetProgressRow,
  type ReportBudgetStatus,
} from "./primitives";

export {
  chartSummaryAccessibilityLabel,
  reportAccountBalancesAccessibilityLabel,
  reportBudgetProgressAccessibilityLabel,
  reportBudgetStatusText,
  reportStatusDescription,
} from "./primitives";

export type ReportPresentationStatus =
  "ready" | "loading" | "empty" | "requires-data" | "error";

export type ReportExactValueRow = {
  readonly label: string;
  readonly exactText: string;
  readonly cue?: string;
  readonly accessibilityLabel?: string;
  readonly onPress?: () => void;
};

export type ReportChartItem = {
  readonly label: string;
  readonly exactText: string;
  readonly ratio: number;
  readonly cue: string;
  readonly color?: string;
};

export type ChartSummaryContract = {
  readonly title: string;
  readonly currencyLabel: string;
  readonly filterSummary: string;
  readonly exactRows: readonly ReportExactValueRow[];
  readonly status: ReportPresentationStatus;
  readonly readingLabel?: string;
};

export type ReportDonutItem = {
  readonly key?: string;
  readonly label: string;
  readonly exactText: string;
  readonly ratio: number;
  readonly percentText?: string;
  readonly color?: string;
};

export type ReportBudgetProgressProps = {
  readonly label: string;
  readonly actualText?: string;
  readonly allocatedText?: string;
  readonly remainingText?: string;
  readonly exactText?: string;
  readonly visualRatioBasisPoints?: number;
  readonly ratio?: number;
  readonly status: ReportBudgetStatus;
  readonly statusText?: string;
  readonly accessibilityLabel?: string;
};

export type ReportAccountBalanceSectionRow = ReportAccountBalanceRow & {
  readonly ratio?: number;
  readonly chartRatioBasisPoints?: number;
};

export type ReportAccountBalanceProps = {
  readonly assets?: readonly ReportAccountBalanceSectionRow[];
  readonly liabilities?: readonly ReportAccountBalanceSectionRow[];
  readonly title?: string;
  readonly accessibilityLabel?: string;
};

export function ReportExactTable({
  rows,
  currencyLabel,
  accessibilityLabel,
}: {
  rows: readonly ReportExactValueRow[];
  currencyLabel: string;
  accessibilityLabel?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View
      accessibilityLabel={
        accessibilityLabel ?? `Exact values in ${currencyLabel}`
      }
      style={{ gap: theme.spacing.sm }}
    >
      {rows.map((row) => (
        <Pressable
          key={`${row.label}-${row.exactText}-${row.cue ?? ""}`}
          onPress={row.onPress}
          disabled={row.onPress === undefined}
          accessibilityRole={row.onPress ? "button" : undefined}
          accessibilityHint={row.onPress ? "Open matching source transactions" : undefined}
          accessibilityLabel={
            row.accessibilityLabel ??
            `${row.label}: ${row.exactText}${row.cue ? `, ${row.cue}` : ""}`
          }
          style={{
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
            paddingVertical: theme.spacing.sm,
            gap: theme.spacing.xs,
          }}
        >
          <AppText>{row.label}</AppText>
          <AppText variant="amount">{row.exactText}</AppText>
          {row.cue ? (
            <AppText variant="caption" color={theme.colors.muted}>
              {row.cue}
            </AppText>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

export function ReportBarChart({
  items,
  width = 300,
  height = 180,
  title,
}: {
  items: readonly ReportChartItem[];
  width?: number;
  height?: number;
  title: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const chartHeight = Math.max(80, height - 40);
  const rowHeight = chartHeight / Math.max(items.length, 1);
  return (
    <Svg
      width="100%"
      height={height}
      accessibilityRole="image"
      accessibilityLabel={title}
    >
      {items.map((item, index) => {
        const y = index * rowHeight + 10;
        const barHeight = Math.max(8, rowHeight - 18);
        const ratio = Math.max(0, Math.min(1, item.ratio));
        return (
          <Fragment key={`${item.label}-${item.exactText}`}>
            <Rect
              x={0}
              y={y}
              width={Math.max(0, width * ratio)}
              height={barHeight}
              rx={4}
              fill={item.color ?? theme.colors.primary}
              accessibilityLabel={`${item.label}: ${item.exactText}, ${item.cue}`}
            />
            <SvgText
              x={0}
              y={y + barHeight + 12}
              fill={theme.colors.text}
              fontSize={11}
            >
              {item.label}
            </SvgText>
          </Fragment>
        );
      })}
    </Svg>
  );
}

export function ReportDonut({
  items,
  title = "Category composition",
  size = 220,
  accessibilityLabel,
}: {
  readonly items: readonly ReportDonutItem[];
  readonly title?: string;
  readonly size?: number;
  readonly accessibilityLabel?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const positiveItems = items.filter((item) => item.ratio > 0);
  const summary = positiveItems
    .map((item) => `${item.label}: ${item.exactText}`)
    .join(". ");
  const circumference = 2 * Math.PI * 70;
  let offset = 0;
  const palette = [
    theme.colors.primary,
    theme.colors.success,
    theme.colors.warning,
    theme.colors.danger,
    theme.colors.muted,
  ];
  const innerLabel = accessibilityLabel ?? `${title}. ${summary}`;
  const sideBySide = positiveItems.length <= 5;
  const chartSize = sideBySide ? Math.min(size, 180) : size;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={innerLabel}
      style={{
        flexDirection: sideBySide ? "row" : "column",
        alignItems: sideBySide ? "center" : "stretch",
        gap: theme.spacing.md,
        width: "100%",
      }}
    >
      <Svg
        width={sideBySide ? chartSize : "100%"}
        height={chartSize}
        accessible={false}
      >
        <Circle
          cx={chartSize / 2}
          cy={chartSize / 2}
          r={70}
          fill="none"
          stroke={theme.colors.surfaceStrong}
          strokeWidth={18}
        />
        {positiveItems.map((item, index) => {
          const ratio = Math.max(0, Math.min(1, item.ratio));
          const segmentLength = circumference * ratio;
          const dashOffset = -offset;
          offset += segmentLength;
          return (
            <Circle
              key={`${item.key ?? item.label}-${item.exactText}`}
              cx={chartSize / 2}
              cy={chartSize / 2}
              r={70}
              fill="none"
              stroke={item.color ?? palette[index % palette.length]!}
              strokeWidth={18}
              strokeLinecap="butt"
              strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
              strokeDashoffset={dashOffset}
              accessibilityLabel={`${item.label}: ${item.exactText}`}
              transform={`rotate(-90 ${chartSize / 2} ${chartSize / 2})`}
            />
          );
        })}
      </Svg>
      <View
        style={{
          flex: sideBySide ? 1 : undefined,
          width: sideBySide ? undefined : "100%",
          flexDirection: sideBySide ? "column" : "row",
          flexWrap: sideBySide ? "nowrap" : "wrap",
          columnGap: sideBySide ? 0 : theme.spacing.md,
          rowGap: theme.spacing.sm,
        }}
      >
        {positiveItems.map((item) => (
          <View
            key={`legend-${item.key ?? item.label}-${item.exactText}`}
            accessibilityLabel={`${item.label}: ${item.exactText}${item.percentText ? `, ${item.percentText}` : ""}`}
            style={{
              flexBasis: sideBySide ? "100%" : "46%",
              flexGrow: sideBySide ? 0 : 1,
              flexDirection: "row",
              justifyContent: "space-between",
              gap: theme.spacing.md,
            }}
          >
            <AppText>{item.label}</AppText>
            <View style={{ alignItems: "flex-end" }}>
              <AppText variant="amount">{item.exactText}</AppText>
              {item.percentText ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  {item.percentText}
                </AppText>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ReportBudgetProgress({
  label,
  actualText,
  allocatedText,
  remainingText,
  exactText,
  visualRatioBasisPoints,
  ratio,
  status,
  statusText,
  accessibilityLabel,
}: ReportBudgetProgressProps): React.JSX.Element {
  const { theme } = useTheme();
  const visualRatio = Math.max(
    0,
    Math.min(
      1,
      ratio ??
        (visualRatioBasisPoints === undefined
          ? 0
          : visualRatioBasisPoints / 10_000),
    ),
  );
  const textualStatus = statusText ?? reportBudgetStatusText(status);
  const statusColor =
    status === "EXCEEDED"
      ? theme.colors.danger
      : status === "WARNING"
        ? theme.colors.warning
        : theme.colors.success;
  const summaryRow: ReportBudgetProgressRow = {
    key: label,
    label,
    actualText: actualText ?? exactText ?? "Exact actual unavailable",
    allocatedText: allocatedText ?? "Exact allocated unavailable",
    remainingText: remainingText ?? "Exact remaining unavailable",
    visualRatioBasisPoints: Math.max(
      0,
      Math.min(
        10_000,
        visualRatioBasisPoints ?? Math.round(visualRatio * 10_000),
      ),
    ),
    status,
  };
  const summary =
    accessibilityLabel ?? reportBudgetProgressAccessibilityLabel(summaryRow);
  return (
    <View accessibilityLabel={summary} style={{ gap: theme.spacing.xs }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          gap: theme.spacing.md,
        }}
      >
        <AppText>{label}</AppText>
        <AppText variant="caption" color={statusColor}>
          {textualStatus}
        </AppText>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`${label}: ${textualStatus}`}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(visualRatio * 100),
        }}
        style={{
          height: 12,
          borderRadius: theme.radius.pill,
          overflow: "hidden",
          backgroundColor: theme.colors.surfaceStrong,
        }}
      >
        <View
          style={{
            width: `${visualRatio * 100}%`,
            height: "100%",
            backgroundColor: statusColor,
          }}
        />
      </View>
      {actualText ? (
        <AppText variant="caption">Actual: {actualText}</AppText>
      ) : null}
      {allocatedText ? (
        <AppText variant="caption">Allocated: {allocatedText}</AppText>
      ) : null}
      {remainingText ? (
        <AppText variant="caption">Remaining: {remainingText}</AppText>
      ) : null}
      {exactText && !remainingText ? (
        <AppText variant="caption">Exact: {exactText}</AppText>
      ) : null}
    </View>
  );
}

function AccountBalanceSection({
  title,
  rows,
}: {
  readonly title: "Assets" | "Liabilities";
  readonly rows: readonly ReportAccountBalanceSectionRow[];
}): React.JSX.Element {
  const { theme } = useTheme();
  const maximum = rows.reduce(
    (current, row) =>
      Math.max(
        current,
        row.chartRatioBasisPoints ??
          Math.round(
            (row.ratio ?? 0) *
              (row.ratio !== undefined && row.ratio <= 1 ? 10_000 : 1),
          ),
      ),
    0,
  );
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {rows.length === 0 ? (
        <AppText variant="caption" color={theme.colors.muted}>
          No {title.toLowerCase()}.
        </AppText>
      ) : (
        rows.map((row) => {
          const basisPoints =
            row.chartRatioBasisPoints ??
            Math.round(
              (row.ratio ?? 0) *
                (row.ratio !== undefined && row.ratio <= 1 ? 10_000 : 1),
            );
          const rowRatio = Math.max(
            0,
            Math.min(
              1,
              maximum > 0
                ? Math.max(0, Math.min(10_000, basisPoints)) / maximum
                : 0,
            ),
          );
          return (
            <View
              key={`${row.classification}-${row.key}-${row.exactText}`}
              accessibilityLabel={
                row.accessibilityLabel ??
                `${row.classification === "LIABILITY" ? "Liability" : "Asset"} ${row.label}: ${row.exactText}`
              }
              style={{ gap: theme.spacing.xs }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: theme.spacing.md,
                }}
              >
                <AppText>{row.label}</AppText>
                <AppText variant="amount">{row.exactText}</AppText>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={`${row.label}: ${row.exactText}`}
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: Math.round(rowRatio * 100),
                }}
                style={{
                  height: 12,
                  borderRadius: theme.radius.pill,
                  overflow: "hidden",
                  backgroundColor: theme.colors.surfaceStrong,
                }}
              >
                <View
                  style={{
                    width: `${rowRatio * 100}%`,
                    height: "100%",
                    backgroundColor:
                      row.classification === "LIABILITY"
                        ? theme.colors.danger
                        : theme.colors.primary,
                  }}
                />
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

export function ReportAccountBalance({
  assets = [],
  liabilities = [],
  title = "Account balances",
  accessibilityLabel,
}: ReportAccountBalanceProps): React.JSX.Element {
  const { theme } = useTheme();
  const summary = reportAccountBalancesAccessibilityLabel(assets, liabilities);
  return (
    <View
      accessibilityLabel={accessibilityLabel ?? `${title}. ${summary}`}
      style={{ gap: theme.spacing.md }}
    >
      <AccountBalanceSection title="Assets" rows={assets} />
      <AccountBalanceSection title="Liabilities" rows={liabilities} />
    </View>
  );
}

export const ReportDonutChart = ReportDonut;
export const ReportBudgetProgressPrimitive = ReportBudgetProgress;
export const ReportAccountBalances = ReportAccountBalance;

export function ReportChartFrame({
  contract,
  chart,
}: PropsWithChildren<{
  contract: ChartSummaryContract;
  chart?: ReactNode;
}>): React.JSX.Element {
  const { theme } = useTheme();
  const statusText = reportStatusDescription(contract.status);
  return (
    <View
      accessibilityLabel={chartSummaryAccessibilityLabel(contract)}
      style={{ gap: theme.spacing.md }}
    >
      <AppText variant="heading" accessibilityRole="header">
        {contract.title}
      </AppText>
      <AppText variant="caption" color={theme.colors.muted}>
        Currency: {contract.currencyLabel} · {contract.filterSummary}
      </AppText>
      {statusText ? (
        <AppText variant="caption" color={theme.colors.muted}>
          {statusText}
        </AppText>
      ) : null}
      {contract.status === "ready" ? chart : null}
      {contract.status === "ready" ? (
        <ReportExactTable
          rows={contract.exactRows}
          currencyLabel={contract.currencyLabel}
        />
      ) : null}
    </View>
  );
}
