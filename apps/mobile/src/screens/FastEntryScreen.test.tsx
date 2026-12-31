import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { TextInputProps } from "react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RepeatDraft } from "../data/types";
import { FastEntryScreen } from "./FastEntryScreen";
import {
  canEnterFastEntryReview,
  canTransitionFastEntryStage,
  getFastEntryTypeSwitchState,
  validateEntryCapture,
  validateFastEntryDetails,
} from "./entryFormValidation";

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
  keyboardDismiss: vi.fn(),
  keyboardListeners: new Map<string, () => void>(),
  setAccessibilityFocus: vi.fn(),
  announceForAccessibility: vi.fn(),
  // Accessibility labels of TextInputs that received focus() through their ref.
  focusedInputs: [] as string[],
  reduceMotion: false,
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  AccessibilityInfo: {
    setAccessibilityFocus: mocks.setAccessibilityFocus,
    announceForAccessibility: mocks.announceForAccessibility,
  },
  Keyboard: {
    addListener: (event: string, listener: () => void) => {
      mocks.keyboardListeners.set(event, listener);
      return { remove: vi.fn() };
    },
    dismiss: mocks.keyboardDismiss,
  },
  Modal: "Modal",
  Platform: { OS: "ios" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  findNodeHandle: (node: unknown) => node,
  Animated: {
    View: "AnimatedView",
    Value: class {
      constructor(public value: number) {}
      setValue(value: number): void {
        this.value = value;
      }
      interpolate(): number {
        return this.value;
      }
    },
    timing: (value: { setValue: (next: number) => void }, config: { toValue: number }) => ({
      start: (callback?: (result: { finished: boolean }) => void) => {
        value.setValue(config.toValue);
        callback?.({ finished: true });
      },
    }),
    parallel: () => ({ start: (callback?: (result: { finished: boolean }) => void) => callback?.({ finished: true }) }),
  },
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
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

vi.mock("@expense/database", () => ({
  classifyRecoveryError: (cause: unknown) => {
    const name = cause instanceof Error ? cause.name : "";
    if (name === "UnsupportedSchemaError") {
      return {
        category: "unsupported_schema",
        retryability: "non_retryable",
        nextAction: "restore_supported_backup",
        title: "Unsupported local database",
        description: "This database was created with a newer format. Restore a compatible backup or update the app.",
      };
    }
    if (name === "MigrationError" || name === "CoreSchemaValidationError") {
      return {
        category: "migration",
        retryability: "retryable",
        nextAction: "retry",
        title: "Local database update failed",
        description: "The local database update could not be completed. Try again.",
      };
    }
    if (name === "StorageError") {
      return {
        category: "storage",
        retryability: "retryable",
        nextAction: "retry",
        title: "Local storage unavailable",
        description: "The local database could not be accessed. Try again.",
      };
    }
    return {
      category: "storage",
      retryability: "retryable",
      nextAction: "retry",
      title: "Local data unavailable",
      description: "The local data could not be loaded. Try again.",
    };
  },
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
    workspace: { id: "workspace-1", name: "Personal", currency: "INR", numberFormat: "indian" },
  }),
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    MOTION_DURATIONS: {
      immediate: 100,
      press: 110,
      state: 200,
      sheet: 300,
      reveal: 240,
      exit: 160,
    },
    MOTION_EASING: { decelerate: {} },
    getMotionDuration: (name: string, reduce: boolean) =>
      reduce ? 0 : ({ state: 200, reveal: 240, exit: 160 } as Record<string, number>)[name] ?? 200,
    useReduceMotion: () => mocks.reduceMotion,
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    Button: ({
      label,
      onPress,
      disabled,
      busy,
      accessibilityLabel,
      accessibilityRole,
      accessibilityState,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      busy?: boolean;
      accessibilityLabel?: string;
      accessibilityRole?: string;
      accessibilityState?: { selected?: boolean; disabled?: boolean; busy?: boolean };
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityRole: accessibilityRole ?? "button",
          accessibilityState,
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
      options: readonly {
        id: string;
        name: string;
        path?: string;
        group?: string;
      }[];
      selectedId?: string;
      onSelect: (id: string) => void;
      disabled?: boolean;
    }) => {
      const [open, setOpen] = ReactModule.useState(false);
      const selectedName =
        options.find((option) => option.id === selectedId)?.name ?? "";
      if (label === "Transaction type") {
        return ReactModule.createElement(
          Native.View,
          null,
          ReactModule.createElement(
            Native.Pressable,
            {
              accessibilityLabel: `Transaction type: ${selectedName || "Expense"}`,
              disabled,
              onPress: () => setOpen((current: boolean) => !current),
            },
            ReactModule.createElement(Native.Text, null, `Transaction type: ${selectedName || "Expense"}`),
          ),
          ...(open
            ? options.map((option) =>
                ReactModule.createElement(
                  Native.Pressable,
                  {
                    key: option.id,
                    accessibilityLabel: `Select ${option.name}`,
                    disabled,
                    onPress: () => {
                      onSelect(option.id);
                      setOpen(false);
                    },
                  },
                  ReactModule.createElement(Native.Text, null, option.name),
                ),
              )
            : []),
        );
      }
      return ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ...options.flatMap((option, index) => {
          const showGroup =
            option.group !== undefined &&
            option.group !== options[index - 1]?.group;
          const row = ReactModule.createElement(
            Native.Pressable,
            {
              key: option.id,
              accessibilityLabel: `Choose ${label}: ${option.path ?? option.name}`,
              disabled,
              onPress: () => onSelect(option.id),
            },
            ReactModule.createElement(
              Native.Text,
              null,
              `${option.id === selectedId ? "Selected " : ""}${option.name}`,
            ),
          );
          return showGroup
            ? [
                ReactModule.createElement(
                  Native.Text,
                  { key: `group-${option.id}`, accessibilityRole: "header" },
                  option.group,
                ),
                row,
              ]
            : [row];
        }),
      );
    },
    Field: ({ label, ...props }: TextInputProps & { label: string }) =>
      ReactModule.createElement(Native.TextInput, {
        ...props,
        accessibilityLabel: label,
      }),
    Row: ({
      children,
      style,
    }: {
      children?: React.ReactNode;
      style?: Record<string, unknown>;
    }) =>
      ReactModule.createElement(Native.View, { style }, children),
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

function renderReminderEntry(): TestRenderer.ReactTestRenderer {
  return TestRenderer.create(
    <FastEntryScreen
      route={{ params: { initialType: "expense" } } as never}
      navigation={{
        addListener: (_event: string, callback: () => void) => {
          callback();
          return vi.fn();
        },
        replace: mocks.replace,
        goBack: mocks.goBack,
      } as never}
    />,
    {
      createNodeMock: (element) => ({
        measureLayout: (_relative: unknown, onSuccess: (...args: number[]) => void) => onSuccess(0, 120, 0, 0),
        scrollTo: vi.fn(),
        focus: () => {
          if (element.type === "TextInput") {
            const props = element.props as { accessibilityLabel?: unknown };
            mocks.focusedInputs.push(String(props.accessibilityLabel));
          }
        },
      }),
    },
  );
}

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const item = root.root.findAll(
    (node) => node.props.accessibilityLabel === label,
  )[0];
  if (!item) throw new Error(`Could not find "${label}"`);
  act(() => item.props.onPress?.());
}

