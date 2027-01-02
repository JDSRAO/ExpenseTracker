import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoriesScreen } from "./CategoriesScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  navigate: vi.fn(),
  showToast: vi.fn(),
  focusSearch: vi.fn(),
  setAccessibilityFocus: vi.fn(),
  refresh: vi.fn(),
  repository: {
    categories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    archiveCategory: vi.fn(),
    unarchiveCategory: vi.fn(),
  },
}));

vi.mock("react-native", async () => {
  const ReactModule = await import("react");
  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(false),
      setAccessibilityFocus: mocks.setAccessibilityFocus,
    },
    ActivityIndicator: "ActivityIndicator",
    Alert: { alert: mocks.alert },
    FlatList: (props: {
      data?: readonly unknown[];
      renderItem?: (info: { item: unknown; index: number }) => React.ReactNode;
      keyExtractor?: (item: unknown, index: number) => string;
      ListHeaderComponent?: React.ReactNode;
      ListEmptyComponent?: React.ReactNode;
      [key: string]: unknown;
    }) => {
      const {
        data = [],
        renderItem,
        keyExtractor,
        ListHeaderComponent,
        ListEmptyComponent,
        ...rest
      } = props;
      return ReactModule.createElement(
        "FlatList",
        rest,
        ListHeaderComponent ?? null,
        ...data.map((item, index) =>
          ReactModule.createElement(
            ReactModule.Fragment,
            { key: keyExtractor ? keyExtractor(item, index) : String(index) },
            renderItem ? renderItem({ item, index }) : null,
          ),
        ),
        data.length === 0 ? (ListEmptyComponent ?? null) : null,
      );
    },
    Modal: "Modal",
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    StyleSheet: {
      absoluteFill: {},
      create: <T,>(styles: T) => styles,
      hairlineWidth: 1,
    },
    Text: "Text",
    TextInput: "TextInput",
    View: "View",
    findNodeHandle: (node: unknown) => node,
  };
});

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mocks.navigate }),
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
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
    WorkspaceHeader: ({ title }: { title?: string }) =>
      ReactModule.createElement(
        Native.View,
        { testID: "workspace-header" },
        title
          ? ReactModule.createElement(Native.Text, null, title)
          : null,
      ),
  };
});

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
      variant?: string;
      color?: string;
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
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityState: {
            disabled: Boolean(disabled || busy),
            busy: Boolean(busy),
          },
          disabled: Boolean(disabled || busy),
          onPress: () => {
            if (!(disabled || busy)) onPress();
          },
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
        action ?? null,
      ),
    Field: ReactModule.forwardRef(function Field(
      {
        label,
        trailing,
        error,
        ...props
      }: {
        label: string;
        trailing?: React.ReactNode;
        error?: string;
        value?: string;
        onChangeText?: (value: string) => void;
        placeholder?: string;
        returnKeyType?: "default" | "search" | "done" | "go" | "next" | "send";
      },
      ref,
    ) {
      ReactModule.useImperativeHandle(
        ref,
        () => ({ focus: mocks.focusSearch }),
        [],
      );
      return ReactModule.createElement(
        Native.View,
        { testID: "search-field" },
        ReactModule.createElement(Native.TextInput, {
          ...props,
          accessibilityLabel: label,
        }),
        trailing ?? null,
        error ? ReactModule.createElement(Native.Text, null, error) : null,
      );
    }),
    Row: ({
      children,
      style,
    }: {
      children?: React.ReactNode;
      style?: React.ComponentProps<typeof Native.View>["style"];
    }) =>
      ReactModule.createElement(Native.View, { style }, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useToast: () => ({ showToast: mocks.showToast }),
    useTheme: () => ({
      theme: {
        dark: false,
        spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 24 },
        radius: { pill: 999, md: 12, lg: 16, sm: 8 },
        colors: {
          primary: "#176B45",
          onPrimary: "#FFFFFF",
          danger: "#B42318",
          onDanger: "#FFFFFF",
          highlight: "#F59E0B",
          onHighlight: "#111827",
          disabled: "#98A2B3",
          text: "#101828",
          muted: "#667085",
          surface: "#FFFFFF",
          surfaceStrong: "#F1F4F2",
          background: "#F7F7F7",
          border: "#D0D5DD",
        },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>, refreshKey = 0) => {
      const [data, setData] = ReactModule.useState<unknown>(null);
      const [loading, setLoading] = ReactModule.useState(true);
      const [error, setError] = ReactModule.useState("");
      const [recovery, setRecovery] = ReactModule.useState<unknown>(null);
      const [attempt, setAttempt] = ReactModule.useState(0);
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
              const message =
                cause instanceof Error ? cause.message : "Could not load.";
              setError(message);
              setRecovery({
                category: "storage",
                retryability: "retryable",
                nextAction: "retry",
                title: "Local data unavailable",
                description: message,
              });
            }
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
        return () => {
          mounted = false;
        };
      }, [load, refreshKey, attempt]);
      return {
        data,
        loading,
        error,
        recovery,
        retry: () => setAttempt((current: number) => current + 1),
      };
    },
  };
});

