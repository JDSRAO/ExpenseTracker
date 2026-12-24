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

export type EntryCaptureValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
};

export function validateEntryCapture(values: {
  amount: string;
  currency: string;
  scale: number;
}): EntryCaptureValidation {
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
  return { errors, amountMinor };
}

export function canEnterFastEntryReview(errors: EntryFieldErrors): boolean {
  return firstInvalidEntryField(errors) === undefined;
}

export type FastEntryStageTransitionGuard = {
  captureValid: boolean;
  detailsValid: boolean;
};

export function canTransitionFastEntryStage(
  from: "capture" | "details" | "review",
  to: "capture" | "details" | "review",
  guard: FastEntryStageTransitionGuard,
): boolean {
  if (from === to) return true;
  if (from === "review" && to === "capture") return true;
  if (from === "review" && to === "details") return true;
  if (from === "details" && to === "capture") return true;
  if (from === "capture" && to === "details") return guard.captureValid;
  if (from === "details" && to === "review") {
    return guard.captureValid && guard.detailsValid;
  }
  return false;
}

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

export type FastEntryTransactionType =
  | "expense"
  | "income"
  | "transfer"
  | "card-purchase"
  | "card-repayment";

export type FastEntryTypeSwitchCleared =
  | "category"
  | "split"
  | "card"
  | "funding"
  | "transfer"
  | "exchange"
  | "fee"
  | "paymentMode";

export type FastEntryTypeSwitchValues = {
  categoryId: string;
  splitEnabled: boolean;
  allocations: readonly AllocationFormRow[];
  accountId: string;
  cardAccountId: string;
  paymentModeId: string;
  transferSourceAccountId: string;
  transferDestinationAccountId: string;
  transferRate: string;
  destinationAmount: string;
  feeAmount: string;
  feeExpenseCategoryId: string;
};

export type FastEntryTypeSwitchState = FastEntryTypeSwitchValues & {
  type: FastEntryTransactionType;
  cleared: readonly FastEntryTypeSwitchCleared[];
};

export function getFastEntryTypeSwitchState(
  currentType: FastEntryTransactionType,
  nextType: FastEntryTransactionType,
  values: FastEntryTypeSwitchValues,
  options: {
    incomeCategoryIds: readonly string[];
    expenseCategoryIds: readonly string[];
  },
): FastEntryTypeSwitchState {
  if (currentType === nextType) {
    return { type: nextType, ...values, cleared: [] };
  }

  const cleared = new Set<FastEntryTypeSwitchCleared>();
  let categoryId = values.categoryId;
  let splitEnabled = values.splitEnabled;
  let allocations = values.allocations;
  let accountId = values.accountId;
  let cardAccountId = values.cardAccountId;
  let paymentModeId = values.paymentModeId;
  let transferSourceAccountId = values.transferSourceAccountId;
  let transferDestinationAccountId = values.transferDestinationAccountId;
  let transferRate = values.transferRate;
  let destinationAmount = values.destinationAmount;
  let feeAmount = values.feeAmount;
  let feeExpenseCategoryId = values.feeExpenseCategoryId;

  const isCardType = (type: FastEntryTransactionType) =>
    type === "card-purchase" || type === "card-repayment";
  const targetCategoryIds =
    nextType === "income"
      ? options.incomeCategoryIds
      : nextType === "expense" || nextType === "card-purchase"
        ? options.expenseCategoryIds
        : [];

  const categoryCompatible =
    targetCategoryIds.includes(categoryId);
  if (categoryCompatible) {
    if (!splitEnabled) {
      // Keep the compatible category itself.
    } else if (
      nextType === "expense" ||
      nextType === "income"
    ) {
      const splitCompatible = allocations.every((allocation) =>
        targetCategoryIds.includes(allocation.categoryId),
      );
      if (!splitCompatible) {
        splitEnabled = false;
        allocations = [];
        cleared.add("split");
      }
    } else {
      splitEnabled = false;
      allocations = [];
      cleared.add("split");
    }
  } else {
    categoryId = "";
    splitEnabled = false;
    allocations = [];
    if (nextType !== "transfer" && targetCategoryIds.length > 0) {
      cleared.add("category");
    }
    if (values.splitEnabled) cleared.add("split");
  }

  if (nextType === "transfer") {
    categoryId = "";
    splitEnabled = false;
    allocations = [];
    if (values.categoryId) cleared.add("category");
    if (values.splitEnabled) cleared.add("split");
  }

  if (currentType === "transfer" && nextType !== "transfer") {
    transferSourceAccountId = "";
    transferDestinationAccountId = "";
    transferRate = "";
    destinationAmount = "";
    feeAmount = "";
    feeExpenseCategoryId = "";
    cleared.add("transfer");
    cleared.add("exchange");
    cleared.add("fee");
  } else if (nextType === "transfer" && currentType !== "transfer") {
    transferSourceAccountId = "";
    transferDestinationAccountId = "";
    transferRate = "";
    destinationAmount = "";
    feeAmount = "";
    feeExpenseCategoryId = "";
  }

  if (isCardType(nextType)) {
    if (!isCardType(currentType)) {
      cardAccountId = "";
      if (values.cardAccountId) cleared.add("card");
    }
  } else if (isCardType(currentType) || values.cardAccountId) {
    cardAccountId = "";
    if (isCardType(currentType)) cleared.add("card");
  }

  if (
    (currentType === "expense" || currentType === "income") &&
    (nextType === "expense" || nextType === "income")
  ) {
    // Expense and income keep a compatible asset account and payment mode.
  } else if (
    currentType === "card-repayment" ||
    nextType === "card-repayment" ||
    isCardType(currentType) ||
    isCardType(nextType)
  ) {
    if (nextType === "card-repayment") {
      if (currentType === "expense" || currentType === "income") {
        // Expense/income asset accounts are compatible funding accounts.
      } else if (currentType === "card-purchase") {
        accountId = "";
        if (values.accountId) cleared.add("funding");
      }
    } else if (currentType === "card-repayment" &&
      (nextType === "expense" || nextType === "income")) {
      // Card repayment funding assets remain compatible for expense and income drafts.
    } else if (nextType === "transfer" ||
      nextType === "card-purchase" ||
      currentType === "card-repayment") {
      accountId = "";
      if (values.accountId) cleared.add("funding");
    }
  }

  const commonAccountTypes =
    (currentType === "expense" || currentType === "income") &&
    (nextType === "expense" || nextType === "income");
  if (!commonAccountTypes) {
    if (nextType === "transfer") {
      accountId = "";
      paymentModeId = "";
      if (values.accountId) cleared.add("funding");
      if (values.paymentModeId) cleared.add("paymentMode");
    } else if (isCardType(nextType)) {
      paymentModeId = "";
      if (values.paymentModeId) cleared.add("paymentMode");
    } else if (isCardType(currentType)) {
      paymentModeId = "";
      if (values.paymentModeId) cleared.add("paymentMode");
    }
  }

  if (
    nextType !== "expense" &&
    nextType !== "income"
  ) {
    // Category/split, card, transfer, and funding state is isolated by type.
  }

  return {
    type: nextType,
    categoryId,
    splitEnabled,
    allocations,
    accountId,
    cardAccountId,
    paymentModeId,
    transferSourceAccountId,
    transferDestinationAccountId,
    transferRate,
    destinationAmount,
    feeAmount,
    feeExpenseCategoryId,
    cleared: [...cleared],
  };
}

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

