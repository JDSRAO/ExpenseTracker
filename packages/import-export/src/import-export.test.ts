import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import {
  calculateBackupChecksum,
  createImportCommitRequest,
  createBackupSnapshot,
  createRetrySafeImportBatches,
  decodeCsvBytes,
  exportCsv,
  exportTransactionsCsv,
  parseCsv,
  suggestColumnMappings,
  validateBackupSnapshot,
  validateCsvImport,
  RECEIPT_ATTACHMENT_MAX_BYTES,
  isSupportedReceiptAttachmentMimeType,
  isReceiptAttachmentSizeAllowed,
  isSafeReceiptAttachmentArchivePath,
  validateReceiptAttachmentChecksum,
  validateReceiptAttachmentManifestEntry,
  validateReceiptMediaBackupManifest,
  validateLegacyBackupCompatibility,
  createCsvImportProfile,
  createCsvProfileLayoutFingerprint,
  matchCsvImportProfile,
  suggestCsvImportProfile,
  validateCsvImportProfile,
  csvProfileToImportConfiguration,
  buildXlsxReport,
  buildPdfReport,
  buildReportFileName,
  exportReportEnvelope,
  formatReportMoneyDisplay,
  flattenReportRows,
} from "./index.js";

describe("CSV import and export", () => {
  it("decodes BOM-marked UTF-8 and rejects malformed byte sequences", () => {
    const decoded = decodeCsvBytes(new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x0a]));
    expect(decoded).toEqual({ text: "a\n", encoding: "utf-8" });
    expect(() => decodeCsvBytes(new Uint8Array([0xff, 0xff]))).toThrow(/valid utf-8/);
  });

  it("parses RFC4180 quoted delimiters, escaped quotes, multiline fields, and CRLF", () => {
    const parsed = parseCsv(
      'Date,Description,Amount\r\n2026-01-01,"Coffee, ""large""\nshop",12.50\r\n',
    );
    expect(parsed.rows).toEqual([["2026-01-01", "Coffee, \"large\"\nshop", "12.50"]]);
    expect(parsed.rowNumbers).toEqual([2]);
    expect(exportCsv(["a", "b"], [["x,y", "line\n2"]]))
      .toBe("a,b\r\n\"x,y\",\"line\n2\"\r\n");
  });

  it("exports ISO financial dates and integer minor units regardless of display format", () => {
    const csv = exportTransactionsCsv([
      {
        transactionId: "txn-1",
        financialDate: "2024-03-05",
        description: "Groceries",
        amountMinor: 1234567,
        currency: "EUR",
      },
      {
        transactionId: "txn-2",
        financialDate: "2024-03-06",
        description: "Rent",
        amountMinor: 1234567,
        currency: "KWD",
        accountId: "acc-1",
      },
    ]);
    expect(csv).toBe(
      "transactionId,financialDate,description,amountMinor,currency,accountId,categoryId,paymentModeId,externalReference\r\n" +
        "txn-1,2024-03-05,Groceries,1234567,EUR,,,,\r\n" +
        "txn-2,2024-03-06,Rent,1234567,KWD,acc-1,,,\r\n",
    );
  });

  it("suggests mappings and validates every row without inferring account or currency", () => {
    const csv = parseCsv("Date,Description,Amount,Currency\n2026-01-01,Coffee,12.50,USD\nbad,row,NaN,USD");
    const configuration = {
      batchId: "batch-1",
      dateFormat: "YYYY-MM-DD" as const,
      decimalSeparator: "." as const,
      negativeConvention: "MINUS" as const,
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    };
    const result = validateCsvImport(csv, configuration, {
      workspaceId: "workspace-1",
      clientId: "client-1",
      source: "csv",
    });
    expect(result.validRows[0]?.amount.amountMinor).toBe(1250);
    expect(result.validRows[0]?.sourceRowId).toBe("batch-1:row:2");
    expect(result.rejectedRows[0]?.issues.map((issue) => issue.code))
      .toContain("INVALID_DATE");
    expect(result.totalRows).toBe(result.validRows.length + result.skippedRows);
  });

  it("supports debit/credit and stable duplicate rejection", () => {
    const csv = parseCsv("Date,Description,Debit,Credit,Currency\n2026-01-01,Purchase,10.00,,USD");
    const configuration = {
      batchId: "batch-2",
      dateFormat: "YYYY-MM-DD" as const,
      decimalSeparator: "." as const,
      negativeConvention: "MINUS" as const,
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    };
    const first = validateCsvImport(csv, configuration, {
      workspaceId: "workspace-1", clientId: "client-1", source: "csv",
    });
    const retry = validateCsvImport(csv, configuration, {
      workspaceId: "workspace-1", clientId: "client-1", source: "csv",
    }, new Set([first.validRows[0]!.duplicateFingerprint]));
    expect(first.validRows[0]?.amount.amountMinor).toBe(-1000);
    expect(retry.duplicateRows).toHaveLength(1);
    expect(retry.validRows).toEqual([]);
    expect(createRetrySafeImportBatches(first, 1)[0]?.idempotencyKey)
      .toBe(`batch-2:batch:1:${first.validRows[0]?.sourceRowId}`);
  });

  it("creates a bounded audit request containing valid and rejected source rows", () => {
    const csv = parseCsv("Date,Description,Amount,Currency\n2026-01-01,Coffee,12.50,USD\nbad,row,NaN,USD");
    const configuration = {
      batchId: "batch-audit",
      dateFormat: "YYYY-MM-DD" as const,
      decimalSeparator: "." as const,
      negativeConvention: "MINUS" as const,
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    };
    const summary = validateCsvImport(csv, configuration, {
      workspaceId: "workspace-1",
      clientId: "client-1",
      source: "csv",
    });
    const request = createImportCommitRequest(summary, {
      workspaceId: "workspace-1",
      clientId: "client-1",
      source: "csv",
    }, configuration);
    expect(request.rows).toHaveLength(2);
    expect(request.rows.map((row) => row.outcome)).toEqual([undefined, "rejected"]);
  });

  it("accepts an explicitly guided custom date format", () => {
    const csv = parseCsv("Date;Description;Amount;Currency\n01.02.2026;Lunch;9,99;EUR");
    const result = validateCsvImport(csv, {
      batchId: "batch-3",
      dateFormat: "DD.MM.YYYY",
      decimalSeparator: ",",
      negativeConvention: "MINUS",
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    }, { workspaceId: "workspace-1", clientId: "client-1", source: "csv" });
    expect(result.validRows[0]).toMatchObject({
      financialDate: "2026-02-01",
      amount: { amountMinor: 999, currency: "EUR" },
    });
  });

  it("accepts only exact eligible leaf category IDs and rejects parents, inactive, and name-only values", () => {
    const csv = parseCsv(
      "Date,Description,Amount,Currency,Category\n" +
        "2026-01-01,Groceries,12.50,USD,groceries\n" +
        "2026-01-02,Parent,3.00,USD,food\n" +
        "2026-01-03,ByName,4.00,USD,Dining\n" +
        "2026-01-04,Inactive,5.00,USD,old\n" +
        "2026-01-05,Missing,6.00,USD,unknown",
    );
    const result = validateCsvImport(csv, {
      batchId: "batch-hierarchy",
      dateFormat: "YYYY-MM-DD",
      decimalSeparator: ".",
      negativeConvention: "MINUS",
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    }, { workspaceId: "workspace-1", clientId: "client-1", source: "csv" }, new Set<string>(), [
      { id: "food", role: "PARENT" },
      { id: "groceries", role: "CHILD_LEAF" },
      { id: "dining", role: "STANDALONE_LEAF" },
      { id: "old", role: "INACTIVE" },
    ]);
    expect(result.validRows.map((row) => row.categoryId)).toEqual(["groceries"]);
    expect(result.rejectedRows.map((row) => row.issues.map((issue) => issue.code))).toEqual([
      ["CATEGORY_PARENT_NOT_ELIGIBLE"],
      ["CATEGORY_NOT_ELIGIBLE"],
      ["CATEGORY_NOT_ELIGIBLE"],
      ["CATEGORY_NOT_ELIGIBLE"],
    ]);
  });

  it("keeps the existing flat validation when no category eligibility context is supplied", () => {
    const csv = parseCsv("Date,Description,Amount,Currency,Category\n2026-01-01,Parent,3.00,USD,food");
    const result = validateCsvImport(csv, {
      batchId: "batch-flat",
      dateFormat: "YYYY-MM-DD",
      decimalSeparator: ".",
      negativeConvention: "MINUS",
      accountId: "account-1",
      categoryId: "category-1",
      columns: suggestColumnMappings(csv.headers),
    }, { workspaceId: "workspace-1", clientId: "client-1", source: "csv" });
    expect(result.validRows[0]?.categoryId).toBe("food");
  });
});

