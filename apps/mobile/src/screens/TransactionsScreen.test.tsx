import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { TextInputProps } from "react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TransactionFilterOptions, TransactionView } from "../data/types";
import { TransactionsScreen } from "./TransactionsScreen";

Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
});

const mocks = vi.hoisted(() => ({
  repository: {
    transactions: vi.fn(),
    transactionFilterOptions: vi.fn(),
  },
  navigate: vi.fn(),
}));

vi.mock("react-native", async () => {
  const ReactModule = await import("react");
  return {
    ActivityIndicator: "ActivityIndicator",
    Modal: "Modal",
    Platform: { OS: "ios" },
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    SectionList: ({
      sections,
      renderItem,
    }: {
      sections: Array<{ data: unknown[] }>;
      renderItem: (info: { item: unknown }) => React.ReactNode;
    }) =>
      ReactModule.createElement(
        "SectionList",
        null,
        sections.flatMap((section) =>
          section.data.map((item, index) =>
            ReactModule.createElement(
              ReactModule.Fragment,
              { key: String(index) },
              renderItem({ item }),
            ),
          ),
        ),
      ),
    Text: "Text",
    TextInput: "TextInput",
    View: "View",
  };
});

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("@react-navigation/bottom-tabs", () => ({
  useBottomTabBarHeight: () => 0,
}));

vi.mock("@react-native-community/datetimepicker", () => ({
  default: "DateTimePicker",
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));

vi.mock("@expense/database", () => ({
  classifyRecoveryError: () => ({
    category: "storage",
    retryability: "retryable",
    nextAction: "retry",
    title: "Local data unavailable",
    description: "The local data could not be loaded. Try again.",
  }),
}));

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    repository: mocks.repository,
    workspaceId: "workspace-1",
    refreshToken: 0,
    workspace: {
      id: "workspace-1",
      name: "Personal",
      currency: "INR",
      dateFormat: "DD/MM/YYYY",
      numberFormat: "indian",
      firstDayOfWeek: "monday",
    },
  }),
}));

vi.mock("../components/WorkspaceHeader", () => ({
  WorkspaceHeader: () => null,
}));

vi.mock("../components/TransactionRow", () => ({
  TransactionRow: () => null,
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
      accessibilityLabel,
    }: {
      label: string;
      onPress: () => void;
      disabled?: boolean;
      accessibilityLabel?: string;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityRole: "button",
          disabled,
          onPress,
        },
        ReactModule.createElement(Native.Text, null, label),
      ),
    EmptyState: ({
      title,
      action,
    }: {
      title: string;
      action?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        action,
      ),
    // Mirrors the real Field: the trailing slot renders inside the field's own row.
    Field: ({
      label,
      trailing,
      ...props
    }: TextInputProps & { label: string; trailing?: React.ReactNode }) =>
      ReactModule.createElement(
        Native.View,
        { testID: "search-field" },
        ReactModule.createElement(Native.TextInput, {
          ...props,
          accessibilityLabel: label,
        }),
        trailing,
      ),
    FloatingActionButton: () => null,
    MotionCrossFade: ({
      children,
      stateKey,
      testID,
    }: {
      children?: React.ReactNode;
      stateKey: string;
      testID?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        { testID, accessibilityLabel: `cross-fade:${stateKey}` },
        children,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 6, md: 12, lg: 16 },
        radius: { md: 8, pill: 999 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          muted: "#52605A",
          success: "#176B45",
          text: "#101828",
          background: "#FFFFFF",
          surface: "#FFFFFF",
          surfaceStrong: "#EAF3EE",
          border: "#D0D5DD",
        },
      },
    }),
  };
});

const SEARCH_LABEL = "Search descriptions, categories, or accounts";

const transactionFixture: TransactionView = {
  id: "txn-1",
  workspaceId: "workspace-1",
  date: "2026-12-20",
  merchant: "Corner Cafe",
  note: "",
  category: "Food",
  categoryIds: ["food"],
  account: "Cash",
  accountIds: ["cash"],
  paymentMode: "Cash",
  type: "expense",
  amountLabel: "INR 250.00",
  direction: "out",
  status: "posted",
};

const filterOptionsFixture: TransactionFilterOptions = {
  accounts: [{ id: "cash", name: "Cash", active: true }],
  categories: [{ id: "food", name: "Food", active: true }],
  categoryReferences: [],
};

beforeEach(() => {
  mocks.repository.transactions.mockReset();
  mocks.repository.transactionFilterOptions.mockReset();
  mocks.navigate.mockReset();
  mocks.repository.transactions.mockResolvedValue([transactionFixture]);
  mocks.repository.transactionFilterOptions.mockResolvedValue(filterOptionsFixture);
});

async function renderScreen(): Promise<TestRenderer.ReactTestRenderer> {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(<TransactionsScreen />);
  });
  return renderer;
}

function findByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): TestRenderer.ReactTestInstance[] {
  return root.root.findAll((node) => node.props.accessibilityLabel === label);
}

function hasLabel(root: TestRenderer.ReactTestRenderer, label: string): boolean {
  return findByLabel(root, label).length > 0;
}

async function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): Promise<void> {
  const item = findByLabel(root, label)[0];
  if (!item) throw new Error(`Could not find "${label}"`);
  await act(async () => {
    item.props.onPress?.();
  });
}

async function pressFilterButton(root: TestRenderer.ReactTestRenderer): Promise<void> {
  const button = root.root.findAll(
    (node) =>
      typeof node.props.accessibilityLabel === "string" &&
      /^Filters(, \d+ active)?$/.test(node.props.accessibilityLabel),
  )[0];
  if (!button) throw new Error("Could not find the filter button");
  await act(async () => {
    button.props.onPress?.();
  });
}

