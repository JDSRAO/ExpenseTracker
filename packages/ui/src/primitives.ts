export type MetricItem = {
  readonly label: string;
  readonly value: string;
  readonly accessibilityLabel?: string;
};

export type LedgerRowAccessibilityProps = {
  accessibilityRole: "button";
  accessibilityLabel: string;
  accessibilityHint?: string;
};

export function metricItemAccessibilityLabel(item: MetricItem): string {
  return item.accessibilityLabel ?? `${item.label}: ${item.value}`;
}

export function ledgerRowAccessibilityProps(
  accessibilityLabel: string,
  accessibilityHint?: string,
): LedgerRowAccessibilityProps {
  return {
    accessibilityRole: "button",
    accessibilityLabel,
    ...(accessibilityHint ? { accessibilityHint } : {}),
  };
}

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

export type ChartSummaryContract = {
  readonly title: string;
  readonly currencyLabel: string;
  readonly filterSummary: string;
  readonly exactRows: readonly ReportExactValueRow[];
  readonly status: ReportPresentationStatus;
  readonly readingLabel?: string;
};

export type ReportBudgetStatus = "ON_TRACK" | "WARNING" | "EXCEEDED";

export type ReportAccountBalanceRow = {
  readonly key: string;
  readonly label: string;
  readonly exactText: string;
  readonly classification: "ASSET" | "LIABILITY";
  readonly ratio?: number;
  readonly accessibilityLabel?: string;
};

export type ReportBudgetProgressRow = {
  readonly key: string;
  readonly label: string;
  readonly actualText: string;
  readonly allocatedText: string;
  readonly remainingText: string;
  readonly visualRatioBasisPoints: number;
  readonly status: ReportBudgetStatus;
};

export function reportStatusDescription(
  status: ReportPresentationStatus,
): string {
  switch (status) {
    case "loading":
      return "Loading report data.";
    case "empty":
      return "No posted data matches these report filters.";
    case "requires-data":
      return "No posted data is available for this report.";
    case "error":
      return "The report could not be loaded.";
    case "ready":
      return "";
  }
}

export function chartSummaryAccessibilityLabel(
  contract: ChartSummaryContract,
): string {
  const state = reportStatusDescription(contract.status);
  const reading = contract.readingLabel ?? contract.title;
  const values = contract.exactRows
    .map((row) => row.accessibilityLabel ?? `${row.label}: ${row.exactText}${row.cue ? `, ${row.cue}` : ""}`)
    .join(". ");
  return [reading, `Currency: ${contract.currencyLabel}`, contract.filterSummary, values, state]
    .filter(Boolean)
    .join(". ");
}

export function reportBudgetStatusText(status: ReportBudgetStatus): string {
  switch (status) {
    case "ON_TRACK":
      return "On track";
    case "WARNING":
      return "Warning";
    case "EXCEEDED":
      return "Exceeded";
  }
}

export function reportBudgetProgressAccessibilityLabel(
  row: ReportBudgetProgressRow,
): string {
  return `${row.label}. Actual: ${row.actualText}. Allocated: ${row.allocatedText}. Remaining: ${row.remainingText}. ${reportBudgetStatusText(row.status)}.`;
}

export function reportAccountBalancesAccessibilityLabel(
  assets: readonly ReportAccountBalanceRow[],
  liabilities: readonly ReportAccountBalanceRow[],
): string {
  const assetSummary = assets
    .map((row) => row.accessibilityLabel ?? `${row.label}: ${row.exactText}`)
    .join(". ");
  const liabilitySummary = liabilities
    .map((row) => row.accessibilityLabel ?? `${row.label}: ${row.exactText}`)
    .join(". ");
  return [
    "Account balances",
    assetSummary ? `Assets. ${assetSummary}` : "Assets. No asset balances.",
    liabilitySummary ? `Liabilities. ${liabilitySummary}` : "Liabilities. No liability balances.",
  ].join(". ");
}
