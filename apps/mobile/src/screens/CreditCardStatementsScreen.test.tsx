import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreditCardStatementsScreen } from "./CreditCardStatementsScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  repository: {
    creditCardStatements: vi.fn(),
  },
  readReminderStatus: vi.fn(),
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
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
      color?: string;
      variant?: string;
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
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 24 },
        radius: { sm: 10, md: 18, lg: 24, pill: 999 },
        colors: {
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
    refreshToken: 0,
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
            if (mounted) {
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

vi.mock("./statementReminderStatus", () => ({
  readStatementReminderStatus: mocks.readReminderStatus,
}));

const snapshotData = {
  cardId: "card-1",
  cardName: "Travel card",
  issuerName: "Bank of Test",
  liabilityAccountId: "account-1",
  liabilityAccountName: "Travel card liability",
  remainingLiabilityLabel: "₹8,000.00",
  asOfDate: "2026-03-10",
  statements: [
    {
      id: "statement-1",
      statementDate: "2026-02-25",
      dueDate: "2026-03-05",
      statementAmountLabel: "₹8,000.00",
      minimumPaymentLabel: "₹800.00",
      openingBalanceLabel: "₹0.00",
      cycleDebitTotalLabel: "₹2,000.00",
      cycleCreditTotalLabel: "₹10,000.00",
      cycleNetChangeLabel: "₹8,000.00",
      paidByDueDateLabel: "₹200.00",
      minimumPaymentShortfallLabel: "₹600.00",
      minimumPaymentStatus: "Minimum payment is overdue by ₹600.00.",
      interestChargeStatus:
        "Interest may be posted because the minimum-payment shortfall is overdue.",
      lateFeeStatus:
        "Late fee may be posted because the minimum-payment shortfall is overdue.",
      includedChargeCount: 2,
      lateChargeCount: 0,
    },
  ],
  repaymentHistory: [
    {
      id: "repayment-1",
      financialDate: "2026-02-28",
      amountLabel: "₹200.00",
      payingAccountLabel: "Everyday account",
      description: "Repayment in cycle",
    },
  ],
};

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

function pressByLabel(root: TestRenderer.ReactTestRenderer, label: string): void {
  const control = root.root
    .findAll((node) => String(node.type) === "Pressable")
    .find((node) => node.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

async function renderScreen(): Promise<TestRenderer.ReactTestRenderer> {
  let result: TestRenderer.ReactTestRenderer | undefined;
  await act(async () => {
    result = TestRenderer.create(
      <CreditCardStatementsScreen
        route={{
          key: "card-statements",
          name: "CreditCardStatements",
          params: { accountId: "account-1" },
        }}
        navigation={{ goBack: vi.fn() } as never}
      />,
    );
    await Promise.resolve();
  });
  renderer = result;
  return result!;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.creditCardStatements.mockResolvedValue(snapshotData);
  mocks.readReminderStatus.mockResolvedValue({
    state: "permission-denied",
    title: "Notification permission denied",
    detail:
      "Enable notification permission in system settings before retrying reminder setup when scheduling support is available.",
  });
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("CreditCardStatementsScreen", () => {
  it("renders immutable statement snapshots and repayment history", async () => {
    const root = await renderScreen();
    const text = renderedText(root);
    expect(text).toContain("Statement snapshots are immutable");
    expect(text).toContain("25/02/2026");
    expect(text).toContain("Statement amount:");
    expect(text).toContain("Minimum payment:");
    expect(text).toContain("Remaining liability:");
    expect(text).toContain("₹8,000.00");
    expect(text).toContain("₹800.00");
    expect(text).toContain("28/02/2026");
    expect(text).toContain("₹200.00");
    expect(text).toContain("Repayment in cycle");
    expect(text).toContain("Everyday account");
    expect(text).toContain("Notification permission denied");
  });

  it("shows empty states and reminder-unavailable messaging", async () => {
    mocks.repository.creditCardStatements.mockResolvedValue({
      ...snapshotData,
      statements: [],
      repaymentHistory: [],
    });
    mocks.readReminderStatus.mockResolvedValue({
      state: "unsupported",
      title: "Reminders unavailable on this build",
      detail:
        "Local notification scheduling is not configured in this build, so due-date reminders stay disabled.",
    });

    const root = await renderScreen();
    const text = renderedText(root);
    expect(text).toContain("No statement snapshots yet");
    expect(text).toContain("No repayments posted");
    expect(text).toContain("Reminders unavailable on this build");
  });

  it("shows loading errors and retries statement loading", async () => {
    mocks.repository.creditCardStatements
      .mockRejectedValueOnce(new Error("Card statement history is missing."))
      .mockResolvedValueOnce(snapshotData);

    const root = await renderScreen();
    expect(renderedText(root)).toContain("Card statements unavailable");
    expect(renderedText(root)).toContain("Card statement history is missing.");

    await act(async () => {
      pressByLabel(root, "Retry loading statements");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.creditCardStatements).toHaveBeenCalledTimes(2);
    expect(renderedText(root)).toContain("25/02/2026");
  });
});