const categories = [
  {
    id: "income-1",
    name: "Salary",
    type: "INCOME" as const,
    color: "#15803D",
    icon: "work",
    active: true,
    archived: false,
    depth: 1,
    role: "STANDALONE_LEAF" as const,
  },
  {
    id: "income-2",
    name: "Other income",
    type: "INCOME" as const,
    color: "#1D4ED8",
    icon: "work",
    active: true,
    archived: false,
    depth: 1,
    role: "STANDALONE_LEAF" as const,
  },
  {
    id: "expense-1",
    name: "Food & dining",
    type: "EXPENSE" as const,
    color: "#B45309",
    icon: "food",
    active: true,
    archived: false,
    depth: 1,
    role: "STANDALONE_LEAF" as const,
  },
  {
    id: "expense-parent",
    name: "Bills",
    type: "EXPENSE" as const,
    color: "#BE185D",
    icon: "home",
    active: true,
    archived: false,
    depth: 1,
    role: "PARENT" as const,
  },
  {
    id: "expense-child",
    name: "Electricity",
    type: "EXPENSE" as const,
    parentId: "expense-parent",
    color: "#BE185D",
    icon: "home",
    active: true,
    archived: false,
    depth: 2,
    role: "CHILD_LEAF" as const,
  },
  {
    id: "expense-gym",
    name: "Gym",
    type: "EXPENSE" as const,
    color: "#6D28D9",
    icon: "health",
    active: false,
    archived: false,
    depth: 1,
    role: "INACTIVE" as const,
  },
  {
    id: "expense-archived",
    name: "Old bills",
    type: "EXPENSE" as const,
    color: "#6D28D9",
    icon: "shopping",
    active: false,
    archived: true,
    depth: 1,
    role: "INACTIVE" as const,
  },
];

let renderer: TestRenderer.ReactTestRenderer | undefined;

function root(): TestRenderer.ReactTestInstance {
  if (!renderer) throw new Error("Screen has not been rendered");
  return renderer.root;
}