describe("CSV import profiles", () => {
  const configuration = {
    dateFormat: "YYYY-MM-DD",
    decimalSeparator: "." as const,
    negativeConvention: "MINUS" as const,
    currency: "USD",
    accountId: "account-1",
    categoryId: "category-1",
    paymentModeId: "mode-1",
    columns: [
      { sourceColumn: "Date", target: "financialDate" as const },
      { sourceColumn: "Description", target: "description" as const },
      { sourceColumn: "Amount", target: "amount" as const },
    ],
  };
  const profile = createCsvImportProfile({
    id: "profile-1",
    workspaceId: "workspace-1",
    name: "Main bank",
    layout: { delimiter: ",", headers: ["Date", "Description", "Amount"] },
    configuration,
  });

  it("matches exact normalized headers and delimiters deterministically", () => {
    const same = matchCsvImportProfile(profile, "workspace-1",
      [" date ", "DESCRIPTION", "amount"], ",");
    expect(same.status).toBe("exact");
    expect(same.layoutFingerprint).toBe(profile.layoutFingerprint);
    expect(same.layoutFingerprint).toBe(
      createCsvProfileLayoutFingerprint(["Date", "Description", "Amount"], ","),
    );
  });

  it("returns changed and duplicate-header matches as non-exact", () => {
    expect(matchCsvImportProfile(profile, "workspace-1",
      ["Date", "Description"], ",").status).toBe("changed");
    expect(matchCsvImportProfile(profile, "workspace-1",
      ["Date", " Description ", "description"], ",").status).toBe("duplicate");
  });

  it("does not match a profile in another workspace", () => {
    expect(matchCsvImportProfile(profile, "workspace-2",
      ["Date", "Description", "Amount"], ",")).toMatchObject({
      status: "workspace",
    });
  });

  it("only suggests exact matches and requires explicit import confirmation", () => {
    const csv = parseCsv("Date,Description,Amount\n2026-01-01,Coffee,12.50");
    expect(suggestCsvImportProfile(profile, csv, "workspace-1")).toMatchObject({
      kind: "suggestion",
      profileId: "profile-1",
      status: "exact",
    });
    expect(suggestCsvImportProfile(profile, "workspace-1",
      ["Date", "Description"], ",")).toBeUndefined();
  });

  it("validates explicit references and rejects unavailable workspace identities", () => {
    expect(validateCsvImportProfile(profile, {
      workspaceId: "workspace-1",
      accountIds: ["account-1"],
      categoryIds: ["category-1"],
      paymentModeIds: ["mode-1"],
      currencyCodes: ["USD"],
    })).toEqual({ valid: true, issues: [] });

    expect(validateCsvImportProfile(profile, {
      workspaceId: "workspace-1",
      accounts: [{ id: "account-1", workspaceId: "workspace-1", active: false }],
      categories: [{ id: "category-1", workspaceId: "workspace-1", active: true }],
      paymentModes: [{ id: "mode-1", workspaceId: "workspace-1", active: true }],
      currencyCodes: ["USD"],
    }).issues).toContain("Profile account is unavailable or belongs to another workspace");
  });

  it("rejects missing or column-sourced explicit references and never retains rows", () => {
    const missing = createCsvImportProfile({
      id: "profile-2",
      workspaceId: "workspace-1",
      name: "Incomplete",
      layout: { delimiter: ",", headers: ["Date", "Description", "Amount"] },
      configuration: {
        dateFormat: "YYYY-MM-DD",
        decimalSeparator: ".",
        negativeConvention: "MINUS",
        columns: [{ sourceColumn: "Currency", target: "currency" }],
      },
    });
    expect(validateCsvImportProfile(missing).valid).toBe(false);
    expect(JSON.stringify(profile)).not.toContain("2026-01-01");
    expect(JSON.stringify(profile)).not.toContain("Coffee");
  });

  it("converts a profile to an import configuration only with an explicit batch", () => {
    expect(csvProfileToImportConfiguration(profile, "batch-profile-1")).toMatchObject({
      batchId: "batch-profile-1",
      currency: "USD",
      accountId: "account-1",
      categoryId: "category-1",
      paymentModeId: "mode-1",
    });
    expect(() => csvProfileToImportConfiguration(profile, "")).toThrow(/batchId/);
  });
});

