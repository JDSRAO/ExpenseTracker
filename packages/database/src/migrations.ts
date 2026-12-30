import type { SqliteDatabase, SqliteRow } from "./types.js";
import {
  CoreSchemaValidationError,
  MigrationError,
  UnsupportedSchemaError,
} from "./errors.js";

const IMMUTABILITY_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS journal_batches_no_update
BEFORE UPDATE ON journal_batches
BEGIN SELECT RAISE(ABORT, 'posted journal batches are immutable'); END;
CREATE TRIGGER IF NOT EXISTS journal_batches_no_delete
BEFORE DELETE ON journal_batches
BEGIN SELECT RAISE(ABORT, 'posted journal batches are immutable'); END;
CREATE TRIGGER IF NOT EXISTS journal_entries_no_update
BEFORE UPDATE ON journal_entries
BEGIN SELECT RAISE(ABORT, 'posted journal entries are immutable'); END;
CREATE TRIGGER IF NOT EXISTS journal_entries_no_delete
BEFORE DELETE ON journal_entries
BEGIN SELECT RAISE(ABORT, 'posted journal entries are immutable'); END;
CREATE TRIGGER IF NOT EXISTS journal_postings_no_update
BEFORE UPDATE ON journal_postings
BEGIN SELECT RAISE(ABORT, 'posted journal postings are immutable'); END;
CREATE TRIGGER IF NOT EXISTS journal_postings_no_delete
BEFORE DELETE ON journal_postings
BEGIN SELECT RAISE(ABORT, 'posted journal postings are immutable'); END;
`;

const DROP_IMMUTABILITY_TRIGGERS = `
DROP TRIGGER IF EXISTS journal_batches_no_update;
DROP TRIGGER IF EXISTS journal_batches_no_delete;
DROP TRIGGER IF EXISTS journal_entries_no_update;
DROP TRIGGER IF EXISTS journal_entries_no_delete;
DROP TRIGGER IF EXISTS journal_postings_no_update;
DROP TRIGGER IF EXISTS journal_postings_no_delete;
`;

const MIGRATIONS = [
  {
    version: 1,
    name: "initial-ledger-schema",
    sql: `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  archived_at TEXT,
  payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  classification TEXT NOT NULL,
  currency TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  type TEXT NOT NULL,
  parent_id TEXT,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (parent_id) REFERENCES categories(id)
);
CREATE TABLE IF NOT EXISTS payment_modes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  financial_date TEXT NOT NULL,
  payload TEXT NOT NULL,
  UNIQUE(workspace_id, idempotency_key),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS journal_batches (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  financial_date TEXT NOT NULL,
  posted_at TEXT NOT NULL,
  reporting_currency TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (batch_id) REFERENCES journal_batches(id)
);
CREATE TABLE IF NOT EXISTS journal_postings (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  side TEXT NOT NULL,
  account_amount_minor INTEGER NOT NULL,
  account_currency TEXT NOT NULL,
  financial_date TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (entry_id) REFERENCES journal_entries(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE TABLE IF NOT EXISTS operation_log (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  revision INTEGER NOT NULL,
  dependency_ids TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(workspace_id, entity_type, entity_id, revision)
);
CREATE INDEX IF NOT EXISTS accounts_workspace_idx ON accounts(workspace_id);
CREATE INDEX IF NOT EXISTS categories_workspace_idx ON categories(workspace_id);
CREATE INDEX IF NOT EXISTS payment_modes_workspace_idx ON payment_modes(workspace_id);
CREATE INDEX IF NOT EXISTS entries_workspace_date_idx ON journal_entries(workspace_id, financial_date);
CREATE INDEX IF NOT EXISTS postings_account_date_idx ON journal_postings(account_id, financial_date);
CREATE INDEX IF NOT EXISTS operation_log_workspace_revision_idx ON operation_log(workspace_id, revision);
${IMMUTABILITY_TRIGGERS}
`,
  },
  {
    version: 2,
    name: "remove-payment-mode-code",
    sql: `
ALTER TABLE payment_modes RENAME TO payment_modes_v1;
CREATE TABLE payment_modes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
INSERT INTO payment_modes (id, workspace_id, archived_at, payload)
SELECT
  id,
  workspace_id,
  archived_at,
  CASE
    WHEN json_valid(payload) THEN json_remove(payload, '$.code')
    ELSE payload
  END
FROM payment_modes_v1;
DROP TABLE payment_modes_v1;
CREATE INDEX payment_modes_workspace_idx ON payment_modes(workspace_id);
`,
  },
  {
    version: 3,
    name: "add-sync-queue-status-flags",
    sql: `
-- Add sync queue status and retry/block state columns to operation_log
ALTER TABLE operation_log ADD COLUMN status TEXT NOT NULL DEFAULT 'ready';
ALTER TABLE operation_log ADD COLUMN attempt_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE operation_log ADD COLUMN retry_after TEXT;
ALTER TABLE operation_log ADD COLUMN last_error TEXT;
ALTER TABLE operation_log ADD COLUMN block_reason TEXT;
CREATE INDEX operation_log_status_idx ON operation_log(status, workspace_id);
CREATE INDEX operation_log_attempt_count_idx ON operation_log(attempt_count);
`,
  },
  {
    version: 4,
    name: "add-credit-cards",
    sql: `
CREATE TABLE IF NOT EXISTS credit_cards (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  liability_account_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (liability_account_id) REFERENCES accounts(id),
  UNIQUE(workspace_id, liability_account_id)
);
CREATE INDEX IF NOT EXISTS credit_cards_workspace_idx ON credit_cards(workspace_id);
CREATE INDEX IF NOT EXISTS credit_cards_liability_account_idx ON credit_cards(liability_account_id);
`,
  },
  {
    version: 5,
    name: "add-import-audit",
    sql: `
CREATE TABLE IF NOT EXISTS import_batches (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  mappings TEXT NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS import_rows (
  batch_id TEXT NOT NULL,
  source_row_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  source_row_number INTEGER NOT NULL,
  fingerprint TEXT,
  outcome TEXT NOT NULL,
  validation_payload TEXT NOT NULL,
  journal_batch_id TEXT,
  transaction_id TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (batch_id) REFERENCES import_batches(id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE INDEX IF NOT EXISTS import_batches_workspace_idx ON import_batches(workspace_id, status);
CREATE INDEX IF NOT EXISTS import_rows_workspace_fingerprint_idx ON import_rows(workspace_id, fingerprint);
CREATE INDEX IF NOT EXISTS import_rows_outcome_idx ON import_rows(batch_id, outcome);
`,
  },
  {
    version: 6,
    name: "add-refund-relations",
    sql: `
CREATE TABLE IF NOT EXISTS refund_relations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  original_transaction_id TEXT NOT NULL,
  refund_transaction_id TEXT NOT NULL,
  original_split_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  refund_policy TEXT NOT NULL CHECK (refund_policy IN ('REFUND_DATE', 'ORIGINAL_DATE')),
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (original_transaction_id) REFERENCES transactions(id),
  FOREIGN KEY (refund_transaction_id) REFERENCES transactions(id),
  UNIQUE(workspace_id, refund_transaction_id, original_split_id)
);
CREATE INDEX IF NOT EXISTS refund_relations_original_idx
  ON refund_relations(workspace_id, original_transaction_id, original_split_id);
CREATE INDEX IF NOT EXISTS refund_relations_refund_idx
  ON refund_relations(workspace_id, refund_transaction_id);
`,
  },
  {
    version: 7,
    name: "add-reconciliation-sessions",
    sql: `
CREATE TABLE IF NOT EXISTS reconciliation_sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  statement_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'RECONCILED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE INDEX IF NOT EXISTS reconciliation_sessions_account_date_idx
  ON reconciliation_sessions(workspace_id, account_id, statement_date, created_at);
`,
  },
  {
    version: 8,
    name: "add-savings-and-debt-goals",
    sql: `
CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE TABLE IF NOT EXISTS goal_allocations (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL,
  scale INTEGER NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (goal_id) REFERENCES savings_goals(id),
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  UNIQUE(goal_id)
);
CREATE TABLE IF NOT EXISTS debt_goals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id)
);
CREATE INDEX IF NOT EXISTS savings_goals_workspace_account_idx
  ON savings_goals(workspace_id, account_id, archived_at);
CREATE INDEX IF NOT EXISTS goal_allocations_workspace_account_idx
  ON goal_allocations(workspace_id, account_id, archived_at);
CREATE INDEX IF NOT EXISTS debt_goals_workspace_account_idx
  ON debt_goals(workspace_id, account_id, archived_at);
`,
  },
  {
    version: 9,
    name: "add-transaction-receipts",
    sql: `
CREATE TABLE IF NOT EXISTS transaction_receipts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/heic','image/heif','application/pdf')),
  byte_length INTEGER NOT NULL CHECK (byte_length >= 0 AND byte_length <= 26214400),
  sha256 TEXT NOT NULL,
  media_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (transaction_id) REFERENCES transactions(id)
);
CREATE INDEX IF NOT EXISTS transaction_receipts_workspace_idx
  ON transaction_receipts(workspace_id, transaction_id, archived_at);
CREATE INDEX IF NOT EXISTS transaction_receipts_transaction_idx
  ON transaction_receipts(transaction_id, archived_at);
CREATE TRIGGER IF NOT EXISTS transaction_receipts_workspace_match_insert
BEFORE INSERT ON transaction_receipts
BEGIN
  SELECT RAISE(ABORT, 'attachment workspace must match transaction workspace')
  WHERE NOT EXISTS (
    SELECT 1 FROM transactions
    WHERE transactions.id = NEW.transaction_id
      AND transactions.workspace_id = NEW.workspace_id
  );
  SELECT RAISE(ABORT, 'attachment media key is unsafe')
  WHERE NEW.media_key != ('media/' || NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS transaction_receipts_workspace_match_update
BEFORE UPDATE ON transaction_receipts
BEGIN
  SELECT RAISE(ABORT, 'attachment workspace must match transaction workspace')
  WHERE NOT EXISTS (
    SELECT 1 FROM transactions
    WHERE transactions.id = NEW.transaction_id
      AND transactions.workspace_id = NEW.workspace_id
  );
  SELECT RAISE(ABORT, 'attachment media key is unsafe')
  WHERE NEW.media_key != ('media/' || NEW.id);
END;
`,
  },
  {
    version: 10,
    name: "add-csv-import-profiles",
    sql: `
CREATE TABLE IF NOT EXISTS csv_profiles (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  layout_fingerprint TEXT NOT NULL,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE INDEX IF NOT EXISTS csv_profiles_workspace_idx
  ON csv_profiles(workspace_id, archived_at, name);
CREATE INDEX IF NOT EXISTS csv_profiles_layout_idx
  ON csv_profiles(workspace_id, layout_fingerprint);
CREATE TRIGGER IF NOT EXISTS csv_profiles_workspace_match_insert
BEFORE INSERT ON csv_profiles
BEGIN
  SELECT RAISE(ABORT, 'CSV profile account must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.accountId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = json_extract(NEW.payload, '$.configuration.accountId')
        AND accounts.workspace_id = NEW.workspace_id
    );
  SELECT RAISE(ABORT, 'CSV profile category must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.categoryId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM categories
      WHERE categories.id = json_extract(NEW.payload, '$.configuration.categoryId')
        AND categories.workspace_id = NEW.workspace_id
    );
  SELECT RAISE(ABORT, 'CSV profile payment mode must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.paymentModeId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM payment_modes
      WHERE payment_modes.id = json_extract(NEW.payload, '$.configuration.paymentModeId')
        AND payment_modes.workspace_id = NEW.workspace_id
    );
END;
CREATE TRIGGER IF NOT EXISTS csv_profiles_workspace_match_update
BEFORE UPDATE ON csv_profiles
BEGIN
  SELECT RAISE(ABORT, 'CSV profile account must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.accountId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM accounts
      WHERE accounts.id = json_extract(NEW.payload, '$.configuration.accountId')
        AND accounts.workspace_id = NEW.workspace_id
    );
  SELECT RAISE(ABORT, 'CSV profile category must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.categoryId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM categories
      WHERE categories.id = json_extract(NEW.payload, '$.configuration.categoryId')
        AND categories.workspace_id = NEW.workspace_id
    );
  SELECT RAISE(ABORT, 'CSV profile payment mode must match its workspace')
  WHERE json_extract(NEW.payload, '$.configuration.paymentModeId') IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM payment_modes
      WHERE payment_modes.id = json_extract(NEW.payload, '$.configuration.paymentModeId')
        AND payment_modes.workspace_id = NEW.workspace_id
    );
END;
`,
  },
{
  version: 11,
  name: "add-recurring-transactions",
  sql: `
CREATE TABLE IF NOT EXISTS recurring_rules (
id TEXT PRIMARY KEY,
workspace_id TEXT NOT NULL,
template_transaction_id TEXT NOT NULL,
frequency TEXT NOT NULL,
next_occurrence TEXT,
state TEXT NOT NULL CHECK (state IN ('ACTIVE', 'PAUSED', 'ENDED')),
archived_at TEXT,
created_at TEXT NOT NULL,
updated_at TEXT NOT NULL,
payload TEXT NOT NULL,
FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
FOREIGN KEY (template_transaction_id) REFERENCES transactions(id)
);
CREATE TABLE IF NOT EXISTS recurring_occurrences (
id TEXT PRIMARY KEY,
workspace_id TEXT NOT NULL,
rule_id TEXT NOT NULL,
occurrence_date TEXT NOT NULL,
transaction_id TEXT,
journal_batch_id TEXT,
status TEXT NOT NULL CHECK (status IN ('GENERATED', 'SKIPPED')),
created_at TEXT NOT NULL,
updated_at TEXT NOT NULL,
payload TEXT NOT NULL,
FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
FOREIGN KEY (rule_id) REFERENCES recurring_rules(id),
FOREIGN KEY (transaction_id) REFERENCES transactions(id),
UNIQUE(rule_id, occurrence_date)
);
CREATE INDEX IF NOT EXISTS recurring_rules_workspace_idx
ON recurring_rules(workspace_id, state, next_occurrence);
CREATE INDEX IF NOT EXISTS recurring_rules_template_idx
ON recurring_rules(workspace_id, template_transaction_id);
CREATE INDEX IF NOT EXISTS recurring_occurrences_rule_date_idx
ON recurring_occurrences(rule_id, occurrence_date);
CREATE TRIGGER IF NOT EXISTS recurring_rules_template_workspace_insert
BEFORE INSERT ON recurring_rules
BEGIN
SELECT RAISE(ABORT, 'Recurring template must match its workspace')
WHERE NOT EXISTS (
  SELECT 1 FROM transactions
  WHERE transactions.id = NEW.template_transaction_id
    AND transactions.workspace_id = NEW.workspace_id
);
END;
CREATE TRIGGER IF NOT EXISTS recurring_rules_template_workspace_update
BEFORE UPDATE ON recurring_rules
BEGIN
SELECT RAISE(ABORT, 'Recurring template must match its workspace')
WHERE NOT EXISTS (
  SELECT 1 FROM transactions
  WHERE transactions.id = NEW.template_transaction_id
    AND transactions.workspace_id = NEW.workspace_id
);
END;
CREATE TRIGGER IF NOT EXISTS recurring_occurrences_workspace_match_insert
BEFORE INSERT ON recurring_occurrences
BEGIN
SELECT RAISE(ABORT, 'Recurring occurrence must match its rule workspace')
WHERE NOT EXISTS (
  SELECT 1 FROM recurring_rules
  WHERE recurring_rules.id = NEW.rule_id
    AND recurring_rules.workspace_id = NEW.workspace_id
);
END;
`,
},
  {
    version: 12,
    name: "add-budgets",
    sql: `
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  category_id TEXT,
  period_type TEXT NOT NULL CHECK (period_type IN ('MONTHLY','WEEKLY','YEARLY','CUSTOM')),
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  currency TEXT NOT NULL,
  rollover INTEGER NOT NULL CHECK (rollover IN (0,1)),
  warning_basis_points INTEGER NOT NULL CHECK (warning_basis_points BETWEEN 0 AND 10000),
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);
CREATE INDEX IF NOT EXISTS budgets_workspace_idx
  ON budgets(workspace_id, archived_at, period_type, starts_on, ends_on);
CREATE INDEX IF NOT EXISTS budgets_category_idx
  ON budgets(workspace_id, category_id, archived_at);
CREATE TRIGGER IF NOT EXISTS budgets_category_workspace_insert
BEFORE INSERT ON budgets
BEGIN
  SELECT RAISE(ABORT, 'Budget category must belong to the budget workspace')
  WHERE NEW.category_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM categories
      WHERE categories.id = NEW.category_id
        AND categories.workspace_id = NEW.workspace_id
        AND categories.type = 'EXPENSE'
    );
