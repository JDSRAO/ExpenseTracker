import { describe, expect, it } from "vitest";
import {
  ledgerRowAccessibilityProps,
  metricItemAccessibilityLabel,
  type MetricItem,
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
});
