import { Fragment, type PropsWithChildren, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Rect, Text as SvgText } from "react-native-svg";
import { AppText } from "./components";
import { useTheme } from "./theme";
import {
  chartSummaryAccessibilityLabel,
  reportStatusDescription,
} from "./primitives";

export { chartSummaryAccessibilityLabel, reportStatusDescription } from "./primitives";

export type ReportPresentationStatus =
  | "ready"
  | "loading"
  | "empty"
  | "requires-data"
  | "error";

export type ReportExactValueRow = {
  readonly label: string;
  readonly exactText: string;
  readonly cue?: string;
  readonly accessibilityLabel?: string;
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
      accessibilityLabel={accessibilityLabel ?? `Exact values in ${currencyLabel}`}
      style={{ gap: theme.spacing.sm }}
    >
      {rows.map((row) => (
        <View
          key={`${row.label}-${row.exactText}-${row.cue ?? ""}`}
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
          <AppText>
            {row.label}
          </AppText>
          <AppText variant="amount">
            {row.exactText}
          </AppText>
          {row.cue ? (
            <AppText variant="caption" color={theme.colors.muted}>
              {row.cue}
            </AppText>
          ) : null}
        </View>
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