export type FastEntryDetailsValues = {
  type: "expense" | "income" | "transfer" | "card-purchase" | "card-repayment";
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
  cardAccountId: string;
  outstandingMinor?: number;
  transferSourceAccountId: string;
  transferDestinationAccountId: string;
  transferRate: string;
  destinationAmount: string;
  feeAmount: string;
  feeExpenseCategoryId: string;
  expenseCategories: readonly EntryOption[];
};

export type FastEntryDetailsValidation = {
  errors: EntryFieldErrors;
  amountMinor: number | undefined;
};

export function validateFastEntryDetails(
  values: FastEntryDetailsValues,
): FastEntryDetailsValidation {
  if (values.type === "card-purchase" || values.type === "card-repayment") {
    const validation = validateCardEntryForm(
      {
        direction:
          values.type === "card-purchase" ? "purchase" : "repayment",
        amount: values.amount,
        currency: values.currency,
        scale: values.scale,
        merchant: values.merchant,
        date: values.date,
        categoryId: values.categoryId,
        cardAccountId: values.cardAccountId,
        fundingAccountId: values.accountId,
        accounts: values.accounts,
        categories: values.expenseCategories,
      },
      values.type === "card-repayment"
        ? values.outstandingMinor
        : undefined,
    );
    return {
      errors: validation.errors,
      amountMinor: validation.amountMinor,
    };
  }

  if (values.type === "transfer") {
    const validation = validateTransferForm({
      amount: values.amount,
      merchant: values.merchant,
      date: values.date,
      sourceAccountId: values.transferSourceAccountId,
      destinationAccountId: values.transferDestinationAccountId,
      transferRate: values.transferRate,
      destinationAmount: values.destinationAmount,
      feeAmount: values.feeAmount,
      feeExpenseCategoryId: values.feeExpenseCategoryId,
      accounts: values.accounts,
      expenseCategories: values.expenseCategories,
    });
    return {
      errors: validation.errors,
      amountMinor: validation.amountMinor,
    };
  }

  const validation = validateEntryForm({
    amount: values.amount,
    currency: values.currency,
    scale: values.scale,
    merchant: values.merchant,
    date: values.date,
    categoryId: values.categoryId,
    accountId: values.accountId,
    paymentModeId: values.paymentModeId,
    categories: values.categories,
    accounts: values.accounts,
    paymentModes: values.paymentModes,
    splitEnabled: values.splitEnabled ?? false,
    allocations: values.allocations ?? [],
    splitCategoryType: values.type,
  });
  return {
    errors: validation.errors,
    amountMinor: validation.amountMinor,
  };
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
