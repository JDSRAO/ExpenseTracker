import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { TextInputProps } from "react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RepeatDraft } from "../data/types";
import { FastEntryScreen } from "./FastEntryScreen";

Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  requestAnimationFrame: (callback: FrameRequestCallback) => callback(0),
  cancelAnimationFrame: vi.fn(),
});

const mocks = vi.hoisted(() => ({
  repository: {
    entryOptions: vi.fn(),
    addTransaction: vi.fn(),
    upsertTransactionAttachment: vi.fn(),
  },
  refresh: vi.fn(),
  replace: vi.fn(),
  goBack: vi.fn(),
  alert: vi.fn(),
  persistReceipt: vi.fn(),
  documentPicker: vi.fn(),
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  Keyboard: {
    addListener: () => ({ remove: vi.fn() }),
    dismiss: vi.fn(),
  },
  Modal: "Modal",
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("@react-native-community/datetimepicker", () => ({
  default: "DateTimePicker",
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-4000-8000-000000000001",
}));

vi.mock("expo-file-system", () => ({
  File: class {
    readonly exists = true;
    readonly size = 1024;
  },
}));

vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: vi.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: vi.fn(async () => ({ granted: true })),
  launchCameraAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
}));

vi.mock("expo-document-picker", () => ({
  getDocumentAsync: mocks.documentPicker,
}));

vi.mock("../data/receiptAttachmentStore", () => ({
  ExpoReceiptAttachmentStore: class {
    persist = mocks.persistReceipt;
  },
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspaceId: "workspace-1",
    refresh: mocks.refresh,
    workspace: { id: "workspace-1", name: "Personal", currency: "INR" },
  }),
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    Button: ({
      label,
      onPress,
      disabled,
      busy,
      accessibilityLabel,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityRole: "button",
          disabled: disabled || busy,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    DropdownField: ({
      label,
      options,
      selectedId,
      onSelect,
      disabled,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      selectedId?: string;
      onSelect: (id: string) => void;
      disabled?: boolean;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ...options.map((option) =>
          ReactModule.createElement(
            Native.Pressable,
            {
              key: option.id,
              accessibilityLabel: `Choose ${label}: ${option.name}`,
              disabled,
              onPress: () => onSelect(option.id),
            },
            ReactModule.createElement(
              Native.Text,
              null,
              `${option.id === selectedId ? "Selected " : ""}${option.name}`,
            ),
          ),
        ),
      ),
    Field: ({ label, ...props }: TextInputProps & { label: string }) =>
      ReactModule.createElement(Native.TextInput, {
        ...props,
        accessibilityLabel: label,
      }),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 6, md: 12, lg: 16 },
        radius: { md: 8 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          muted: "#52605A",
          success: "#176B45",
          background: "#FFFFFF",
          surface: "#FFFFFF",
          border: "#D0D5DD",
        },
      },
    }),
  };
});

const repeatDraft: RepeatDraft = {
  type: "expense" as const,
  date: "2026-12-22",
  merchant: "Market",
  amountMinor: 10000,
  currency: "INR",
  scale: 2,
  note: "Weekly shop",
  account: { id: "cash", status: "available" as const },
  category: { id: "food", status: "available" as const },
  paymentMode: { id: "card-mode", status: "available" as const },
  splitEnabled: true,
  allocations: [
    { categoryId: "food", amountMinor: 10000, note: "Staples", categoryStatus: "available" as const },
  ],
};

function renderScreen(draft: RepeatDraft = repeatDraft): TestRenderer.ReactTestRenderer {
  return TestRenderer.create(
    <FastEntryScreen
      route={{ params: { repeatDraft: draft } } as never}
      navigation={{
        addListener: (_event: string, callback: () => void) => {
          callback();
          return vi.fn();
        },
        replace: mocks.replace,
        goBack: mocks.goBack,
      } as never}
    />,
  );
}

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const item = root.root.findAll(
    (node) => node.props.accessibilityLabel === label,
  )[0];
  if (!item) throw new Error(`Could not find "${label}"`);
  act(() => item.props.onPress?.());
}

function setField(root: TestRenderer.ReactTestRenderer, label: string, value: string): void {
  const input = root.root.findAll(
    (node) => node.props.accessibilityLabel === label,
  )[0];
  if (!input) throw new Error(`Could not find "${label}"`);
  act(() => input.props.onChangeText?.(value));
}

