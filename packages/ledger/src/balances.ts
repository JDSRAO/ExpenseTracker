import type {
  Account,
  AccountClassification,
  DebtGoal,
  SavingsGoal,
} from "@expense/domain";
import { currencyScale, fail } from "@expense/validation";
import type { JournalEntry } from "./journal.js";

export interface AccountBalance {
  readonly accountId: string;
  readonly workspaceId: string;
  readonly currency: string;
  readonly amountMinor: number;
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly asOf: string;
}

export interface CashFlowTotals {
  readonly workspaceId: string;
  readonly currency: string;
  readonly incomeMinor: number;
  readonly expenseMinor: number;
  readonly netCashFlowMinor: number;
  readonly from?: string;
  readonly through?: string;
}

export interface NetWorthTotals {
  readonly workspaceId: string;
  readonly currency: string;
  readonly assetMinor: number;
  readonly liabilityMinor: number;
  readonly netWorthMinor: number;
  readonly asOf: string;
}

export interface SavingsAllocationCoverage {
  readonly accountId: string;
  readonly workspaceId: string;
  readonly currency: string;
  readonly scale: number;
  readonly ledgerBalanceMinor: number;
  readonly allocatedMinor: number;
  readonly shortfallMinor: number;
  readonly availableForIncreaseMinor: number;
}

export interface DebtGoalProgress {
  readonly goalId: string;
  readonly accountId: string;
  readonly workspaceId: string;
  readonly currency: string;
  readonly scale: number;
  readonly startingBalanceMinor: number;
  readonly currentBalanceMinor: number;
  readonly targetBalanceMinor: number;
  readonly netLiabilityChangeMinor: number;
  readonly paydownMinor: number;
  readonly remainingMinor: number;
  readonly targetReached: boolean;
  readonly balanceState: "DEBT" | "ZERO" | "CREDIT";
}

function safeNumber(value: bigint, field: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    fail(`${field} exceeds the safe integer range`);
  }
  return Number(value);
}

export function inDateRange(entry: JournalEntry, from?: string, through?: string): boolean {
  return (from === undefined || entry.financialDate >= from) &&
    (through === undefined || entry.financialDate <= through);
}

export function activeOpeningBalanceEntries(
  entries: readonly JournalEntry[],
  accountId: string,
): readonly JournalEntry[] {
  const entryById = new Map(entries.map((entry) => [entry.id, entry]));
  const reversedEntryIds = new Set(
    entries.flatMap((entry) =>
      entry.reversesJournalEntryId === undefined
        ? []
        : [entry.reversesJournalEntryId],
    ),
  );

  const belongsToOpeningBalance = (
    entry: JournalEntry,
    visited: ReadonlySet<string> = new Set(),
  ): boolean => {
    if (entry.kind === "OPENING_BALANCE") return true;
    if (
      entry.kind !== "CORRECTION" ||
      entry.correctsJournalEntryId === undefined ||
      visited.has(entry.id)
    ) {
      return false;
    }

    const correctedEntry = entryById.get(entry.correctsJournalEntryId);
    if (correctedEntry === undefined) return false;
    return belongsToOpeningBalance(
      correctedEntry,
      new Set([...visited, entry.id]),
    );
  };

  return entries.filter(
    (entry) =>
      !reversedEntryIds.has(entry.id) &&
      entry.postings.some((posting) => posting.accountId === accountId) &&
      belongsToOpeningBalance(entry),
  );
}

function accountNet(
  account: Account,
  entries: readonly JournalEntry[],
  from?: string,
  through?: string,
): { debit: bigint; credit: bigint } {
  let debit = 0n;
  let credit = 0n;
  for (const entry of entries) {
    if (entry.workspaceId !== account.workspaceId || !inDateRange(entry, from, through)) continue;
    for (const posting of entry.postings) {
      if (posting.accountId !== account.id) continue;
      if (posting.side === "DEBIT") debit += BigInt(posting.accountAmount.amountMinor);
      else credit += BigInt(posting.accountAmount.amountMinor);
    }
  }
  return { debit, credit };
}

