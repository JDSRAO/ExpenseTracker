import type {
  Account,
  DurableRecord,
  ExactExchangeRate,
  Money,
} from "@expense/domain";
import {
  assertAccount,
  assertDurableRecord,
  assertFinancialDate,
  assertMoney,
  assertUuid,
  convertMoneyExact,
  currencyScale,
  fail,
} from "@expense/validation";

export type PostingSide = "DEBIT" | "CREDIT";

export interface JournalPosting extends DurableRecord {
  readonly accountId: string;
  readonly side: PostingSide;
  readonly originalAmount: Money;
  readonly accountAmount: Money;
  readonly reportingAmount: Money;
  readonly accountRate?: ExactExchangeRate;
  readonly reportingRate?: ExactExchangeRate;
  readonly memo?: string;
}

export type JournalEntryStatus = "POSTED";

export interface JournalEntry extends DurableRecord {
  readonly transactionId: string;
  readonly financialDate: string;
  readonly postedAt: string;
  readonly status: JournalEntryStatus;
  readonly reportingCurrency: string;
  readonly postings: readonly JournalPosting[];
  readonly kind:
    | "INCOME"
    | "EXPENSE"
    | "TRANSFER"
    | "TRANSFER_FEE"
    | "REFUND"
    | "CARD_PURCHASE"
    | "CARD_REPAYMENT"
    | "CARD_INTEREST"
    | "CARD_FEE"
    | "OPENING_BALANCE"
    | "ADJUSTMENT"
    | "REVERSAL"
    | "CORRECTION";
  readonly reversesJournalEntryId?: string;
  readonly correctsJournalEntryId?: string;
}

export interface JournalBatch extends DurableRecord {
  readonly transactionId: string;
  readonly entries: readonly JournalEntry[];
  readonly idempotencyKey: string;
}

export interface JournalValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly path: string;
}

export interface JournalValidationResult {
  readonly valid: boolean;
  readonly issues: readonly JournalValidationIssue[];
}