function selectTransactionType(
  root: TestRenderer.ReactTestRenderer,
  typeName: "Expense" | "Income" | "Transfer" | "Card purchase" | "Card repayment",
): void {
  const field = root.root.findAll(
    (node) =>
      typeof node.props.accessibilityLabel === "string" &&
      node.props.accessibilityLabel.startsWith("Transaction type: "),
  )[0];
  if (!field) throw new Error("Could not find transaction type dropdown");
  act(() => field.props.onPress?.());
  pressByLabel(root, `Select ${typeName}`);
}

function clearDropdownSelection(root: TestRenderer.ReactTestRenderer, label: string): void {
  const dropdown = root.root.findAll((node) => node.props.label === label)[0];
  if (!dropdown) throw new Error(`Could not find dropdown "${label}"`);
  act(() => dropdown.props.onSelect?.(""));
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

async function waitForSuccessNavigation(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 220));
  });
}

beforeEach(() => {
  mocks.reduceMotion = false;
  mocks.repository.entryOptions.mockReset();
  mocks.repository.addTransaction.mockReset();
  mocks.repository.upsertTransactionAttachment.mockReset();
  mocks.persistReceipt.mockReset();
  mocks.refresh.mockReset();
  mocks.replace.mockReset();
  mocks.goBack.mockReset();
  mocks.alert.mockReset();
  mocks.keyboardDismiss.mockClear();
  mocks.keyboardListeners.clear();
  mocks.setAccessibilityFocus.mockClear();
  mocks.announceForAccessibility.mockClear();
  mocks.focusedInputs.length = 0;
  mocks.documentPicker.mockReset();
  mocks.keyboardDismiss.mockReset();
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

describe("FastEntry transaction type dropdown", () => {
  it("defaults to Expense and keeps the amount while selecting other types", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    setField(renderer, "Amount (INR)", "42.50");
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Transaction type: Expense",
      ).length,
    ).toBe(1);
    selectTransactionType(renderer, "Income");
    const amountInput = renderer.root.findAll(
      (node) => node.props.accessibilityLabel === "Amount (INR)",
    )[0];
    expect(amountInput!.props.value).toBe("42.50");
  });

  it("lists card purchase and card repayment and supports cancel", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    pressByLabel(renderer, "Transaction type: Expense");
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Select Card purchase",
      ).length,
    ).toBe(1);
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Select Card repayment",
      ).length,
    ).toBe(1);
    pressByLabel(renderer, "Cancel");
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Transaction type: Expense",
      ).length,
    ).toBe(1);
  });

  it("changes to all supported transaction types", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    selectTransactionType(renderer, "Income");
    expect(textContent(renderer)).toContain("Transaction type: Income");
    selectTransactionType(renderer, "Transfer");
    expect(textContent(renderer)).toContain("Transaction type: Transfer");
    selectTransactionType(renderer, "Card purchase");
    expect(textContent(renderer)).toContain("Transaction type: Card purchase");
    selectTransactionType(renderer, "Card repayment");
    expect(textContent(renderer)).toContain("Transaction type: Card repayment");
  });
});