export function calculateAccountBalance(
  account: Account,
  entries: readonly JournalEntry[],
  asOf: string,
  from?: string,
): AccountBalance {
  const { debit, credit } = accountNet(account, entries, from, asOf);
  const debitNormal = account.classification === "ASSET" || account.classification === "EXPENSE";
  const normal = debitNormal ? debit - credit : credit - debit;
  return {
    accountId: account.id,
    workspaceId: account.workspaceId,
    currency: account.currency,
    amountMinor: safeNumber(normal, "account balance"),
    debitMinor: safeNumber(debit, "debits"),
    creditMinor: safeNumber(credit, "credits"),
    asOf,
  };
}

export function calculateAllAccountBalances(
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  asOf: string,
  from?: string,
): readonly AccountBalance[] {
  return accounts.map((account) => calculateAccountBalance(account, entries, asOf, from));
}

function totalClassification(
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  classification: AccountClassification,
  from?: string,
  through?: string,
): bigint {
  let total = 0n;
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  for (const entry of entries) {
    if (!inDateRange(entry, from, through)) continue;
    for (const posting of entry.postings) {
      const account = accountById.get(posting.accountId);
      if (account === undefined || account.classification !== classification || account.workspaceId !== entry.workspaceId) {
        continue;
      }
      const amount = BigInt(posting.reportingAmount.amountMinor);
      if (classification === "ASSET" || classification === "EXPENSE") {
        total += posting.side === "DEBIT" ? amount : -amount;
      } else {
        total += posting.side === "CREDIT" ? amount : -amount;
      }
    }
  }
  return total;
}

export function calculateCashFlow(
  workspaceId: string,
  currency: string,
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  from?: string,
  through?: string,
): CashFlowTotals {
  if (accounts.some((account) => account.workspaceId !== workspaceId)) fail("Accounts must belong to one workspace");
  const applicable = entries.filter((entry) => entry.workspaceId === workspaceId && entry.reportingCurrency === currency);
  const income = totalClassification(accounts, applicable, "INCOME", from, through);
  const expense = totalClassification(accounts, applicable, "EXPENSE", from, through);
  return {
    workspaceId,
    currency,
    incomeMinor: safeNumber(income, "income"),
    expenseMinor: safeNumber(expense, "expenses"),
    netCashFlowMinor: safeNumber(income - expense, "net cash flow"),
    ...(from === undefined ? {} : { from }),
    ...(through === undefined ? {} : { through }),
  };
}

export function calculateNetWorth(
  workspaceId: string,
  currency: string,
  accounts: readonly Account[],
  entries: readonly JournalEntry[],
  asOf: string,
): NetWorthTotals {
  const applicable = entries.filter((entry) => entry.workspaceId === workspaceId && entry.reportingCurrency === currency);
  const assets = totalClassification(accounts, applicable, "ASSET", undefined, asOf);
  const liabilities = totalClassification(accounts, applicable, "LIABILITY", undefined, asOf);
  if (currencyScale(currency) < 0) fail("Invalid reporting currency");
  return {
    workspaceId,
    currency,
    assetMinor: safeNumber(assets, "assets"),
    liabilityMinor: safeNumber(liabilities, "liabilities"),
    netWorthMinor: safeNumber(assets - liabilities, "net worth"),
    asOf,
  };
}

export function validateSavingsAllocationIncrease(
  ledgerBalanceMinor: number,
  previousAllocatedTotalMinor: number,
  nextAllocatedTotalMinor: number,
): void {
  for (const [value, field] of [
    [ledgerBalanceMinor, "ledger balance"],
    [previousAllocatedTotalMinor, "previous allocated total"],
    [nextAllocatedTotalMinor, "next allocated total"],
  ] as const) {
    if (!Number.isSafeInteger(value) || value < 0) {
      fail(`${field} must be a safe non-negative integer`);
    }
  }
  if (nextAllocatedTotalMinor > previousAllocatedTotalMinor &&
      nextAllocatedTotalMinor > ledgerBalanceMinor) {
    fail("Savings goal allocation increase exceeds the ledger-derived asset balance");
  }
}

