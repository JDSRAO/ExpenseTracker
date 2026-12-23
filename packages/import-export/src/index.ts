import type { Money } from "@expense/domain";
import { assertFinancialDate, currencyScale, isCurrencyCode } from "@expense/validation";

export type CsvDelimiter = "," | ";" | "\t" | "|";

export interface CsvParseResult {
  readonly headers: readonly string[];
  readonly rows: readonly string[][];
  readonly rowNumbers: readonly number[];
  readonly delimiter: CsvDelimiter;
  readonly bomRemoved: boolean;
}

export interface CsvParseOptions {
  readonly delimiter?: CsvDelimiter;
  readonly skipEmptyLines?: boolean;
}

const DELIMITERS: readonly CsvDelimiter[] = [",", ";", "\t", "|"];

export function decodeCsvBytes(bytes: Uint8Array): { readonly text: string; readonly encoding: string } {
  let encoding = "utf-8";
  let content = bytes;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    content = bytes.slice(3);
  } else if ((bytes[0] === 0xff && bytes[1] === 0xfe) ||
    (bytes[0] === 0xfe && bytes[1] === 0xff)) {
    encoding = bytes[0] === 0xff ? "utf-16le" : "utf-16be";
  }
  try {
    return { text: new TextDecoder(encoding, { fatal: true }).decode(content), encoding };
  } catch {
    throw new Error(`CSV bytes are not valid ${encoding}`);
  }
}

function detectDelimiter(input: string): CsvDelimiter {
  const scores = DELIMITERS.map((delimiter) => {
    try {
      const parsed = parseFields(input, delimiter, true, 20);
      const first = parsed.rows[0] ?? [];
      const consistent = parsed.rows
        .slice(0, 10)
        .filter((row) => row.length === first.length).length;
      return { delimiter, columns: first.length, score: consistent * first.length };
    } catch {
      return { delimiter, columns: 0, score: -1 };
    }
  });
  scores.sort((left, right) =>
    right.score - left.score || right.columns - left.columns);
  return scores[0]?.delimiter ?? ",";
}

function parseFields(
  input: string,
  delimiter: CsvDelimiter,
  skipEmptyLines: boolean,
  maxRecords = Number.MAX_SAFE_INTEGER,
): { rows: string[][]; rowNumbers: number[] } {
  const rows: string[][] = [];
  const rowNumbers: number[] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let quoteClosed = false;
  let physicalLine = 1;
  let recordLine = 1;
  const finishField = (): void => {
    row.push(field);
    field = "";
    quoteClosed = false;
  };
  const finishRow = (): void => {
    finishField();
    const isEmpty = row.length === 1 && row[0] === "";
    if (!skipEmptyLines || !isEmpty) {
      rows.push(row);
      rowNumbers.push(recordLine);
    }
    row = [];
    recordLine = physicalLine + 1;
  };
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]!;
    if (quoted) {
      if (character === "\"") {
        if (input[index + 1] === "\"") {
          field += "\"";
          index += 1;
        } else {
          quoted = false;
          quoteClosed = true;
        }
      } else {
        field += character;
        if (character === "\n") physicalLine += 1;
      }
      continue;
    }
    if (quoteClosed && character !== delimiter && character !== "\r" && character !== "\n") {
      throw new Error(`CSV row ${physicalLine} has characters after a closing quote`);
    }
    if (character === "\"") {
      if (field.length !== 0) throw new Error(`CSV row ${physicalLine} has a quote in an unquoted field`);
      quoted = true;
    } else if (character === delimiter) {
      finishField();
    } else if (character === "\r" || character === "\n") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      finishRow();
      physicalLine += 1;
      if (rows.length >= maxRecords) return { rows, rowNumbers };
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error("CSV ends inside a quoted field");
  if (field.length > 0 || row.length > 0 || quoteClosed) finishRow();
  return { rows, rowNumbers };
}

export function parseCsv(text: string, options: CsvParseOptions = {}): CsvParseResult {
  const bomRemoved = text.startsWith("\uFEFF");
  const input = bomRemoved ? text.slice(1) : text;
  const delimiter = options.delimiter ?? detectDelimiter(input);
  const parsed = parseFields(input, delimiter, options.skipEmptyLines ?? true);
  const [headers = [], ...rows] = parsed.rows;
  const rowNumbers = parsed.rowNumbers.slice(1);
  if (headers.length === 0) throw new Error("CSV header row is required");
  if (new Set(headers).size !== headers.length) throw new Error("CSV header names must be unique");
  const mismatch = rows.findIndex((row) => row.length !== headers.length);
  if (mismatch >= 0) {
    throw new Error(
      `CSV row ${rowNumbers[mismatch]} has ${rows[mismatch]!.length} fields; expected ${headers.length}`,
    );
  }
  return {
    headers: headers.map((header) => header.trim()),
    rows,
    rowNumbers,
    delimiter,
    bomRemoved,
  };
}

