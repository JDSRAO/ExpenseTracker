import type { Money } from "@expense/domain";
import { assertFinancialDate, currencyScale } from "@expense/validation";

export type StatementBalanceResult =
  | { valid: true; value: Money }
  | { valid: false; error: string };

export function parseStatementBalance(
  input: string,
  currency: string,
): StatementBalanceResult {
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d+))?$/.exec(input.trim());
  if (match === null) {
    return {
      valid: false,
      error: "Enter a statement balance using digits and an optional decimal point.",
    };
  }

  const scale = currencyScale(currency);
  const fraction = match[3] ?? "";
  if (fraction.length > scale) {
    return {
      valid: false,
      error: `Enter no more than ${scale} decimal places for ${currency}.`,
    };
  }
  const absoluteMinor =
    BigInt(match[2] ?? "0") * 10n ** BigInt(scale) +
    BigInt(fraction.padEnd(scale, "0") || "0");
  if (absoluteMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { valid: false, error: "Statement balance is too large to store safely." };
  }

  return {
    valid: true,
    value: {
      amountMinor: match[1] === "-" ? -Number(absoluteMinor) : Number(absoluteMinor),
      currency,
      scale,
    },
  };
}

export function validateReconciliationDate(input: string): string | null {
  try {
    assertFinancialDate(input, "statement date");
    return null;
  } catch {
    return "Enter a valid statement date in YYYY-MM-DD format.";
  }
}
