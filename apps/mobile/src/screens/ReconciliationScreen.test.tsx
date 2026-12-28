import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReconciliationScreen } from "./ReconciliationScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  repository: {
    accounts: vi.fn(),
    accountActivity: vi.fn(),
    reconciliations: vi.fn(),
    reconciliationOffsetAccounts: vi.fn(),
    previewReconciliation: vi.fn(),
    createReconciliation: vi.fn(),
    completeReconciliation: vi.fn(),
    reopenReconciliation: vi.fn(),
    postReconciliationAdjustment: vi.fn(),
  },
  refresh: vi.fn(),
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      accessibilityRole?: string;
      accessibilityLabel?: string;
    }) => ReactModule.createElement(Native.Text, props, children),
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
          disabled: disabled || busy,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    Card: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      accessibilityLabel?: string;
    }) => ReactModule.createElement(Native.View, props, children),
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
      error,
      ...props
    }: {
      label: string;
      error?: string;
      value?: string;
      onChangeText?: (value: string) => void;
      placeholder?: string;
      keyboardType?: "default" | "number-pad" | "decimal-pad";
      autoCorrect?: boolean;
      autoCapitalize?: "none" | "sentences" | "words" | "characters";
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.TextInput, {
          ...props,
          accessibilityLabel: label,
        }),
        error ? ReactModule.createElement(Native.Text, null, error) : null,
      ),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          muted: "#667085",
          surfaceStrong: "#F1F4F2",
          border: "#D0D5DD",
        },
      },
    }),
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspace: { dateFormat: "DD/MM/YYYY", numberFormat: "indian" },
    workspaceId: "workspace-1",
    refreshToken: 0,
    refresh: mocks.refresh,
  }),
}));

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (
      load: () => Promise<unknown>,
      refreshKey = 0,
    ) => {
      const [data, setData] = ReactModule.useState<unknown>(null);
      const [loading, setLoading] = ReactModule.useState(true);
      const [error, setError] = ReactModule.useState("");
      ReactModule.useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError("");
        void load()
          .then((value) => {
            if (mounted) setData(value);
          })
          .catch((cause: unknown) => {
            if (mounted) setError(cause instanceof Error ? cause.message : "Could not load.");
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
        return () => {
          mounted = false;
        };
      }, [load, refreshKey]);
      return {
        data,
        loading,
        error,
        retry: () => {
          setLoading(true);
          void load()
            .then((value) => {
              setData(value);
              setError("");
            })
            .catch((cause: unknown) =>
              setError(cause instanceof Error ? cause.message : "Could not load."),
            )
            .finally(() => setLoading(false));
        },
      };
    },
  };
});

const account = {
  id: "account-1",
  name: "Everyday account",
  type: "CASH" as const,
  classification: "ASSET" as const,
  currency: "INR",
  balanceLabel: "₹0.00",
  availableCreditLabel: null,
  archived: false,
};

const activity = {
  entryId: "entry-1",
  transactionId: "transaction-1",
  financialDate: "2000-01-01",
  postedAt: "2000-01-01T00:00:00.000Z",
  kind: "INCOME" as const,
  amountLabel: "₹10.00",
  memo: "Cash deposit",
  relationLabel: null,
};

const matchedPreview = {
  statementDate: "2026-01-01",
  statementBalanceLabel: "₹10.00",
  ledgerBalanceLabel: "₹10.00",
  differenceLabel: "₹0.00",
  differenceMinor: 0,
  differenceExplanation: "The statement balance matches the ledger balance.",
  isMatched: true,
};

const mismatchPreview = {
  ...matchedPreview,
  statementBalanceLabel: "₹12.00",
  differenceLabel: "₹2.00",
  differenceMinor: 200,
  differenceExplanation: "The statement balance is ₹2.00 higher than the ledger balance.",
  isMatched: false,
};

let renderer: TestRenderer.ReactTestRenderer | undefined;

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const control = root.root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