export function exportCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number)[])[],
  options: { readonly newline?: "\r\n" | "\n"; readonly delimiter?: CsvDelimiter } = {},
): string {
  if (new Set(headers).size !== headers.length) throw new Error("CSV header names must be unique");
  const delimiter = options.delimiter ?? ",";
  const newline = options.newline ?? "\r\n";
  const escape = (value: string | number): string => {
    const text = String(value);
    return /["\r\n]/.test(text) || text.includes(delimiter)
      ? `"${text.replaceAll("\"", "\"\"")}"`
      : text;
  };
  return [
    headers.map(escape).join(delimiter),
    ...rows.map((row) => {
      if (row.length !== headers.length) throw new Error("CSV export row width does not match headers");
      return row.map(escape).join(delimiter);
    }),
  ].join(newline) + newline;
}

export type ImportTarget =
  | "financialDate"
  | "description"
  | "amount"
  | "debit"
  | "credit"
  | "currency"
  | "accountId"
  | "categoryId"
  | "paymentModeId"
  | "externalId";

export interface ColumnMapping {
  readonly sourceColumn: string;
  readonly target: ImportTarget;
}

export interface ConstantMapping {
  readonly target: Exclude<
    ImportTarget,
    "financialDate" | "description" | "amount" | "debit" | "credit" | "externalId"
  >;
  readonly value: string;
}

export interface CsvImportConfiguration {
  readonly batchId: string;
  readonly dateFormat: string;
  readonly decimalSeparator: "." | ",";
  readonly groupingSeparator?: "," | "." | " " | "’";
  readonly negativeConvention: "MINUS" | "PARENTHESES";
  readonly currency?: string;
  readonly accountId?: string;
  readonly categoryId?: string;
  readonly paymentModeId?: string;
  readonly columns: readonly ColumnMapping[];
  readonly constants?: readonly ConstantMapping[];
}

export interface ImportAuditContext {
  readonly workspaceId: string;
  readonly clientId: string;
  readonly source: string;
}

export interface ImportIssue {
  readonly code: string;
  readonly message: string;
  readonly column?: string;
  readonly severity: "error" | "warning";
}

export interface ValidatedImportRow {
  readonly sourceRowNumber: number;
  readonly sourceRowId: string;
  readonly duplicateFingerprint: string;
  readonly financialDate: string;
  readonly description: string;
  readonly amount: Money;
  readonly accountId: string;
  readonly categoryId: string;
  readonly paymentModeId?: string;
  readonly externalId?: string;
}

export interface RejectedImportRow {
  readonly sourceRowNumber: number;
  readonly sourceRowId: string;
  readonly rawValues: Readonly<Record<string, string>>;
  readonly issues: readonly ImportIssue[];
}

export interface ImportValidationSummary {
  readonly batchId: string;
  readonly totalRows: number;
  readonly validRows: readonly ValidatedImportRow[];
  readonly rejectedRows: readonly RejectedImportRow[];
  readonly duplicateRows: readonly RejectedImportRow[];
  readonly importedRows: number;
  readonly skippedRows: number;
}

export interface RetrySafeImportBatch {
  readonly batchId: string;
  readonly batchNumber: number;
  readonly idempotencyKey: string;
  readonly rows: readonly ValidatedImportRow[];
}

export type ImportCommitOutcome = "imported" | "rejected" | "duplicate" | "skipped";
export type ImportDuplicateDecision = "SKIP" | "IMPORT_AS_NEW";

export interface ImportCommitRow {
  readonly sourceRowNumber: number;
  readonly sourceRowId: string;
  readonly fingerprint?: string;
  readonly rawValues?: Readonly<Record<string, string>>;
  readonly issues?: readonly ImportIssue[];
  readonly outcome?: ImportCommitOutcome;
  readonly duplicateDecision?: ImportDuplicateDecision;
}

export interface ImportCommitRequest {
  readonly batchId: string;
  readonly workspaceId: string;
  readonly source: string;
  readonly mappings: readonly (ColumnMapping | ConstantMapping)[];
  readonly rows: readonly ImportCommitRow[];
  readonly maxRowsPerBatch?: number;
}

export function createImportCommitRequest(
  summary: ImportValidationSummary,
  context: ImportAuditContext,
  configuration: CsvImportConfiguration,
  existingFingerprints: ReadonlySet<string> = new Set<string>(),
): ImportCommitRequest {
  const rows: ImportCommitRow[] = [];
  for (const row of summary.validRows) {
    const duplicate = existingFingerprints.has(row.duplicateFingerprint);
    rows.push({
      sourceRowNumber: row.sourceRowNumber,
      sourceRowId: row.sourceRowId,
      fingerprint: row.duplicateFingerprint,
      ...(duplicate ? { outcome: "duplicate" as const, duplicateDecision: "SKIP" as const } : {}),
    });
  }
  for (const row of summary.rejectedRows) {
    rows.push({
      sourceRowNumber: row.sourceRowNumber,
      sourceRowId: row.sourceRowId,
      rawValues: row.rawValues,
      issues: row.issues,
      outcome: "rejected",
    });
  }
  for (const row of summary.duplicateRows) {
    rows.push({
      sourceRowNumber: row.sourceRowNumber,
      sourceRowId: row.sourceRowId,
      rawValues: row.rawValues,
      issues: row.issues,
      outcome: "duplicate",
      duplicateDecision: "SKIP",
    });
  }
  const mappings: (ColumnMapping | ConstantMapping)[] = [
    ...configuration.columns,
    ...(configuration.constants ?? []),
  ];
  return {
    batchId: summary.batchId,
    workspaceId: context.workspaceId,
    source: context.source,
    mappings,
    rows,
  };
}

export function createRetrySafeImportBatches(
  summary: ImportValidationSummary,
  maxRowsPerBatch = 100,
): readonly RetrySafeImportBatch[] {
  if (!Number.isSafeInteger(maxRowsPerBatch) || maxRowsPerBatch < 1) {
    throw new Error("maxRowsPerBatch must be a positive safe integer");
  }
  const batches: RetrySafeImportBatch[] = [];
  for (let start = 0; start < summary.validRows.length; start += maxRowsPerBatch) {
    const batchNumber = batches.length + 1;
    const rows = summary.validRows.slice(start, start + maxRowsPerBatch);
    batches.push({
      batchId: summary.batchId,
      batchNumber,
      idempotencyKey: `${summary.batchId}:batch:${batchNumber}:${rows[0]!.sourceRowId}`,
      rows,
    });
  }
  return batches;
}

export interface ImportAdapter {
  readonly id: string;
  readonly name: string;
  configure(csv: CsvParseResult): CsvImportConfiguration;
  validate(
    csv: CsvParseResult,
    configuration: CsvImportConfiguration,
    context: ImportAuditContext,
    existingFingerprints?: ReadonlySet<string>,
  ): ImportValidationSummary;
}

function stableHash(value: string): string {
  let left = 0x243f6a88n;
  let right = 0x13198a2en;
  const bytes = new TextEncoder().encode(value);
  for (const byte of bytes) {
    left ^= BigInt(byte);
    left = BigInt.asUintN(64, left * 0x100000001b3n);
    right = BigInt.asUintN(64, (right + BigInt(byte) + (right << 6n) + (right << 16n)));
    right ^= right >> 29n;
  }
  return `${left.toString(16).padStart(16, "0")}${right.toString(16).padStart(16, "0")}`;
}

export function createSourceRowId(batchId: string, sourceRowNumber: number): string {
  return `${batchId}:row:${sourceRowNumber}`;
}

export function createDuplicateFingerprint(
  row: Pick<ValidatedImportRow, "financialDate" | "description" | "amount" | "accountId">,
): string {
  return stableHash(JSON.stringify([
    row.financialDate,
    row.description.trim().normalize("NFKC").toLowerCase(),
    row.amount.currency,
    row.amount.amountMinor,
    row.accountId,
  ]));
}

export function suggestColumnMappings(headers: readonly string[]): readonly ColumnMapping[] {
  const normalized = (value: string): string =>
    value.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
  const aliases: Readonly<Record<ImportTarget, readonly string[]>> = {
    financialDate: ["date", "transactiondate", "posteddate", "valuedate"],
    description: ["description", "details", "memo", "narration", "payee"],
    amount: ["amount", "value"],
    debit: ["debit", "withdrawal", "paidout"],
    credit: ["credit", "deposit", "paidin"],
    currency: ["currency", "ccy"],
    accountId: ["account", "accountid", "accountnumber"],
    categoryId: ["category", "categoryid"],
    paymentModeId: ["paymentmode", "paymenttype", "method"],
    externalId: ["id", "reference", "transactionid", "externalid"],
  };
  const used = new Set<ImportTarget>();
  const mappings: ColumnMapping[] = [];
  for (const header of headers) {
    const key = normalized(header);
    const match = (Object.entries(aliases) as [ImportTarget, readonly string[]][])
      .find(([, candidates]) => candidates.includes(key));
    if (match !== undefined && !used.has(match[0])) {
      mappings.push({ sourceColumn: header, target: match[0] });
      used.add(match[0]);
    }
  }
  return mappings;
}

function parseDate(value: string, format: CsvImportConfiguration["dateFormat"]): string {
  if (["YYYY", "MM", "DD"].some((token) => format.split(token).length !== 2)) {
    throw new Error(`Date format "${format}" must contain YYYY, MM, and DD exactly once`);
  }
  const escaped = format
    .replaceAll(/([.*+?^${}()|[\]\\])/g, "\\$1")
    .replace("YYYY", "(\\d{4})")
    .replace("MM", "(\\d{2})")
    .replace("DD", "(\\d{2})");
  const match = value.trim().match(new RegExp(`^${escaped}$`));
  if (match === null) throw new Error(`Date "${value}" does not match ${format}`);
  const captured: Record<"YYYY" | "MM" | "DD", string | undefined> = {
    YYYY: undefined,
    MM: undefined,
    DD: undefined,
  };
  const tokens = [...format.matchAll(/YYYY|MM|DD/g)].map((item) => item[0] as "YYYY" | "MM" | "DD");
  tokens.forEach((token, index) => {
    captured[token] = match[index + 1];
  });
  const year = captured.YYYY;
  const month = captured.MM;
  const day = captured.DD;
  if (year === undefined || month === undefined || day === undefined) {
    throw new Error(`Date "${value}" does not match ${format}`);
  }
  const date = `${year}-${month}-${day}`;
  assertFinancialDate(date);
  return date;
}

function parseMinorAmount(
  raw: string,
  currency: string,
  configuration: CsvImportConfiguration,
): number {
  let value = raw.trim();
  let parentheses = false;
  if (configuration.negativeConvention === "PARENTHESES" &&
    value.startsWith("(") && value.endsWith(")")) {
    parentheses = true;
    value = value.slice(1, -1);
  }
  if (configuration.groupingSeparator !== undefined) {
    value = value.split(configuration.groupingSeparator).join("");
  }
  value = value.replace(configuration.decimalSeparator, ".");
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) throw new Error(`Invalid amount "${raw}"`);
  const negative = parentheses || value.startsWith("-");
  const unsigned = negative && value.startsWith("-") ? value.slice(1) : value;
  const [whole = "0", fraction = ""] = unsigned.split(".");
  const scale = currencyScale(currency);
  if (fraction.length > scale || (fraction.length < scale && !/^\d*$/.test(fraction))) {
    throw new Error(`Amount "${raw}" has more precision than ${currency}`);
  }
  const digits = BigInt(whole) * (10n ** BigInt(scale)) +
    BigInt(fraction.padEnd(scale, "0") || "0");
  const signed = negative ? -digits : digits;
  if (signed > BigInt(Number.MAX_SAFE_INTEGER) || signed < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error("Amount exceeds the safe integer range");
  }
  return Number(signed);
}

