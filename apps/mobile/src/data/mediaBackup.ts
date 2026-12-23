import type { BackupSnapshot } from "@expense/database";
import {
  validateLegacyBackupCompatibility,
  validateReceiptMediaBackupManifest,
  type ReceiptMediaBackupManifest,
} from "@expense/import-export";
import * as Crypto from "expo-crypto";
import type { ReceiptAttachmentStore } from "./receiptAttachmentStore";

export interface ValidatedMediaBackup {
  readonly manifest: ReceiptMediaBackupManifest;
  readonly snapshot: BackupSnapshot;
  readonly stagedMedia: ReadonlyMap<string, Uint8Array>;
}

export function base64ToBytes(base64: string): Uint8Array {
  const normalized = base64.replace(/\s/g, "");
  let binary: string;
  if (typeof atob === "function") {
    binary = atob(normalized);
  } else {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let output = "";
    for (let index = 0; index < normalized.length; index += 4) {
      const a = alphabet.indexOf(normalized[index] ?? "");
      const b = alphabet.indexOf(normalized[index + 1] ?? "");
      const c = alphabet.indexOf(normalized[index + 2] ?? "A");
      const d = alphabet.indexOf(normalized[index + 3] ?? "A");
      if (a >= 0 && b >= 0) output += String.fromCharCode((a << 2) | (b >> 4));
      if (b >= 0 && c >= 0 && normalized[index + 2] !== "=") output += String.fromCharCode(((b & 15) << 4) | (c >> 2));
      if (c >= 0 && d >= 0 && normalized[index + 3] !== "=") output += String.fromCharCode(((c & 3) << 6) | d);
    }
    binary = output;
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

const ZIP_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = ZIP_CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function writeUint16(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value, true);
}

function writeUint32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, true);
}

function createZip(entries: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;
  for (const [name, bytes] of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const crc = crc32(bytes);
    const localHeader = new Uint8Array(30);
    const localView = new DataView(localHeader.buffer);
    writeUint32(localView, 0, 0x04034b50);
    writeUint16(localView, 4, 20);
    writeUint16(localView, 6, 0x0800);
    writeUint16(localView, 8, 0);
    writeUint32(localView, 14, crc);
    writeUint32(localView, 18, bytes.length);
    writeUint32(localView, 22, bytes.length);
    writeUint16(localView, 26, nameBytes.length);
    localParts.push(localHeader, nameBytes, bytes);

    const centralHeader = new Uint8Array(46);
    const centralView = new DataView(centralHeader.buffer);
    writeUint32(centralView, 0, 0x02014b50);
    writeUint16(centralView, 4, 20);
    writeUint16(centralView, 6, 20);
    writeUint16(centralView, 8, 0x0800);
    writeUint16(centralView, 10, 0);
    writeUint32(centralView, 16, crc);
    writeUint32(centralView, 20, bytes.length);
    writeUint32(centralView, 24, bytes.length);
    writeUint16(centralView, 28, nameBytes.length);
    writeUint32(centralView, 42, localOffset);
    centralParts.push(centralHeader, nameBytes);
    localOffset += 30 + nameBytes.length + bytes.length;
  }
  const centralDirectory = concatBytes(centralParts);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeUint32(eocdView, 0, 0x06054b50);
  writeUint16(eocdView, 8, entries.size);
  writeUint16(eocdView, 10, entries.size);
  writeUint32(eocdView, 12, centralDirectory.length);
  writeUint32(eocdView, 16, localOffset);
  return concatBytes([...localParts, centralDirectory, eocd]);
}