describe("FastEntry type-switch state", () => {
  const baseSwitchValues = {
    categoryId: "food",
    splitEnabled: false,
    allocations: [] as const,
    accountId: "cash",
    cardAccountId: "",
    paymentModeId: "card-mode",
    transferSourceAccountId: "",
    transferDestinationAccountId: "",
    transferRate: "",
    destinationAmount: "",
    feeAmount: "",
    feeExpenseCategoryId: "",
  };

  it("preserves only category and split values compatible with income", () => {
    const compatible = getFastEntryTypeSwitchState(
      "expense",
      "income",
      {
        ...baseSwitchValues,
        categoryId: "shared",
        splitEnabled: true,
        allocations: [{
          key: "one",
          categoryId: "shared",
          amount: "12.34",
        }],
      },
      {
        incomeCategoryIds: ["shared", "salary"],
        expenseCategoryIds: ["shared", "food"],
      },
    );
    expect(compatible.categoryId).toBe("shared");
    expect(compatible.splitEnabled).toBe(true);
    expect(compatible.allocations).toHaveLength(1);

    const incompatible = getFastEntryTypeSwitchState(
      "expense",
      "income",
      {
        ...baseSwitchValues,
        splitEnabled: true,
        allocations: [{
          key: "one",
          categoryId: "food",
          amount: "12.34",
        }],
      },
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food"],
      },
    );
    expect(incompatible.categoryId).toBe("");
    expect(incompatible.splitEnabled).toBe(false);
    expect(incompatible.allocations).toEqual([]);
  });

  it("resets category, split, card, funding, and payment state for transfer", () => {
    const switched = getFastEntryTypeSwitchState(
      "expense",
      "transfer",
      {
        ...baseSwitchValues,
        splitEnabled: true,
        allocations: [{
          key: "one",
          categoryId: "food",
          amount: "12.34",
        }],
        cardAccountId: "card",
        transferRate: "1",
        destinationAmount: "12.34",
        feeAmount: "1.00",
        feeExpenseCategoryId: "fees",
      },
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food", "fees"],
      },
    );

    expect(switched.categoryId).toBe("");
    expect(switched.splitEnabled).toBe(false);
    expect(switched.allocations).toEqual([]);
    expect(switched.cardAccountId).toBe("");
    expect(switched.accountId).toBe("");
    expect(switched.paymentModeId).toBe("");
  });

  it("keeps card and transfer state isolated", () => {
    const cardToTransfer = getFastEntryTypeSwitchState(
      "card-purchase",
      "transfer",
      {
        ...baseSwitchValues,
        categoryId: "food",
        cardAccountId: "card",
        transferRate: "1",
        destinationAmount: "12.34",
        feeAmount: "1.00",
        feeExpenseCategoryId: "fees",
      },
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food", "fees"],
      },
    );
    expect(cardToTransfer.cardAccountId).toBe("");
    expect(cardToTransfer.categoryId).toBe("");
    expect(cardToTransfer.transferRate).toBe("");
    expect(cardToTransfer.destinationAmount).toBe("");
    expect(cardToTransfer.feeAmount).toBe("");
    expect(cardToTransfer.feeExpenseCategoryId).toBe("");

    const transferToCard = getFastEntryTypeSwitchState(
      "transfer",
      "card-repayment",
      {
        ...baseSwitchValues,
        transferSourceAccountId: "cash",
        transferDestinationAccountId: "bank",
        transferRate: "1",
        destinationAmount: "12.34",
        feeAmount: "1.00",
        feeExpenseCategoryId: "fees",
      },
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food"],
      },
    );
    expect(transferToCard.transferSourceAccountId).toBe("");
    expect(transferToCard.transferDestinationAccountId).toBe("");
    expect(transferToCard.transferRate).toBe("");
    expect(transferToCard.destinationAmount).toBe("");
    expect(transferToCard.feeAmount).toBe("");
  });

  it("preserves compatible common values and card repayment funding", () => {
    const expenseToIncome = getFastEntryTypeSwitchState(
      "expense",
      "income",
      baseSwitchValues,
      {
        incomeCategoryIds: ["food", "salary"],
        expenseCategoryIds: ["food"],
      },
    );
    expect(expenseToIncome.accountId).toBe("cash");
    expect(expenseToIncome.paymentModeId).toBe("card-mode");

    const expenseToRepayment = getFastEntryTypeSwitchState(
      "expense",
      "card-repayment",
      baseSwitchValues,
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food"],
      },
    );
    expect(expenseToRepayment.accountId).toBe("cash");

    const repaymentToExpense = getFastEntryTypeSwitchState(
      "card-repayment",
      "expense",
      baseSwitchValues,
      {
        incomeCategoryIds: ["salary"],
        expenseCategoryIds: ["food"],
      },
    );
    expect(repaymentToExpense.accountId).toBe("cash");
  });
});

