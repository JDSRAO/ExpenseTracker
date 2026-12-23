import type { Account, CreditCard, Money } from "@expense/domain";
import {
  assertAccount,
  assertCreditCard,
  assertFinancialDate,
  assertMoney,
  currencyScale,
  fail,
} from "@expense/validation";
import type { JournalEntry } from "./journal.js";

export interface CreditCardStatementWindow {
  readonly cycleStartDate: string;
  readonly cycleEndDate: string;
  readonly dueDate: string;
}

export interface LiabilityPostingTotals {
  readonly debitMinor: number;
  readonly creditMinor: number;
  readonly netMinor: number;
}

export interface CreditCardPaymentProgress {
  readonly paidMinor: number;
  readonly minimumDueMinor: number;
  readonly shortfallMinor: number;
  readonly isLate: boolean;
}

function parseDate(value: string): { readonly year: number; readonly month: number; readonly day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) fail("Date must use YYYY-MM-DD");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    fail("Date must be a valid calendar date");
  }
  return { year, month, day };
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function addMonths(year: number, month: number, amount: number): { readonly year: number; readonly month: number } {
  const total = (year * 12) + (month - 1) + amount;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function monthDay(year: number, month: number, preferredDay: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(Math.max(preferredDay, 1), lastDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function nextDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return isoDate(date);
}

export function priorDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return isoDate(date);
}

function safeNumber(value: bigint, field: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    fail(`${field} exceeds the safe integer range`);
  }
  return Number(value);
}

function ceilDivide(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) fail("Denominator must be positive");
  return (numerator + denominator - 1n) / denominator;
}

export function resolveCreditCardStatementWindow(
  card: CreditCard,
  statementDate: string,
  previousCycleEndDate?: string,
): CreditCardStatementWindow {
  assertCreditCard(card);
  assertFinancialDate(statementDate, "statementDate");
  if (previousCycleEndDate !== undefined) assertFinancialDate(previousCycleEndDate, "previousCycleEndDate");

  const statementParts = parseDate(statementDate);
  const expectedStatement = monthDay(
    statementParts.year,
    statementParts.month,
    card.statementGenerationDay,
  );
  if (expectedStatement !== statementDate) {
    fail("statementDate must match the card statement-generation schedule, including month-end clamping");
  }

  const cycleStartDate = previousCycleEndDate === undefined
    ? (() => {
        const sameMonth = monthDay(statementParts.year, statementParts.month, card.billingCycleStartDay);
        if (sameMonth <= statementDate) return sameMonth;
        const previousMonth = addMonths(statementParts.year, statementParts.month, -1);
        return monthDay(previousMonth.year, previousMonth.month, card.billingCycleStartDay);
      })()
    : nextDate(previousCycleEndDate);

  if (cycleStartDate > statementDate) {
    fail("Card cycle start may not follow statement date");
  }

  const dueCandidate = monthDay(statementParts.year, statementParts.month, card.paymentDueDay);
  const dueDate = dueCandidate > statementDate
    ? dueCandidate
    : (() => {
        const nextMonth = addMonths(statementParts.year, statementParts.month, 1);
        return monthDay(nextMonth.year, nextMonth.month, card.paymentDueDay);
      })();
  return {
    cycleStartDate,
    cycleEndDate: statementDate,
    dueDate,
  };
}

export function calculateCreditCardMinimumPayment(card: CreditCard, statementBalance: Money): Money {
  assertCreditCard(card);
  assertMoney(statementBalance, "statementBalance", false);
  if (
    statementBalance.currency !== card.currency ||
    statementBalance.scale !== currencyScale(card.currency)
  ) {
    fail("Statement balance currency must match the credit card currency");
  }

  const payable = BigInt(Math.max(statementBalance.amountMinor, 0));
  if (payable === 0n) {
    return { amountMinor: 0, currency: card.currency, scale: currencyScale(card.currency) };
  }

  let minimumMinor: bigint;
  if (typeof card.minimumPayment === "object" && "basisPoints" in card.minimumPayment) {
    if (!Number.isSafeInteger(card.minimumPayment.basisPoints) || card.minimumPayment.basisPoints < 0) {
      fail("Minimum payment basis points must be a non-negative safe integer");
    }
    minimumMinor = ceilDivide(
      payable * BigInt(card.minimumPayment.basisPoints),
      10_000n,
    );
  } else {
    assertMoney(card.minimumPayment, "minimumPayment");
    if (
      card.minimumPayment.currency !== card.currency ||
      card.minimumPayment.scale !== currencyScale(card.currency)
    ) {
      fail("Minimum-payment fixed amount must match the card currency");
    }
    minimumMinor = BigInt(card.minimumPayment.amountMinor);
  }
  if (minimumMinor > payable) minimumMinor = payable;
  return {
    amountMinor: safeNumber(minimumMinor, "minimum payment"),
    currency: card.currency,
    scale: currencyScale(card.currency),
  };
}

export function sumLiabilityPostingTotals(
  account: Account,
  entries: readonly JournalEntry[],
): LiabilityPostingTotals {
  assertAccount(account);
  let debit = 0n;
  let credit = 0n;
  for (const entry of entries) {
    for (const posting of entry.postings) {
      if (posting.accountId !== account.id) continue;
      if (
        posting.accountAmount.currency !== account.currency ||
        posting.accountAmount.scale !== account.scale
      ) {
        fail("Liability posting amount must match the account currency and scale");
      }
      const amount = BigInt(posting.accountAmount.amountMinor);
      if (posting.side === "DEBIT") debit += amount;
      else credit += amount;
    }
  }
  return {
    debitMinor: safeNumber(debit, "liability debit total"),
    creditMinor: safeNumber(credit, "liability credit total"),
    netMinor: safeNumber(credit - debit, "liability net movement"),
  };
}

export function calculateCreditCardPaymentProgress(
  minimumPaymentDue: Money,
  paidTowardStatementMinor: number,
  dueDate: string,
  asOfDate: string,
): CreditCardPaymentProgress {
  assertMoney(minimumPaymentDue, "minimumPaymentDue");
  assertFinancialDate(dueDate, "dueDate");
  assertFinancialDate(asOfDate, "asOfDate");
  if (!Number.isSafeInteger(paidTowardStatementMinor) || paidTowardStatementMinor < 0) {
    fail("Paid amount must be a non-negative safe integer");
  }

  const minimum = BigInt(minimumPaymentDue.amountMinor);
  const paid = BigInt(paidTowardStatementMinor);
  const shortfall = minimum > paid ? minimum - paid : 0n;
  return {
    paidMinor: safeNumber(paid, "paid toward statement"),
    minimumDueMinor: minimumPaymentDue.amountMinor,
    shortfallMinor: safeNumber(shortfall, "minimum-payment shortfall"),
    isLate: asOfDate > dueDate && shortfall > 0n,
  };
}
