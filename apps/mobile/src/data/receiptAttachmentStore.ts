import type { TransactionAttachment } from "@expense/domain";
import { StorageError } from "@expense/database";
import { isSupportedReceiptAttachmentMimeType, isReceiptAttachmentSizeAllowed } from "@expense/import-export";
import * as Crypto from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";

export interface ReceiptAttachmentStore {
  persist(input: {
    readonly id: string;
    readonly workspaceId: string;
    readonly transactionId: string;
    readonly fileName: string;
    readonly sourceUri: string;
    readonly contentType: string;
  }): Promise<TransactionAttachment>;
  remove(mediaKey: string): Promise<void>;
  read(mediaKey: string): Promise<File>;
}

export interface ReceiptAttachmentStoreDependencies {
  readonly now?: () => string;
  readonly clientId?: string;
  readonly uuid?: () => string;
}

export class ExpoReceiptAttachmentStore implements ReceiptAttachmentStore {
  private readonly now: () => string;
  private readonly clientId: string;
  private readonly uuid: () => string;

  public constructor(dependencies: ReceiptAttachmentStoreDependencies = {}) {
    this.now = dependencies.now ?? (() => new Date().toISOString());
    this.clientId = dependencies.clientId ?? "00000000-0000-4000-8000-000000000000";
    this.uuid = dependencies.uuid ?? (() => Crypto.randomUUID());
  }

  private mediaDirectory(): Directory {
    const directory = new Directory(Paths.document, "receipts");
    if (!directory.exists) directory.create({ intermediates: true });
    return directory;
  }

  public async persist(input: {
    readonly id: string;
    readonly workspaceId: string;
    readonly transactionId: string;
    readonly fileName: string;
    readonly sourceUri: string;
    readonly contentType: string;
  }): Promise<TransactionAttachment> {
    if (!isSupportedReceiptAttachmentMimeType(input.contentType)) {
      throw new StorageError("Unsupported receipt attachment type");
    }
    const source = new File(input.sourceUri);
    if (!source.exists) throw new StorageError("Selected receipt file is unavailable");
    if (!isReceiptAttachmentSizeAllowed(source.size)) {
      throw new StorageError("Receipt attachment exceeds the 25 MiB limit");
    }

    const mediaKey = `media/${input.id}`;
    const destination = new File(this.mediaDirectory(), input.id);
    try {
      if (destination.exists) destination.delete();
      source.copy(destination);
      if (!isReceiptAttachmentSizeAllowed(destination.size)) {
        throw new StorageError("Receipt attachment exceeds the 25 MiB limit");
      }
      const base64 = await destination.base64();
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        base64,
        { encoding: Crypto.CryptoEncoding.BASE64 },
      );
      const timestamp = this.now();
      return {
        id: input.id,
        workspaceId: input.workspaceId,
        transactionId: input.transactionId,
        fileName: input.fileName,
        contentType: input.contentType,
        byteLength: destination.size,
        sha256: `sha256:${digest}`,
        mediaKey,
        createdAt: timestamp,
        updatedAt: timestamp,
        schemaVersion: 9,
        source: "local",
        sync: {
          revision: 0,
          originClientId: this.clientId,
          updatedByClientId: this.clientId,
          changeId: this.uuid(),
          status: "local-only",
          dependsOnChangeIds: [],
        },
      };
    } catch (error) {
      if (error instanceof StorageError) throw error;
      throw new StorageError("Receipt file could not be stored", { cause: error });
    }
  }

  public async remove(mediaKey: string): Promise<void> {
    if (!/^media\/[A-Za-z0-9][A-Za-z0-9_-]{15,127}$/.test(mediaKey)) {
      throw new StorageError("Unsafe receipt media key");
    }
    const id = mediaKey.slice("media/".length);
    const file = new File(this.mediaDirectory(), id);
    if (!file.exists) return;
    try {
      file.delete();
    } catch (error) {
      throw new StorageError("Archived receipt file could not be removed", { cause: error });
    }
  }

  public async read(mediaKey: string): Promise<File> {
    if (!/^media\/[A-Za-z0-9][A-Za-z0-9_-]{15,127}$/.test(mediaKey)) {
      throw new StorageError("Unsafe receipt media key");
    }
    const id = mediaKey.slice("media/".length);
    const file = new File(this.mediaDirectory(), id);
    if (!file.exists) throw new StorageError("Receipt file is missing");
    return file;
  }
}