async function renderScreen(): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(<CategoriesScreen />, {
      createNodeMock: (element) => ({
        label:
          (element.props as { accessibilityLabel?: string })
            .accessibilityLabel ?? String(element.type),
      }),
    });
  });
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function renderedText(): string[] {
  return root()
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

function renderedTextContaining(fragment: string): boolean {
  return renderedText().some((text) => text.includes(fragment));
}

function pressableByLabel(label: string): TestRenderer.ReactTestInstance {
  const match = root()
    .findAll(
      (node) =>
        String(node.type) === "Pressable" && node.props.accessibilityLabel === label,
    )
    .at(0);
  if (!match) throw new Error(`Could not find pressable: ${label}`);
  return match;
}

function pressableByLabelOrUndefined(
  label: string,
): TestRenderer.ReactTestInstance | undefined {
  return root()
    .findAll(
      (node) =>
        String(node.type) === "Pressable" && node.props.accessibilityLabel === label,
    )
    .at(0);
}

function allPressableLabels(): string[] {
  return root()
    .findAll((node) => String(node.type) === "Pressable")
    .map((node) => String(node.props.accessibilityLabel ?? ""));
}

async function pressByLabel(label: string): Promise<void> {
  const control = pressableByLabel(label);
  await act(async () => {
    control.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function searchTextInput():
  | TestRenderer.ReactTestInstance
  | undefined {
  return root()
    .findAll(
      (node) =>
        String(node.type) === "TextInput" &&
        node.props.accessibilityLabel === "Search categories or parents",
    )
    .at(0);
}

function searchTextInputValue(): string | undefined {
  return searchTextInput()?.props.value as string | undefined;
}

function typeSearch(value: string): void {
  const input = searchTextInput();
  if (!input) throw new Error("Search field is not rendered");
  act(() => {
    input.props.onChangeText(value);
  });
}

function filterButton():
  | TestRenderer.ReactTestInstance
  | undefined {
  return root()
    .findAll(
      (node) =>
        String(node.type) === "Pressable" &&
        typeof node.props.accessibilityLabel === "string" &&
        node.props.accessibilityLabel.startsWith(
          "Filter categories, currently ",
        ),
    )
    .at(0);
}

async function pressFilterButton(): Promise<void> {
  const button = filterButton();
  if (!button) throw new Error("Filter button is not rendered");
  await act(async () => {
    button.props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function filterModal(): TestRenderer.ReactTestInstance {
  const modal = root()
    .findAll((node) => String(node.type) === "Modal")
    .find(
      (node) =>
        node.findAll(
          (child) =>
            child.props.accessibilityLabel === "Filter categories" &&
            child.props.accessibilityRole === "header",
        ).length > 0,
    );
  if (!modal) throw new Error("Filter modal is not mounted");
  return modal;
}

function actionModal(): TestRenderer.ReactTestInstance | undefined {
  return root()
    .findAll((node) => String(node.type) === "Modal")
    .find(
      (node) =>
        node.findAll(
          (child) =>
            typeof child.props.accessibilityLabel === "string" &&
            child.props.accessibilityLabel.startsWith("Actions for "),
        ).length > 0,
    );
}

function filterChoice(label: string): TestRenderer.ReactTestInstance {
  const match = filterModal()
    .findAll(
      (node) =>
        String(node.type) === "Pressable" &&
        (node.props.accessibilityLabel === label ||
          node.props.accessibilityLabel === `Selected: ${label}`),
    )
    .at(0);
  if (!match) throw new Error(`Filter choice not found: ${label}`);
  return match;
}

async function chooseFilter(label: string): Promise<void> {
  const choice = filterChoice(label);
  await act(async () => {
    choice.props.onPress();
    await Promise.resolve();
  });
}

function rowContainer(id: string): TestRenderer.ReactTestInstance {
  const match = root()
    .findAll((node) => node.props.testID === `category-row-${id}`)
    .at(0);
  if (!match) throw new Error(`Row not found: ${id}`);
  return match;
}

function rowOrder(): string[] {
  return root()
    .findAll(
      (node) =>
        typeof node.type === "string" &&
        typeof node.props.testID === "string" &&
        node.props.testID.startsWith("category-row-"),
    )
    .map((node) => String(node.props.testID).replace("category-row-", ""));
}

function rowTexts(id: string): string[] {
  return rowContainer(id)
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

function alertButtons(): { text?: string; style?: string; onPress?: () => void }[] {
  return (mocks.alert.mock.calls.at(-1)?.[2] ?? []) as {
    text?: string;
    style?: string;
    onPress?: () => void;
  }[];
}

async function confirmAlert(text: string): Promise<void> {
  const button = alertButtons().find((item) => item.text === text);
  if (!button) throw new Error(`Could not find alert button: ${text}`);
  await act(async () => {
    button.onPress?.();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.categories.mockResolvedValue(categories);
  mocks.repository.archiveCategory.mockResolvedValue(undefined);
  mocks.repository.unarchiveCategory.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("CategoriesScreen layout and states", () => {
  it("pins the workspace header and search field above the scrolling FlatList", async () => {
    await renderScreen();

    const flatList = root()
      .findAll((node) => String(node.type) === "FlatList")
      .at(0);
    if (!flatList) throw new Error("FlatList is not rendered");

    expect(
      root().findAll((node) => node.props.testID === "workspace-header"),
    ).toHaveLength(1);
    expect(
      flatList.findAll((node) => node.props.testID === "workspace-header"),
    ).toHaveLength(0);
    expect(searchTextInput()).toBeDefined();
    expect(
      flatList.findAll((node) => String(node.type) === "TextInput"),
    ).toHaveLength(0);
    expect(
      flatList.findAll(
        (node) =>
          String(node.type) === "Pressable" &&
          node.props.accessibilityLabel === "Add a new category",
      ),
    ).toHaveLength(1);
    expect(
      flatList
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some(
          (child) =>
            typeof child === "string" &&
            child.includes("Manage income and expense categories"),
        ),
    ).toBe(true);
    expect(flatList.props.keyboardShouldPersistTaps).toBe("handled");
    expect(flatList.props.keyboardDismissMode).toBe("on-drag");
    expect(renderedText()).not.toContain("Categories");
  });

  it("renders the search field with the expected label, placeholder, search key, and filter icon", async () => {
    await renderScreen();

    const input = searchTextInput();
    expect(input?.props.placeholder).toBe("Search categories");
    expect(input?.props.returnKeyType).toBe("search");
    expect(input?.props.accessibilityLabel).toBe(
      "Search categories or parents",
    );
    expect(pressableByLabelOrUndefined("Clear search")).toBeUndefined();

    const filter = filterButton();
    expect(filter?.props.accessibilityLabel).toBe(
      "Filter categories, currently All categories",
    );
    expect(filter?.props.accessibilityState).toMatchObject({ selected: false });
  });

  it("shows loading with a spinner, hides search/filter, and keeps Add category available", async () => {
    mocks.repository.categories.mockReturnValueOnce(
      new Promise(() => undefined),
    );
    await renderScreen();

    const spinner = root()
      .findAll(
        (node) =>
          String(node.type) === "ActivityIndicator" &&
          node.props.accessibilityLabel === "Loading categories",
      )
      .at(0);
    expect(spinner).toBeDefined();
    expect(searchTextInput()).toBeUndefined();
    expect(filterButton()).toBeUndefined();
    expect(renderedTextContaining("Manage income and expense categories")).toBe(
      true,
    );
    await pressByLabel("Add a new category");
    expect(mocks.navigate).toHaveBeenCalledWith("CategoryEditor", {});
  });

  it("shows the load error recovery with retry, hides search/filter, and keeps Add category available", async () => {
    mocks.repository.categories.mockRejectedValueOnce(
      new Error("Database is locked"),
    );
    await renderScreen();

    expect(renderedText()).toContain("Categories unavailable");
    expect(
      renderedTextContaining(
        "Database is locked Your saved category data has not been changed.",
      ),
    ).toBe(true);
    expect(searchTextInput()).toBeUndefined();
    expect(filterButton()).toBeUndefined();
    expect(pressableByLabelOrUndefined("Add a new category")).toBeDefined();

    await pressByLabel("Retry loading categories");
    await flush();

    expect(mocks.repository.categories).toHaveBeenCalledTimes(2);
    expect(rowOrder()).toContain("expense-1");
    expect(searchTextInput()).toBeDefined();
  });

  it("shows No categories without search or filter and keeps Add category available", async () => {
    mocks.repository.categories.mockResolvedValue([]);
    await renderScreen();

    expect(renderedText()).toContain("No categories");
    expect(searchTextInput()).toBeUndefined();
    expect(filterButton()).toBeUndefined();
    expect(pressableByLabelOrUndefined("Add a new category")).toBeDefined();
    await pressByLabel("Add a new category");
    expect(mocks.navigate).toHaveBeenCalledWith("CategoryEditor", {});
  });
});

describe("CategoriesScreen search and hierarchy", () => {
  it("renders compact hierarchical rows with indentation, live counts, type, and state", async () => {
    await renderScreen();

    expect(rowOrder()).toEqual([
      "income-2",
      "income-1",
      "expense-parent",
      "expense-child",
      "expense-1",
      "expense-gym",
      "expense-archived",
    ]);
    expect(rowTexts("expense-parent")).toEqual([
      "Bills",
      "Parent category · 1 subcategory · Expense · Active",
    ]);
    expect(rowTexts("expense-child")).toEqual([
      "Electricity",
      "Subcategory of Bills · Expense · Active",
    ]);
    expect(rowTexts("income-1")).toEqual([
      "Salary",
      "Standalone category · Income · Active",
    ]);
    expect(rowTexts("expense-gym")).toEqual([
      "Gym",
      "Standalone category · Expense · Inactive",
    ]);
    expect(rowTexts("expense-archived")).toEqual([
      "Old bills",
      "Standalone category · Expense · Archived",
    ]);
    expect(rowContainer("expense-child").props.style).toMatchObject({
      marginLeft: 20,
    });
    expect(rowContainer("expense-parent").props.style).toMatchObject({
      marginLeft: 0,
    });
  });

  it("searches by name, parent name, and full path, matching trimmed case-insensitive multi-term queries", async () => {
    await renderScreen();

    typeSearch("  ELECTRIC  ");
    expect(rowOrder()).toEqual(["expense-child"]);
    expect(rowTexts("expense-child")).toEqual([
      "Electricity",
      "Bills -> Electricity · Expense · Active",
    ]);
    expect(rowContainer("expense-child").props.style).toMatchObject({
      marginLeft: 0,
    });

    typeSearch("bills");
    expect(rowOrder()).toEqual([
      "expense-parent",
      "expense-child",
      "expense-archived",
    ]);
    expect(rowTexts("expense-archived")).toEqual([
      "Old bills",
      "Standalone category · Expense · Archived",
    ]);

    typeSearch("bills electric");
    expect(rowOrder()).toEqual(["expense-child"]);

    typeSearch("   ");
    expect(rowOrder()).toEqual([
      "income-2",
      "income-1",
      "expense-parent",
      "expense-child",
      "expense-1",
      "expense-gym",
      "expense-archived",
    ]);
    expect(rowContainer("expense-child").props.style).toMatchObject({
      marginLeft: 20,
    });
  });

  it("shows Clear search on no matches and restores hierarchy with focus", async () => {
    await renderScreen();

    typeSearch("does not exist");
    expect(rowOrder()).toEqual([]);
    expect(renderedText()).toContain("No matching categories");
    expect(pressableByLabelOrUndefined("Show all categories")).toBeUndefined();

    await pressByLabel("Clear search");
    expect(searchTextInputValue()).toBe("");
    expect(mocks.focusSearch).toHaveBeenCalled();
    expect(rowOrder()).toHaveLength(7);
  });
});

describe("CategoriesScreen filter sheet", () => {
  it("opens the filter sheet, announces the current selection, and applies a selection immediately", async () => {
    await renderScreen();

    expect(filterModal().props.visible).toBe(false);
    await pressFilterButton();

    const modal = filterModal();
    expect(modal.props.visible).toBe(true);
    const heading = modal
      .findAll(
        (node) =>
          node.props.accessibilityRole === "header" &&
          node.props.accessibilityLabel === "Filter categories",
      )
      .at(0);
    expect(heading?.props.accessible).toBe(true);
    expect(mocks.setAccessibilityFocus).toHaveBeenCalledWith({
      label: "Filter categories",
    });
    expect(filterChoice("All categories").props.accessibilityState).toEqual({
      selected: true,
    });
    expect(filterChoice("Income").props.accessibilityState).toEqual({
      selected: false,
    });
    expect(filterChoice("Expense").props.accessibilityState).toEqual({
      selected: false,
    });

    await chooseFilter("Income");
    expect(filterModal().props.visible).toBe(false);
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Income",
    );
    expect(filterButton()?.props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(rowOrder()).toEqual(["income-2", "income-1"]);
  });

  it("closes without changing the filter on backdrop, back, and Close", async () => {
    await renderScreen();
    await pressFilterButton();
    await chooseFilter("Income");

    await pressFilterButton();
    expect(filterModal().props.visible).toBe(true);
    await pressByLabel("Dismiss category filter");
    expect(filterModal().props.visible).toBe(false);
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Income",
    );

    await pressFilterButton();
    await act(async () => {
      filterModal().props.onRequestClose();
    });
    expect(filterModal().props.visible).toBe(false);
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Income",
    );

    await pressFilterButton();
    await pressByLabel("Close");
    expect(filterModal().props.visible).toBe(false);
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Income",
    );
  });

  it("combines search and filter and offers Show all categories without clearing search", async () => {
    await renderScreen();

    typeSearch("bills");
    await pressFilterButton();
    await chooseFilter("Income");

    expect(rowOrder()).toEqual([]);
    expect(renderedText()).toContain("No matching categories");
    expect(pressableByLabelOrUndefined("Clear search")).toBeDefined();
    expect(pressableByLabelOrUndefined("Show all categories")).toBeDefined();
    expect(searchTextInput()).toBeDefined();
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Income",
    );

    await pressByLabel("Show all categories");
    expect(searchTextInputValue()).toBe("bills");
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently All categories",
    );
    expect(rowOrder()).toEqual([
      "expense-parent",
      "expense-child",
      "expense-archived",
    ]);
  });

  it("shows only Show all categories when the type filter has no results", async () => {
    mocks.repository.categories.mockResolvedValue([
      categories[0]!,
      categories[1]!,
    ]);
    await renderScreen();

    await pressFilterButton();
    await chooseFilter("Expense");

    expect(rowOrder()).toEqual([]);
    expect(renderedText()).toContain("No matching categories");
    expect(pressableByLabelOrUndefined("Clear search")).toBeUndefined();
    expect(pressableByLabelOrUndefined("Show all categories")).toBeDefined();

    await pressByLabel("Show all categories");
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently All categories",
    );
    expect(rowOrder()).toEqual(["income-2", "income-1"]);
  });
});

describe("CategoriesScreen rows and navigation", () => {
  it("renders compact rows without color dots, icon text, or inline action buttons", async () => {
    await renderScreen();

    expect(
      root().findAll(
        (node) =>
          typeof node.props.accessibilityLabel === "string" &&
          node.props.accessibilityLabel.startsWith("Category color"),
      ),
    ).toHaveLength(0);
    expect(renderedTextContaining("Icon:")).toBe(false);
    expect(renderedTextContaining("Show categories")).toBe(false);
    expect(renderedText()).not.toContain("Category name");
    expect(renderedText()).not.toContain("Create category");
    expect(renderedText()).not.toContain("Save category changes");
    expect(allPressableLabels()).not.toEqual(
      expect.arrayContaining(["Edit Food & dining"]),
    );
    expect(allPressableLabels().some((label) => label.startsWith("Edit "))).toBe(
      false,
    );
    expect(
      allPressableLabels().some(
        (label) =>
          label.startsWith("Archive ") || label.startsWith("Restore "),
      ),
    ).toBe(false);
    expect(rowTexts("expense-1")).toHaveLength(2);
  });

  it("navigates active and inactive rows to the editor with the category id", async () => {
    await renderScreen();

    await pressByLabel("Food & dining, Standalone category · Expense · Active");
    expect(mocks.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      categoryId: "expense-1",
    });

    await pressByLabel("Gym, Standalone category · Expense · Inactive");
    expect(mocks.navigate).toHaveBeenLastCalledWith("CategoryEditor", {
      categoryId: "expense-gym",
    });
  });

  it("keeps archived rows static while their ellipsis remains available", async () => {
    await renderScreen();

    const archivedLabel =
      "Old bills, Standalone category · Expense · Archived";
    const staticRow = root()
      .findAll(
        (node) =>
          typeof node.type === "string" &&
          node.props.accessibilityLabel === archivedLabel,
      )
      .at(0);
    expect(staticRow?.type).toBe("View");
    expect(staticRow?.props.accessible).toBe(true);
    expect(
      allPressableLabels().includes(archivedLabel),
    ).toBe(false);
    expect(
      pressableByLabelOrUndefined("More actions for Old bills"),
    ).toBeDefined();

    await pressByLabel("More actions for Old bills");
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(actionModal()).toBeDefined();
    expect(
      actionModal()?.findAll(
        (node) =>
          typeof node.props.accessibilityLabel === "string" &&
          node.props.accessibilityLabel === "Actions for Old bills",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("labels ellipsis controls with the category and keeps them independent 44x44 targets", async () => {
    await renderScreen();

    const ellipsis = pressableByLabel("More actions for Bills");
    expect(ellipsis.props.style).toMatchObject({
      minWidth: 44,
      minHeight: 44,
    });
    expect(allPressableLabels()).toContain(
      "Bills, Parent category · 1 subcategory · Expense · Active",
    );

    await pressByLabel("More actions for Bills");
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(actionModal()).toBeDefined();
    expect(
      actionModal()?.findAll(
        (node) => node.props.accessibilityLabel === "Actions for Bills",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("navigates Add category to create mode without an id", async () => {
    await renderScreen();

    await pressByLabel("Add a new category");
    expect(mocks.navigate).toHaveBeenCalledWith("CategoryEditor", {});
    expect(mocks.navigate.mock.calls.at(-1)?.[1]).not.toHaveProperty(
      "categoryId",
    );
  });

  it("preserves search, filter, and list state when returning from the editor", async () => {
    await renderScreen();

    typeSearch("bills");
    await pressFilterButton();
    await chooseFilter("Expense");
    expect(rowOrder()).toEqual([
      "expense-parent",
      "expense-child",
      "expense-archived",
    ]);
    const listBefore = root()
      .findAll((node) => node.props.testID === "categories-list")
      .at(0);
    expect(listBefore).toBeDefined();

    await pressByLabel("Bills, Parent category · Expense · Active");
    expect(mocks.navigate).toHaveBeenCalledWith("CategoryEditor", {
      categoryId: "expense-parent",
    });

    // Returning from the pushed editor keeps the same screen instance mounted.
    await act(async () => {
      renderer?.update(<CategoriesScreen />);
      await Promise.resolve();
    });

    expect(searchTextInputValue()).toBe("bills");
    expect(filterButton()?.props.accessibilityLabel).toBe(
      "Filter categories, currently Expense",
    );
    expect(rowOrder()).toEqual([
      "expense-parent",
      "expense-child",
      "expense-archived",
    ]);
    const listAfter = root()
      .findAll((node) => node.props.testID === "categories-list")
      .at(0);
    expect(listAfter).toBeDefined();
    expect(listAfter?.props.key).toBeUndefined();
  });
});

describe("CategoriesScreen action sheet integration", () => {
  it("archives a category with confirmation, refresh, and toast, replacing the inline success message", async () => {
    await renderScreen();

    await pressByLabel("More actions for Food & dining");
    expect(actionModal()).toBeDefined();
    await pressByLabel("Archive Food & dining");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Archive Food & dining?");
    expect(mocks.repository.archiveCategory).not.toHaveBeenCalled();

    await confirmAlert("Archive category");
    await flush();

    expect(mocks.repository.archiveCategory).toHaveBeenCalledWith("expense-1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Category archived");
    expect(actionModal()).toBeUndefined();
    expect(
      renderedTextContaining("archived. Historical transaction labels"),
    ).toBe(false);
  });

  it("restores an archived category from its sheet with refresh and toast", async () => {
    await renderScreen();

    await pressByLabel("More actions for Old bills");
    expect(
      actionModal()?.findAll(
        (node) => node.props.accessibilityLabel === "Restore Old bills",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      actionModal()?.findAll(
        (node) => node.props.accessibilityLabel === "Archive Old bills",
      ).length,
    ).toBe(0);

    await pressByLabel("Restore Old bills");
    expect(mocks.alert.mock.calls.at(-1)?.[0]).toBe("Restore Old bills?");
    await confirmAlert("Restore category");
    await flush();

    expect(mocks.repository.unarchiveCategory).toHaveBeenCalledWith(
      "expense-archived",
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Category restored");
    expect(actionModal()).toBeUndefined();
  });

  it("passes the full-list archive blocker and keeps blocked Archive disabled", async () => {
    await renderScreen();
    typeSearch("bills");

    await pressByLabel("More actions for Bills");
    const modal = actionModal();
    expect(modal).toBeDefined();
    expect(
      modal?.findAll(
        (node) =>
          typeof node.props.children === "string" &&
          node.props.children.includes(
            "Archive is blocked until its 1 subcategory is reparented or archived.",
          ),
      ).length,
    ).toBeGreaterThan(0);
    const archive = modal
      ?.findAll(
        (node) =>
          String(node.type) === "Pressable" &&
          node.props.accessibilityLabel === "Archive Bills",
      )
      .at(0);
    expect(archive?.props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await pressByLabel("Archive Bills");
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.repository.archiveCategory).not.toHaveBeenCalled();
  });

  it("keeps the sheet open on archive failure and retries without re-confirming", async () => {
    mocks.repository.archiveCategory
      .mockRejectedValueOnce(new Error("Database is locked"))
      .mockResolvedValueOnce(undefined);
    await renderScreen();

    await pressByLabel("More actions for Food & dining");
    await pressByLabel("Archive Food & dining");
    await confirmAlert("Archive category");
    await flush();

    expect(mocks.repository.archiveCategory).toHaveBeenCalledTimes(1);
    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(actionModal()).toBeDefined();
    const alertTexts = root()
      .findAll(
        (node) =>
          node.props.accessibilityRole === "alert" &&
          typeof node.props.children === "string",
      )
      .map((node) => String(node.props.children));
    expect(alertTexts).toContain("Database is locked");
    expect(pressableByLabelOrUndefined("Retry")).toBeDefined();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.showToast).not.toHaveBeenCalled();

    await pressByLabel("Retry");
    await flush();

    expect(mocks.repository.archiveCategory).toHaveBeenCalledTimes(2);
    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Category archived");
    expect(actionModal()).toBeUndefined();
  });

  it("closes the action sheet without writing when dismissed", async () => {
    await renderScreen();

    await pressByLabel("More actions for Food & dining");
    expect(actionModal()).toBeDefined();
    await pressByLabel("Dismiss category actions");
    await flush();

    expect(actionModal()).toBeUndefined();
    expect(mocks.repository.archiveCategory).not.toHaveBeenCalled();
    expect(mocks.repository.unarchiveCategory).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.showToast).not.toHaveBeenCalled();
  });
});
