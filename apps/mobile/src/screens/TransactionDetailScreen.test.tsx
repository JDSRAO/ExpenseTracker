import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { TextInputProps } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TransactionDetailView } from "../data/types";
import { TransactionDetailScreen } from "./TransactionDetailScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  repository: {
    transaction: vi.fn(),
    entryOptions: vi.fn(),
    postRefund: vi.fn(),
    correctTransaction: vi.fn(),
    listTransactionAttachments: vi.fn(),
    upsertTransactionAttachment: vi.fn(),
    archiveTransactionAttachment: vi.fn(),
  },
  refresh: vi.fn(),
  detail: null as TransactionDetailView | null,
  navigate: vi.fn(),
  attachmentPersist: vi.fn(),
  attachmentRemove: vi.fn(),
  attachmentRead: vi.fn(),
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Image: "Image",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspace: { dateFormat: "DD/MM/YYYY", numberFormat: "indian" },
    workspaceId: "workspace-1",
    refreshToken: 0,
    refresh: mocks.refresh,
  }),
}));

vi.mock("../hooks/useRepositoryData", () => ({
  useRepositoryData: () => ({
    data: mocks.detail,
    loading: false,
    error: "",
    retry: vi.fn(),
  }),
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-4000-8000-000000000099",
}));
vi.mock("expo-file-system", () => ({
  File: class {
    public exists = true;
  },
}));
vi.mock("expo-sharing", () => ({
  shareAsync: vi.fn(),
}));
vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: vi.fn(),
  launchCameraAsync: vi.fn(),
  requestMediaLibraryPermissionsAsync: vi.fn(),
  launchImageLibraryAsync: vi.fn(),
}));
vi.mock("expo-document-picker", () => ({
  getDocumentAsync: vi.fn(),
}));

vi.mock("../data/receiptAttachmentStore", () => ({
  ExpoReceiptAttachmentStore: class {
    public persist = mocks.attachmentPersist;
    public remove = mocks.attachmentRemove;
    public read = mocks.attachmentRead;
  },
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({
      children,
      accessibilityRole,
    }: {
      children?: React.ReactNode;
      accessibilityRole?: string;
    }) =>
      ReactModule.createElement(
        Native.Text,
        { accessibilityRole },
        children,
      ),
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
    Card: ({
      children,
      accessibilityLabel,
    }: {
      children?: React.ReactNode;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        { accessibilityLabel },
        children,
      ),
    DropdownField: ({
      label,
      options,
      onSelect,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      onSelect: (id: string) => void;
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
              onPress: () => onSelect(option.id),
            },
            ReactModule.createElement(Native.Text, null, option.name),
          ),
        ),
      ),
    EmptyState: ({
      title,
      description,
    }: {
      title: string;
      description: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
      ),
    Field: ({
      label,
      ...props
    }: TextInputProps & { label: string }) =>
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
        spacing: { md: 12 },
        colors: { primary: "#176B45", danger: "#B42318" },
      },
    }),
  };
});

function detailFixture(): TransactionDetailView {
  return {
    id: "transaction-1",
    workspaceId: "workspace-1",
    date: "2026-12-19",
    merchant: "Market",
    note: "",
    category: "Food",
    categoryIds: ["category-food"],
    account: "Card",
    accountIds: ["card-1"],
    paymentMode: "Card",
    type: "expense",
    originalType: "expense",
    amountLabel: "₹100.00",
    amountMinor: 10000,
    currency: "INR",
    scale: 2,
    amountInput: "100.00",
    direction: "out",
    status: "posted",
    refundedToDateMinor: 0,
    refundedToDateLabel: "₹0.00",
    remainingRefundableMinor: 10000,
    remainingRefundableLabel: "₹100.00",
    refundAllocations: [
      {
        originalSplitId: "split-food",
        categoryId: "category-food",
        categoryName: "Food",
        originalAmountMinor: 10000,
        originalAmountLabel: "₹100.00",
        refundedToDateMinor: 0,
        refundedToDateLabel: "₹0.00",
        remainingMinor: 10000,
        remainingLabel: "₹100.00",
      },
    ],
    refundDestinations: [
      {
        id: "bank-1",
        name: "Bank — bank/cash deposit",
        currency: "INR",
        scale: 2,
        classification: "ASSET",
        accountType: "CURRENT",
        destinationType: "asset-deposit",
      },
      {
        id: "card-1",
        name: "Card — issuer credit",
        currency: "INR",
        scale: 2,
        classification: "LIABILITY",
        accountType: "CREDIT_CARD",
        destinationType: "card-credit",
      },
    ],
    canRefund: true,
    refundUnavailableReason: "",
    relatedRefunds: [],
    canCorrect: true,
    correctionUnavailableReason: "",
    correctionAmountInput: "100.00",
    correctionCategoryId: "category-food",
    correctionAccountId: "card-1",
    repeatAccountId: "card-1",
    repeatPaymentModeId: "card-mode",
    repeatSplits: [
      { categoryId: "category-food", amountMinor: 10000, note: "Staples" },
    ],
    correctionCategories: [{ id: "category-food", name: "Food" }],
    correctionAccounts: [{ id: "card-1", name: "Card — card liability" }],
    journalHistory: [],
  };
}