describe("report XLSX and PDF exports", () => {
  const envelope = {
    parameters: {
      workspaceId: "workspace-1",
      kind: "EXPENSES" as const,
      dateRange: { preset: "CUSTOM" as const, from: "2026-01-01", through: "2026-01-31" },
      reportingCurrency: "USD",
      refundPolicy: "ORIGINAL_DATE" as const,
      accountIds: ["account-2", "account-1"],
      categoryIds: ["category-1"],
      paymentModeIds: ["mode-1"],
      transactionTypes: ["EXPENSE"],
    },
    generatedAt: "2026-12-23T10:00:00.000Z",
    filterSummary: "2026-01-01 through 2026-01-31 · USD",
    summary: {
      expenses: { amountMinor: 12345, currency: "USD", scale: 2 },
      zero: { amountMinor: 0, currency: "USD", scale: 2 },
    },
    rows: [
      {
        key: "food",
        label: "Food",
        amount: {
          originals: [
            { amountMinor: 12345, currency: "USD", scale: 2 },
            { amountMinor: -300, currency: "USD", scale: 2 },
          ],
          converted: { amountMinor: 12345, currency: "USD", scale: 2 },
        },
        sourceEntryIds: ["entry-2", "entry-1"],
        childRows: [
          {
            key: "coffee",
            label: "Coffee",
            amount: {
              originals: [],
              converted: { amountMinor: 0, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-3"],
          },
        ],
      },
    ],
    empty: false,
    schemaVersion: 1 as const,
  };

  it("uses exact minor-unit display without JavaScript floating arithmetic", () => {
    expect(formatReportMoneyDisplay({ amountMinor: 12345, currency: "USD", scale: 2 })).toBe("123.45");
    expect(formatReportMoneyDisplay({ amountMinor: -300, currency: "USD", scale: 2 })).toBe("-3.00");
    expect(formatReportMoneyDisplay({ amountMinor: 12345, currency: "JPY", scale: 0 })).toBe("12345");
  });

  it("creates a real XLSX workbook with fixed sheets and exact text amount columns", () => {
    const bytes = buildXlsxReport(envelope);
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const workbook = XLSX.read(bytes, { type: "array" });
    expect(workbook.Props?.Author).toBe("Finora");
    expect(workbook.SheetNames).toEqual(["Metadata", "Summary", "Data"]);
    const metadata = XLSX.utils.sheet_to_json(workbook.Sheets.Metadata!, { header: 1 }) as string[][];
    expect(metadata[1]).toEqual(["Export Format Version", "1"]);
    expect(metadata[4]).toEqual(["Workspace ID", "workspace-1"]);
    expect(metadata[11]).toEqual(["Refund Policy", "ORIGINAL_DATE"]);
    expect(metadata[15]).toEqual(["Flattened Data Row Count", "3"]);
    expect(metadata).toContainEqual(["Report Kind", "EXPENSES"]);
    expect(metadata).toContainEqual(["Account IDs", "account-2|account-1"]);
    expect(metadata).toContainEqual(["Category IDs", "category-1"]);
    expect(metadata).toContainEqual(["Payment Mode IDs", "mode-1"]);
    const data = XLSX.utils.sheet_to_json(workbook.Sheets.Data!, { header: 1 }) as string[][];
    expect(data[0]).toContain("Original Amount Display");
    expect(data[1]?.slice(4, 8)).toEqual(["12345", "USD", "2", "123.45"]);
    expect(data[2]?.slice(4, 8)).toEqual(["-300", "USD", "2", "-3.00"]);
    expect(data[3]?.slice(0, 4)).toEqual(["CHILD", "coffee", "Coffee", "1"]);
    expect(buildReportFileName(envelope, "xlsx")).toBe("Expenses-2026-01-01-2026-01-31.xlsx");
  });

  it("adds full category paths to XLSX metadata for category reports without changing row keys", async () => {
    const categoryEnvelope = {
      ...envelope,
      parameters: { ...envelope.parameters, kind: "CATEGORY" as const },
    };
    const categoryPaths = {
      food: "Food",
      coffee: "Food -> Coffee",
      unrelated: "Unrelated -> Path",
    };
    const withPaths = await exportReportEnvelope({ envelope: categoryEnvelope, format: "xlsx", categoryPaths });
    const workbook = XLSX.read(withPaths.bytes, { type: "array" });
    const metadata = XLSX.utils.sheet_to_json(workbook.Sheets.Metadata!, { header: 1 }) as string[][];
    expect(metadata[16]).toEqual(["Category Paths", JSON.stringify({ coffee: "Food -> Coffee", food: "Food" })]);
    expect(metadata[15]).toEqual(["Flattened Data Row Count", "3"]);
    const data = XLSX.utils.sheet_to_json(workbook.Sheets.Data!, { header: 1 }) as string[][];
    expect(data[3]?.slice(0, 2)).toEqual(["CHILD", "coffee"]);
    expect(data[0]?.[0]).toBe("Row Type");

    const withoutPaths = await exportReportEnvelope({ envelope: categoryEnvelope, format: "xlsx" });
    const plainWorkbook = XLSX.read(withoutPaths.bytes, { type: "array" });
    const plainMetadata = XLSX.utils.sheet_to_json(plainWorkbook.Sheets.Metadata!, { header: 1 }) as string[][];
    expect(plainMetadata.some((row) => row[0] === "Category Paths")).toBe(false);
  });

  it("creates a PDF with the PDF signature and explicit empty-state support", async () => {
    const fontBytes = readFileSync(new URL("../../../apps/mobile/assets/fonts/NotoSans-Regular.ttf", import.meta.url));
    const pdf = await buildPdfReport({ envelope, fontBytes: new Uint8Array(fontBytes) });
    expect(Array.from(pdf.slice(0, 4))).toEqual([0x25, 0x50, 0x44, 0x46]);
    const emptyPdf = await buildPdfReport({
      envelope: { ...envelope, empty: true, rows: [] },
      fontBytes: new Uint8Array(fontBytes),
    });
    expect(emptyPdf.byteLength).toBeGreaterThan(200);
  });

  it("exports empty and flat rows deterministically", () => {
    const rows = flattenReportRows(envelope);
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.rowType)).toEqual(["ROW", "ROW", "CHILD"]);
    expect(flattenReportRows({ ...envelope, empty: true, rows: [] })).toEqual([]);
  });

  it("rejects unsafe and oversized report inputs with stable typed errors", () => {
    expect(() => buildXlsxReport({
      ...envelope,
      parameters: { ...envelope.parameters, reportingCurrency: "NOPE" },
    })).toThrow(expect.objectContaining({ code: "EXPORT_INVALID_REPORT" }));
    expect(() => buildXlsxReport({
      ...envelope,
      rows: Array.from({ length: 10_001 }, (_, index) => ({
        key: `row-${index}`,
        label: `Row ${index}`,
        amount: {
          originals: [],
          converted: { amountMinor: 0, currency: "USD", scale: 2 },
        },
        sourceEntryIds: [],
      })),
    })).toThrow(expect.objectContaining({
      code: "EXPORT_LIMIT_EXCEEDED",
      limitName: "MAX_FLATTENED_DATA_ROWS",
      observedCount: 10001,
    }));
  });

  it("requires PDF font bytes and returns stable export metadata", async () => {
    await expect(exportReportEnvelope({ envelope, format: "pdf" })).rejects.toMatchObject({
      code: "EXPORT_FONT_MISSING",
    });
    const fontBytes = readFileSync(new URL("../../../apps/mobile/assets/fonts/NotoSans-Regular.ttf", import.meta.url));
    await expect(exportReportEnvelope({
      envelope,
      format: "xlsx",
    })).resolves.toMatchObject({
      fileName: "Expenses-2026-01-01-2026-01-31.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      uti: "com.microsoft.Excel.xlsx",
      formatVersion: 1,
    });
    await expect(exportReportEnvelope({
      envelope,
      format: "pdf",
      fontBytes: new Uint8Array(fontBytes),
    })).resolves.toMatchObject({
      fileName: "Expenses-2026-01-01-2026-01-31.pdf",
      mimeType: "application/pdf",
      uti: "com.adobe.pdf",
      formatVersion: 1,
    });
  });
});

