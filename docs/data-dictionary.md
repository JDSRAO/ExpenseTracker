# Data dictionary

Every durable row uses `id`, `workspace_id` (except workspace itself), `created_at`, `updated_at`,
`schema_version`, `source_id`, `correlation_id`, `revision`, and sync state. Timestamps persist as
UTC ISO 8601. IDs are locally generated UUID v4 strings.

| Entity | Important fields and relationships |
| --- | --- |
| workspace | reporting currency (one per workspace, INR default, changeable only before any financial record exists), display formats `dateFormat` (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`), `numberFormat` (`indian`, `international`, `european`), and `firstDayOfWeek` (`sunday`, `monday`) with currency-based creation defaults, active state, device-local settings |
| account | name, user-facing type, classification, currency, optional card relation; account name is editable, while type, classification, currency, and credit-card relationship remain immutable after creation |
| category | type (`INCOME`/`EXPENSE`), same-workspace/same-type parent, color, icon, active state; the tree is at most two levels: depth 1 is standalone or parent, depth 2 is a child (leaf). A parent must be top-level, a level-2 category cannot become a parent, and self-parenting, cycles, and depth above 2 are rejected in create, update, reparent, and backup restore. Only exact leaves (standalone categories and child categories, not parents with active children) are eligible for transaction entry; archived categories are never eligible. Reparenting preserves the category's descendants as a subtree and does not rewrite transaction allocations. Archiving is blocked while non-archived children remain; reparent or archive children first, with no cascade. Already archived children remain attached. Archival otherwise hides a category from new activity but keeps its record and historical transaction label |
| payment_mode | independent descriptive payment mechanism; stable ID and unique active name, active/archive state; no code field |
| transaction | financial date, type, amount, currency, payment account, optional `paymentModeId`, description, archive state |
| transaction_split | transaction, category, exact minor amount, original/converted amount |
| journal_entry | immutable posted date, status, reverses/reversal relation, functional currency; reconciliation adjustments are additional balanced entries |
| journal_posting | entry, ledger account, debit/credit minor amount, original amount |
| refund_relation | stable link from original expense transaction and split to refund transaction; exact original-currency allocated amount and selected `REFUND_DATE`/`ORIGINAL_DATE` attribution policy |
| reconciliation_session | account and financial statement date; exact statement balance, ledger balance and their difference; included posted journal-entry IDs; `OPEN`/`RECONCILED` status; reopening preserves the snapshot and operation-log history |
| savings_goal / goal_allocation | stable goal and allocation IDs; workspace and same-currency asset-account relationship; exact target and allocation amounts; target date, archive state, revisions, source and correlation metadata; allocation totals derive coverage but no copied balance is stored |
| goal_funding_event | append-only stable funding history; workspace, savings goal, exact goal-account money, financial date, linked asset/source/destination accounts, optional transaction/journal batch/entry and correction references, compound idempotency key, UTC timestamps, archive state, operation/correlation and sync metadata; allocation-only events do not create journal postings |
| debt_goal | stable ID; workspace and same-currency liability-account relationship; captured starting normalized balance and exact target balance, target date, archive state, revisions, source and correlation metadata; progress derives from later ledger postings |
| transfer | transfer transaction plus source/destination amounts and rate |
| recurring_rule | recurrence, selected calendar components, end policy, next occurrence |
| recurring_occurrence | rule, local occurrence date, optional transaction/journal references, generated/skipped status |
| exchange_rate | base/quote, exact numerator/denominator, rate date/source |
| credit_card | linked liability account, issuer, currency, credit limit, statement/due days, minimum-payment policy, and active/archive state |
| credit_card_statement | immutable card/date snapshot: cycle start/end, statement and due dates, posted-at cutoff, exact opening/closing/minimum amounts, debit/credit/net liability movement totals, included entry IDs, and late-posting entry IDs |
| budget | stable workspace/category scope, exact reporting-currency minor amount, monthly/weekly/yearly/custom period bounds, threshold basis points, rollover, `REFUND_DATE`/`ORIGINAL_DATE` attribution, active/archive state, operation-log and sync metadata |
| import_batch/import_row | stable source IDs, mapping, fingerprint, validation, outcome, retry/last-error status, journal/transaction references and idempotency key |
| operation_log | append-only local change feed, dependency, tombstone, retry/block state, status (`ready`/`retry`/`blocked`), attempt count, retry-after timestamp, last error |
| transaction_receipt/attachment | stable attachment ID, workspace and transaction relationship, descriptive file name, supported MIME type, byte length (25 MiB maximum), `sha256:` checksum, safe relative `media/<id>` key, UTC create/update/archive timestamps, archive state; no transient picker URI is persisted |
| csv_profile | stable workspace-scoped profile ID, normalized ordered headers and delimiter fingerprint, explicit date/number conventions and stable column mappings, explicitly selected currency/account/category/payment mode, revision, UTC timestamps, archive state, sync metadata; raw source rows and inferred references are excluded |

Money fields do not use `REAL`, `FLOAT`, or decimal text as a calculation source. SQLite integer
minor units and exact rate numerator/denominator are authoritative.

New workspaces receive a seeded expense preset of up to two levels: parent categories (for example
Bills, Groceries, Food, Car, Bike) with child categories (for example Bills > Phone, Food > Lunch),
plus standalone leaf categories (for example Gifts Given, Trip, Health Care, Other), and the
`Salary` and `Other income` income categories. Children always share their parent's type. Seeded
categories are editable records rather than immutable templates. Category type remains fixed after
creation so existing transaction classifications stay distinct. Existing workspaces are not
rewritten by this preset. A category with active children is a parent and does not accept
transactions; only leaf categories (children and standalone categories without children) do.
