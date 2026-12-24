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
