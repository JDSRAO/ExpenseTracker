import { beforeEach, describe, expect, it, vi } from "vitest";

const files = new Map<string, { size: number; base64: string }>();

vi.mock("expo-file-system", () => {
  class Directory {
    public exists = true;
    public constructor(public readonly parent: unknown, public readonly name?: string) {}
    public create() {}
  }
  class File {
    public exists: boolean;
    public size: number;
    public constructor(...parts: unknown[]) {
      const uri = String(parts[parts.length - 1]);
      this.exists = files.has(uri);
      this.size = files.get(uri)?.size ?? 0;
      Object.defineProperty(this, "uri", { value: uri });
    }
    public copy(destination: File) {
      const sourceUri = (this as unknown as { uri: string }).uri;
      const destinationUri = (destination as unknown as { uri: string }).uri;
      const data = files.get(sourceUri);
      if (!data) throw new Error("missing source");
      files.set(destinationUri, data);
      destination.exists = true;
      destination.size = data.size;
    }
    public async base64() {
      const uri = (this as unknown as { uri: string }).uri;
      return files.get(uri)?.base64 ?? "";
    }
    public delete() {
      const uri = (this as unknown as { uri: string }).uri;
      files.delete(uri);
      this.exists = false;
    }
  }
  return {
    Directory,
    File,
    Paths: { document: "document://" },
  };
});

vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  CryptoEncoding: { BASE64: "BASE64" },
  randomUUID: () => "00000000-0000-4000-8000-000000000777",
  digestStringAsync: async () => "a".repeat(64),
}));

import { ExpoReceiptAttachmentStore } from "./receiptAttachmentStore";

describe("ExpoReceiptAttachmentStore", () => {
  beforeEach(() => files.clear());

  it("persists and reads a private file across adapter restart", async () => {
    files.set("cache://receipt.pdf", { size: 100, base64: "Zm9v" });
    const first = new ExpoReceiptAttachmentStore({
      now: () => "2026-01-02T03:04:05.000Z",
      clientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      uuid: () => "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7",
    });
    const attachment = await first.persist({
      id: "00000000-0000-4000-8000-000000000099",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      transactionId: "00000000-0000-4000-8000-000000000002",
      fileName: "receipt.pdf",
      sourceUri: "cache://receipt.pdf",
      contentType: "application/pdf",
    });
    expect(attachment.sha256).toBe(`sha256:${"a".repeat(64)}`);

    const restarted = new ExpoReceiptAttachmentStore();
    await expect(restarted.read(attachment.mediaKey)).resolves.toBeDefined();
  });

  it("rejects unsupported types and oversize files before persistence", async () => {
    files.set("cache://receipt.txt", { size: 10, base64: "dGV4dA==" });
    const store = new ExpoReceiptAttachmentStore();
    await expect(store.persist({
      id: "00000000-0000-4000-8000-000000000099",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      transactionId: "00000000-0000-4000-8000-000000000002",
      fileName: "receipt.txt",
      sourceUri: "cache://receipt.txt",
      contentType: "text/plain",
    })).rejects.toThrow("Unsupported");

    files.set("cache://large.pdf", { size: 25 * 1024 * 1024 + 1, base64: "" });
    await expect(store.persist({
      id: "00000000-0000-4000-8000-000000000098",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      transactionId: "00000000-0000-4000-8000-000000000002",
      fileName: "large.pdf",
      sourceUri: "cache://large.pdf",
      contentType: "application/pdf",
    })).rejects.toThrow("25 MiB");
  });

  it("removes archived private files and can recover missing files safely", async () => {
    files.set("cache://receipt.jpg", { size: 20, base64: "Zm9v" });
    const store = new ExpoReceiptAttachmentStore();
    const attachment = await store.persist({
      id: "00000000-0000-4000-8000-000000000097",
      workspaceId: "00000000-0000-4000-8000-000000000001",
      transactionId: "00000000-0000-4000-8000-000000000002",
      fileName: "receipt.jpg",
      sourceUri: "cache://receipt.jpg",
      contentType: "image/jpeg",
    });
    await store.remove(attachment.mediaKey);
    await expect(store.remove(attachment.mediaKey)).resolves.toBeUndefined();
  });
});
