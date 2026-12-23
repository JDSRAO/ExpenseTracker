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