function renderScreen(): TestRenderer.ReactTestRenderer {
  return TestRenderer.create(
    <TransactionDetailScreen
      route={{ params: { transactionId: "transaction-1" } } as never}
      navigation={{ goBack: vi.fn(), navigate: mocks.navigate } as never}
    />,
  );
}

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const item = root.root.findAll(
    (node) => node.props.accessibilityLabel === label,
  )[0];
  if (!item) throw new Error(`Could not find accessible control "${label}".`);
  act(() => item.props.onPress?.());
}

function setField(
  root: TestRenderer.ReactTestRenderer,
  label: string,
  value: string,
): void {
  const input = root.root.findAll(
    (node) => node.props.accessibilityLabel === label,
  )[0];
  if (!input) throw new Error(`Could not find accessible field "${label}".`);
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
  mocks.alert.mockReset();
  mocks.detail = detailFixture();
  mocks.repository.transaction.mockReset();
  mocks.repository.entryOptions.mockReset();
  mocks.repository.postRefund.mockReset();
  mocks.repository.correctTransaction.mockReset();
  mocks.repository.listTransactionAttachments.mockReset();
  mocks.repository.upsertTransactionAttachment.mockReset();
  mocks.repository.archiveTransactionAttachment.mockReset();
  mocks.refresh.mockReset();
  mocks.repository.postRefund.mockResolvedValue(undefined);
  mocks.repository.correctTransaction.mockResolvedValue(undefined);
  mocks.repository.entryOptions.mockResolvedValue({
    accounts: [{ id: "card-1", name: "Card", active: true }],
    incomeCategories: [{ id: "salary", name: "Salary", active: true }],
    expenseCategories: [{ id: "category-food", name: "Food", active: true }],
    paymentModes: [{ id: "card-mode", name: "Card", active: true }],
    categoryReferences: [
      { id: "salary", path: "Salary", status: "available" },
      { id: "category-food", path: "Food", status: "available" },
    ],
  });
  mocks.navigate.mockReset();
  mocks.attachmentPersist.mockReset();
  mocks.attachmentRemove.mockReset();
  mocks.attachmentRead.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("TransactionDetailScreen receipts", () => {
  it("shows attachments and confirms removal without changing transaction history", async () => {
    mocks.detail = {
      ...detailFixture(),
      attachments: [{
        id: "00000000-0000-4000-8000-000000000099",
        workspaceId: "workspace-1",
        transactionId: "transaction-1",
        fileName: "receipt.pdf",
        contentType: "application/pdf",
        byteLength: 100,
        sha256: `sha256:${"a".repeat(64)}`,
        mediaKey: "media/00000000-0000-4000-8000-000000000099",
        createdAt: "2026-12-19T00:00:00.000Z",
        updatedAt: "2026-12-19T00:00:00.000Z",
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
    };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    expect(textContent(renderer)).toContain("receipt.pdf");
    expect(textContent(renderer)).toContain("25 MiB");

    pressByLabel(renderer, "Remove receipt receipt.pdf");
    expect(mocks.alert).toHaveBeenCalledWith(
      "Remove receipt?",
      expect.any(String),
      expect.any(Array),
      expect.objectContaining({ cancelable: true }),
    );
  });
});

describe("TransactionDetailScreen repeat action", () => {
  it("shows repeat for income and expense and hands an editable validated draft to Fast Entry", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    const root = renderer;

    expect(root.root.findAll(
      (node) => node.props.accessibilityLabel === "Create a new transaction from Market",
    ).length).toBeGreaterThan(0);
    pressByLabel(root, "Create a new transaction from Market");
    await act(async () => {
      await Promise.resolve();
    });

    expect(mocks.repository.entryOptions).toHaveBeenCalledWith("workspace-1");
    expect(mocks.navigate).toHaveBeenCalledWith(
      "FastEntry",
      expect.objectContaining({
        repeatDraft: expect.objectContaining({
          type: "expense",
          date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          merchant: "Market",
          amountMinor: 10000,
          splitEnabled: true,
          note: "",
        }),
      }),
    );
  });

  it("does not expose repeat for an ineligible stale transaction type", async () => {
    mocks.detail = { ...detailFixture(), originalType: "transfer", type: "transfer" };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    expect(renderer.root.findAll(
      (node) => node.props.accessibilityLabel === "Create a new transaction from Market",
    ).length).toBe(0);
    expect(textContent(renderer)).toContain("Only income and expense transactions");
  });
});

describe("TransactionDetailScreen refunds", () => {
  it.each([
    ["partial refund", "25.00"],
    ["full remaining refund", "100.00"],
  ])("posts an accessible %s to the explicitly selected destination", async (_label, amount) => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    const root = renderer;

    expect(root.root.findAll(
      (node) => node.props.accessibilityLabel === "Start a refund for Market",
    ).length).toBeGreaterThan(0);
    pressByLabel(root, "Start a refund for Market");
    setField(root, "Refund amount in INR", amount);
    pressByLabel(root, "Choose Where did the refund actually land?: Bank — bank/cash deposit");
    pressByLabel(root, "Review refund");

    expect(textContent(root)).toContain("Confirm refund");
    expect(textContent(root)).toContain("expense reduction, not income");
    pressByLabel(root, "Confirm and post refund");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.postRefund).toHaveBeenCalledWith({
      originalTransactionId: "transaction-1",
      originalSplitId: "split-food",
      destinationAccountId: "bank-1",
      amount,
      financialDate: expect.any(String),
      refundPolicy: "ORIGINAL_DATE",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(textContent(root)).toContain("not recorded as income");
  });

  it("keeps an over-limit refund draft available so the user can recover", async () => {
    mocks.repository.postRefund
      .mockRejectedValueOnce(
        new Error(
          "Refund exceeds the remaining amount for Food (₹100.00). Reduce the amount or choose another eligible split.",
        ),
      )
      .mockResolvedValueOnce(undefined);
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    const root = renderer;
    pressByLabel(root, "Start a refund for Market");
    setField(root, "Refund amount in INR", "125.00");
    pressByLabel(root, "Choose Where did the refund actually land?: Bank — bank/cash deposit");
    pressByLabel(root, "Review refund");
    pressByLabel(root, "Confirm and post refund");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textContent(root)).toContain("Refund exceeds the remaining amount");
    const input = root.root.find(
      (node) => node.props.accessibilityLabel === "Refund amount in INR",
    );
    expect(input.props.value).toBe("125.00");

    setField(root, "Refund amount in INR", "100.00");
    pressByLabel(root, "Review refund");
    pressByLabel(root, "Confirm and post refund");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.postRefund).toHaveBeenCalledTimes(2);
    expect(mocks.repository.postRefund.mock.calls[1]?.[0]).toMatchObject({
      amount: "100.00",
      originalSplitId: "split-food",
      destinationAccountId: "bank-1",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("requires explicit issuer-credit selection for a card refund destination", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    const root = renderer;
    pressByLabel(root, "Start a refund for Market");
    setField(root, "Refund amount in INR", "10.00");
    const reviewButton = root.root.findAll(
      (node) => node.props.accessibilityLabel === "Review refund",
    )[0];
    expect(reviewButton?.props.disabled).toBe(true);

    pressByLabel(root, "Choose Where did the refund actually land?: Card — issuer credit");
    pressByLabel(root, "Review refund");
    pressByLabel(root, "Confirm and post refund");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.postRefund).toHaveBeenCalledWith(
      expect.objectContaining({ destinationAccountId: "card-1" }),
    );
  });

  it("confirms correction as an append-only reversal and replacement", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    const root = renderer;
    pressByLabel(root, "Correct Market with a reversal and replacement");
    setField(root, "Replacement amount in INR", "120.00");
    setField(root, "Replacement description", "Market adjustment");
    pressByLabel(root, "Review correction");

    expect(textContent(root)).toContain("Prior journal entries remain unchanged");
    pressByLabel(root, "Confirm and post correction");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.correctTransaction).toHaveBeenCalledWith({
      transactionId: "transaction-1",
      amount: "120.00",
      categoryId: "category-food",
      accountId: "card-1",
      description: "Market adjustment",
      financialDate: "2026-12-19",
    });
    expect(textContent(root)).toContain("original entry remains in history");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