function byTarget(
  raw: Readonly<Record<string, string>>,
  configuration: CsvImportConfiguration,
  target: ImportTarget,
): string | undefined {
  const mapping = configuration.columns.find((item) => item.target === target);
  return mapping === undefined ? undefined : raw[mapping.sourceColumn];
}

function constantValue(
  configuration: CsvImportConfiguration,
  target: ConstantMapping["target"],
): string | undefined {
  const direct: Partial<Record<ConstantMapping["target"], string | undefined>> = {
    currency: configuration.currency,
    accountId: configuration.accountId,
    categoryId: configuration.categoryId,
    paymentModeId: configuration.paymentModeId,
  };
  return configuration.constants?.find((item) => item.target === target)?.value ?? direct[target];
}

export function validateCsvImport(
  csv: CsvParseResult,
  configuration: CsvImportConfiguration,
  context: ImportAuditContext,
  existingFingerprints: ReadonlySet<string> = new Set<string>(),
): ImportValidationSummary {
  if (!configuration.batchId.trim()) throw new Error("Import batchId is required");
  const validRows: ValidatedImportRow[] = [];
  const rejectedRows: RejectedImportRow[] = [];
  const duplicateRows: RejectedImportRow[] = [];
  for (let index = 0; index < csv.rows.length; index += 1) {
    const values = csv.rows[index]!;
    const sourceRowNumber = csv.rowNumbers[index]!;
    const rawValues = Object.fromEntries(csv.headers.map((header, column) => [header, values[column] ?? ""]));
    const issues: ImportIssue[] = [];
    const required = (target: ImportTarget, label: string): string | undefined => {
      const value = byTarget(rawValues, configuration, target);
      if (value === undefined || value.trim() === "") {
        issues.push({ code: "REQUIRED", message: `${label} is required`, severity: "error" });
        return undefined;
      }
      return value.trim();
    };
    const dateRaw = required("financialDate", "Financial date");
    const description = required("description", "Description");
    const accountId = byTarget(rawValues, configuration, "accountId")?.trim() ??
      constantValue(configuration, "accountId");
    const categoryId = byTarget(rawValues, configuration, "categoryId")?.trim() ??
      constantValue(configuration, "categoryId");
    const currency = byTarget(rawValues, configuration, "currency")?.trim().toUpperCase() ??
      constantValue(configuration, "currency")?.toUpperCase();
    if (accountId === undefined || accountId === "") issues.push({
      code: "ACCOUNT_REQUIRED", message: "Account must be explicitly mapped", severity: "error",
    });
    if (categoryId === undefined || categoryId === "") issues.push({
      code: "CATEGORY_REQUIRED", message: "Category must be explicitly mapped", severity: "error",
    });
    if (currency === undefined || !isCurrencyCode(currency)) issues.push({
      code: "CURRENCY_REQUIRED", message: "A supported currency must be explicitly mapped", severity: "error",
    });
    let financialDate: string | undefined;
    if (dateRaw !== undefined) {
      try {
        financialDate = parseDate(dateRaw, configuration.dateFormat);
      } catch (error) {
        const dateColumn = configuration.columns.find((item) =>
          item.target === "financialDate")?.sourceColumn;
        issues.push({
          code: "INVALID_DATE",
          message: error instanceof Error ? error.message : "Invalid date",
          ...(dateColumn === undefined ? {} : { column: dateColumn }),
          severity: "error",
        });
      }
    }
    let amountMinor: number | undefined;
    if (currency !== undefined && isCurrencyCode(currency)) {
      const amountRaw = byTarget(rawValues, configuration, "amount");
      const debitRaw = byTarget(rawValues, configuration, "debit");
      const creditRaw = byTarget(rawValues, configuration, "credit");
      if (amountRaw !== undefined && amountRaw.trim() !== "") {
        try {
          amountMinor = parseMinorAmount(amountRaw, currency, configuration);
        } catch (error) {
          issues.push({
            code: "INVALID_AMOUNT", message: error instanceof Error ? error.message : "Invalid amount",
            severity: "error",
          });
        }
      } else if ((debitRaw?.trim() ?? "") !== "" || (creditRaw?.trim() ?? "") !== "") {
        try {
          const debit = parseMinorAmount(debitRaw?.trim() || "0", currency, configuration);
          const credit = parseMinorAmount(creditRaw?.trim() || "0", currency, configuration);
          if (debit !== 0 && credit !== 0) throw new Error("Debit and credit cannot both be present");
          amountMinor = credit - debit;
        } catch (error) {
          issues.push({
            code: "INVALID_DEBIT_CREDIT",
            message: error instanceof Error ? error.message : "Invalid debit/credit amount",
            severity: "error",
          });
        }
      } else {
        issues.push({ code: "AMOUNT_REQUIRED", message: "Amount or debit/credit is required", severity: "error" });
      }
    }
    const sourceRowId = createSourceRowId(configuration.batchId, sourceRowNumber);
    if (issues.length > 0 || financialDate === undefined || description === undefined ||
      amountMinor === undefined || currency === undefined || accountId === undefined ||
      categoryId === undefined) {
      rejectedRows.push({ sourceRowNumber, sourceRowId, rawValues, issues });
      continue;
    }
    const amount: Money = {
      amountMinor,
      currency,
      scale: currencyScale(currency),
    };
    const candidate: ValidatedImportRow = {
      sourceRowNumber,
      sourceRowId,
      duplicateFingerprint: "",
      financialDate,
      description,
      amount,
      accountId,
      categoryId,
      ...(constantValue(configuration, "paymentModeId") !== undefined
        ? { paymentModeId: constantValue(configuration, "paymentModeId")! }
        : byTarget(rawValues, configuration, "paymentModeId")?.trim()
          ? { paymentModeId: byTarget(rawValues, configuration, "paymentModeId")!.trim() }
          : {}),
      ...(byTarget(rawValues, configuration, "externalId")?.trim()
        ? { externalId: byTarget(rawValues, configuration, "externalId")!.trim() }
        : {}),
    };
    const fingerprint = createDuplicateFingerprint(candidate);
    const row = { ...candidate, duplicateFingerprint: fingerprint };
    if (existingFingerprints.has(fingerprint) || validRows.some((item) =>
      item.duplicateFingerprint === fingerprint)) {
      duplicateRows.push({
        sourceRowNumber,
        sourceRowId,
        rawValues,
        issues: [{
          code: "DUPLICATE",
          message: "Row matches an existing or earlier import fingerprint",
          severity: "warning",
        }],
      });
      continue;
    }
    validRows.push(row);
  }
  const skipped = rejectedRows.length + duplicateRows.length;
  return {
    batchId: configuration.batchId,
    totalRows: csv.rows.length,
    validRows,
    rejectedRows,
    duplicateRows,
    importedRows: validRows.length,
    skippedRows: skipped,
  };
}