async function renderScreen(): Promise<TestRenderer.ReactTestRenderer> {
  let result: TestRenderer.ReactTestRenderer | undefined;
  await act(async () => {
    result = TestRenderer.create(
      <ReconciliationScreen
        route={{ key: "reconciliation", name: "Reconciliation", params: { accountId: account.id } }}
        navigation={{ goBack: vi.fn() } as never}
      />,
    );
    await Promise.resolve();
  });
  renderer = result;
  return result!;
}

async function beginReview(
  root: TestRenderer.ReactTestRenderer,
  balance = "10.00",
): Promise<void> {
  const field = root.root.findAll((item) => String(item.type) === "TextInput")
    .find((item) => item.props.accessibilityLabel === "Statement balance in INR");
  if (!field) throw new Error("Statement balance field was not rendered.");
  act(() => field.props.onChangeText?.(balance));
  await act(async () => {
    pressByLabel(root, "Review activity");
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.accountActivity.mockResolvedValue([]);
  mocks.repository.reconciliations.mockResolvedValue([]);
  mocks.repository.reconciliationOffsetAccounts.mockResolvedValue([
    { id: "equity-1", name: "Opening equity" },
  ]);
  mocks.repository.previewReconciliation.mockResolvedValue(matchedPreview);
  mocks.repository.createReconciliation.mockResolvedValue({
    id: "reconciliation-1",
    statementDate: "2026-01-01",
    statementBalanceLabel: "₹10.00",
    ledgerBalanceLabel: "₹10.00",
    differenceLabel: "₹0.00",
    differenceExplanation: matchedPreview.differenceExplanation,
    isMatched: true,
    status: "OPEN",
    includedJournalEntryIds: [],
  });
  mocks.repository.completeReconciliation.mockImplementation(
    async (id: string) => ({
      id,
      statementDate: "2026-01-01",
      statementBalanceLabel: "₹10.00",
      ledgerBalanceLabel: "₹10.00",
      differenceLabel: "₹0.00",
      differenceExplanation: matchedPreview.differenceExplanation,
      isMatched: true,
      status: "RECONCILED",
      includedJournalEntryIds: ["entry-1"],
    }),
  );
  mocks.repository.postReconciliationAdjustment.mockResolvedValue({
    entryId: "adjustment-1",
  });
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("ReconciliationScreen", () => {
  it("reviews and saves a statement with no account activity", async () => {
    mocks.repository.previewReconciliation.mockResolvedValue({
      ...matchedPreview,
      statementBalanceLabel: "₹0.00",
      ledgerBalanceLabel: "₹0.00",
    });
    const root = await renderScreen();
    await beginReview(root, "0.00");

    expect(renderedText(root)).toContain("No posted activity");
    expect(renderedText(root)).toContain("ledger balance of zero");

    await act(async () => {
      pressByLabel(root, "Save reconciliation snapshot");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.createReconciliation).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace-1",
        accountId: "account-1",
        statementBalance: { amountMinor: 0, currency: "INR", scale: 2 },
        includedJournalEntryIds: [],
      }),
    );
  });

  it("marks matched activity and completes an exact match", async () => {
    mocks.repository.accountActivity.mockResolvedValue([activity]);
    await renderScreen().then(async (root) => {
      await beginReview(root, "10.00");
      act(() =>
        pressByLabel(
          root,
          "Mark as matched activity 01/01/2000 ₹10.00",
        ),
      );
      await act(async () => {
        pressByLabel(root, "Save reconciliation snapshot");
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(mocks.repository.createReconciliation).toHaveBeenCalledWith(
        expect.objectContaining({ includedJournalEntryIds: ["entry-1"] }),
      );
      expect(mocks.repository.completeReconciliation).toHaveBeenCalledWith(
        "reconciliation-1",
      );
      expect(renderedText(root)).toContain(
        "Reconciliation saved and completed on this device.",
      );
    });
  });

  it("explains a mismatch in plain language and leaves it open", async () => {
    mocks.repository.previewReconciliation.mockResolvedValue(mismatchPreview);
    const root = await renderScreen();
    await beginReview(root, "12.00");

    expect(renderedText(root)).toContain(
      "The statement balance is ₹2.00 higher than the ledger balance.",
    );
    await act(async () => {
      pressByLabel(root, "Save reconciliation snapshot");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.createReconciliation).toHaveBeenCalledOnce();
    expect(mocks.repository.completeReconciliation).not.toHaveBeenCalled();
    expect(renderedText(root)).toContain("difference remains open for review");
  });

  it("cancels a separately-confirmed adjustment without posting", async () => {
    mocks.repository.previewReconciliation.mockResolvedValue(mismatchPreview);
    const root = await renderScreen();
    await beginReview(root, "12.00");
    act(() => pressByLabel(root, "Review and confirm adjustment"));

    expect(mocks.alert).toHaveBeenCalledOnce();
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    expect(buttons?.some((button) => button.text === "Cancel")).toBe(true);
    expect(mocks.repository.postReconciliationAdjustment).not.toHaveBeenCalled();
    expect(renderedText(root)).toContain("Optional adjustment");
  });

  it("posts only after confirmation and requires a new snapshot for the separate journal", async () => {
    const adjustmentActivity = {
      ...activity,
      entryId: "adjustment-1",
      financialDate: "2001-01-01",
      amountLabel: "₹2.00",
      memo: "Reconciliation adjustment",
    };
    mocks.repository.accountActivity
      .mockResolvedValueOnce([activity])
      .mockResolvedValue([activity, adjustmentActivity]);
    mocks.repository.previewReconciliation
      .mockResolvedValueOnce(mismatchPreview)
      .mockResolvedValueOnce({
        ...matchedPreview,
        statementBalanceLabel: "₹12.00",
        ledgerBalanceLabel: "₹12.00",
      });
    const root = await renderScreen();
    await beginReview(root, "12.00");
    act(() => pressByLabel(root, "Review and confirm adjustment"));

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find((button) => button.text === "Post adjustment");
    expect(confirm).toBeDefined();
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.postReconciliationAdjustment).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: "account-1",
        offsetAccountId: "equity-1",
        expectedDifferenceMinor: 200,
      }),
    );
    expect(renderedText(root)).toContain(
      "A separate adjustment was posted. Review the updated activity and save a new snapshot",
    );

    act(() =>
      pressByLabel(
        root,
        "Mark as matched activity 01/01/2000 ₹10.00",
      ),
    );
    await act(async () => {
      pressByLabel(root, "Save reconciliation snapshot");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.createReconciliation).toHaveBeenLastCalledWith(
      expect.objectContaining({
        includedJournalEntryIds: ["adjustment-1", "entry-1"],
      }),
    );
  });

  it("keeps the review available after a failed save so it can be retried", async () => {
    mocks.repository.previewReconciliation.mockResolvedValue(mismatchPreview);
    mocks.repository.createReconciliation
      .mockRejectedValueOnce(new Error("Local storage is unavailable."))
      .mockResolvedValueOnce({
        id: "reconciliation-retry",
        statementDate: "2026-01-01",
        statementBalanceLabel: "₹12.00",
        ledgerBalanceLabel: "₹10.00",
        differenceLabel: "₹2.00",
        differenceExplanation: mismatchPreview.differenceExplanation,
        isMatched: false,
        status: "OPEN",
        includedJournalEntryIds: [],
      });
    const root = await renderScreen();
    await beginReview(root, "12.00");

    await act(async () => {
      pressByLabel(root, "Save reconciliation snapshot");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(renderedText(root)).toContain("Local storage is unavailable.");
    expect(renderedText(root)).toContain("Your entries are still here.");
    await act(async () => {
      pressByLabel(root, "Save reconciliation snapshot");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.createReconciliation).toHaveBeenCalledTimes(2);
  });
});
