import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportsScreen } from "./ReportsScreen";

vi.hoisted(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, __DEV__: false });
});

const mocks = vi.hoisted(() => ({
  reports: vi.fn(),
  entryOptions: vi.fn(),
  paymentModes: vi.fn(),
  exportReportEnvelope: vi.fn(),
  shareAsync: vi.fn(),
  fileCreate: vi.fn(),
  fileWrite: vi.fn(),
  readFontBase64: vi.fn(),
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  Platform: { OS: "android" },
}));

vi.mock("expo", () => ({
  requireNativeModule: () => ({ Crypto: vi.fn() }),
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
}));

vi.mock("@expense/import-export", () => ({
  ExportError: class ExportError extends Error {
    readonly code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
  exportReportEnvelope: mocks.exportReportEnvelope,
}));

vi.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      uri: "asset://NotoSans-Regular.ttf",
      localUri: "file://cache/NotoSans-Regular.ttf",
      downloadAsync: vi.fn(async () => undefined),
    }),
  },
}));

vi.mock("expo-file-system", () => ({
  File: class {
    public readonly uri: string;
    public constructor(directory: unknown, name?: string) {
      this.uri =
        name === undefined
          ? String(directory)
          : `file://cache/${name}`;
    }
    public create(options: unknown): void {
      void options;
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
  readAsStringAsync: mocks.readFontBase64,
}));

vi.mock("expo-sharing", () => ({
  shareAsync: mocks.shareAsync,
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, props, children),
    Button: ({ label, onPress, disabled }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        { accessibilityLabel: label, accessibilityRole: "button", disabled, onPress },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    EmptyState: ({ title, description }: { title: string; description?: string }) =>
      ReactModule.createElement(Native.View, null, title, description),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        colors: {
          text: "#111",
          muted: "#777",
          border: "#ddd",
        },
        spacing: { lg: 20, sm: 8 },
      },
    }),
  };
});

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  return {
    useRepositoryData: (load: () => Promise<unknown>) => {
      const source = load.toString();
      if (source.includes("entryOptions")) {
        void load();
        return {
          data: {
            accounts: [{ id: "account-1", name: "Bank" }],
            incomeCategories: [{ id: "income-1", name: "Salary" }],
            expenseCategories: [{ id: "expense-1", name: "Food" }],
            paymentModes: [{ id: "bank", name: "Bank transfer" }],
          },
          loading: false,
          error: null,
        };
      }
      if (source.includes("paymentModes")) {
        void load();
        return {
          data: [{ id: "bank", name: "Bank transfer" }],
          loading: false,
          error: null,
        };
      }
      void load();
      return {
        data: [{
          id: "cash-flow",
          kind: "CASH_FLOW",
          name: "Cash flow",
          description: "Ledger-derived income, expenses, and net cash flow.",
          status: "available",
          highlights: ["income: $50.00", "expenses: $12.50", "net cash flow: $37.50"],
          parameters: {
            workspaceId: "workspace-1",
            kind: "CASH_FLOW",
            dateRange: { preset: "ALL_TIME" },
            reportingCurrency: "USD",
            refundPolicy: "ORIGINAL_DATE",
          },
          generatedAt: "2026-12-23T10:00:00.000Z",
          filterSummary: "all dates · USD",
          summary: {},
          rows: [{
            key: "income",
            label: "Income",
            amount: {
              originals: [],
              converted: { amountMinor: 5000, currency: "USD", scale: 2 },
            },
            sourceEntryIds: ["entry-1"],
          }],
          empty: false,
          schemaVersion: 1,
        }],
        loading: false,
        error: null,
      };
    },
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: {
      reports: mocks.reports,
      entryOptions: mocks.entryOptions,
      paymentModes: mocks.paymentModes,
    },
    workspaceId: "workspace-1",
    refreshToken: 1,
  }),
}));

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  const flatten = (value: unknown): string => {
    if (Array.isArray(value)) return value.map(flatten).join("");
    return value === null || value === undefined ? "" : String(value);
  };
  return root.root
    .findAll((item) => String(item.type) === "Text")
    .map((item) => flatten(item.props.children))
    .join(" ");
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readFontBase64.mockResolvedValue("");
  mocks.shareAsync.mockResolvedValue(undefined);
  mocks.exportReportEnvelope.mockResolvedValue({
    bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    fileName: "Expenses-ALL_TIME.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    uti: "com.microsoft.Excel.xlsx",
    formatVersion: 1,
  });
  mocks.entryOptions.mockResolvedValue({
    accounts: [{ id: "account-1", name: "Bank" }],
    incomeCategories: [{ id: "income-1", name: "Salary" }],
    expenseCategories: [{ id: "expense-1", name: "Food" }],
    paymentModes: [{ id: "bank", name: "Bank transfer" }],
  });
  mocks.paymentModes.mockResolvedValue([
    { id: "bank", name: "Bank transfer" },
  ]);
  mocks.reports.mockResolvedValue([
    {
      id: "cash-flow",
      kind: "CASH_FLOW",
      name: "Cash flow",
      description: "Ledger-derived income, expenses, and net cash flow.",
      status: "available",
      highlights: ["income: $50.00", "expenses: $12.50", "net cash flow: $37.50"],
      parameters: {
        workspaceId: "workspace-1",
        kind: "CASH_FLOW",
        dateRange: { preset: "ALL_TIME" },
        reportingCurrency: "USD",
        refundPolicy: "ORIGINAL_DATE",
      },
      generatedAt: "2026-12-23T10:00:00.000Z",
      filterSummary: "all dates · USD",
      summary: {},
      rows: [{
        key: "income",
        label: "Income",
        amount: {
          originals: [],
          converted: { amountMinor: 5000, currency: "USD", scale: 2 },
        },
        sourceEntryIds: ["entry-1"],
      }],
      empty: false,
      schemaVersion: 1,
    },
  ]);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("ReportsScreen", () => {
  it("renders ledger report rows with filter context", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.reports).toHaveBeenCalled();
    const view = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "View local summary")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      view?.props.onPress();
    });
    const text = renderedText(renderer as TestRenderer.ReactTestRenderer);
    expect(text).toContain("Cash flow");
    expect(text).toContain("all dates");
  });

  it("passes a selected report kind to the repository", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Cash flow")
      .find((item) => String(item.type) === "Pressable");
    expect(control).toBeDefined();
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ kind: "CASH_FLOW" }),
    );
  });

  it("creates and shares an XLSX export from the report DTO", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Export XLSX")
      .find((item) => String(item.type) === "Pressable");
    expect(control).toBeDefined();
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(mocks.exportReportEnvelope).toHaveBeenCalledWith(
      expect.objectContaining({
        format: "xlsx",
        envelope: expect.objectContaining({
          parameters: expect.objectContaining({ kind: "CASH_FLOW" }),
        }),
      }),
    );
    expect(mocks.fileWrite).toHaveBeenCalledWith(expect.any(Uint8Array));
    expect(mocks.shareAsync).toHaveBeenCalledWith(
      "file://cache/Expenses-ALL_TIME.xlsx",
      expect.objectContaining({
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
  });

  it("passes the selected refund policy to report generation", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<ReportsScreen />);
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => item.props.accessibilityLabel === "Refund date")
      .find((item) => String(item.type) === "Pressable");
    await act(async () => {
      control?.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.reports).toHaveBeenCalledWith(
      "workspace-1",
      expect.objectContaining({ refundPolicy: "REFUND_DATE" }),
    );
  });
});