export function createGenericCsvImportAdapter(
  options: {
    readonly id: string;
    readonly name: string;
    readonly batchId: string;
    readonly defaults?: Partial<CsvImportConfiguration>;
  },
): ImportAdapter {
  return {
    id: options.id,
    name: options.name,
    configure: (csv) => ({
      batchId: options.batchId,
      dateFormat: "YYYY-MM-DD",
      decimalSeparator: ".",
      negativeConvention: "MINUS",
      columns: suggestColumnMappings(csv.headers),
      ...options.defaults,
    }),
    validate: validateCsvImport,
  };
}

export interface TransactionExportRow {
  readonly transactionId: string;
  readonly financialDate: string;
  readonly description: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly accountId?: string;
  readonly categoryId?: string;
  readonly paymentModeId?: string;
  readonly externalReference?: string;
}

const TRANSACTION_HEADERS = [
  "transactionId", "financialDate", "description", "amountMinor", "currency",
  "accountId", "categoryId", "paymentModeId", "externalReference",
] as const;

export function exportTransactionsCsv(rows: readonly TransactionExportRow[]): string {
  return exportCsv(
    TRANSACTION_HEADERS,
    rows.map((row) => [
      row.transactionId,
      row.financialDate,
      row.description,
      row.amountMinor,
      row.currency,
      row.accountId ?? "",
      row.categoryId ?? "",
      row.paymentModeId ?? "",
      row.externalReference ?? "",
    ]),
  );
}

