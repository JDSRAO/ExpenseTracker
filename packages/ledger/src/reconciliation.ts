import type { Account, Money } from "@expense/domain";
import { assertAccount, assertFinancialDate, assertMoney, fail } from "@expense/validation";
import { calculateAccountBalance } from "./balances.js";
import type { JournalEntry } from "./journal.js";

export interface ReconciliationCalculation {
  readonly ledgerBalance: Money;
  readonly difference: Money;
}

function safeMinorUnits(value: bigint, field: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    fail(`${field} exceeds the safe integer range`);
  }
  return Number(value);
}

/**
 * Calculates a reconciliation snapshot from immutable ledger entries through the statement date.
 * A positive difference means the statement's normal balance is greater than the ledger balance.
 */
export function calculateReconciliation(
  account: Account,
  entries: readonly JournalEntry[],
  statementDate: string,
  statementBalance: Money,
): ReconciliationCalculation {
  assertAccount(account);
  assertFinancialDate(statementDate, "statementDate");
  assertMoney(statementBalance, "statementBalance", false);
  if (
    statementBalance.currency !== account.currency ||
    statementBalance.scale !== account.scale
  ) {
    fail("Statement balance must use the reconciled account currency and scale");
  }

  const ledgerAmount = calculateAccountBalance(account, entries, statementDate).amountMinor;
  const difference = BigInt(statementBalance.amountMinor) - BigInt(ledgerAmount);
  return {
    ledgerBalance: {
      amountMinor: ledgerAmount,
      currency: account.currency,
      scale: account.scale,
    },
    difference: {
      amountMinor: safeMinorUnits(difference, "reconciliation difference"),
      currency: account.currency,
      scale: account.scale,
    },
  };
}
