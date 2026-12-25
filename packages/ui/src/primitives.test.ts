import { describe, expect, it } from "vitest";
import {
  ledgerRowAccessibilityProps,
  metricItemAccessibilityLabel,
  type MetricItem,
  chartSummaryAccessibilityLabel,
  reportStatusDescription,
  type ChartSummaryContract,
  reportAccountBalancesAccessibilityLabel,
  reportBudgetStatusText,
  reportBudgetProgressAccessibilityLabel,
} from "./primitives";

describe("shared UI primitives", () => {
  it("creates deterministic metric strip accessibility labels", () => {
    const items: readonly MetricItem[] = [
      { label: "Income", value: "$1,200" },
      { label: "Spent", value: "$450", accessibilityLabel: "Period spending: $450" },
    ];

    expect(metricItemAccessibilityLabel(items[0]!)).toBe("Income: $1,200");
    expect(metricItemAccessibilityLabel(items[1]!)).toBe(
      "Period spending: $450",
    );
  });

  it("preserves button and optional hint semantics for ledger rows", () => {
    expect(ledgerRowAccessibilityProps("Coffee, $6, Food")).toEqual({
      accessibilityRole: "button",
      accessibilityLabel: "Coffee, $6, Food",
    });
    expect(
      ledgerRowAccessibilityProps("Open account", "Shows account activity"),
    ).toEqual({
      accessibilityRole: "button",
      accessibilityLabel: "Open account",
      accessibilityHint: "Shows account activity",
    });
  });

  it("creates exact, signed, and currency-aware chart reading labels", () => {
      const contract: ChartSummaryContract = {
        title: "Cash flow",
        currencyLabel: "USD",
        filterSummary: "All time",
        status: "ready",
        exactRows: [
          { label: "Income", exactText: "$50.00", cue: "Positive signed value" },
          { label: "Expenses", exactText: "$12.50", cue: "Negative signed value" },
          { label: "Net", exactText: "$37.50", cue: "Positive signed value" },
        ],
      };

      expect(chartSummaryAccessibilityLabel(contract)).toBe(
        "Cash flow. Currency: USD. All time. Income: $50.00, Positive signed value. Expenses: $12.50, Negative signed value. Net: $37.50, Positive signed value",
      );
  });

  it("keeps loading, empty, requires-data, and error descriptions readable", () => {
      expect(reportStatusDescription("loading")).toBe("Loading report data.");
      expect(reportStatusDescription("empty")).toBe(
        "No posted data matches these report filters.",
      );
      expect(reportStatusDescription("requires-data")).toBe(
        "No posted data is available for this report.",
      );
      expect(reportStatusDescription("error")).toBe(
        "The report could not be loaded.",
      );

      const loading: ChartSummaryContract = {
        title: "Cash flow",
        currencyLabel: "USD",
        filterSummary: "January 2026",
        status: "loading",
        exactRows: [],
      };
      expect(chartSummaryAccessibilityLabel(loading)).toBe(
        "Cash flow. Currency: USD. January 2026. Loading report data.",
      );
  });

  it("preserves complete narrow-screen labels and values for dynamic text", () => {
      const contract: ChartSummaryContract = {
        title: "Yearly comparison",
        currencyLabel: "EUR",
        filterSummary: "Custom 2026-01-01 through 2026-12-31",
        status: "ready",
        exactRows: [
          {
            label: "A category name that wraps across several lines",
            exactText: "€1,234,567.89",
            cue: "Negative signed value",
          },
        ],
      };

      expect(chartSummaryAccessibilityLabel(contract)).toContain(
        "A category name that wraps across several lines: €1,234,567.89",
      );
      expect(chartSummaryAccessibilityLabel(contract)).toContain("Currency: EUR");
  });

  it("keeps budget status text independent from visual color", () => {
    expect(reportBudgetStatusText("ON_TRACK")).toBe("On track");
    expect(reportBudgetStatusText("WARNING")).toBe("Warning");
    expect(reportBudgetStatusText("EXCEEDED")).toBe("Exceeded");

    expect(reportBudgetProgressAccessibilityLabel({
      key: "groceries",
      label: "Groceries",
      actualText: "$800.00",
      allocatedText: "$500.00",
      remainingText: "-$300.00",
      visualRatioBasisPoints: 10_000,
      status: "EXCEEDED",
    })).toBe(
      "Groceries. Actual: $800.00. Allocated: $500.00. Remaining: -$300.00. Exceeded.",
    );
  });

  it("separates exact asset and liability accessibility summaries", () => {
    expect(reportAccountBalancesAccessibilityLabel(
      [{ key: "cash", label: "Cash", exactText: "$1,200.00", classification: "ASSET", ratio: 1 }],
      [{ key: "card", label: "Visa", exactText: "$250.00", classification: "LIABILITY", ratio: 0.25 }],
    )).toBe(
      "Account balances. Assets. Cash: $1,200.00. Liabilities. Visa: $250.00",
    );
  });
});
