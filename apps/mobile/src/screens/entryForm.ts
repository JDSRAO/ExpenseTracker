import type {
  EntryOption,
  EntryOptions,
  RepeatDraft,
  RepeatDraftResult,
  RepeatDraftSelection,
  RepeatDraftSource,
  RepeatDraftSourceSplit,
} from "../data/types";

function padDatePart(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatLocalFinancialDate(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

export function dateForFinancialDate(value: string): Date {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return new Date(year, month - 1, day, 12);
}

export function dateAfterPickerChange(
  currentDate: string,
  eventType: string,
  selectedDate?: Date,
): string {
  if (eventType !== "set" || !selectedDate) return currentDate;
  return formatLocalFinancialDate(selectedDate);
}

export function validCategoryId(
  currentId: string,
  activeCategories: readonly EntryOption[],
): string {
  // A stale or wrong-type selection is cleared, never replaced silently: the user must choose again.
  return activeCategories.some((category) => category.id === currentId)
    ? currentId
    : "";
}

export function sortEntryOptionsAlphabetically(
  options: readonly EntryOption[],
): readonly EntryOption[] {
  return [...options].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

/**
 * Full name for review and recovery text: "Parent -> Child" for child leaves,
 * the plain name for standalone leaves. Parents are never offered as pickers.
 */
export function entryOptionPath(option: EntryOption): string {
  return option.path ?? option.name;
}

export function entryOptionPathById(
  options: readonly EntryOption[],
  id: string,
): string | undefined {
  const match = options.find((option) => option.id === id);
  return match ? entryOptionPath(match) : undefined;
}

function repeatSelection(
  id: string | undefined,
  options: readonly EntryOption[],
): RepeatDraftSelection {
  if (!id) return { id: "", status: "missing" };
  const option = options.find((candidate) => candidate.id === id);
  if (!option) return { id, status: "missing" };
  if (option.active === false) return { id, status: "archived" };
  return { id, status: "available" };
}

/**
 * A category selection is available only when it is an exact leaf of the requested
 * type. Otherwise the stored reference status (not-leaf, archived, or missing) is used.
 */
function repeatCategorySelection(
  id: string | undefined,
  leaves: readonly EntryOption[],
  references: EntryOptions["categoryReferences"],
): RepeatDraftSelection {
  if (!id) return { id: "", status: "missing" };
  const reference = references.find((candidate) => candidate.id === id);
  if (!reference) return { id, status: "missing" };
  if (reference.status !== "available") {
    return { id, status: reference.status };
  }
  return leaves.some((leaf) => leaf.id === id)
    ? { id, status: "available" }
    : { id, status: "missing" };
}

function normalizeRepeatSplit(
  split: RepeatDraftSourceSplit,
): (RepeatDraftSourceSplit & { amountMinor: number }) | null {
  const amountMinor = split.amountMinor ?? split.amount?.amountMinor;
  if (
    amountMinor === undefined ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    typeof split.categoryId !== "string" ||
    split.categoryId.length === 0
  ) {
    return null;
  }
  return {
    categoryId: split.categoryId,
    amountMinor,
    ...(split.note === undefined ? {} : { note: split.note }),
  };
}

export function createRepeatDraft(
  source: RepeatDraftSource,
  options: EntryOptions,
  now: Date = new Date(),
): RepeatDraftResult {
  if (typeof source.type !== "string") {
    return {
      eligible: false,
      reason: "Only income and expense transactions can be repeated.",
    };
  }
  const normalizedType =
    source.type.toLowerCase() === "income"
      ? "income"
      : source.type.toLowerCase() === "expense"
        ? "expense"
        : null;
  if (normalizedType === null) {
    return {
      eligible: false,
      reason: "Only income and expense transactions can be repeated.",
    };
  }

  const amountMinor = source.amountMinor ?? source.amount?.amountMinor;
  const currency = source.currency ?? source.amount?.currency;
  const scale = source.scale ?? source.amount?.scale;
  if (
    amountMinor === undefined ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    typeof currency !== "string" ||
    typeof scale !== "number" ||
    !Number.isSafeInteger(scale) ||
    scale < 0
  ) {
    return {
      eligible: false,
      reason: "The saved transaction is missing valid amount information.",
    };
  }

  const accountId =
    source.accountId ?? source.repeatAccountId ?? source.accountIds?.[0];
  const paymentModeId =
    source.paymentModeId ?? source.repeatPaymentModeId;
  const categoryOptions =
    normalizedType === "income"
      ? options.incomeCategories
      : options.expenseCategories;

  const rawSplits = source.repeatSplits ?? source.splits ?? [];
  const normalizedSplits = rawSplits
    .map(normalizeRepeatSplit)
    .filter((split): split is RepeatDraftSourceSplit & { amountMinor: number } => split !== null);
  const splitValid =
    normalizedSplits.length === rawSplits.length &&
    normalizedSplits.length > 0 &&
    normalizedSplits.reduce((total, split) => total + BigInt(split.amountMinor), 0n) ===
      BigInt(amountMinor);

  const categoryId = splitValid
    ? normalizedSplits[0]!.categoryId
    : source.categoryIds?.[0];
  const category = repeatCategorySelection(categoryId, categoryOptions, options.categoryReferences);
  const account = repeatSelection(accountId, options.accounts);
  const paymentMode = repeatSelection(paymentModeId, options.paymentModes);
  const allocations = splitValid
    ? normalizedSplits.map((split) => ({
        ...split,
        categoryStatus: repeatCategorySelection(
          split.categoryId,
          categoryOptions,
          options.categoryReferences,
        ).status,
      }))
    : [];

  const draft: RepeatDraft = {
    type: normalizedType,
    date: formatLocalFinancialDate(now),
    merchant: source.merchant ?? source.description ?? "",
    amountMinor,
    currency: currency!,
    scale: scale!,
    note: source.note ?? source.notes ?? "",
    account,
    category,
    paymentMode,
    splitEnabled: splitValid,
    allocations,
  };

  return { eligible: true, draft };
}

export const buildRepeatDraft = createRepeatDraft;
export const mapTransactionToRepeatDraft = createRepeatDraft;
