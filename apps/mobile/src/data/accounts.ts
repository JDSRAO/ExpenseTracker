import { ACCOUNT_CLASSIFICATIONS } from "@expense/domain";
import type { UserAccountType } from "@expense/domain";
import {
  CURRENCY_SCALES,
  assertFinancialDate,
  currencyScale,
  isCurrencyCode,
} from "@expense/validation";
import type {
  AccountActivityView,
  AccountView,
  ManagedAccountClassification,
  ManagedAccountType,
} from "./types";

export type AccountDetailsDraft = {
  name: string;
  type: string;
  classification: string;
  currency: string;
};

export type AccountDetailsErrors = Partial<
  Record<keyof AccountDetailsDraft, string>
>;

export type ValidAccountDetails = {
  name: string;
  type: ManagedAccountType;
  classification: ManagedAccountClassification;
  currency: string;
  scale: number;
};

export type AccountDetailsValidation =
  | { valid: true; value: ValidAccountDetails }
  | { valid: false; errors: AccountDetailsErrors };

export type OpeningBalanceValidation =
  | {
      valid: true;
      value: { amountMinor: number; financialDate: string };
    }
  | { valid: false; error: string };

export const MANAGED_ACCOUNT_TYPES = [
  "CASH",
  "SAVINGS",
  "CURRENT",
  "DIGITAL_WALLET",
  "CREDIT_CARD",
  "CUSTOM",
] as const satisfies readonly UserAccountType[];

export const ACCOUNT_TYPE_OPTIONS = [
  { id: "CASH", name: "Cash" },
  { id: "SAVINGS", name: "Savings" },
  { id: "CURRENT", name: "Current account" },
  { id: "DIGITAL_WALLET", name: "Digital wallet" },
  { id: "CREDIT_CARD", name: "Credit card" },
  { id: "CUSTOM", name: "Custom" },
] as const;

export const ACCOUNT_CLASSIFICATION_OPTIONS = [
  { id: "ASSET", name: "Asset" },
  { id: "LIABILITY", name: "Liability" },
] as const;

export const ACCOUNT_CURRENCY_OPTIONS = Object.keys(CURRENCY_SCALES)
  .sort()
  .map((currency) => ({ id: currency, name: currency }));

export function accountTypeLabel(type: UserAccountType): string {
  return (
    ACCOUNT_TYPE_OPTIONS.find((option) => option.id === type)?.name ??
    type.toLowerCase().replaceAll("_", " ")
  );
}

export function accountClassificationLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Asset";
    case "LIABILITY":
      return "Liability";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
    case "EQUITY":
      return "Equity";
  }
}

export function accountBalanceKindLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Owned asset";
    case "LIABILITY":
      return "Amount owed";
    case "INCOME":
      return "Income category";
    case "EXPENSE":
      return "Expense category";
    case "EQUITY":
      return "Equity balance";
  }
}

export function journalKindLabel(kind: AccountActivityView["kind"]): string {
  switch (kind) {
    case "OPENING_BALANCE":
      return "Opening balance";
    case "ADJUSTMENT":
      return "Reconciliation adjustment";
    case "REVERSAL":
      return "Reversal";
    case "CORRECTION":
      return "Corrected opening balance";
    case "CARD_REPAYMENT":
      return "Card repayment";
    case "CARD_PURCHASE":
      return "Card purchase";
    case "CARD_INTEREST":
      return "Card interest";
    case "CARD_FEE":
      return "Card fee";
    case "TRANSFER_FEE":
      return "Transfer fee";
    case "TRANSFER":
      return "Transfer";
    case "REFUND":
      return "Refund";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
  }
}

export function classificationForAccountType(
  type: string,
): ManagedAccountClassification | null {
  if (!MANAGED_ACCOUNT_TYPES.includes(type as ManagedAccountType)) return null;
  if (type === "CUSTOM") return null;
  const classification =
    ACCOUNT_CLASSIFICATIONS[type as ManagedAccountType];
  return classification === "ASSET" || classification === "LIABILITY"
    ? classification
    : null;
}

export function validateAccountDetails(
  draft: AccountDetailsDraft,
): AccountDetailsValidation {
  const errors: AccountDetailsErrors = {};
  const name = draft.name.trim();
  const currency = draft.currency.trim().toUpperCase();
  const isManagedType = MANAGED_ACCOUNT_TYPES.includes(
    draft.type as ManagedAccountType,
  );
  const isManagedClassification =
    draft.classification === "ASSET" || draft.classification === "LIABILITY";

  if (!name) errors.name = "Enter an account name.";
  if (!isManagedType) {
    errors.type = "Choose a supported account type.";
  } else {
    const expected = classificationForAccountType(draft.type);
    if (
      !isManagedClassification ||
      (expected !== null && expected !== draft.classification)
    ) {
      errors.classification =
        "Choose a classification that matches the account type.";
    }
  }
  if (!isCurrencyCode(currency)) {
    errors.currency =
      "Enter a supported ISO 4217 currency code, such as INR or USD.";
  }

  if (Object.keys(errors).length > 0) return { valid: false, errors };

  return {
    valid: true,
    value: {
      name,
      type: draft.type as ManagedAccountType,
      classification: draft.classification as ManagedAccountClassification,
      currency,
      scale: currencyScale(currency),
    },
  };
}

export function validateOpeningBalance(
  amountInput: string,
  dateInput: string,
  currency: string,
): OpeningBalanceValidation {
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d+))?$/.exec(amountInput.trim());
  if (match === null) {
    return { valid: false, error: "Enter a non-zero amount in minor currency units." };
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
  if (absoluteMinor === 0n) {
    return { valid: false, error: "Opening balance must not be zero." };
  }
  if (absoluteMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { valid: false, error: "Opening balance is too large to store safely." };
  }

  try {
    assertFinancialDate(dateInput, "opening balance date");
  } catch {
    return {
      valid: false,
      error: "Enter a valid financial date in YYYY-MM-DD format.",
    };
  }

  return {
    valid: true,
    value: {
      amountMinor: match[1] === "-" ? -Number(absoluteMinor) : Number(absoluteMinor),
      financialDate: dateInput,
    },
  };
}
