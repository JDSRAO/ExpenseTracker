# 0007: One reporting currency per workspace

**Status:** Accepted. Supersedes [0004](./0004-multi-currency.md) for MVP reporting; the FX rules in
0004 remain dormant for a future multi-currency mode.

## Context

ADR 0004 allowed a workspace reporting currency plus cross-currency commands with explicit rates.
The MVP has no rate provider and no multi-currency reporting, so letting accounts choose their own
currency created balances and reports that could not be combined without inventing conversions.

## Decision

- Each workspace has exactly one reporting currency. It defaults to INR and is chosen when the
  workspace is created.
- Accounts take the workspace currency at creation. Account currency is read-only after creation.
- The workspace currency may be changed only while the workspace has no financial records. A
  financial record is any posted journal entry or posting (including system FX and opening-equity
  entries), opening balance, transfer, import commit, refund link, or budget.
- A permitted change runs in one SQLite transaction. It relabels every account's currency and scale
  (archived accounts included) to the new currency and writes one `CURRENCY_CHANGED` operation-log
  record. If any financial record exists, the transaction is rejected and nothing changes.
- No exchange rate is fetched or invented. Cross-currency transfers remain unavailable in the MVP,
  as described in ADR 0004.

## Consequences

- Reports, budgets, and balances use one currency and need no conversion in the MVP.
- Changing currency is a deliberate setup step. After the first financial record, it is locked.
  Users who need a different currency must start a new workspace.
- Credit-card statements derive from postings and do not separately block the change.
- Non-INR currencies currently use the same en-IN locale and UTC time zone defaults as INR, so
  number grouping may not match local conventions until locale support is added.
