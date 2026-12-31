import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useReportExport, type ReportExportState } from "./useReportExport";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  exportReportEnvelope: vi.fn(),
  shareAsync: vi.fn(),
  fileCreate: vi.fn(),
  fileWrite: vi.fn(),
}));

vi.mock("react-native", () => ({
  Platform: { OS: "android" },
}));

vi.mock("expo", () => ({
  requireNativeModule: () => ({ Crypto: vi.fn() }),
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
}));

vi.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      uri: "asset://font.ttf",
      localUri: "file://font.ttf",
      downloadAsync: vi.fn(async () => undefined),
    }),
  },
}));

vi.mock("expo-file-system", () => ({
  File: class {
    public readonly uri: string;
    public constructor(directory: unknown, name?: string) {
      this.uri = name === undefined ? String(directory) : `file://cache/${name}`;
    }
    public create(options: unknown): void {
      mocks.fileCreate(options);
    }
    public write(contents: Uint8Array): void {
      mocks.fileWrite(contents);
    }
  },
  Paths: { cache: { uri: "file://cache" } },
}));

vi.mock("expo-file-system/legacy", () => ({
  EncodingType: { Base64: "base64" },
  readAsStringAsync: vi.fn(async () => ""),
}));

vi.mock("expo-sharing", () => ({
  shareAsync: mocks.shareAsync,
}));

vi.mock("@expense/import-export", () => ({
  ExportError: class ExportError extends Error {
    readonly code: string;
    public constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
  exportReportEnvelope: mocks.exportReportEnvelope,
}));

const report = {
  id: "cash-flow",
  kind: "CASH_FLOW" as const,
  name: "Cash flow",
  description: "Ledger-derived cash flow.",
  status: "available" as const,
  highlights: [],
  parameters: {
    workspaceId: "workspace-1",
    kind: "CASH_FLOW" as const,
    dateRange: { preset: "ALL_TIME" as const },
    reportingCurrency: "USD",
    refundPolicy: "ORIGINAL_DATE" as const,
  },
  generatedAt: "2026-12-23T10:00:00.000Z",
  filterSummary: "All time · USD",
  summary: {},
  rows: [],
  empty: false,
  schemaVersion: 1 as const,
};

let latest: ReportExportState | undefined;

function Harness(): React.JSX.Element {
  latest = useReportExport(async () => ({}));
  return React.createElement("Text");
}

beforeEach(() => {
  vi.clearAllMocks();
  latest = undefined;
  mocks.exportReportEnvelope.mockResolvedValue({
    bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    fileName: "Cash-flow-ALL_TIME.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    uti: "com.microsoft.Excel.xlsx",
    formatVersion: 1,
  });
  mocks.shareAsync.mockResolvedValue(undefined);
});

describe("useReportExport", () => {
  it("reports contextual export success without changing report parameters", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<Harness />);
    });
    await act(async () => {
      await latest!.exportReport(report, "xlsx");
    });
    expect(latest!.phase).toBe("idle");
    expect(latest!.message).toContain("XLSX export is ready");
    expect(latest!.error).toBe("");
    expect(mocks.exportReportEnvelope).toHaveBeenCalledWith(
      expect.objectContaining({
        envelope: expect.objectContaining({
          parameters: expect.objectContaining({
            kind: "CASH_FLOW",
            dateRange: { preset: "ALL_TIME" },
            reportingCurrency: "USD",
          }),
        }),
        format: "xlsx",
      }),
    );
    act(() => renderer.unmount());
  });

  it("keeps cancellation visible and cancels a pending export", async () => {
    mocks.exportReportEnvelope.mockImplementation(() => new Promise(() => undefined));
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<Harness />);
    });
    let exportPromise!: Promise<void>;
    act(() => {
      exportPromise = latest!.exportReport(report, "xlsx");
    });
    act(() => latest!.cancelExport());
    void exportPromise;
    await Promise.resolve();
    expect(latest!.phase).toBe("idle");
    expect(latest!.message).toBe("Export cancelled.");
    expect(latest!.error).toBe("");
    act(() => renderer.unmount());
  });

  it("shows a recoverable export failure and exposes retry", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<Harness />);
    });
    mocks.shareAsync.mockRejectedValue(new Error("Could not open share sheet"));
    await act(async () => {
      await latest!.exportReport(report, "xlsx");
    });
    expect(latest!.phase).toBe("idle");
    expect(latest!.message).toBe("");
    expect(latest!.error).toBe("Sharing is unavailable. Retry or save locally where supported.");
    expect(latest!.retry).toEqual({ report, format: "xlsx" });
    act(() => renderer.unmount());
  });
});