describe("backup snapshots", () => {
  const snapshotWithCategories = (categories: readonly unknown[]) => createBackupSnapshot({
    generatedAt: "2026-01-01T00:00:00.000Z",
    applicationSchemaVersion: 1,
    encryption: "none",
    workspaceIds: ["workspace-1"],
    data: Object.fromEntries([
      "workspaces", "accounts", "transactions", "transactionSplits", "journalEntries",
      "journalPostings", "creditCards", "categories", "paymentModes", "budgets",
      "exchangeRates", "recurringRules", "importAudits",
    ].map((name) => [name, name === "categories" ? categories : []])),
    operationLog: [],
  });
  const category = (id: string, parentId?: string, workspaceId = "workspace-1") => ({
    id, workspaceId, type: "EXPENSE", name: id, active: true,
    ...(parentId === undefined ? {} : { parentId }),
  });

  it("preserves parentId in checksummed category payloads", () => {
    const snapshot = snapshotWithCategories([category("food"), category("groceries", "food")]);
    expect(validateBackupSnapshot(snapshot, { supportedSchemaVersions: [1] }).valid).toBe(true);
    const relinked = snapshotWithCategories([category("food"), category("groceries")]);
    expect(relinked.checksum.value).not.toBe(snapshot.checksum.value);
  });

  it("rejects category payloads whose parent is missing, cross-workspace, or deeper than two levels", () => {
    const missing = snapshotWithCategories([category("groceries", "absent")]);
    expect(validateBackupSnapshot(missing).issues).toContain(
      "Category groceries has an invalid parent relationship",
    );
    const crossWorkspace = snapshotWithCategories([
      category("food", undefined, "workspace-2"),
      category("groceries", "food"),
    ]);
    expect(validateBackupSnapshot(crossWorkspace).issues).toContain(
      "Category groceries has an invalid parent relationship",
    );
    const tooDeep = snapshotWithCategories([
      category("food"),
      category("groceries", "food"),
      category("fruit", "groceries"),
    ]);
    expect(validateBackupSnapshot(tooDeep).issues).toContain(
      "Category fruit exceeds the maximum category depth",
    );
  });

  it("checksums complete snapshots and detects tampering", () => {
    const data = Object.fromEntries([
      "workspaces", "accounts", "transactions", "transactionSplits", "journalEntries",
      "journalPostings", "creditCards", "categories", "paymentModes", "budgets",
      "exchangeRates", "recurringRules", "importAudits",
    ].map((name) => [name, []]));
    const snapshot = createBackupSnapshot({
      generatedAt: "2026-01-01T00:00:00.000Z",
      applicationSchemaVersion: 1,
      encryption: "none",
      workspaceIds: ["workspace-1"],
      data,
      operationLog: [],
    });
    expect(validateBackupSnapshot(snapshot, { supportedSchemaVersions: [1] }).valid).toBe(true);
    const tampered = { ...snapshot, workspaceIds: ["workspace-2"] };
    expect(validateBackupSnapshot(tampered).issues).toContain(
      "Backup checksum does not match its contents",
    );
    const expected = calculateBackupChecksum({
      format: snapshot.format,
      formatVersion: snapshot.formatVersion,
      applicationSchemaVersion: snapshot.applicationSchemaVersion,
      generatedAt: snapshot.generatedAt,
      encryption: snapshot.encryption,
      workspaceIds: snapshot.workspaceIds,
      data: snapshot.data,
      operationLog: snapshot.operationLog,
    });
    expect(expected).toEqual(snapshot.checksum);
  });

  it("supports the approved MIME types and exact 25 MiB limit", () => {
    expect(isSupportedReceiptAttachmentMimeType("image/jpeg")).toBe(true);
    expect(isSupportedReceiptAttachmentMimeType("image/png")).toBe(true);
    expect(isSupportedReceiptAttachmentMimeType("image/heic")).toBe(true);
    expect(isSupportedReceiptAttachmentMimeType("image/heif")).toBe(true);
    expect(isSupportedReceiptAttachmentMimeType("application/pdf")).toBe(true);
    expect(isSupportedReceiptAttachmentMimeType("text/plain")).toBe(false);
    expect(isReceiptAttachmentSizeAllowed(RECEIPT_ATTACHMENT_MAX_BYTES)).toBe(true);
    expect(isReceiptAttachmentSizeAllowed(RECEIPT_ATTACHMENT_MAX_BYTES + 1)).toBe(false);
  });

  it("validates stable IDs, safe paths, checksums, and attachment manifests", () => {
    const validChecksum = `sha256:${"a".repeat(64)}`;
    const entry = {
      id: "attach_1234567890",
      workspaceId: "workspace-1",
      transactionId: "transaction-1",
      fileName: "receipt.jpg",
      contentType: "image/jpeg" as const,
      byteLength: 1024,
      sha256: validChecksum,
      archivePath: "media/attach_1234567890",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    expect(validateReceiptAttachmentManifestEntry(entry).valid).toBe(true);
    expect(isSafeReceiptAttachmentArchivePath("media/../secret", entry.id)).toBe(false);
    expect(isSafeReceiptAttachmentArchivePath("media/other", entry.id)).toBe(false);
    expect(validateReceiptAttachmentChecksum(validChecksum, `sha256:${"b".repeat(64)}`).issues)
      .toContain("Receipt attachment checksum mismatch");
  });

  it("rejects unsupported media backup versions and unsafe or duplicate entries", () => {
    const validChecksum = `sha256:${"a".repeat(64)}`;
    const entry = {
      id: "attach_1234567890",
      workspaceId: "workspace-1",
      transactionId: "transaction-1",
      fileName: "receipt.pdf",
      contentType: "application/pdf" as const,
      byteLength: 1024,
      sha256: validChecksum,
      archivePath: "media/attach_1234567890",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const manifest = {
      format: "expense-tracker-media-backup" as const,
      containerFormatVersion: 1 as const,
      createdAt: "2026-01-01T00:00:00.000Z",
      database: {
        archivePath: "database/backup.json" as const,
        format: "expense-tracker-sqlite-snapshot" as const,
        formatVersion: 1 as const,
        schemaVersion: 12,
        sha256: validChecksum,
      },
      attachments: [entry],
    };
    expect(validateReceiptMediaBackupManifest(manifest).valid).toBe(true);
    expect(validateReceiptMediaBackupManifest({
      ...manifest,
      containerFormatVersion: 2 as never,
    }).issues).toContain("Unsupported media backup container version");
    expect(validateReceiptMediaBackupManifest({
      ...manifest,
      attachments: [entry, entry],
    }).issues).toContain("Duplicate attachment ID");
  });

  it("accepts old JSON snapshot formats while rejecting unsupported legacy versions", () => {
    expect(validateLegacyBackupCompatibility({
      format: "expense-tracker-sqlite-snapshot",
      formatVersion: 1,
      contents: {},
    })).toEqual({ legacy: true, compatible: true, issues: [] });
    expect(validateLegacyBackupCompatibility({
      format: "expense-tracker-backup",
      formatVersion: 1,
      data: {},
    })).toEqual({ legacy: true, compatible: true, issues: [] });
    expect(validateLegacyBackupCompatibility({
      format: "expense-tracker-sqlite-snapshot",
      formatVersion: 2,
      contents: {},
    }).compatible).toBe(false);
  });
});