END;
CREATE TRIGGER IF NOT EXISTS budgets_category_workspace_update
BEFORE UPDATE ON budgets
BEGIN
  SELECT RAISE(ABORT, 'Budget category must belong to the budget workspace')
  WHERE NEW.category_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM categories
      WHERE categories.id = NEW.category_id
        AND categories.workspace_id = NEW.workspace_id
        AND categories.type = 'EXPENSE'
    );
END;
`,
  },
  {
    version: 13,
    name: "add-credit-card-statements",
    sql: `
CREATE TABLE IF NOT EXISTS credit_card_statements (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  credit_card_id TEXT NOT NULL,
  liability_account_id TEXT NOT NULL,
  statement_date TEXT NOT NULL,
  cycle_start_date TEXT NOT NULL,
  cycle_end_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  posted_at_cutoff TEXT NOT NULL,
  opening_balance_minor INTEGER NOT NULL,
  closing_balance_minor INTEGER NOT NULL,
  minimum_payment_minor INTEGER NOT NULL CHECK (minimum_payment_minor >= 0),
  cycle_debit_minor INTEGER NOT NULL CHECK (cycle_debit_minor >= 0),
  cycle_credit_minor INTEGER NOT NULL CHECK (cycle_credit_minor >= 0),
  cycle_net_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  scale INTEGER NOT NULL,
  included_entry_ids TEXT NOT NULL,
  late_entry_ids TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (credit_card_id) REFERENCES credit_cards(id),
  FOREIGN KEY (liability_account_id) REFERENCES accounts(id),
  UNIQUE (credit_card_id, statement_date)
);
CREATE INDEX IF NOT EXISTS credit_card_statements_card_idx
  ON credit_card_statements(credit_card_id, statement_date DESC);