export interface BackupSnapshot {
  readonly format: "expense-tracker-backup";
  readonly formatVersion: 1;
  readonly applicationSchemaVersion: number;
  readonly generatedAt: string;
  readonly encryption: "none" | "encrypted";
  readonly workspaceIds: readonly string[];
  readonly data: Readonly<Record<string, readonly unknown[]>>;
  readonly operationLog: readonly unknown[];
  readonly checksum: {
    readonly algorithm: "FNV1A64-PACKED128";
    readonly value: string;
  };
}

export interface BackupValidationResult {
  readonly valid: boolean;
  readonly compatible: boolean;
  readonly issues: readonly string[];
}

function canonicalize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function calculateBackupChecksum(
  snapshot: Omit<BackupSnapshot, "checksum">,
): BackupSnapshot["checksum"] {
  return {
    algorithm: "FNV1A64-PACKED128",
    value: stableHash(canonicalize(snapshot)),
  };
}

export function createBackupSnapshot(
  snapshot: Omit<BackupSnapshot, "format" | "formatVersion" | "checksum"> & {
    readonly format?: "expense-tracker-backup";
    readonly formatVersion?: 1;
  },
): BackupSnapshot {
  const withoutChecksum: Omit<BackupSnapshot, "checksum"> = {
    format: "expense-tracker-backup",
    formatVersion: 1,
    applicationSchemaVersion: snapshot.applicationSchemaVersion,
    generatedAt: snapshot.generatedAt,
    encryption: snapshot.encryption,
    workspaceIds: [...snapshot.workspaceIds],
    data: snapshot.data,
    operationLog: snapshot.operationLog,
  };
  return { ...withoutChecksum, checksum: calculateBackupChecksum(withoutChecksum) };
}

