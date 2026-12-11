import type { Account, AccountClassification } from "@expense/domain";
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