function textContent(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

beforeEach(() => {
  mocks.repository.entryOptions.mockReset();
  mocks.repository.addTransaction.mockReset();
  mocks.repository.upsertTransactionAttachment.mockReset();
  mocks.persistReceipt.mockReset();
  mocks.refresh.mockReset();
  mocks.replace.mockReset();
  mocks.goBack.mockReset();
  mocks.alert.mockReset();
  mocks.documentPicker.mockReset();
  mocks.documentPicker.mockResolvedValue({
    canceled: false,
    assets: [{
      uri: "file:///cache/receipt.pdf",
      name: "receipt.pdf",
      mimeType: "application/pdf",
      size: 1024,
    }],
  });
  mocks.repository.entryOptions.mockResolvedValue({
    accounts: [{ id: "cash", name: "Cash", active: true }],
    incomeCategories: [{ id: "salary", name: "Salary", active: true }],
    expenseCategories: [{ id: "food", name: "Food", active: true }],
    paymentModes: [{ id: "card-mode", name: "Card", active: true }],
  });
});

describe("FastEntry repeat handoff", () => {
  it("stages and lists a receipt while adding a transaction", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    expect(textContent(renderer)).toContain("Receipts");
    expect(textContent(renderer)).toContain("No receipts selected.");
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textContent(renderer)).toContain("receipt.pdf");
    expect(textContent(renderer)).toContain("Remove selected receipt");
  });

  it("persists staged receipts after the transaction is created", async () => {
    mocks.repository.addTransaction.mockResolvedValue({ id: "new-transaction" });
    mocks.persistReceipt.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      workspaceId: "workspace-1",
      transactionId: "new-transaction",
      fileName: "receipt.pdf",
      contentType: "application/pdf",
      byteLength: 1024,
      sha256: `sha256:${"a".repeat(64)}`,
      mediaKey: "media/00000000-0000-4000-8000-000000000001",
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
      schemaVersion: 9,
      source: "local",
      sync: {
        revision: 0,
        originClientId: "00000000-0000-4000-8000-000000000001",
        updatedByClientId: "00000000-0000-4000-8000-000000000001",
        changeId: "00000000-0000-4000-8000-000000000002",
        status: "local-only",
        dependsOnChangeIds: [],
      },
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });
    pressByLabel(renderer, "Save transaction offline");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.persistReceipt).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-1",
        transactionId: "new-transaction",
        fileName: "receipt.pdf",
        contentType: "application/pdf",
      }),
    );
    expect(mocks.repository.upsertTransactionAttachment).toHaveBeenCalledOnce();
    expect(mocks.replace).toHaveBeenCalledWith("TransactionDetail", {
      transactionId: "new-transaction",
    });
  });

  it("keeps the saved transaction and reports receipt persistence failure", async () => {
    mocks.repository.addTransaction.mockResolvedValue({ id: "new-transaction" });
    mocks.persistReceipt.mockRejectedValue(new Error("Storage is full"));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });
    pressByLabel(renderer, "Save transaction offline");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.upsertTransactionAttachment).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledWith("TransactionDetail", {
      transactionId: "new-transaction",
      receiptAttachmentError: expect.stringContaining("Transaction saved"),
    });
  });

  it("prefills the repeat draft and saves edited values through addTransaction", async () => {
    mocks.repository.addTransaction.mockResolvedValue({ id: "new-transaction" });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    expect(textContent(renderer)).toContain("Creating a new transaction");
    const amount = renderer.root.find(
      (node) => node.props.accessibilityLabel === "Amount (INR)",
    );
    expect(amount.props.value).toBe("100.00");
    setField(renderer, "Description or merchant", "Corner Market");
    setField(renderer, "Allocation 1 note (optional)", "Staples edited");
    pressByLabel(renderer, "Save transaction offline");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-1",
        type: "expense",
        amountMinor: 10000,
        merchant: "Corner Market",
        date: "2026-12-22",
        note: "Weekly shop",
        splits: [{ categoryId: "food", amountMinor: 10000, note: "Staples edited" }],
      }),
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.replace).toHaveBeenCalledWith("TransactionDetail", {
      transactionId: "new-transaction",
    });
  });

  it("keeps stale selections replaceable and explains archived choices", async () => {
    const stale = {
      ...repeatDraft,
      account: { id: "archived-account", status: "archived" as const },
      category: { id: "archived-category", status: "archived" as const },
      paymentMode: { id: "old-mode", status: "missing" as const },
    };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen(stale);
    });

    expect(textContent(renderer)).toContain("Replace the missing or archived");
    expect(textContent(renderer)).toContain("account");
    expect(textContent(renderer)).toContain("payment mode");
  });

  it("keeps the repeat draft on persistence failure", async () => {
    mocks.repository.addTransaction.mockRejectedValue(new Error("Could not save the new transaction."));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    pressByLabel(renderer, "Save transaction offline");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(textContent(renderer)).toContain("Could not save the new transaction.");
  });

  it("cancels a repeat without calling addTransaction", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    pressByLabel(renderer, "Cancel");
    expect(mocks.alert).toHaveBeenCalledWith(
      "Discard entry?",
      expect.any(String),
      expect.any(Array),
    );
    expect(mocks.repository.addTransaction).not.toHaveBeenCalled();
  });
});