function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  if (bytes.length < 22) throw new Error("The ZIP backup is truncated.");
  let eocdOffset = -1;
  for (let offset = bytes.length - 22; offset >= 0; offset -= 1) {
    if (
      bytes[offset] === 0x50 &&
      bytes[offset + 1] === 0x4b &&
      bytes[offset + 2] === 0x05 &&
      bytes[offset + 3] === 0x06
    ) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("The file is not a supported ZIP backup.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const centralSize = view.getUint32(eocdOffset + 12, true);
  const centralOffset = view.getUint32(eocdOffset + 16, true);
  let offset = centralOffset;
  const entries = new Map<string, Uint8Array>();
  for (let index = 0; index < entryCount; index += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("The ZIP central directory is invalid.");
    }
    const method = view.getUint16(offset + 10, true);
    if (method !== 0) throw new Error("Compressed ZIP entries are not supported.");
    const crc = view.getUint32(offset + 16, true);
    const size = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
    const name = new TextDecoder().decode(nameBytes);
    if (entries.has(name)) throw new Error(`Duplicate ZIP entry: ${name}`);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const entryBytes = bytes.slice(dataOffset, dataOffset + size);
    if (crc32(entryBytes) !== crc) throw new Error(`ZIP checksum mismatch: ${name}`);
    entries.set(name, entryBytes);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (offset !== centralOffset + centralSize) {
    throw new Error("The ZIP central directory size is invalid.");
  }
  return entries;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === "function") {
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const a = bytes[offset] ?? 0;
    const b = bytes[offset + 1];
    const c = bytes[offset + 2];
    output += alphabet[a >> 2];
    output += alphabet[((a & 3) << 4) | ((b ?? 0) >> 4)];
    output += b === undefined ? "=" : alphabet[((b & 15) << 2) | ((c ?? 0) >> 6)];
    output += c === undefined ? "=" : alphabet[c & 63];
  }
  return output;
}

async function sha256Bytes(bytes: Uint8Array): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    bytesToBase64(bytes),
    { encoding: Crypto.CryptoEncoding.BASE64 },
  );
  return `sha256:${digest}`;
}

export async function buildReceiptMediaBackupPackage(
  snapshot: BackupSnapshot,
  store: ReceiptAttachmentStore,
): Promise<{ readonly bytes: Uint8Array; readonly manifest: ReceiptMediaBackupManifest }> {
  const databaseJson = JSON.stringify(snapshot, null, 2);
  const databaseBytes = new TextEncoder().encode(databaseJson);
  const manifestDatabaseSha = await sha256Bytes(databaseBytes);
  const attachments = snapshot.contents.attachments ?? [];
  const media = new Map<string, Uint8Array>();
  const manifestAttachments: Array<ReceiptMediaBackupManifest["attachments"][number]> = [];

  for (const attachment of attachments) {
    if (attachment.archivedAt !== undefined) continue;
    const file = await store.read(attachment.mediaKey);
    if (!file.exists) throw new Error(`Receipt file is missing: ${attachment.fileName}`);
    const base64 = await file.base64();
    const bytes = base64ToBytes(base64);
    if (bytes.length !== attachment.byteLength) {
      throw new Error(`Receipt file size mismatch: ${attachment.fileName}`);
    }
    const actualChecksum = await sha256Bytes(bytes);
    if (actualChecksum !== attachment.sha256) {
      throw new Error(`Receipt checksum mismatch: ${attachment.fileName}`);
    }
    media.set(attachment.mediaKey, bytes);
    manifestAttachments.push({
      id: attachment.id,
      workspaceId: attachment.workspaceId,
      transactionId: attachment.transactionId,
      fileName: attachment.fileName,
      contentType: attachment.contentType,
      byteLength: attachment.byteLength,
      sha256: attachment.sha256,
      archivePath: attachment.mediaKey,
      createdAt: attachment.createdAt,
    });
  }

  const manifest: ReceiptMediaBackupManifest = {
    format: "expense-tracker-media-backup",
    containerFormatVersion: 1,
    createdAt: snapshot.createdAt,
    database: {
      archivePath: "database/backup.json",
      format: "expense-tracker-sqlite-snapshot",
      formatVersion: 1,
      schemaVersion: snapshot.schemaVersion,
      sha256: manifestDatabaseSha,
    },
    attachments: manifestAttachments,
  };
  const manifestResult = validateReceiptMediaBackupManifest(manifest);
  if (!manifestResult.valid) throw new Error(manifestResult.issues.join("; "));

  const zipEntries = new Map<string, Uint8Array>();
  zipEntries.set("manifest.json", new TextEncoder().encode(JSON.stringify(manifest)));
  zipEntries.set("database/backup.json", databaseBytes);
  for (const [path, bytes] of media) {
    zipEntries.set(path, bytes);
  }
  const bytes = createZip(zipEntries);
  return { bytes, manifest };
}