async function applyFilters(
  root: TestRenderer.ReactTestRenderer,
  selection: { types: string[]; categories: string[]; accounts: string[] },
): Promise<void> {
  await pressFilterButton(root);
  for (const label of [
    ...selection.types,
    ...selection.categories,
    ...selection.accounts,
  ]) {
    await pressByLabel(root, label);
  }
  await pressByLabel(root, "Apply filters");
}

async function setSearch(
  root: TestRenderer.ReactTestRenderer,
  value: string,
): Promise<void> {
  const input = findByLabel(root, SEARCH_LABEL)[0];
  if (!input) throw new Error(`Could not find "${SEARCH_LABEL}"`);
  await act(async () => {
    input.props.onChangeText?.(value);
  });
}

function searchValue(root: TestRenderer.ReactTestRenderer): unknown {
  return findByLabel(root, SEARCH_LABEL)[0]?.props.value;
}

// Visible text of every host Text node, joined so label/value segments can be matched.
function visibleText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string")
    .join(" ");
}

function countOccurrences(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

describe("TransactionsScreen search clear action", () => {
  it("shows Clear search only while the search text is non-empty", async () => {
    const root = await renderScreen();
    expect(
      hasLabel(root, "Clear search"),
      "no clear button while search is empty",
    ).toBe(false);

    await setSearch(root, "coffee");

    expect(
      hasLabel(root, "Clear search"),
      "clear button should appear after typing",
    ).toBe(true);
  });

  it("clears the search text when Clear search is pressed", async () => {
    const root = await renderScreen();
    await setSearch(root, "coffee");

    await pressByLabel(root, "Clear search");

    expect(searchValue(root)).toBe("");
    expect(hasLabel(root, "Clear search")).toBe(false);
  });
});

describe("TransactionsScreen filter icon", () => {
  it("labels the filter icon 'Filters' when no filters are active", async () => {
    const root = await renderScreen();

    expect(hasLabel(root, "Filters")).toBe(true);
    expect(
      root.root.findAll(
        (node) =>
          typeof node.props.accessibilityLabel === "string" &&
          node.props.accessibilityLabel.includes("active"),
      ),
    ).toHaveLength(0);
  });

  it("labels the filter icon with the number of active filters", async () => {
    const root = await renderScreen();

    await applyFilters(root, {
      types: ["Expense"],
      categories: ["Food"],
      accounts: ["Cash"],
    });

    expect(hasLabel(root, "Filters, 3 active")).toBe(true);
  });

  it("counts filter groups, not selected values, in the label", async () => {
    const root = await renderScreen();

    await applyFilters(root, {
      types: ["Expense", "Income"],
      categories: ["Food"],
      accounts: [],
    });

    expect(hasLabel(root, "Filters, 2 active")).toBe(true);
  });

  it("places the filter icon in the search field trailing slot", async () => {
    const root = await renderScreen();
    const searchField = root.root.findAll(
      (node) => node.props.testID === "search-field",
    )[0];
    if (!searchField) throw new Error("Could not find the search field");

    const filterIcon = searchField.findAll(
      (node) =>
        typeof node.props.accessibilityLabel === "string" &&
        /^Filters(, \d+ active)?$/.test(node.props.accessibilityLabel),
    );

    expect(filterIcon.length, "filter icon inside search field").toBeGreaterThan(0);
  });
});

describe("TransactionsScreen applied filter summary", () => {
  it("groups applied filters under their type labels", async () => {
    const root = await renderScreen();

    await applyFilters(root, {
      types: ["Expense", "Income"],
      categories: ["Food"],
      accounts: ["Cash"],
    });

    const text = visibleText(root);
    expect(countOccurrences(text, "Type:"), "one Type group").toBe(1);
    expect(countOccurrences(text, "Category:"), "one Category group").toBe(1);
    expect(countOccurrences(text, "Account:"), "one Account group").toBe(1);
    expect(text.indexOf("Type:")).toBeLessThan(text.indexOf("Category:"));
    expect(text.indexOf("Category:")).toBeLessThan(text.indexOf("Account:"));
  });

  it("Clear all resets the applied filters and the filter icon", async () => {
    const root = await renderScreen();
    await applyFilters(root, {
      types: ["Expense"],
      categories: ["Food"],
      accounts: ["Cash"],
    });
    expect(hasLabel(root, "Filters, 3 active")).toBe(true);

    await pressByLabel(root, "Clear all");

    expect(hasLabel(root, "Filters")).toBe(true);
    const text = visibleText(root);
    expect(text).not.toContain("Type:");
    expect(text).not.toContain("Category:");
    expect(text).not.toContain("Account:");
  });
});

describe("TransactionsScreen transaction feedback", () => {
  it("cross-fades transaction rows only as search/filter state changes", async () => {
    const root = await renderScreen();
    const initial = root.root.findAll(
      (node) => typeof node.props.accessibilityLabel === "string"
        && node.props.accessibilityLabel.startsWith("cross-fade:"),
    );
    expect(initial.length).toBeGreaterThan(0);
    const initialLabel = initial[0]!.props.accessibilityLabel;

    await setSearch(root, "coffee");

    const searched = root.root.findAll(
      (node) => typeof node.props.accessibilityLabel === "string"
        && node.props.accessibilityLabel.startsWith("cross-fade:"),
    );
    expect(searched.length).toBeGreaterThan(0);
    expect(searched[0]!.props.accessibilityLabel).not.toBe(initialLabel);
  });
});
