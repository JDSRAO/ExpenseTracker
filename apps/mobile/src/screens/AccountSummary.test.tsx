import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountSummaryScreen } from "./AccountSummary";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  repository: {
    accounts: vi.fn(),
    accountActivity: vi.fn(),
  },
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspace: { dateFormat: "DD/MM/YYYY", numberFormat: "indian" },
    workspaceId: "workspace-1",
    refreshToken: 0,
  }),
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    Button: ({ label, onPress }: { label: string; onPress: () => void }) =>
      ReactModule.createElement(
        Native.Pressable,
        { accessibilityLabel: label, onPress },
        ReactModule.createElement(Native.Text, null, label),
      ),
    EmptyState: ({
      title,
      description,
      action,
    }: {
      title: string;
      description: string;
      action?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
        action,
      ),
    LedgerGroup: ({
      title,
      description,
      action,
      children,
    }: {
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
    LedgerRow: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { xs: 4, sm: 8, md: 12, lg: 20 },
        colors: {},
      },
    }),
  };
});

const account = {
  id: "account-1",
  name: "Everyday account",
  type: "CASH" as const,
  classification: "ASSET" as const,
  currency: "INR",
  balanceLabel: "₹1,250.00",
  availableCreditLabel: null,
  archived: false,
};

const activity = {
  entryId: "entry-1",
  transactionId: "transaction-1",
  financialDate: "2026-03-01",
  postedAt: "2026-03-01T10:00:00.000Z",
  kind: "CORRECTION" as const,
  amountLabel: "₹125.50",
  memo: "Opening balance",
  relationLabel: "Corrects entry original-1",
};

const route = { params: { accountId: "account-1" } };

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderScreen(): TestRenderer.ReactTestRenderer {
  const props = { route } as unknown as Parameters<typeof AccountSummaryScreen>[0];
  let created: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    created = TestRenderer.create(<AccountSummaryScreen {...props} />);
  });
  renderer = created;
  return created!;
}

function textOf(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.accountActivity.mockResolvedValue([activity]);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("AccountSummaryScreen", () => {
  it("shows a loading indicator while the account loads", () => {
    mocks.repository.accounts.mockReturnValue(new Promise(() => undefined));
    const root = renderScreen();
    const spinner = root.root.findAll(
      (node) => node.props.accessibilityLabel === "Loading account summary",
    );
    expect(spinner).toHaveLength(1);
  });

  it("shows recovery copy and a retry action when loading fails", async () => {
    mocks.repository.accounts.mockRejectedValueOnce(new Error("SELECT * FROM accounts"));
    const root = renderScreen();
    await flush();

    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Try again")).toHaveLength(1);
    const text = textOf(root);
    expect(text).not.toContain("SELECT");
    expect(text).not.toContain("FROM ");
    expect(root.root.findAll((node) => node.props.accessibilityLabel === "Loading account summary")).toHaveLength(0);
  });

  it("retries after an error and shows the loaded account", async () => {
    mocks.repository.accounts
      .mockRejectedValueOnce(new Error("disk unavailable"))
      .mockResolvedValueOnce([account]);
    const root = renderScreen();
    await flush();

    const retry = root.root.findAll((node) => node.props.accessibilityLabel === "Try again")[0]!;
    await act(async () => {
      retry.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(textOf(root)).toContain("Everyday account");
  });

  it("renders name, type, balance, and recent activity when loaded", async () => {
    const root = renderScreen();
    await flush();

    const text = textOf(root);
    expect(text).toContain("Everyday account");
    expect(text).toContain("₹1,250.00");
    expect(text).toContain("Opening balance");
    expect(text).toContain("₹125.50");
    expect(text).toContain("Corrects entry original-1");
    expect(text).toContain("Recent activity");
  });

  it("queries the requested account's activity", async () => {
    const root = renderScreen();
    await flush();
    expect(root).toBeDefined();
    expect(mocks.repository.accountActivity).toHaveBeenCalledWith("account-1");
  });

  it("limits recent activity and says when more postings exist", async () => {
    mocks.repository.accountActivity.mockResolvedValue(
      Array.from({ length: 21 }, (_, index) => ({
        ...activity,
        entryId: `entry-${index}`,
        memo: `Posting ${index}`,
      })),
    );
    const root = renderScreen();
    await flush();

    const text = textOf(root);
    expect(text).toContain("Posting 19");
    expect(text).not.toContain("Posting 20");
    expect(text).toContain("Showing the latest 20 postings.");
  });

  it("shows an account-not-found state for an unknown account id", async () => {
    mocks.repository.accounts.mockResolvedValue([]);
    const root = renderScreen();
    await flush();
    expect(textOf(root)).toContain("Account not found");
  });

  it("exposes no edit or archive controls", async () => {
    const root = renderScreen();
    await flush();
    const pressables = root.root.findAll((node) => String(node.type) === "Pressable");
    expect(pressables).toHaveLength(0);
  });
});
