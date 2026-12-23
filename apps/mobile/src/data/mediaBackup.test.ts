import { describe, expect, it, vi } from "vitest";

vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  CryptoEncoding: { BASE64: "BASE64" },
  digestStringAsync: vi.fn(async (
    _algorithm: unknown,
    input: string,
  ) => input === "YmFy" ? "b".repeat(64) : "a".repeat(64)),
}));

import type { BackupSnapshot } from "@expense/database";
import { buildReceiptMediaBackupPackage, validateReceiptMediaPackage } from "./mediaBackup";

const snapshot = {
  format: "expense-tracker-sqlite-snapshot",
  formatVersion: 1,
  schemaVersion: 9,
  createdAt: "2026-12-22T18:00:00.000Z",
  checksum: "0123456789abcdef",
  contents: {
    workspaces: [],
    accounts: [],
    creditCards: [],
    categories: [],
    paymentModes: [],
    transactions: [{
      id: "00000000-0000-4000-8000-000000000002",
      workspaceId: "00000000-0000-4000-8000-000000000001",
    }],
    journalBatches: [],
    entries: [],
    operationLog: [],
    attachments: [{
      id: "00000000-0000-4000-8000-000000000099",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      transactionId: "00000000-0000-4000-8000-000000000002",
      fileName: "receipt.pdf",
      contentType: "application/pdf",
      byteLength: 3,
      sha256: `sha256:${"a".repeat(64)}`,
      mediaKey: "media/00000000-0000-4000-8000-000000000099",
      createdAt: "2026-12-22T18:00:00.000Z",
      updatedAt: "2026-12-22T18:00:00.000Z",
      schemaVersion: 9,
      source: "local",
      sync: {
        revision: 0,
        originClientId: "00000000-0000-4000-8000-000000000000",
        updatedByClientId: "00000000-0000-4000-8000-000000000000",
        changeId: "00000000-0000-4000-8000-000000000098",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    }],
  },
} as unknown as BackupSnapshot;

describe("media-aware backup package", () => {
  it("round-trips database snapshot and receipt bytes through the versioned ZIP", async () => {
    const store = {
      read: vi.fn(async () => ({
        exists: true,
        base64: async () => "Zm9v",
      })),
    } as never;
    const built = await buildReceiptMediaBackupPackage(snapshot, store);
    expect(built.manifest.attachments).toHaveLength(1);

    const validated = await validateReceiptMediaPackage(
      built.bytes,
      async () => snapshot,
    );
    expect(validated.snapshot).toBe(snapshot);
    expect(validated.stagedMedia.get(
      "media/00000000-0000-4000-8000-000000000099",
    )).toEqual(new TextEncoder().encode("foo"));
  });

  it("rejects corrupt package receipt bytes", async () => {
    const store = {
      read: vi.fn(async () => ({
        exists: true,
        base64: async () => "YmFy",
      })),
    } as never;
    await expect(buildReceiptMediaBackupPackage(snapshot, store))
      .rejects.toThrow("checksum mismatch");
  });

  it("rejects a package missing a required attachment entry", async () => {
    await expect(validateReceiptMediaPackage(
      new Uint8Array([80, 75, 3, 4]),
      async () => snapshot,
    )).rejects.toThrow();
  });
});
