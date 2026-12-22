import { assertFinancialDate, parseExactExchangeRate } from "@expense/validation";
import type { EntryOption, TransactionSplitInput } from "../data/types";
import { parseExactMoney } from "../data/money";

export const ENTRY_FIELD_ORDER = [
  "amount",
  "merchant",
  "date",
  "category",
  "allocations",
  "account",
  "paymentMode",
  "transferSource",
  "transferDestination",
  "transferRate",
  "destinationAmount",
  "feeAmount",
  "feeCategory",
  "cardAccount",
  "fundingAccount",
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
  splitEnabled?: boolean;
  allocations?: readonly AllocationFormRow[];
  splitCategoryType?: "income" | "expense";
};

export type AllocationFormRow = {
  key: string;
  categoryId: string;
  amount: string;
  note?: string;
};

export type EntryFormValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
  splits: readonly TransactionSplitInput[] | undefined;
};

export type SplitAllocationValidation = {
  errors: EntryFieldErrors;
  splits: readonly TransactionSplitInput[] | undefined;
  remainingMinor: number | undefined;
};

export function validateSplitAllocations(values: {
  amount: string;
  currency: string;
  scale: number;
  categoryType: "income" | "expense";
  categories: readonly EntryOption[];
  allocations: readonly AllocationFormRow[];
}): SplitAllocationValidation {
  const errors: EntryFieldErrors = {};
  let parentMinor: number | undefined;
  try {
    parentMinor = parseExactMoney(
      values.amount,
      values.currency,
      values.scale,
    ).amountMinor;
  } catch (cause) {
    errors.allocations =
      cause instanceof Error ? cause.message : "Enter a valid amount.";
  }

  if (values.allocations.length === 0) {
    errors.allocations = "At least one category allocation is required.";
    return { errors, splits: undefined, remainingMinor: parentMinor };
  }

  let total = 0n;
  const splits: TransactionSplitInput[] = [];
  for (const allocation of values.allocations) {
    if (!values.categories.some((category) => category.id === allocation.categoryId)) {
      errors.allocations =
        `Choose an available ${values.categoryType} category for every allocation.`;
    }
    try {
      const amount = parseExactMoney(
        allocation.amount,
        values.currency,
        values.scale,
      );
      splits.push({
        categoryId: allocation.categoryId,
        amountMinor: amount.amountMinor,
        ...(allocation.note === undefined ? {} : { note: allocation.note }),
      });
      total += BigInt(amount.amountMinor);
    } catch (cause) {
      errors.allocations =
        cause instanceof Error
          ? cause.message
          : "Enter a valid allocation amount.";
    }
  }

  if (parentMinor !== undefined) {
    const remaining = BigInt(parentMinor) - total;
    if (remaining !== 0n && errors.allocations === undefined) {
      errors.allocations =
        "Category allocations must equal the transaction amount.";
    }
    if (remaining < BigInt(Number.MIN_SAFE_INTEGER) ||
        remaining > BigInt(Number.MAX_SAFE_INTEGER)) {
      return { errors, splits: undefined, remainingMinor: undefined };
    }
    const remainingMinor = Number(remaining);
    return {
      errors,
      splits: Object.keys(errors).length === 0 ? splits : undefined,
      remainingMinor,
    };
  }
  return { errors, splits: undefined, remainingMinor: undefined };
}

export type CardEntryFormValues = {
  direction: "purchase" | "repayment";
  amount: string;
  currency: string;
  scale: number;
  merchant: string;
  date: string;
  categoryId: string;
  cardAccountId: string;
  fundingAccountId: string;
  accounts: readonly EntryOption[];
  categories: readonly EntryOption[];
};

export type CardEntryValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
};

export function validateCardEntryForm(
  values: CardEntryFormValues,
  outstandingMinor?: number,
): CardEntryValidation {
  const errors: EntryFieldErrors = {};
  const card = values.accounts.find(
    (account) =>
      account.id === values.cardAccountId &&
      account.classification === "LIABILITY" &&
      account.accountType === "CREDIT_CARD",
  );
  if (!card) {
    errors.cardAccount = "Choose an available credit-card liability.";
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

  if (values.direction === "purchase") {
    if (!values.categories.some((category) => category.id === values.categoryId)) {
      errors.category = "Choose an available expense category.";
    }
  } else {
    if (
      !values.accounts.some(
        (account) =>
          account.id === values.fundingAccountId &&
          account.classification === "ASSET",
      )
    ) {
      errors.fundingAccount =
        "Choose an available asset account to fund the repayment.";
    }
    if (
      outstandingMinor !== undefined &&
      amountMinor !== undefined &&
      amountMinor > outstandingMinor
    ) {
      errors.amount =
        "Repayment amount exceeds the ledger-derived outstanding balance.";
    }
  }

  return { errors, amountMinor };
}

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

  let splits: readonly TransactionSplitInput[] | undefined;
  if (values.splitEnabled) {
    const splitValidation = validateSplitAllocations({
      amount: values.amount,
      currency: values.currency,
      scale: values.scale,
      categoryType: values.splitCategoryType ?? "expense",
      categories: values.categories,
      allocations: values.allocations ?? [],
    });
    for (const [field, message] of Object.entries(splitValidation.errors)) {
      if (message) errors[field as EntryField] = message;
    }
    splits = splitValidation.splits;
  } else if (!isAvailable(values.categoryId, values.categories)) {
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

  return { errors, amountMinor, splits };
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

  if (message.startsWith("All category allocations must be ")) {
    return {
      kind: "field",
      errors: {
        allocations:
          "Choose only categories matching the transaction type.",
      },
    };
  }

  switch (message) {
    case "Enter a valid amount in the workspace currency.":
      return { kind: "field", errors: { amount: message } };
    case "Description is required.":
      return { kind: "field", errors: { merchant: message } };
    case "Choose an available category.":
      return { kind: "field", errors: { category: message } };
    case "At least one category allocation is required.":
    case "Category allocations must equal the transaction amount.":
    case "Each category allocation must be a positive exact-minor amount.":
      return { kind: "field", errors: { allocations: message } };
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