CREATE INDEX IF NOT EXISTS credit_card_statements_workspace_due_idx
  ON credit_card_statements(workspace_id, due_date, statement_date DESC);
CREATE TRIGGER IF NOT EXISTS credit_card_statements_no_update
BEFORE UPDATE ON credit_card_statements
BEGIN
  SELECT RAISE(ABORT, 'credit card statements are immutable');
END;
CREATE TRIGGER IF NOT EXISTS credit_card_statements_no_delete
BEFORE DELETE ON credit_card_statements
BEGIN
  SELECT RAISE(ABORT, 'credit card statements are immutable');
END;
CREATE TRIGGER IF NOT EXISTS credit_card_statements_workspace_match_insert
BEFORE INSERT ON credit_card_statements
BEGIN
  SELECT RAISE(ABORT, 'credit card statement card must belong to the same workspace')
  WHERE NOT EXISTS (
    SELECT 1 FROM credit_cards
    WHERE credit_cards.id = NEW.credit_card_id
      AND credit_cards.workspace_id = NEW.workspace_id
      AND credit_cards.liability_account_id = NEW.liability_account_id
  );
END;
`,
  },
  {
    version: 14,
    name: "replace-workspace-locale-with-display-formats",
    sql: `
UPDATE workspaces
SET payload = json_remove(
  json_set(
    payload,
    '$.dateFormat',
    CASE json_extract(payload, '$.locale')
      WHEN 'en-IN' THEN 'DD/MM/YYYY'
      WHEN 'en-US' THEN 'MM/DD/YYYY'
      ELSE 'YYYY-MM-DD'
    END,
    '$.numberFormat',
    CASE json_extract(payload, '$.locale')
      WHEN 'en-IN' THEN 'indian'
      ELSE 'international'
    END,
    '$.firstDayOfWeek',
    CASE json_extract(payload, '$.locale')
      WHEN 'en-US' THEN 'sunday'
      ELSE 'monday'
    END
  ),
  '$.locale'
)
WHERE json_valid(payload) AND json_extract(payload, '$.locale') IS NOT NULL;
`,
  },
  {
    version: 15,
    name: "add-append-only-savings-goal-funding-events",
    sql: `