describe("FastEntry staged state", () => {
  it("keeps the amount as a stable anchor across details and review", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.value,
    ).toBe("12.34");

    pressByLabel(renderer, "Continue to review");

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.value,
    ).toBe("12.34");
    expect(textContent(renderer)).toContain("Review transaction");
    expect(textContent(renderer)).toContain("review");
  });

  it("uses a reduced-motion success fallback without spatial movement", async () => {
    mocks.reduceMotion = true;
    mocks.repository.addTransaction.mockResolvedValue({ id: "reduced-success" });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textContent(renderer)).toContain("Transaction saved");
    expect(textContent(renderer)).toContain("₹12.34");
    expect(textContent(renderer)).toContain("Cash");
    expect(mocks.announceForAccessibility).toHaveBeenCalledWith("Transaction saved");
  });

  it("does not show success when posting fails", async () => {
    mocks.reduceMotion = false;
    mocks.repository.addTransaction.mockRejectedValue(new Error("database unavailable"));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textContent(renderer)).not.toContain("Transaction saved");
  });

  it("opens an empty expense entry from a reminder and never saves on mount", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.value,
    ).toBe("");
    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Description or merchant",
      ).props.value,
    ).toBe("");
    expect(mocks.repository.addTransaction).not.toHaveBeenCalled();
  });

  it("keeps repeat-draft unavailable selections visible after a type switch", async () => {
    const unavailableRepeatDraft: RepeatDraft = {
      ...repeatDraft,
      category: { id: "food", status: "archived" },
      paymentMode: { id: "card-mode", status: "missing" },
      allocations: [
        {
          categoryId: "food",
          amountMinor: 10000,
          categoryStatus: "archived",
        },
      ],
    };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen(unavailableRepeatDraft);
    });

    selectTransactionType(renderer, "Income");

    expect(textContent(renderer)).toContain("A previous selection is unavailable");
    expect(textContent(renderer)).toContain("category");
    expect(textContent(renderer)).toContain("payment mode");
    expect(textContent(renderer)).toContain("split category");
  });

  it("shows calm entry-choice recovery and keeps save unavailable until choices retry", async () => {
    mocks.repository.entryOptions
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce({
        accounts: [{ id: "cash", name: "Cash", active: true }],
        incomeCategories: [{ id: "salary", name: "Salary", active: true }],
        expenseCategories: [{ id: "food", name: "Food", active: true }],
        paymentModes: [{ id: "card-mode", name: "Card", active: true }],
      });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    expect(textContent(renderer)).toContain("Local data unavailable");
    expect(textContent(renderer)).toContain("unsaved entered values are kept");
    expect(textContent(renderer)).not.toContain("SELECT");
    expect(textContent(renderer)).not.toContain("FROM ");
    const continueButton = renderer.root.find(
      (node) => node.props.accessibilityLabel === "Continue to review",
    );
    expect(continueButton.props.disabled).toBe(true);

    setField(renderer, "Amount (INR)", "12.34");
    pressByLabel(renderer, "Try again");
    await act(async () => {
      await Promise.resolve();
    });

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.value,
    ).toBe("12.34");
    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Continue to review",
      ).props.disabled,
    ).toBe(false);
  });

  it("starts with one form: type, amount, required fields, and hidden More details", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    expect(textContent(renderer)).toContain("Expense");
    expect(textContent(renderer)).toContain("More details");
    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.value,
    ).toBe("12.34");
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Description or merchant",
      ).length,
    ).toBe(1);
    expect(textContent(renderer)).not.toContain("Receipts");
  });

  it("blocks review for a missing or invalid amount", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 0,
      });
    });

    setField(renderer, "Amount (INR)", "");
    pressByLabel(renderer, "Continue to review");

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.error,
    ).toBeDefined();
    setField(renderer, "Amount (INR)", "12.345");
    pressByLabel(renderer, "Continue to review");

    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Amount (INR)",
      ).props.error,
    ).toContain("no more than 2 decimal places");
  });

  it("does not dismiss the keyboard again when the amount is focused after a failed Proceed", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    clearDropdownSelection(renderer, "Account");
    pressByLabel(renderer, "Continue to review");
    expect(mocks.keyboardDismiss).toHaveBeenCalledTimes(1);

    // Submit closed the keyboard, then the user taps the amount field and it shows again.
    act(() => mocks.keyboardListeners.get("keyboardDidHide")?.());
    mocks.keyboardDismiss.mockClear();
    act(() => mocks.keyboardListeners.get("keyboardDidShow")?.());

    expect(mocks.keyboardDismiss).not.toHaveBeenCalled();
  });

  it("clears only the edited field's error when a valid amount is typed", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    clearDropdownSelection(renderer, "Account");
    pressByLabel(renderer, "Continue to review");
    const amountError = (): unknown =>
      renderer.root.find((node) => node.props.accessibilityLabel === "Amount (INR)").props.error;
    const accountError = (): boolean =>
      textContent(renderer).includes("Choose an available account.");

    expect(amountError()).toBeDefined();
    expect(accountError()).toBe(true);

    setField(renderer, "Amount (INR)", "12.34");

    expect(amountError()).toBeUndefined();
    expect(accountError()).toBe(true);
  });

  it("focuses the amount TextInput and announces the first invalid field after a failed Proceed", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    clearDropdownSelection(renderer, "Account");
    pressByLabel(renderer, "Continue to review");
    const amountMessage = renderer.root.find(
      (node) => node.props.accessibilityLabel === "Amount (INR)",
    ).props.error;

    expect(amountMessage).toBeDefined();
    expect(mocks.focusedInputs).toEqual(["Amount (INR)"]);
    expect(mocks.setAccessibilityFocus).not.toHaveBeenCalled();
    expect(mocks.announceForAccessibility).toHaveBeenCalledWith(amountMessage);
  });

  it("falls back to accessibility focus when the first invalid field is not a text input", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    setField(renderer, "Amount (INR)", "12.34");
    clearDropdownSelection(renderer, "Account");
    pressByLabel(renderer, "Continue to review");

    expect(mocks.focusedInputs).toEqual([]);
    expect(mocks.setAccessibilityFocus).toHaveBeenCalledTimes(1);
    expect(mocks.announceForAccessibility).toHaveBeenCalledTimes(1);
  });

  it("preserves keyboard-safe scrolling and dismisses the keyboard before validation navigation", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    const scrollViews = renderer.root.findAll(
      (node) => String(node.type) === "ScrollView",
    );
    expect(scrollViews).toHaveLength(1);
    expect(scrollViews[0]!.props.keyboardShouldPersistTaps).toBe("handled");
    expect(scrollViews[0]!.props.keyboardDismissMode).toBe("interactive");

    setField(renderer, "Amount (INR)", "");
    pressByLabel(renderer, "Continue to review");
    expect(mocks.keyboardDismiss).toHaveBeenCalled();
  });

  it("keeps the description or merchant field visible outside More details", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    setField(renderer, "Amount (INR)", "12.34");
    expect(
      renderer.root.findAll(
        (node) => node.props.accessibilityLabel === "Description or merchant",
      ).length,
    ).toBe(1);
  });

  it("shows type-relevant required fields and keeps secondary context grouped", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    selectTransactionType(renderer, "Transfer");
    expect(textContent(renderer)).toContain("Transfer");
    expect(renderer.root.findAll((node) => node.props.label === "Source account").length).toBe(1);
    expect(textContent(renderer)).not.toContain("Payment mode");
  });

  it("shows card repayment funding fields instead of expense category controls", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
      });
    });

    selectTransactionType(renderer, "Card repayment");

    expect(textContent(renderer)).toContain("Card details");
    expect(textContent(renderer)).toContain("Payment account");
    expect(textContent(renderer)).not.toContain("Expense category");
  });

  it("shows income details and card-purchase fields for their variants", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [
        { id: "cash", name: "Cash", active: true, classification: "ASSET", accountType: "CASH" },
        { id: "card", name: "Travel card", active: true, classification: "LIABILITY", accountType: "CREDIT_CARD" },
      ],
      incomeCategories: [{ id: "salary", name: "Salary", active: true }],
      expenseCategories: [{ id: "travel", name: "Travel", active: true }],
      paymentModes: [{ id: "card-mode", name: "Card", active: true }],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    selectTransactionType(renderer, "Income");
    expect(textContent(renderer)).toContain("Income");

    selectTransactionType(renderer, "Card purchase");
    expect(textContent(renderer)).toContain("Card purchase");
    expect(textContent(renderer)).toContain("Credit card liability");
    expect(textContent(renderer)).toContain("Expense category");
  });

  it("auto-expands More details for hidden split validation", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "More details");
    pressByLabel(renderer, "Split across categories");
    pressByLabel(renderer, "Continue to review");
    expect(textContent(renderer)).toContain("Hide more details");
    expect(textContent(renderer)).toContain(
      "At least one allocation is required",
    );
    expect(textContent(renderer)).toContain("Continue to review");
  });

  it("validates only the details relevant to the chosen type", () => {
    const common = {
      amount: "12.34",
      currency: "INR",
      scale: 2,
      merchant: "Market",
      date: "2026-12-22",
      categoryId: "food",
      accountId: "cash",
      paymentModeId: "card-mode",
      categories: [{ id: "food", name: "Food", active: true }],
      accounts: [{ id: "cash", name: "Cash", active: true }],
      paymentModes: [{ id: "card-mode", name: "Card", active: true }],
      splitEnabled: false,
      allocations: [],
      cardAccountId: "",
      transferSourceAccountId: "",
      transferDestinationAccountId: "",
      transferRate: "1",
      destinationAmount: "",
      feeAmount: "",
      feeExpenseCategoryId: "",
      expenseCategories: [{ id: "food", name: "Food", active: true }],
    };

    expect(
      validateFastEntryDetails({ ...common, type: "expense" }).errors,
    ).toEqual({});
    expect(
      validateFastEntryDetails({
        ...common,
        type: "card-purchase",
        cardAccountId: "",
      }).errors.cardAccount,
    ).toBeDefined();
  });

  it("validates capture with exact money parsing before details", () => {
    expect(
      validateEntryCapture({
        amount: "12.34",
        currency: "INR",
        scale: 2,
      }),
    ).toEqual({
      errors: {},
      amountMinor: 1234,
    });
    expect(
      validateEntryCapture({
        amount: "12.345",
        currency: "INR",
        scale: 2,
      }).errors.amount,
    ).toBeDefined();
  });

  it("blocks review until details validation passes", () => {
    expect(
      canTransitionFastEntryStage("details", "review", {
        captureValid: true,
        detailsValid: false,
      }),
    ).toBe(false);
    expect(
      canTransitionFastEntryStage("details", "review", {
        captureValid: true,
        detailsValid: true,
      }),
    ).toBe(true);
  });

  it("uses validation errors to keep review unreachable", () => {
    expect(
      canEnterFastEntryReview({
        merchant: "Description is required.",
      }),
    ).toBe(false);
    expect(canEnterFastEntryReview({})).toBe(true);
  });

  it("reviews the draft, preserves edits, and returns to details", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "More details");
    setField(renderer, "Description or merchant", "Corner Market");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Review transaction");
    expect(textContent(renderer)).toContain("₹12.34");
    expect(textContent(renderer)).toContain("Corner Market");
    expect(textContent(renderer)).toContain("balanced ledger entries together");
    expect(textContent(renderer)).toContain("Currency");
    expect(textContent(renderer)).toContain("INR");
    expect(textContent(renderer)).toContain("Posting consequence");
    expect(textContent(renderer)).toContain("leaves");
    expect(textContent(renderer)).toContain("No receipts attached");

    pressByLabel(renderer, "Edit details");
    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Description or merchant",
      ).props.value,
    ).toBe("Corner Market");
  });

  it("summarizes income and card posting consequences in review", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [
        { id: "cash", name: "Cash", active: true, classification: "ASSET", accountType: "CASH" },
        { id: "card", name: "Travel card", active: true, classification: "LIABILITY", accountType: "CREDIT_CARD", outstandingMinor: 25000 },
      ],
      incomeCategories: [{ id: "salary", name: "Salary", active: true }],
      expenseCategories: [{ id: "travel", name: "Travel", active: true }],
      paymentModes: [{ id: "card-mode", name: "Card", active: true }],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    setField(renderer, "Amount (INR)", "50.00");
    selectTransactionType(renderer, "Income");
    pressByLabel(renderer, "Choose Category: Salary");
    pressByLabel(renderer, "Choose Account: Cash");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Review transaction");
    expect(textContent(renderer)).toContain("₹50.00");
    expect(textContent(renderer)).toContain("enters");
    expect(textContent(renderer)).toContain("increases income");
    expect(textContent(renderer)).toContain("Salary");

    pressByLabel(renderer, "Edit details");
    selectTransactionType(renderer, "Card purchase");
    pressByLabel(renderer, "Choose Credit card liability: Travel card");
    pressByLabel(renderer, "Choose Expense category: Travel");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Card purchase");
    expect(textContent(renderer)).toContain("charged to Travel card");
    expect(textContent(renderer)).toContain("Travel records the expense");
  });

  it("summarizes card repayment and edit draft preservation", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [
        { id: "cash", name: "Cash", active: true, classification: "ASSET", accountType: "CASH" },
        { id: "card", name: "Travel card", active: true, classification: "LIABILITY", accountType: "CREDIT_CARD", outstandingMinor: 25000 },
      ],
      incomeCategories: [],
      expenseCategories: [],
      paymentModes: [],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    selectTransactionType(renderer, "Card repayment");
    pressByLabel(renderer, "Choose Credit card liability: Travel card");
    pressByLabel(renderer, "Choose Payment account: Cash");
    pressByLabel(renderer, "More details");
    setField(renderer, "Description or merchant", "Monthly card payment");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Card repayment");
    expect(textContent(renderer)).toContain("Monthly card payment");
    expect(textContent(renderer)).toContain("leaves Cash");
    expect(textContent(renderer)).toContain("reduces the Travel card liability");

    pressByLabel(renderer, "Edit details");
    expect(
      renderer.root.find(
        (node) => node.props.accessibilityLabel === "Description or merchant",
      ).props.value,
    ).toBe("Monthly card payment");
  });

  it("keeps exact split allocations visible in details and review", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "More details");
    pressByLabel(renderer, "Split across categories");
    setField(renderer, "Allocation 1 amount (INR)", "7.34");
    pressByLabel(renderer, "Add allocation");
    pressByLabel(renderer, "Choose Allocation 2 category: Food");
    setField(renderer, "Allocation 2 amount (INR)", "5.00");

    expect(textContent(renderer)).toContain("Fully allocated");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Food:");
    expect(textContent(renderer)).toContain("₹7.34");
    expect(textContent(renderer)).toContain("₹5.00");
  });

  it("requires explicit cross-currency transfer fields and shows them in review", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [
        {
          id: "inr-cash",
          name: "INR Cash",
          active: true,
          classification: "ASSET",
          accountType: "BANK",
          currency: "INR",
          scale: 2,
        },
        {
          id: "usd-cash",
          name: "USD Cash",
          active: true,
          classification: "ASSET",
          accountType: "BANK",
          currency: "USD",
          scale: 2,
        },
      ],
      incomeCategories: [],
      expenseCategories: [{ id: "fees", name: "Bank fees", active: true }],
      paymentModes: [],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 10000,
        scale: 2,
      });
    });

    setField(renderer, "Amount (INR)", "100.00");
    selectTransactionType(renderer, "Transfer");
    pressByLabel(renderer, "More details");

    pressByLabel(renderer, "Choose Source account: INR Cash");
    pressByLabel(renderer, "Choose Destination account: USD Cash");
    setField(renderer, "Description or merchant", "International transfer");
    setField(renderer, "Exchange rate (INR to USD)", "");
    setField(renderer, "Destination amount (USD)", "");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Enter an exact exchange rate");
    expect(textContent(renderer)).toContain("destination amount");

    setField(renderer, "Exchange rate (INR to USD)", "0.012");
    setField(renderer, "Destination amount (USD)", "1.20");
    setField(renderer, "Transfer fee (optional, INR)", "2.00");
    pressByLabel(renderer, "Choose Fee expense category: Bank fees");
    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Exchange rate");
    expect(textContent(renderer)).toContain("0.012");
    expect(textContent(renderer)).toContain("Destination amount");
    expect(textContent(renderer)).toContain("1.20 USD");
    expect(textContent(renderer)).toContain("Transfer fee");
    expect(textContent(renderer)).toContain("Fee expense category");
    expect(textContent(renderer)).toContain("Posting consequence");
    expect(textContent(renderer)).toContain("leaves INR Cash");
    expect(textContent(renderer)).toContain("arrives in USD Cash");
  });

  it("prevents duplicate confirmation submission while busy", async () => {
    mocks.repository.addTransaction.mockImplementation(
      () => new Promise(() => undefined),
    );
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    pressByLabel(renderer, "Saving transaction…");

    expect(mocks.repository.addTransaction).toHaveBeenCalledOnce();
  });

  it("keeps review open after submission failure and allows a safe retry", async () => {
    mocks.repository.addTransaction
      .mockRejectedValueOnce(new Error("Could not save the transaction."))
      .mockResolvedValueOnce({ id: "retry-transaction" });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textContent(renderer)).toContain("Could not save the transaction.");
    expect(textContent(renderer)).toContain("Review transaction");
    expect(textContent(renderer)).toContain("Confirm and post");

    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitForSuccessNavigation();

    expect(mocks.repository.addTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.replace).toHaveBeenCalledWith("TransactionDetail", {
      transactionId: "retry-transaction",
    });
  });

  it("cancel in review keeps the draft until discard is confirmed", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        amountMinor: 1234,
        scale: 2,
        splitEnabled: false,
        allocations: [],
      });
    });

    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Cancel");

    expect(mocks.alert).toHaveBeenCalledWith(
      "Discard entry?",
      "Your unsaved transaction will be lost.",
      expect.any(Array),
    );
    expect(mocks.goBack).not.toHaveBeenCalled();
    expect(textContent(renderer)).toContain("Review transaction");
  });
});