export function validateBackupSnapshot(
  snapshot: BackupSnapshot,
  options: {
    readonly supportedSchemaVersions?: readonly number[];
  } = {},
): BackupValidationResult {
  const issues: string[] = [];
  if (snapshot.format !== "expense-tracker-backup") issues.push("Unknown backup format");
  if (snapshot.formatVersion !== 1) issues.push("Unsupported backup format version");
  if (!Number.isSafeInteger(snapshot.applicationSchemaVersion) ||
    snapshot.applicationSchemaVersion < 1) {
    issues.push("Invalid application schema version");
  }
  const payload: Omit<BackupSnapshot, "checksum"> = {
    format: snapshot.format,
    formatVersion: snapshot.formatVersion,
    applicationSchemaVersion: snapshot.applicationSchemaVersion,
    generatedAt: snapshot.generatedAt,
    encryption: snapshot.encryption,
    workspaceIds: snapshot.workspaceIds,
    data: snapshot.data,
    operationLog: snapshot.operationLog,
  };
  const expected = calculateBackupChecksum(payload);
  if (snapshot.checksum.algorithm !== expected.algorithm ||
    snapshot.checksum.value !== expected.value) {
    issues.push("Backup checksum does not match its contents");
  }
  const requiredCollections = [
    "workspaces", "accounts", "transactions", "transactionSplits", "journalEntries",
    "journalPostings", "creditCards", "categories", "paymentModes", "budgets",
    "exchangeRates", "recurringRules", "importAudits",
  ];
  for (const collection of requiredCollections) {
    if (!Array.isArray(snapshot.data[collection])) issues.push(`Missing backup collection: ${collection}`);
  }
  if (snapshot.workspaceIds.length === 0) issues.push("Backup has no workspace IDs");
  const supported = options.supportedSchemaVersions;
  const compatible = supported === undefined || supported.includes(snapshot.applicationSchemaVersion);
  if (!compatible) issues.push("Application schema version is not supported for restore");
  return { valid: issues.length === 0, compatible, issues };
}

