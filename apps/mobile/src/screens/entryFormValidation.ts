import { assertFinancialDate, parseExactExchangeRate } from "@expense/validation";
import type { EntryOption } from "../data/types";
import { parseExactMoney } from "../data/money";

export const ENTRY_FIELD_ORDER = [
  "amount",
  "merchant",
  "date",
  "category",
  "account",
  "paymentMode",
  "transferSource",
  "transferDestination",
  "transferRate",
  "destinationAmount",
  "feeAmount",
  "feeCategory",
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

export type TransferFormValues = {
  amount: string;
  merchant: string;
  date: string;
  sourceAccountId: string;
  destinationAccountId: string;
  transferRate: string;
  destinationAmount: string;
  feeAmount: string;
  feeExpenseCategoryId: string;
  accounts: readonly EntryOption[];
  expenseCategories: readonly EntryOption[];
};

export type TransferFormValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
  destinationAmountMinor: number | undefined;
  feeAmountMinor: number | undefined;
};

export function validateTransferForm(
  values: TransferFormValues,
): TransferFormValidation {
  const errors: EntryFieldErrors = {};
  const source = values.accounts.find(
    (account) => account.id === values.sourceAccountId,
  );
  const destination = values.accounts.find(
    (account) => account.id === values.destinationAccountId,
  );

  if (!source || !source.currency || source.scale === undefined) {
    errors.transferSource = "Choose an available source account.";
  }
  if (!destination || !destination.currency || destination.scale === undefined) {
    errors.transferDestination =
      "Choose an available destination account.";
  }
  if (
    source &&
    destination &&
    source.id === destination.id
  ) {
    errors.transferDestination =
      "Source and destination accounts must be different.";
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

  let amountMinor: number | undefined;
  if (source?.currency && source.scale !== undefined) {
    try {
      amountMinor = parseExactMoney(
        values.amount,
        source.currency,
        source.scale,
      ).amountMinor;
    } catch (cause) {
      errors.amount =
        cause instanceof Error ? cause.message : "Enter a valid amount.";
    }
  } else {
    errors.amount = "Choose a source account before entering an amount.";
  }

  let destinationAmountMinor: number | undefined;
  if (source && destination && source.currency && destination.currency) {
    if (source.currency === destination.currency) {
      destinationAmountMinor = amountMinor;
      if (
        destinationAmountMinor !== undefined &&
        values.destinationAmount.trim()
      ) {
        try {
          const entered = parseExactMoney(
            values.destinationAmount,
            destination.currency,
            destination.scale!,
          ).amountMinor;
          if (entered !== destinationAmountMinor) {
            errors.destinationAmount =
              "Same-currency destination amount must match the source amount.";
          }
        } catch (cause) {
          errors.destinationAmount =
            cause instanceof Error
              ? cause.message
              : "Enter a valid destination amount.";
        }
      }
    } else {
      if (!values.transferRate.trim()) {
        errors.transferRate =
          "Enter an exact exchange rate for this cross-currency transfer.";
      } else {
        try {
          parseExactExchangeRate(values.transferRate);
        } catch (cause) {
          errors.transferRate =
            cause instanceof Error
              ? cause.message
              : "Enter a valid exact exchange rate.";
        }
      }
      if (!values.destinationAmount.trim()) {
        errors.destinationAmount =
          "Enter the destination amount for this cross-currency transfer.";
      } else {
        try {
          destinationAmountMinor = parseExactMoney(
            values.destinationAmount,
            destination.currency,
            destination.scale!,
          ).amountMinor;
        } catch (cause) {
          errors.destinationAmount =
            cause instanceof Error
              ? cause.message
              : "Enter a valid destination amount.";
        }
      }
    }
  }

  let feeAmountMinor: number | undefined;
  if (values.feeAmount.trim()) {
    if (!source?.currency || source.scale === undefined) {
      errors.feeAmount = "Choose the fee-paying source account first.";
    } else {
      try {
        feeAmountMinor = parseExactMoney(
          values.feeAmount,
          source.currency,
          source.scale,
        ).amountMinor;
      } catch (cause) {
        errors.feeAmount =
          cause instanceof Error
            ? cause.message
            : "Enter a valid fee amount.";
      }
      if (
        !values.expenseCategories.some(
          (category) => category.id === values.feeExpenseCategoryId,
        )
      ) {
        errors.feeCategory =
          "Choose an available expense category for the transfer fee.";
      }
    }
  }

  return { errors, amountMinor, destinationAmountMinor, feeAmountMinor };
}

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
    case "Choose available source and destination accounts.":
    case "Choose an available source account.":
      return { kind: "field", errors: { transferSource: message } };
    case "Source and destination accounts must be different.":
      return { kind: "field", errors: { transferDestination: message } };
    case "An explicit exchange rate is required for cross-currency transfers.":
      return { kind: "field", errors: { transferRate: message } };
    case "Enter a valid positive destination amount.":
      return { kind: "field", errors: { destinationAmount: message } };
    case "Enter a valid positive transfer fee.":
      return { kind: "field", errors: { feeAmount: message } };
    case "Choose an available expense category for the transfer fee.":
      return { kind: "field", errors: { feeCategory: message } };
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