export function calculateSavingsAllocationCoverage(
  account: Account,
  goals: readonly SavingsGoal[],
  ledgerBalanceMinor: number,
): SavingsAllocationCoverage {
  if (account.classification !== "ASSET") fail("Savings allocation account must be an asset");
  if (!account.active) fail("Savings allocation account must be active");
  if (!Number.isSafeInteger(ledgerBalanceMinor) || ledgerBalanceMinor < 0) {
    fail("ledger balance must be a safe non-negative integer");
  }

  let allocated = 0n;
  for (const goal of goals) {
    if (goal.archivedAt !== undefined) continue;
    if (goal.workspaceId !== account.workspaceId) fail("Savings goal belongs to another workspace");
    if (goal.accountId !== account.id) continue;
    if (goal.allocation.currency !== account.currency || goal.allocation.scale !== account.scale) {
      fail("Savings goal allocation currency must match the asset account");
    }
    if (!Number.isSafeInteger(goal.allocation.amountMinor) || goal.allocation.amountMinor < 0) {
      fail("Savings goal allocation must be a safe non-negative integer");
    }
    allocated += BigInt(goal.allocation.amountMinor);
  }
  const allocatedMinor = safeNumber(allocated, "savings allocations");
  const balance = BigInt(ledgerBalanceMinor);
  const shortfall = allocated > balance ? allocated - balance : 0n;
  const available = balance > allocated ? balance - allocated : 0n;
  return {
    accountId: account.id,
    workspaceId: account.workspaceId,
    currency: account.currency,
    scale: account.scale,
    ledgerBalanceMinor,
    allocatedMinor,
    shortfallMinor: safeNumber(shortfall, "savings allocation shortfall"),
    availableForIncreaseMinor: safeNumber(available, "available savings allocation"),
  };
}

export function calculateDebtGoalProgress(
  goal: DebtGoal,
  account: Account,
  currentBalanceOrEntries: number | readonly JournalEntry[],
  asOf?: string,
): DebtGoalProgress {
  if (account.classification !== "LIABILITY") fail("Debt goal account must be a liability");
  if (!account.active) fail("Debt goal account must be active");
  if (goal.accountId !== account.id) fail("Debt goal accountId must match the account");
  if (goal.workspaceId !== account.workspaceId) fail("Debt goal must belong to the account workspace");
  if (goal.startingBalance.currency !== account.currency ||
      goal.targetBalance.currency !== account.currency ||
      goal.startingBalance.scale !== account.scale ||
      goal.targetBalance.scale !== account.scale) {
    fail("Debt goal balances must match the liability account currency and scale");
  }

  let currentBalanceMinor: number;
  if (typeof currentBalanceOrEntries === "number") {
    currentBalanceMinor = currentBalanceOrEntries;
  } else {
    if (asOf === undefined) fail("asOf is required when debt progress is derived from journal entries");
    currentBalanceMinor = calculateAccountBalance(account, currentBalanceOrEntries, asOf).amountMinor;
  }
  if (!Number.isSafeInteger(currentBalanceMinor)) {
    fail("current liability balance must be a safe integer");
  }

  const starting = BigInt(goal.startingBalance.amountMinor);
  const current = BigInt(currentBalanceMinor);
  const target = BigInt(goal.targetBalance.amountMinor);
  const netLiabilityChange = current - starting;
  const paydown = starting - current;
  const remaining = current > target ? current - target : 0n;
  const balanceState = current < 0n ? "CREDIT" : current === 0n ? "ZERO" : "DEBT";

  return {
    goalId: goal.id,
    accountId: account.id,
    workspaceId: account.workspaceId,
    currency: account.currency,
    scale: account.scale,
    startingBalanceMinor: Number(starting),
    currentBalanceMinor,
    targetBalanceMinor: Number(target),
    netLiabilityChangeMinor: safeNumber(netLiabilityChange, "net liability change"),
    paydownMinor: safeNumber(paydown, "liability paydown"),
    remainingMinor: safeNumber(remaining, "remaining debt"),
    targetReached: current <= target,
    balanceState,
  };
}
