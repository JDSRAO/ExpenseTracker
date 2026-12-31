import {
  AppText,
  EmptyState,
  useTheme,
  type ReportChartItem,
} from "@expense/ui";
import type { ExecutableReportRow } from "@expense/reporting";
import { Pressable, View } from "react-native";
import { formatMoney } from "../data/money";
import type { NumberFormatPreset } from "@expense/domain";

export type SourceAccountSpendingItem = ReportChartItem & {
  readonly key: string;
};

/**
 * Presentation-only selection for the source-account spending chart.
 *
 * Zero and negative rows (for example, a full refund) are excluded because the chart shows
 * spending only. Rows are sorted by the report's exact minor-unit amount, largest first. Amounts
 * and bar ratios are taken from the report as-is; nothing here recomputes money.
 */
export function sourceAccountSpendingItems(
  rows: readonly ExecutableReportRow[],
  numberFormat: NumberFormatPreset,
  archivedAccountIds?: ReadonlySet<string>,
): readonly SourceAccountSpendingItem[] {
  return rows
    .filter((row) => row.amount.converted.amountMinor > 0)
    .slice()
    .sort((left, right) => {
      const leftAmountMinor = left.amount.converted.amountMinor;
      const rightAmountMinor = right.amount.converted.amountMinor;
      if (leftAmountMinor > rightAmountMinor) return -1;
      if (leftAmountMinor < rightAmountMinor) return 1;
      return 0;
    })
    .map((row) => {
      const amount = row.amount.converted;
      return {
        key: row.key,
        label: archivedAccountIds?.has(row.key)
          ? `${row.label} (Archived)`
          : row.label,
        exactText: formatMoney(
          amount.amountMinor,
          amount.currency,
          amount.scale,
          numberFormat,
        ),
        ratio: (row.chartRatioBasisPoints ?? 0) / 10_000,
        cue: "Expense amount",
      };
    });
}

export function AccountSpendingChart({
  rows,
  numberFormat,
  archivedAccountIds,
  onItemPress,
}: {
  readonly rows: readonly ExecutableReportRow[];
  readonly numberFormat: NumberFormatPreset;
  readonly archivedAccountIds?: ReadonlySet<string>;
  readonly onItemPress?: (row: ExecutableReportRow) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const items = sourceAccountSpendingItems(
    rows,
    numberFormat,
    archivedAccountIds,
  );

  if (items.length === 0) {
    return (
      <EmptyState
        title="No expenses in this period"
        description="Expenses posted this month appear here by source account."
      />
    );
  }
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <AppText variant="caption" accessibilityRole="header">
        Expenses by source account
      </AppText>
      <View
        accessibilityRole="list"
        accessibilityLabel="Expenses by source account"
      >
        {items.map((item) => {
          const row = rows.find((candidate) => candidate.key === item.key);
          return (
          <Pressable
            key={item.key}
            accessibilityLabel={`${item.label}: ${item.exactText}`}
            accessibilityRole={onItemPress ? "button" : undefined}
            accessibilityHint={onItemPress ? "Open matching source transactions" : undefined}
            disabled={onItemPress === undefined}
            onPress={row && onItemPress ? () => onItemPress(row) : undefined}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: theme.spacing.sm,
              minHeight: 44,
            }}
          >
            <View style={{ width: 82 }}>
              <AppText>{item.label}</AppText>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={`${item.label}: ${item.exactText}`}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(item.ratio * 100),
              }}
              style={{
                flex: 1,
                height: 10,
                borderRadius: theme.radius.pill,
                overflow: "hidden",
                backgroundColor: theme.colors.surfaceStrong,
              }}
            >
              <View
                style={{
                  width: `${item.ratio * 100}%`,
                  height: "100%",
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.primary,
                }}
              />
            </View>
            <View style={{ minWidth: 72, alignItems: "flex-end" }}>
              <AppText variant="caption">{item.exactText}</AppText>
            </View>
          </Pressable>
          );
        })}
      </View>
    </View>
  );
}