CREATE TABLE IF NOT EXISTS goal_funding_events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  goal_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT,
  source_account_id TEXT,
  destination_account_id TEXT,
  transaction_id TEXT,
  journal_batch_id TEXT,
  correction_of_event_id TEXT,
  correction_of_transaction_id TEXT,
  journal_entry_ids TEXT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL,
  scale INTEGER NOT NULL CHECK (scale >= 0),
  financial_date TEXT NOT NULL,
  operation TEXT,
  operation_id TEXT,
  correlation_id TEXT,
  source TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  archived_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  sync_payload TEXT NOT NULL,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id),
  FOREIGN KEY (goal_id) REFERENCES savings_goals(id),
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (source_account_id) REFERENCES accounts(id),
  FOREIGN KEY (destination_account_id) REFERENCES accounts(id),
  FOREIGN KEY (transaction_id) REFERENCES transactions(id),
  FOREIGN KEY (journal_batch_id) REFERENCES journal_batches(id),
  FOREIGN KEY (correction_of_event_id) REFERENCES goal_funding_events(id),
  FOREIGN KEY (correction_of_transaction_id) REFERENCES transactions(id)
);
CREATE INDEX IF NOT EXISTS goal_funding_events_workspace_idx
  ON goal_funding_events(workspace_id, created_at, id);
