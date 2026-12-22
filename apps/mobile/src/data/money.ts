import type { Money } from "@expense/domain";

export function parseExactMoney(
  input: string,
  currency: string,
  scale: number,
): Money {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(input.trim());
  if (match === null) {
    throw new Error("Enter a valid positive amount.");
  }
  const fraction = match[2] ?? "";
  if (fraction.length > scale) {
    throw new Error(`Enter no more than ${scale} decimal places.`);
  }
  const whole = BigInt(match[1] ?? "0");
  const minor =
    whole * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, "0") || "0");
  if (minor <= 0n) throw new Error("Amount must be greater than zero.");
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Amount is too large to store safely.");
  }
  return { amountMinor: Number(minor), currency, scale };
}

export function parseExactMoneyAllowZero(
  input: string,
  currency: string,
  scale: number,
): Money {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(input.trim());
  if (match === null) {
    throw new Error("Enter a valid amount.");
  }
  const fraction = match[2] ?? "";
  if (fraction.length > scale) {
    throw new Error(`Enter no more than ${scale} decimal places.`);
  }
  const whole = BigInt(match[1] ?? "0");
  const minor =
    whole * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, "0") || "0");
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Amount is too large to store safely.");
  }
  return { amountMinor: Number(minor), currency, scale };
}

export function formatMoney(
  amountMinor: number,
  currency: string,
  scale: number,
): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error("Amount must be a safe integer.");
  }
  const negative = amountMinor < 0;
  const digits = BigInt(Math.abs(amountMinor))
    .toString()
    .padStart(scale + 1, "0");
  const whole = scale === 0 ? digits : digits.slice(0, -scale);
  const fraction = scale === 0 ? "" : digits.slice(-scale);
  const grouped =
    currency === "INR"
      ? BigInt(whole).toLocaleString("en-IN")
      : BigInt(whole).toLocaleString("en-US");
  const rendered = fraction ? `${grouped}.${fraction}` : grouped;
  const symbols: Readonly<Record<string, string>> = {
    INR: "₹",
    USD: "$",
    EUR: "€",
  };
  return `${negative ? "−" : ""}${symbols[currency] ?? `${currency} `}${rendered}`;
}

export function formatMoneyInput(amountMinor: number, scale: number): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new Error("Amount must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(scale) || scale < 0 || scale > 9) {
    throw new Error("Currency scale is invalid.");
  }
  const digits = BigInt(amountMinor).toString().padStart(scale + 1, "0");
  if (scale === 0) return digits;
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}
