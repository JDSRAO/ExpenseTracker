import type { Account, Budget } from "@expense/domain";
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
}

export function calculateBudget(
  budget: Budget,
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  options: BudgetCalculationOptions = {},
): BudgetCalculation {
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
  for (const entry of entries) {
    const effectiveDate =
      entry.kind === "REFUND" && budget.refundPolicy === "ORIGINAL_DATE"
        ? (options.refundOriginalDates?.get(entry.transactionId) ?? entry.financialDate)
        : entry.financialDate;
    if (effectiveDate < budget.startsOn || effectiveDate > budget.endsOn) continue;
    for (const posting of entry.postings) {
      const account = accountById.get(posting.accountId);
      if (
        account?.classification !== "EXPENSE" ||
        (budget.categoryId !== undefined && account.id !== budget.categoryId)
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
    periodStart: budget.startsOn,
    periodEnd: budget.endsOn,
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