CREATE INDEX IF NOT EXISTS goal_funding_events_goal_idx
  ON goal_funding_events(workspace_id, goal_id, financial_date, id);
CREATE INDEX IF NOT EXISTS goal_funding_events_transaction_idx
  ON goal_funding_events(workspace_id, transaction_id);
CREATE INDEX IF NOT EXISTS goal_funding_events_account_idx
  ON goal_funding_events(workspace_id, account_id, source_account_id, destination_account_id);
CREATE INDEX IF NOT EXISTS goal_funding_events_idempotency_idx
  ON goal_funding_events(workspace_id, idempotency_key);
CREATE TRIGGER IF NOT EXISTS goal_funding_events_no_update
BEFORE UPDATE ON goal_funding_events
BEGIN SELECT RAISE(ABORT, 'goal funding events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS goal_funding_events_no_delete
BEFORE DELETE ON goal_funding_events
BEGIN SELECT RAISE(ABORT, 'goal funding events are append-only'); END;
`,
  },
] as const;
export const CURRENT_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

type RequiredColumns = Readonly<Record<string, readonly string[]>>;

const MIGRATION_REQUIRED_COLUMNS: Readonly<Record<number, RequiredColumns>> = {
  1: {
    workspaces: ["id", "payload"],
    accounts: ["id", "workspace_id", "classification", "currency", "payload"],
    categories: ["id", "workspace_id", "type", "payload"],
    payment_modes: ["id", "workspace_id", "payload"],
    transactions: ["id", "workspace_id", "idempotency_key", "financial_date", "payload"],
    journal_batches: ["id", "workspace_id", "transaction_id", "idempotency_key", "payload"],
    journal_entries: ["id", "workspace_id", "transaction_id", "batch_id", "financial_date", "posted_at", "reporting_currency", "payload"],
    journal_postings: ["id", "workspace_id", "entry_id", "account_id", "side", "account_amount_minor", "account_currency", "financial_date", "payload"],
    operation_log: ["id", "workspace_id", "entity_type", "entity_id", "operation", "revision", "dependency_ids", "payload", "created_at"],
  },
  2: {
    payment_modes: ["id", "workspace_id", "payload"],
  },
  3: {
    operation_log: ["status", "attempt_count", "retry_after", "last_error", "block_reason"],
  },
  4: {
    credit_cards: ["id", "workspace_id", "liability_account_id", "currency", "payload"],
  },
  5: {
    import_batches: ["id", "workspace_id", "source", "status", "mappings", "payload"],
    import_rows: ["batch_id", "source_row_id", "workspace_id", "source_row_number", "outcome", "payload"],
  },
  6: {
    refund_relations: ["id", "workspace_id", "original_transaction_id", "refund_transaction_id", "original_split_id", "amount_minor", "currency", "refund_policy", "payload"],
  },
  7: {
    reconciliation_sessions: ["id", "workspace_id", "account_id", "statement_date", "status", "payload"],
  },
  8: {
    savings_goals: ["id", "workspace_id", "account_id", "payload"],
    goal_allocations: ["id", "goal_id", "workspace_id", "account_id", "amount_minor", "currency", "scale", "payload"],
    debt_goals: ["id", "workspace_id", "account_id", "payload"],
  },
  9: {
    transaction_receipts: ["id", "workspace_id", "transaction_id", "file_name", "content_type", "byte_length", "sha256", "media_key", "payload"],
  },
  10: {
    csv_profiles: ["id", "workspace_id", "name", "revision", "layout_fingerprint", "payload"],
  },
  11: {
    recurring_rules: ["id", "workspace_id", "template_transaction_id", "frequency", "state", "payload"],
    recurring_occurrences: ["id", "workspace_id", "rule_id", "occurrence_date", "status", "payload"],
  },
  12: {
    budgets: ["id", "workspace_id", "period_type", "starts_on", "ends_on", "currency", "rollover", "warning_basis_points", "payload"],
  },
  13: {
    credit_card_statements: ["id", "workspace_id", "credit_card_id", "liability_account_id", "statement_date", "opening_balance_minor", "closing_balance_minor", "minimum_payment_minor", "payload"],
  },
  15: {
    goal_funding_events: ["id", "workspace_id", "goal_id", "kind", "amount_minor", "currency", "scale", "financial_date", "idempotency_key", "payload"],
  },
};

async function tableColumns(database: SqliteDatabase, tableName: string): Promise<readonly string[]> {
  const rows = await database.getAllAsync<SqliteRow>(`PRAGMA table_info("${tableName}")`);
  return rows.map((row) => String(row["name"] ?? ""));
}

async function missingRequiredColumns(
  database: SqliteDatabase,
  requirements: RequiredColumns,
): Promise<readonly string[]> {
  const missing: string[] = [];
  for (const [tableName, requiredColumns] of Object.entries(requirements)) {
    const columns = await tableColumns(database, tableName);
    if (columns.length === 0) {
      missing.push(`table ${tableName}`);
      continue;
    }
    for (const columnName of requiredColumns) {
      if (!columns.includes(columnName)) missing.push(`column ${tableName}.${columnName}`);
    }
  }
  return missing;
}

async function repairPaymentModes(database: SqliteDatabase): Promise<void> {
  const columns = await tableColumns(database, "payment_modes");
  const legacyColumns = await tableColumns(database, "payment_modes_v1");
  if (columns.length === 0) {
    await database.execAsync(`
CREATE TABLE IF NOT EXISTS payment_modes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
`);
    if (legacyColumns.includes("id") && legacyColumns.includes("workspace_id") && legacyColumns.includes("payload")) {
      await database.execAsync(`
INSERT OR IGNORE INTO payment_modes (id, workspace_id, archived_at, payload)
SELECT id, workspace_id, archived_at,
CASE WHEN json_valid(payload) THEN json_remove(payload, '$.code') ELSE payload END
FROM payment_modes_v1;
DROP TABLE payment_modes_v1;
`);
    }
    return;
  }
  if (columns.includes("code")) {
    await database.execAsync("ALTER TABLE payment_modes RENAME TO payment_modes_v1;");
    await database.execAsync(`
CREATE TABLE payment_modes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  archived_at TEXT,
  payload TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
INSERT INTO payment_modes (id, workspace_id, archived_at, payload)
SELECT id, workspace_id, archived_at,
CASE WHEN json_valid(payload) THEN json_remove(payload, '$.code') ELSE payload END
FROM payment_modes_v1;
DROP TABLE payment_modes_v1;
CREATE INDEX IF NOT EXISTS payment_modes_workspace_idx ON payment_modes(workspace_id);
`);
  }
}

async function repairOperationLog(database: SqliteDatabase): Promise<void> {
  const columns = await tableColumns(database, "operation_log");
  if (!columns.includes("status")) await database.execAsync("ALTER TABLE operation_log ADD COLUMN status TEXT NOT NULL DEFAULT 'ready';");
  if (!columns.includes("attempt_count")) await database.execAsync("ALTER TABLE operation_log ADD COLUMN attempt_count INTEGER NOT NULL DEFAULT 0;");
  if (!columns.includes("retry_after")) await database.execAsync("ALTER TABLE operation_log ADD COLUMN retry_after TEXT;");
  if (!columns.includes("last_error")) await database.execAsync("ALTER TABLE operation_log ADD COLUMN last_error TEXT;");
  if (!columns.includes("block_reason")) await database.execAsync("ALTER TABLE operation_log ADD COLUMN block_reason TEXT;");
  await database.execAsync("CREATE INDEX IF NOT EXISTS operation_log_status_idx ON operation_log(status, workspace_id);");
  await database.execAsync("CREATE INDEX IF NOT EXISTS operation_log_attempt_count_idx ON operation_log(attempt_count);");
}

async function repairMigration(database: SqliteDatabase, migration: (typeof MIGRATIONS)[number]): Promise<void> {
  if (migration.version === 2) {
    await repairPaymentModes(database);
    return;
  }
  if (migration.version === 3) {
    await repairOperationLog(database);
    return;
  }
  await database.execAsync(migration.sql);
}

export async function readSchemaVersion(database: SqliteDatabase): Promise<number> {
  const pragmaRow = await database.getFirstAsync("PRAGMA user_version");
  const pragmaVersion = typeof pragmaRow?.["user_version"] === "number"
    ? pragmaRow["user_version"]
    : 0;
  let migrationVersion = 0;
  try {
    const migrationRow = await database.getFirstAsync(
      "SELECT MAX(version) AS version FROM schema_migrations",
    );
    migrationVersion = typeof migrationRow?.["version"] === "number"
      ? migrationRow["version"]
      : 0;
  } catch {
    migrationVersion = 0;
  }
  return Math.max(pragmaVersion, migrationVersion);
}

async function validateCoreSchema(database: SqliteDatabase): Promise<void> {
  const missing: string[] = [];
  for (const requirements of Object.values(MIGRATION_REQUIRED_COLUMNS)) {
    missing.push(...await missingRequiredColumns(database, requirements));
  }
  if (missing.length > 0) {
    throw new CoreSchemaValidationError([...new Set(missing)].join(", "));
  }
}

export async function migrateDatabase(database: SqliteDatabase): Promise<void> {
  try {
    await database.execAsync("PRAGMA foreign_keys = ON;");
    await database.execAsync(`
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`);
  } catch (error) {
    throw new MigrationError("SQLite migration bootstrap failed; back up the database before retrying", { cause: error });
  }

  try {
    const reportedVersion = await readSchemaVersion(database);
    if (reportedVersion > CURRENT_SCHEMA_VERSION) {
      throw new UnsupportedSchemaError(reportedVersion, CURRENT_SCHEMA_VERSION);
    }

    for (const migration of MIGRATIONS) {
      const applied = await database.getFirstAsync(
        "SELECT version FROM schema_migrations WHERE version = ?",
        [migration.version],
      );
      const requirements = MIGRATION_REQUIRED_COLUMNS[migration.version];
      const missing = requirements
        ? await missingRequiredColumns(database, requirements)
        : [];

      if (applied !== null && missing.length === 0) continue;

      await database.withTransactionAsync(async () => {
        if (applied !== null) {
          await repairMigration(database, migration);
        } else {
          await database.execAsync(migration.sql);
        }
        await database.runAsync(
          "INSERT OR REPLACE INTO schema_migrations(version, name, applied_at) VALUES (?, ?, ?)",
          [migration.version, migration.name, new Date().toISOString()],
        );
        await database.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
    }

    await database.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};`);
    await validateCoreSchema(database);
  } catch (error) {
    if (error instanceof MigrationError) throw error;
    throw new MigrationError("SQLite migration failed; back up the database before retrying", { cause: error });
  }
}

export async function suspendImmutableLedger(database: SqliteDatabase): Promise<void> {
  await database.execAsync(DROP_IMMUTABILITY_TRIGGERS);
}

export async function enforceImmutableLedger(database: SqliteDatabase): Promise<void> {
  await database.execAsync(IMMUTABILITY_TRIGGERS);
}