export function detectLegacyBackupJson(raw: unknown): {
  readonly legacy: boolean;
  readonly compatible: boolean;
  readonly issues: readonly string[];
} {
  return validateLegacyBackupCompatibility(raw);
}

export async function validateReceiptMediaPackage(
  bytes: Uint8Array,
  validateSnapshot: (snapshot: unknown) => Promise<BackupSnapshot>,
): Promise<ValidatedMediaBackup> {
  const byName = readZip(bytes);
  const manifestEntry = byName.get("manifest.json");
  const databaseEntry = byName.get("database/backup.json");
  if (!manifestEntry || !databaseEntry) {
    throw new Error("The media package is missing manifest.json or database/backup.json.");
  }
  const manifestBytes = manifestEntry;
  const databaseBytes = databaseEntry;
  if (!manifestBytes || !databaseBytes) {
    throw new Error("The media package contains unreadable required entries.");
  }
  let manifestRaw: unknown;
  let databaseRaw: unknown;
  try {
    manifestRaw = JSON.parse(new TextDecoder().decode(manifestBytes)) as unknown;
    databaseRaw = JSON.parse(new TextDecoder().decode(databaseBytes)) as unknown;
  } catch {
    throw new Error("The media package contains invalid JSON.");
  }
  const manifest = manifestRaw as ReceiptMediaBackupManifest;
  const manifestResult = validateReceiptMediaBackupManifest(manifest);
  if (!manifestResult.valid) {
    throw new Error(`Invalid media package: ${manifestResult.issues.join("; ")}`);
  }
  if ((await sha256Bytes(databaseBytes)) !== manifest.database.sha256) {
    throw new Error("Database snapshot checksum mismatch");
  }
  const snapshot = await validateSnapshot(databaseRaw);
  const metadata = snapshot.contents.attachments ?? [];
  const metadataById = new Map(metadata.map((attachment) => [attachment.id, attachment]));
  const stagedMedia = new Map<string, Uint8Array>();
  for (const entry of manifest.attachments) {
    const metadataEntry = metadataById.get(entry.id);
    if (
      !metadataEntry ||
      metadataEntry.transactionId !== entry.transactionId ||
      metadataEntry.workspaceId !== entry.workspaceId ||
      metadataEntry.mediaKey !== entry.archivePath ||
      metadataEntry.sha256 !== entry.sha256
    ) {
      throw new Error(`Attachment manifest does not match database metadata: ${entry.id}`);
    }
    const mediaEntry = byName.get(entry.archivePath);
    if (!mediaEntry) {
      throw new Error(`Media package is missing attachment ${entry.fileName}`);
    }
    const mediaBytes = mediaEntry;
    if (!mediaBytes) {
      throw new Error(`Attachment file is unreadable: ${entry.fileName}`);
    }
    if (mediaBytes.length !== entry.byteLength) {
      throw new Error(`Attachment size mismatch: ${entry.fileName}`);
    }
    if ((await sha256Bytes(mediaBytes)) !== entry.sha256) {
      throw new Error(`Attachment checksum mismatch: ${entry.fileName}`);
    }
    stagedMedia.set(entry.archivePath, mediaBytes);
  }
  return { manifest, snapshot, stagedMedia };
}