describe("FastEntry exact leaf category choices", () => {
  it("keeps standalone leaves and child leaves in the order the data layer supplies", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [{ id: "cash", name: "Cash", active: true }],
      incomeCategories: [],
      expenseCategories: [
        { id: "zebra", name: "Zebra", active: true },
        {
          id: "weekly",
          name: "Weekly",
          path: "Groceries -> Weekly",
          group: "Groceries",
          active: true,
        },
      ],
      paymentModes: [{ id: "card-mode", name: "Card", active: true }],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderReminderEntry();
    });

    const optionLabels = renderer.root
      .findAll(
        (node) =>
          typeof node.props.accessibilityLabel === "string" &&
          node.props.accessibilityLabel.startsWith("Choose Category: "),
      )
      .map((node) => node.props.accessibilityLabel);
    expect(optionLabels).toEqual([
      "Choose Category: Zebra",
      "Choose Category: Groceries -> Weekly",
    ]);
    const headings = renderer.root
      .findAll((node) => node.props.accessibilityRole === "header")
      .flatMap((node) => node.children);
    expect(headings).toContain("Groceries");
  });

  it("reviews a child leaf with its full path", async () => {
    mocks.repository.entryOptions.mockResolvedValue({
      accounts: [{ id: "cash", name: "Cash", active: true }],
      incomeCategories: [],
      expenseCategories: [
        {
          id: "weekly",
          name: "Weekly",
          path: "Groceries -> Weekly",
          group: "Groceries",
          active: true,
        },
      ],
      paymentModes: [{ id: "card-mode", name: "Card", active: true }],
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        splitEnabled: false,
        allocations: [],
        category: { id: "weekly", status: "available" },
      });
    });

    pressByLabel(renderer, "Continue to review");

    expect(textContent(renderer)).toContain("Review transaction");
    expect(textContent(renderer)).toContain("Groceries -> Weekly");
  });

  it("asks for a leaf replacement when a stale selection is a parent category", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen({
        ...repeatDraft,
        splitEnabled: false,
        allocations: [],
        category: { id: "groceries", status: "not-leaf" },
      });
    });

    expect(textContent(renderer)).toContain("A previous selection is unavailable");
    expect(textContent(renderer)).toContain("Replace the unavailable category");
  });
});