export function validateJournalEntry(
  entry: JournalEntry,
  accounts: ReadonlyMap<string, Account>,
): JournalValidationResult {
  const issues: JournalValidationIssue[] = [];
  const add = (code: string, message: string, path: string): void => {
    issues.push({ code, message, path });
  };

  try {
    assertDurableRecord(entry);
    assertUuid(entry.transactionId, "transactionId");
    assertFinancialDate(entry.financialDate);
  } catch (error) {
    add("INVALID_RECORD", error instanceof Error ? error.message : "Invalid record", "entry");
  }
  if (entry.postings.length < 2) add("TOO_FEW_POSTINGS", "A journal needs at least two postings", "postings");
  if (entry.postings.length === 0) {
    return { valid: false, issues };
  }
  if (entry.status !== "POSTED") add("NOT_POSTED", "Only posted immutable entries are accepted", "status");
  const postingIds = new Set<string>();
  let debit = 0n;
  let credit = 0n;

  entry.postings.forEach((posting, index) => {
    const path = `postings[${index}]`;
    if (postingIds.has(posting.id)) add("DUPLICATE_POSTING", "Posting IDs must be unique", `${path}.id`);
    postingIds.add(posting.id);
    try {
      assertDurableRecord(posting);
      assertMoney(posting.originalAmount, `${path}.originalAmount`, true);
      assertMoney(posting.accountAmount, `${path}.accountAmount`, true);
      assertMoney(posting.reportingAmount, `${path}.reportingAmount`, true);
    } catch (error) {
      add("INVALID_POSTING", error instanceof Error ? error.message : "Invalid posting", path);
    }
    const account = accounts.get(posting.accountId);
    if (posting.workspaceId !== entry.workspaceId) {
      add("WORKSPACE_MISMATCH", "Posting belongs to another workspace", `${path}.workspaceId`);
    }
    if (account === undefined) {
      add("UNKNOWN_ACCOUNT", "Posting references an unknown account", `${path}.accountId`);
    } else {
      try {
        assertAccount(account);
      } catch (error) {
        add("INVALID_ACCOUNT", error instanceof Error ? error.message : "Invalid account", `${path}.accountId`);
      }
      if (account.workspaceId !== entry.workspaceId) {
        add("WORKSPACE_MISMATCH", "Posting account belongs to another workspace", `${path}.accountId`);
      }
      if (posting.accountAmount.currency !== account.currency) {
        add("ACCOUNT_CURRENCY_MISMATCH", "Posting account amount uses the wrong currency", `${path}.accountAmount`);
      }
      if (posting.accountAmount.scale !== currencyScale(account.currency)) {
        add("ACCOUNT_SCALE_MISMATCH", "Posting account amount uses the wrong scale", `${path}.accountAmount`);
      }
    }
    if (posting.reportingAmount.currency !== entry.reportingCurrency) {
      add("REPORTING_CURRENCY_MISMATCH", "Posting does not use the entry reporting currency", `${path}.reportingAmount`);
    }
    try {
      if (posting.accountRate === undefined) {
        if (posting.originalAmount.currency !== posting.accountAmount.currency) {
          add("MISSING_ACCOUNT_RATE", "A cross-currency account amount needs an exact rate", `${path}.accountRate`);
        }
      } else {
        const expected = convertMoneyExact(
          posting.originalAmount,
          posting.accountAmount.currency,
          posting.accountRate,
        );
        if (expected.amountMinor !== posting.accountAmount.amountMinor) {
          add("ACCOUNT_RATE_MISMATCH", "Account amount does not match its exact rate", `${path}.accountAmount`);
        }
      }
      if (posting.reportingRate === undefined) {
        if (posting.originalAmount.currency !== posting.reportingAmount.currency) {
          add("MISSING_REPORTING_RATE", "A cross-currency reporting amount needs an exact rate", `${path}.reportingRate`);
        }
      } else {
        const expected = convertMoneyExact(
          posting.originalAmount,
          posting.reportingAmount.currency,
          posting.reportingRate,
        );
        if (expected.amountMinor !== posting.reportingAmount.amountMinor) {
          add("REPORTING_RATE_MISMATCH", "Reporting amount does not match its exact rate", `${path}.reportingAmount`);
        }
      }
    } catch (error) {
      add("INVALID_RATE", error instanceof Error ? error.message : "Invalid exact rate", path);
    }
    if (posting.originalAmount.amountMinor <= 0 || posting.accountAmount.amountMinor <= 0 || posting.reportingAmount.amountMinor <= 0) {
      add("NON_POSITIVE_AMOUNT", "Posting amounts must be positive", path);
    }
    const amount = BigInt(posting.reportingAmount.amountMinor);
    if (posting.side === "DEBIT") debit += amount;
    else credit += amount;
  });
  if (debit !== credit) {
    add("UNBALANCED", `Debits ${debit.toString()} do not equal credits ${credit.toString()}`, "postings");
  }
  return { valid: issues.length === 0, issues };
}

export function assertJournalEntry(entry: JournalEntry, accounts: ReadonlyMap<string, Account>): void {
  const result = validateJournalEntry(entry, accounts);
  if (!result.valid) {
    fail(result.issues.map((issue) => `${issue.code}: ${issue.message} (${issue.path})`).join("; "));
  }
}

export function assertJournalBatch(batch: JournalBatch, accounts: ReadonlyMap<string, Account>): void {
  assertDurableRecord(batch);
  assertUuid(batch.transactionId, "transactionId");
  if (!batch.idempotencyKey.trim()) fail("Journal batch idempotencyKey is required");
  if (batch.entries.length === 0) fail("Journal batch must contain at least one entry");
  const entryIds = new Set<string>();
  for (const entry of batch.entries) {
    if (entryIds.has(entry.id)) fail("Journal batch contains a duplicate entry ID");
    entryIds.add(entry.id);
    if (entry.workspaceId !== batch.workspaceId || entry.transactionId !== batch.transactionId) {
      fail("Journal batch contains an entry from another workspace or transaction");
    }
    assertJournalEntry(entry, accounts);
  }
}

export function assertJournalBatchIsNew(
  batch: JournalBatch,
  existing: readonly JournalBatch[],
): void {
  const entryIds = new Set(existing.flatMap((item) => item.entries.map((entry) => entry.id)));
  for (const current of existing) {
    if (current.id === batch.id || current.idempotencyKey === batch.idempotencyKey) {
      fail("Journal batch was already posted for this idempotency key");
    }
  }
  for (const entry of batch.entries) {
    if (entryIds.has(entry.id)) fail("Journal entry was already posted");
  }
}