export const RECEIPT_ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;

export const SUPPORTED_RECEIPT_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
] as const;

export type ReceiptAttachmentMimeType =
  (typeof SUPPORTED_RECEIPT_ATTACHMENT_MIME_TYPES)[number];

export interface ReceiptAttachmentManifestEntry {
  readonly id: string;
  readonly workspaceId: string;
  readonly transactionId: string;
  readonly fileName: string;
  readonly contentType: ReceiptAttachmentMimeType;
  readonly byteLength: number;
  readonly sha256: string;
  readonly archivePath: string;
  readonly createdAt: string;
}

export interface ReceiptMediaBackupManifest {
  readonly format: "expense-tracker-media-backup";
  readonly containerFormatVersion: 1;
  readonly createdAt: string;
  readonly database: {
    readonly archivePath: "database/backup.json";
    readonly format: "expense-tracker-sqlite-snapshot";
    readonly formatVersion: 1;
    readonly schemaVersion: number;
    readonly sha256: string;
  };
  readonly attachments: readonly ReceiptAttachmentManifestEntry[];
}

export interface ReceiptContractValidationResult {
  readonly valid: boolean;
  readonly issues: readonly string[];
}

export interface LegacyBackupCompatibilityResult {
  readonly legacy: boolean;
  readonly compatible: boolean;
  readonly issues: readonly string[];
}

export type ReceiptRestoreStage =
  | "preflight"
  | "staging"
  | "database-replacement"
  | "media-replacement"
  | "committed"
  | "recovery";

export interface ReceiptStagedRestorePlan {
  readonly backupId: string;
  readonly stages: readonly ReceiptRestoreStage[];
  readonly activeDatabaseBackupPath: string;
  readonly activeMediaBackupPath: string;
  readonly stagedDatabasePath: string;
  readonly stagedMediaPath: string;
  /**
   * SQLite and media are separate resources. A restore is recoverable, but is
   * not represented or guaranteed as one native cross-resource transaction.
   */
  readonly crossResourceAtomicityClaim: false;
  readonly recoveryOrder: readonly [
    "restore-active-media",
    "restore-active-database",
  ];
}

export interface ReceiptRestoreRecoveryResult {
  readonly recovered: boolean;
  readonly activeDatabaseUsable: boolean;
  readonly activeMediaUsable: boolean;
  readonly detail: string;
}

export function isSupportedReceiptAttachmentMimeType(
  contentType: string,
): contentType is ReceiptAttachmentMimeType {
  return (SUPPORTED_RECEIPT_ATTACHMENT_MIME_TYPES as readonly string[]).includes(contentType);
}

export function isReceiptAttachmentSizeAllowed(byteLength: number): boolean {
  return Number.isSafeInteger(byteLength) &&
    byteLength >= 0 &&
    byteLength <= RECEIPT_ATTACHMENT_MAX_BYTES;
}

