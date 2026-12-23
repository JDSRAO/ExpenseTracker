import { describe, expect, it } from "vitest";
import {
  calculateBackupChecksum,
  createImportCommitRequest,
  createBackupSnapshot,
  createRetrySafeImportBatches,
  decodeCsvBytes,
  exportCsv,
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
});

describe("backup snapshots", () => {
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
