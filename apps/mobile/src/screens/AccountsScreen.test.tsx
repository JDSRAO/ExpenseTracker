import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountsScreen } from "./AccountsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  navigate: vi.fn(),
  repository: {
    accounts: vi.fn(),
    accountActivity: vi.fn(),
    setOpeningBalance: vi.fn(),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    archiveAccount: vi.fn(),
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

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspaceId: "workspace-1",
    workspace: { id: "workspace-1", name: "Personal", currency: "INR" },
    refreshToken: 0,
    refresh: mocks.refresh,
  }),
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({
      children,
    }: {
      children?: React.ReactNode;
    }) => ReactModule.createElement(Native.Text, null, children),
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
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    LedgerGroup: ({ title, description, action, children }: {
      title?: string;
      description?: string;
      action?: React.ReactNode;
      children?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        title ? ReactModule.createElement(Native.Text, null, title) : null,
        description ? ReactModule.createElement(Native.Text, null, description) : null,
        action,
        children,
      ),
    LedgerRow: ({ children, onPress, accessibilityLabel, style }: {
      children?: React.ReactNode;
      onPress?: () => void;
      accessibilityLabel?: string;
      style?: unknown;
    }) =>
      ReactModule.createElement(
        onPress
          ? (Native.Pressable as React.ElementType)
          : (Native.View as React.ElementType),
        onPress ? { accessibilityLabel, accessibilityRole: "button", onPress, style } : { style },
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
      error,
      ...props
    }: {
      label: string;
      error?: string;
      value?: string;
      onChangeText?: (value: string) => void;
      placeholder?: string;
      editable?: boolean;
      maxLength?: number;
      autoCapitalize?: "none" | "sentences" | "words" | "characters";
      autoCorrect?: boolean;
      returnKeyType?: "done" | "next" | "search" | "send";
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
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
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
        },
      },
    }),
  };
});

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
      const [recovery, setRecovery] = ReactModule.useState<unknown>(null);
      ReactModule.useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError("");
        setRecovery(null);
        void load()
          .then((value) => {
            if (mounted) setData(value);
          })
          .catch((cause: unknown) => {
            if (mounted) {
              setRecovery({
                category: "storage",
                retryability: "retryable",
                nextAction: "retry",
                title: "Local data unavailable",
                description: "The local data could not be loaded. Try again.",
              });
              setError(cause instanceof Error ? cause.message : "Could not load.");
            }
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
        recovery,
        retry: () => {
          setLoading(true);
          setRecovery(null);
          void load()
            .then((value) => {
              setData(value);
              setError("");
            })
            .catch((cause: unknown) => {
              setRecovery({
                category: "storage",
                retryability: "retryable",
                nextAction: "retry",
                title: "Local data unavailable",
                description: "The local data could not be loaded. Try again.",
              });
              setError(cause instanceof Error ? cause.message : "Could not load.");
            })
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

let renderer: TestRenderer.ReactTestRenderer | undefined;

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const control = root.root.findAll(
    (item) => String(item.type) === "Pressable",
  ).find(
    (item) => item.props.accessibilityLabel === label,
  );
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.accountActivity.mockResolvedValue([]);
  mocks.repository.setOpeningBalance.mockResolvedValue(undefined);
  mocks.repository.createAccount.mockResolvedValue(undefined);
  mocks.repository.updateAccount.mockResolvedValue(undefined);
  mocks.repository.archiveAccount.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("AccountsScreen lifecycle", () => {
  it("shows primary recovery copy and a retry action when account choices fail", async () => {
    mocks.repository.accounts
      .mockRejectedValueOnce(new Error("SELECT * FROM accounts"))
      .mockResolvedValueOnce([account]);

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const text = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((node) => String(node.type) === "Text")
      .flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toContain("Local data unavailable");
    expect(text).toContain("Try again");
    expect(text).not.toContain("SELECT");
    expect(text).not.toContain("FROM ");
  });

  it("creates an account locally with validated details", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;

    act(() => pressByLabel(root, "Add a new account"));
    const nameInput = root.root.findAll(
      (item) => String(item.type) === "TextInput",
    ).find(
      (input) => input.props.accessibilityLabel === "Account name",
    );
    if (!nameInput) throw new Error("Account name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("Trip savings"));
    act(() => pressByLabel(root, "Choose Account type: Savings"));
    act(() => pressByLabel(root, "Choose Currency code: USD"));

    await act(async () => {
      pressByLabel(root, "Create account");
      await Promise.resolve();
    });
    expect(mocks.repository.createAccount).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Trip savings",
      type: "SAVINGS",
      classification: "ASSET",
      currency: "USD",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("keeps invalid account details in the form for correction", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new account"));

    act(() => pressByLabel(root, "Create account"));
    expect(mocks.repository.createAccount).not.toHaveBeenCalled();
    expect(
      root.root.findAll((node) => String(node.type) === "Text").some((node) =>
        node.children.some(
          (child) =>
            typeof child === "string" && child.includes("Enter an account name."),
        ),
      ),
    ).toBe(true);
    expect(
      root.root.findAll((node) => String(node.type) === "TextInput").some(
        (input) => input.props.accessibilityLabel === "Account name",
      ),
    ).toBe(true);
  });

  it("edits an account without changing its currency or classification", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit Everyday account"));
    const nameInput = root.root.findAll(
      (item) => String(item.type) === "TextInput",
    ).find(
      (input) => input.props.accessibilityLabel === "Account name",
    );
    if (!nameInput) throw new Error("Account name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("Main account"));

    await act(async () => {
      pressByLabel(root, "Save account changes");
      await Promise.resolve();
    });
    expect(mocks.repository.updateAccount).toHaveBeenCalledWith({
      id: "account-1",
      name: "Main account",
      type: "CASH",
      classification: "ASSET",
      currency: "INR",
    });
  });

  it("requires confirmation before archiving an account", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Archive Everyday account"));
    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.repository.archiveAccount).not.toHaveBeenCalled();

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find((button) => button.text === "Archive account");
    expect(confirm).toBeDefined();
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
    });
    expect(mocks.repository.archiveAccount).toHaveBeenCalledWith("account-1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("confirms opening-balance posting and sends a signed exact amount", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() =>
      pressByLabel(root, "Set or correct opening balance for Everyday account"),
    );
    const fields = root.root.findAll(
      (item) => String(item.type) === "TextInput",
    );
    const amount = fields.find(
      (input) =>
        input.props.accessibilityLabel === "Opening balance amount in INR",
    );
    const date = fields.find(
      (input) => input.props.accessibilityLabel === "Opening balance date",
    );
    if (!amount || !date) throw new Error("Opening-balance fields were not rendered.");
    act(() => amount.props.onChangeText?.("-125.50"));
    act(() => date.props.onChangeText?.("2026-03-01"));
    act(() => pressByLabel(root, "Post opening balance"));

    expect(mocks.repository.setOpeningBalance).not.toHaveBeenCalled();
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    expect(mocks.alert.mock.calls[0]?.[1]).toContain("reversal and replacement");
    const confirm = buttons?.find((button) => button.text === "Post balance");
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.setOpeningBalance).toHaveBeenCalledWith({
      accountId: "account-1",
      amountMinor: -12550,
      financialDate: "2026-03-01",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("shows correction and reversal links in posted account history", async () => {
    mocks.repository.accountActivity.mockResolvedValue([
      {
        entryId: "replacement-1",
        transactionId: "transaction-1",
        financialDate: "2026-03-01",
        postedAt: "2026-03-01T10:00:00.000Z",
        kind: "CORRECTION",
        amountLabel: "₹125.50",
        memo: "Opening balance",
        relationLabel: "Corrects entry original-1",
      },
      {
        entryId: "reversal-1",
        transactionId: "transaction-1",
        financialDate: "2026-03-01",
        postedAt: "2026-03-01T10:00:00.000Z",
        kind: "REVERSAL",
        amountLabel: "−₹100.00",
        memo: "Reversal",
        relationLabel: "Reverses entry original-1",
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "View account summary"));
    await act(async () => {
      pressByLabel(root, "View account history");
      await Promise.resolve();
    });
    const renderedText = root.root
      .findAll((node) => String(node.type) === "Text")
      .flatMap((node) => node.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(renderedText).toContain("Corrected opening balance");
    expect(renderedText).toContain("Corrects entry original-1");
    expect(renderedText).toContain("Reverses entry original-1");
  });

  it("shows unsupported category accounts accurately without lifecycle controls", async () => {
    mocks.repository.accounts.mockResolvedValue([
      {
        ...account,
        id: "income-1",
        name: "Salary",
        type: "INCOME",
        classification: "INCOME",
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const root = renderer!;
    const labels = root.root
      .findAll((item) => String(item.type) === "Pressable")
      .map((item) => item.props.accessibilityLabel);

    expect(labels).not.toContain("Edit Salary");
    expect(labels).not.toContain("Archive Salary");
    expect(labels).not.toContain(
      "Set or correct opening balance for Salary",
    );
    expect(
      root.root.findAll((node) => String(node.type) === "Text").some((node) =>
        node.children.some(
          (child) => typeof child === "string" && child === "Income",
        ),
      ),
    ).toBe(true);
    expect(
      root.root.findAll((node) => String(node.type) === "Text").some((node) =>
        node.children.some(
          (child) =>
            typeof child === "string" &&
            child.includes("not directly editable or archivable"),
        ),
      ),
    ).toBe(true);
  });

  it("navigates to reconciliation from an active account", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    act(() =>
      pressByLabel(renderer!, "Reconcile Everyday account"),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("Reconciliation", {
      accountId: "account-1",
    });
  });

  it("navigates to card statements for a credit-card liability account", async () => {
    mocks.repository.accounts.mockResolvedValue([
      {
        ...account,
        id: "card-1",
        name: "Travel card",
        type: "CREDIT_CARD",
        classification: "LIABILITY",
        availableCreditLabel: "Available credit: ₹5,000.00",
      },
    ]);

    await act(async () => {
      renderer = TestRenderer.create(<AccountsScreen />);
      await Promise.resolve();
    });

    const root = renderer!;
    act(() =>
      pressByLabel(root, "View statements and reminders for Travel card"),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("CreditCardStatements", {
      accountId: "card-1",
    });
  });
});