export function isSafeReceiptAttachmentArchivePath(
  archivePath: string,
  attachmentId: string,
): boolean {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{15,127}$/.test(attachmentId)) return false;
  return archivePath === `media/${attachmentId}`;
}

export function isValidSha256Checksum(checksum: string): boolean {
  return /^sha256:[0-9a-f]{64}$/.test(checksum);
}

export function validateReceiptAttachmentChecksum(
  expected: string,
  actual: string,
): ReceiptContractValidationResult {
  const issues: string[] = [];
  if (!isValidSha256Checksum(expected)) issues.push("Invalid SHA-256 checksum");
  if (!isValidSha256Checksum(actual)) issues.push("Invalid actual SHA-256 checksum");
  if (issues.length === 0 && expected !== actual) {
    issues.push("Receipt attachment checksum mismatch");
  }
  return { valid: issues.length === 0, issues };
}

export function validateReceiptAttachmentManifestEntry(
  entry: ReceiptAttachmentManifestEntry,
): ReceiptContractValidationResult {
  const issues: string[] = [];
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{15,127}$/.test(entry.id)) {
    issues.push("Attachment ID is not stable and safe");
  }
  if (!entry.workspaceId || !entry.transactionId) {
    issues.push("Attachment must belong to a workspace and transaction");
  }
  if (!entry.fileName || entry.fileName.length > 255) {
    issues.push("Attachment file name is invalid");
  }
  if (!isSupportedReceiptAttachmentMimeType(entry.contentType)) {
    issues.push("Unsupported receipt attachment MIME type");
  }
  if (!isReceiptAttachmentSizeAllowed(entry.byteLength)) {
    issues.push("Receipt attachment exceeds the 25 MiB limit");
  }
  if (!isValidSha256Checksum(entry.sha256)) {
    issues.push("Invalid SHA-256 checksum");
  }
  if (!isSafeReceiptAttachmentArchivePath(entry.archivePath, entry.id)) {
    issues.push("Unsafe attachment archive path");
  }
  return { valid: issues.length === 0, issues };
}

export function validateReceiptMediaBackupManifest(
  manifest: ReceiptMediaBackupManifest,
): ReceiptContractValidationResult {
  const issues: string[] = [];
  if (manifest.format !== "expense-tracker-media-backup") {
    issues.push("Unknown media backup format");
  }
  if (manifest.containerFormatVersion !== 1) {
    issues.push("Unsupported media backup container version");
  }
  if (!manifest.createdAt || Number.isNaN(Date.parse(manifest.createdAt))) {
    issues.push("Invalid media backup creation timestamp");
  }
  if (manifest.database.archivePath !== "database/backup.json") {
    issues.push("Unsafe database archive path");
  }
  if (manifest.database.format !== "expense-tracker-sqlite-snapshot" ||
    manifest.database.formatVersion !== 1) {
    issues.push("Unsupported database backup format");
  }
  if (!Number.isSafeInteger(manifest.database.schemaVersion) ||
    manifest.database.schemaVersion < 1) {
    issues.push("Invalid application schema version");
  }
  if (!isValidSha256Checksum(manifest.database.sha256)) {
    issues.push("Invalid database backup checksum");
  }
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const entry of manifest.attachments) {
    const entryResult = validateReceiptAttachmentManifestEntry(entry);
    issues.push(...entryResult.issues);
    if (ids.has(entry.id)) issues.push("Duplicate attachment ID");
    if (paths.has(entry.archivePath)) issues.push("Duplicate attachment archive path");
    ids.add(entry.id);
    paths.add(entry.archivePath);
  }
  return { valid: issues.length === 0, issues };
}

export function validateLegacyBackupCompatibility(
  snapshot: unknown,
): LegacyBackupCompatibilityResult {
  if (snapshot === null || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return { legacy: false, compatible: false, issues: ["Legacy backup must be an object"] };
  }
  const value = snapshot as Record<string, unknown>;
  if (value.format !== "expense-tracker-sqlite-snapshot" &&
    value.format !== "expense-tracker-backup") {
    return { legacy: false, compatible: false, issues: ["Unknown backup format"] };
  }
  if (value.formatVersion !== 1) {
    return { legacy: true, compatible: false, issues: ["Unsupported legacy backup format version"] };
  }
  if (value.format === "expense-tracker-sqlite-snapshot") {
    const hasLegacyContents = typeof value.contents === "object" &&
      value.contents !== null &&
      !Array.isArray(value.contents);
    if (!hasLegacyContents) {
      return { legacy: true, compatible: false, issues: ["Legacy SQLite backup contents are missing"] };
    }
  }
  return { legacy: true, compatible: true, issues: [] };
}

