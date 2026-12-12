import { assertFinancialDate } from "@expense/validation";
import type { EntryOption } from "../data/types";
import { parseExactMoney } from "../data/money";

export const ENTRY_FIELD_ORDER = [
  "amount",
  "merchant",
  "date",
  "category",
  "account",
  "paymentMode",
] as const;

export type EntryField = (typeof ENTRY_FIELD_ORDER)[number];
export type EntryFieldErrors = Partial<Record<EntryField, string>>;

export type EntryFormValues = {
  amount: string;
  currency: string;
  scale: number;
  merchant: string;
  date: string;
  categoryId: string;
  accountId: string;
  paymentModeId: string;
  categories: readonly EntryOption[];
  accounts: readonly EntryOption[];
  paymentModes: readonly EntryOption[];
};

export type EntryFormValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
};

export type EntryRepositoryError =
  | { kind: "field"; errors: EntryFieldErrors }
  | { kind: "general"; message: string };

export function validateEntryForm(
  values: EntryFormValues,
): EntryFormValidation {
  const errors: EntryFieldErrors = {};
  let amountMinor: number | undefined;

  try {
    amountMinor = parseExactMoney(
      values.amount,
      values.currency,
      values.scale,
    ).amountMinor;
  } catch (cause) {
    errors.amount =
      cause instanceof Error ? cause.message : "Enter a valid amount.";
  }

  if (!values.merchant.trim()) {
    errors.merchant = "Description is required.";
  }

  try {
    assertFinancialDate(values.date, "financialDate");
  } catch (cause) {
    errors.date =
      cause instanceof Error ? cause.message : "Enter a valid financial date.";
  }

  if (!isAvailable(values.categoryId, values.categories)) {
    errors.category = "Choose an available category.";
  }
  if (!isAvailable(values.accountId, values.accounts)) {
    errors.account = "Choose an available account.";
  }
  const hasActivePaymentMode = values.paymentModes.some(
    (mode) => mode.id === values.paymentModeId && (mode.active !== false),
  );
  if (!hasActivePaymentMode) {
    errors.paymentMode =
      "Payment mode is inactive or no longer available. Refresh entry choices and try again.";
  }

  return { errors, amountMinor };
}

export function firstInvalidEntryField(
  errors: EntryFieldErrors,
): EntryField | undefined {
  return ENTRY_FIELD_ORDER.find((field) => errors[field] !== undefined);
}

export function classifyEntryRepositoryError(
  cause: unknown,
): EntryRepositoryError {
  const message =
    cause instanceof Error
      ? cause.message
      : "The transaction could not be saved.";

  switch (message) {
    case "Enter a valid amount in the workspace currency.":
      return { kind: "field", errors: { amount: message } };
    case "Description is required.":
      return { kind: "field", errors: { merchant: message } };
    case "Choose an available category.":
      return { kind: "field", errors: { category: message } };
    case "Choose an available account.":
      return { kind: "field", errors: { account: message } };
    case "Payment mode is inactive or no longer available. Refresh entry choices and try again.":
      return { kind: "field", errors: { paymentMode: message } };
    case "financialDate must use YYYY-MM-DD":
    case "financialDate must be a valid calendar date":
      return { kind: "field", errors: { date: message } };
    default:
      return { kind: "general", message };
  }
}

function isAvailable(
  selectedId: string,
  options: readonly EntryOption[],
): boolean {
  return options.some((option) => option.id === selectedId);
}