describe("FastEntry repeat handoff", () => {
  it("stages and lists a receipt while adding a transaction", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    pressByLabel(renderer, "More details");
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

  it("removes a staged receipt before submission", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });

    pressByLabel(renderer, "More details");
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(textContent(renderer)).toContain("receipt.pdf");

    pressByLabel(renderer, "Remove selected receipt receipt.pdf");
    expect(textContent(renderer)).toContain("No receipts selected.");
    expect(textContent(renderer)).not.toContain("Remove selected receipt");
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
    pressByLabel(renderer, "More details");
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });
    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitForSuccessNavigation();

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
    pressByLabel(renderer, "More details");
    await act(async () => {
      pressByLabel(renderer, "Choose receipt PDF or document");
      await Promise.resolve();
      await Promise.resolve();
    });
    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitForSuccessNavigation();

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
    pressByLabel(renderer, "More details");
    setField(renderer, "Description or merchant", "Corner Market");
    setField(renderer, "Allocation 1 note (optional)", "Staples edited");
    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    await waitForSuccessNavigation();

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

    expect(textContent(renderer)).toContain("Replace the unavailable");
    expect(textContent(renderer)).toContain("account");
    expect(textContent(renderer)).toContain("payment mode");
  });

  it("keeps the repeat draft on persistence failure", async () => {
    mocks.repository.addTransaction.mockRejectedValue(new Error("Could not save the new transaction."));
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = renderScreen();
    });
    pressByLabel(renderer, "Continue to review");
    pressByLabel(renderer, "Confirm and post");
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
