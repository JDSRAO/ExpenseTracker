# Data dictionary

Every durable row uses `id`, `workspace_id` (except workspace itself), `created_at`, `updated_at`,
`schema_version`, `source_id`, `correlation_id`, `revision`, and sync state. Timestamps persist as
UTC ISO 8601. IDs are locally generated UUID v4 strings.

| Entity | Important fields and relationships |
| --- | --- |
| workspace | reporting currency, active state, device-local settings |
| account | name, user-facing type, classification, currency, optional card relation |
| category | type (`INCOME`/`EXPENSE`), parent, color, icon, active state |
| payment_mode | independent descriptive payment mechanism |
| transaction | financial date, type, amount, currency, payment account, description, archive state |
| transaction_split | transaction, category, exact minor amount, original/converted amount |
| journal_entry | immutable posted date, status, reverses/reversal relation, functional currency |
| journal_posting | entry, ledger account, debit/credit minor amount, original amount |
| refund_relation | original transaction/split, refund transaction, exact allocated amount |
| transfer | transfer transaction plus source/destination amounts and rate |
| recurring_rule | recurrence, selected calendar components, end policy, next occurrence |
| exchange_rate | base/quote, exact numerator/denominator, rate date/source |
| credit_card | linked liability account, statement/due days, limit, minimum policy |
| budget | workspace/category scope, period, threshold, rollover, exact currency amount |
| import_batch/import_row | stable source IDs, mapping, validation, outcome and idempotency key |
| operation_log | append-only local change feed, dependency, tombstone, retry/conflict state |

Money fields do not use `REAL`, `FLOAT`, or decimal text as a calculation source. SQLite integer
minor units and exact rate numerator/denominator are authoritative.
