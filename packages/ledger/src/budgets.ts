import type { Account, Budget } from "@expense/domain";
import { categorySubtreeIds } from "@expense/domain";
import { fail } from "@expense/validation";
import type { JournalEntry } from "./journal.js";

export interface BudgetCalculation {
  readonly budgetId: string;
  readonly currency: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly budgetMinor: number;
  readonly rolloverMinor: number;
  readonly allocatedMinor: number;
  readonly actualMinor: number;
  readonly remainingMinor: number;
  readonly utilizationBasisPoints: number;
  readonly exceeded: boolean;
  readonly warning: boolean;
  readonly refundPolicy: Budget["refundPolicy"];
}

export interface BudgetCalculationOptions {
  readonly refundOriginalDates?: ReadonlyMap<string, string>;
  readonly openingRolloverMinor?: number;
  readonly asOf?: string;
}

export interface BudgetPeriod {
  readonly start: string;
  readonly end: string;
}

function dateParts(value: string): { readonly year: number; readonly month: number; readonly day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) fail("Budget date must use YYYY-MM-DD");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) fail("Budget date is invalid");
  return { year, month, day };
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Only the period fields are read, so callers that just need a period boundary (for example
// display notes) can pass those without building a full budget.
export function resolveBudgetPeriod(
  budget: Pick<Budget, "periodType" | "startsOn" | "endsOn">,
  asOf: string,
): BudgetPeriod {
  const parts = dateParts(asOf);
  if (budget.periodType === "CUSTOM") {
    if (asOf < budget.startsOn || asOf > budget.endsOn) {
      return { start: budget.startsOn, end: budget.endsOn };
    }
    return { start: budget.startsOn, end: budget.endsOn };
  }
  if (budget.periodType === "YEARLY") {
    return {
      start: `${parts.year}-01-01`,
      end: `${parts.year}-12-31`,
    };
  }
  if (budget.periodType === "MONTHLY") {
    const last = new Date(Date.UTC(parts.year, parts.month, 0));
    return {
      start: `${parts.year}-${String(parts.month).padStart(2, "0")}-01`,
      end: isoDate(last),
    };
  }
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  const start = new Date(date);
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  return { start: isoDate(start), end: isoDate(end) };
}

export function calculateBudget(
  budget: Budget,
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  options: BudgetCalculationOptions = {},
): BudgetCalculation {
  const period = options.asOf === undefined
    ? { start: budget.startsOn, end: budget.endsOn }
    : resolveBudgetPeriod(budget, options.asOf);
  const effectiveBudget = { ...budget, startsOn: period.start, endsOn: period.end };
  if (accounts.some((account) => account.workspaceId !== budget.workspaceId)) {
    fail("Budget accounts must belong to its workspace");
  }
  if (entries.some((entry) => entry.workspaceId !== budget.workspaceId)) {
    fail("Budget entries must belong to its workspace");
  }
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const rolloverMinor = options.openingRolloverMinor ?? 0;
  if (!Number.isSafeInteger(rolloverMinor) || rolloverMinor < 0) {
    fail("Budget rollover must be a non-negative safe integer");
  }
  if (!budget.rollover && rolloverMinor !== 0) fail("Rollover was supplied for a non-rollover budget");
  let actual = 0n;
  // A parent category budget covers its own subtree; a leaf budget covers only that leaf.
  const scope = budget.categoryId === undefined ? undefined : categorySubtreeIds(budget.categoryId, accounts);
  for (const entry of entries) {
    const effectiveDate =
      entry.kind === "REFUND" && budget.refundPolicy === "ORIGINAL_DATE"
        ? (options.refundOriginalDates?.get(entry.transactionId) ?? entry.financialDate)
        : entry.financialDate;
    if (effectiveDate < effectiveBudget.startsOn || effectiveDate > effectiveBudget.endsOn) continue;
    for (const posting of entry.postings) {
      const account = accountById.get(posting.accountId);
      if (
        account?.classification !== "EXPENSE" ||
        (scope !== undefined && !scope.has(account.id))
      ) {
        continue;
      }
      if (posting.reportingAmount.currency !== budget.amount.currency) {
        fail("Budget and journal reporting currencies do not match");
      }
      const amount = BigInt(posting.reportingAmount.amountMinor);
      actual += posting.side === "DEBIT" ? amount : -amount;
    }
  }
  const amount =
    actual > BigInt(Number.MAX_SAFE_INTEGER) || actual < BigInt(Number.MIN_SAFE_INTEGER)
      ? fail("Budget actual exceeds safe integer range")
      : Number(actual);
  const allocated = BigInt(budget.amount.amountMinor) + BigInt(rolloverMinor);
  const remaining = allocated - actual;
  if (
    remaining > BigInt(Number.MAX_SAFE_INTEGER) ||
    remaining < BigInt(Number.MIN_SAFE_INTEGER) ||
    allocated > BigInt(Number.MAX_SAFE_INTEGER) ||
    utilizationAboveSafe(actual, allocated)
  ) {
    fail("Budget result exceeds the safe integer range");
  }
  const utilization =
    allocated === 0n
      ? (actual > 0n ? 100_000_000n : 0n)
      : (actual * 10_000n) / allocated;
  return {
    budgetId: budget.id,
    currency: budget.amount.currency,
    periodStart: effectiveBudget.startsOn,
    periodEnd: effectiveBudget.endsOn,
    budgetMinor: budget.amount.amountMinor,
    rolloverMinor,
    allocatedMinor: Number(allocated),
    actualMinor: amount,
    remainingMinor: Number(remaining),
    utilizationBasisPoints: Number(utilization),
    exceeded: remaining < 0n,
    warning: utilization >= BigInt(budget.warningBasisPoints),
    refundPolicy: budget.refundPolicy,
  };
}

function utilizationAboveSafe(actual: bigint, allocated: bigint): boolean {
  const scaled = allocated === 0n ? 0n : (actual * 10_000n) / allocated;
  return scaled > BigInt(Number.MAX_SAFE_INTEGER) || scaled < BigInt(Number.MIN_SAFE_INTEGER);
}

export function calculateBudgetActualForRange(
  budget: Budget,
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  from: string,
  through: string,
  options: BudgetCalculationOptions = {},
): number {
  const rangeBudget = { ...budget, startsOn: from, endsOn: through };
  return calculateBudget(rangeBudget, accounts, entries, options).actualMinor;
}
