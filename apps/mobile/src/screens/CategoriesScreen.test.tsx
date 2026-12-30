import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoriesScreen } from "./CategoriesScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  repository: {
    categories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    archiveCategory: vi.fn(),
    unarchiveCategory: vi.fn(),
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
      ...props
    }: {
      children?: React.ReactNode;
      accessibilityRole?: string;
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
      selectedId,
      onSelect,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      selectedId: string;
      onSelect: (id: string) => void;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(
          Native.Text,
          null,
          options.find((option) => option.id === selectedId)?.name ?? "",
        ),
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
      maxLength?: number;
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
        colors: { primary: "#176B45", danger: "#B42318", muted: "#667085" },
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
              setError(
                cause instanceof Error ? cause.message : "Could not load.",
              );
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
        retry: () => undefined,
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
];

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("CategoriesScreen header", () => {
  it("renders no in-body title; the native header is the only title", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    expect(renderedText(renderer!)).not.toContain("Categories");
  });
});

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

function categoryCards(root: TestRenderer.ReactTestRenderer): string[] {
  return root.root
    .findAll((item) => String(item.type) === "View")
    .map((item) => item.props.accessibilityLabel)
    .filter((label): label is string => typeof label === "string")
    .filter((label) => label.includes(", "));
}

function categoryNames(root: TestRenderer.ReactTestRenderer): string[] {
  return categoryCards(root).map((label) => label.split(", ")[0] ?? "");
}

function renderedTextContaining(
  root: TestRenderer.ReactTestRenderer,
  fragment: string,
): boolean {
  return renderedText(root).some((text) => text.includes(fragment));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.categories.mockResolvedValue(categories);
  mocks.repository.createCategory.mockResolvedValue(undefined);
  mocks.repository.updateCategory.mockResolvedValue(undefined);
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

describe("CategoriesScreen hierarchy", () => {
  it("shows parents with their subcategories and explains each role", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    expect(renderedTextContaining(root, "Parent category · 1 subcategory")).toBe(
      true,
    );
    expect(renderedTextContaining(root, "Subcategory of Bills")).toBe(true);
    expect(renderedTextContaining(root, "Standalone category")).toBe(true);
    expect(categoryCards(root)).toContain(
      "Electricity, Subcategory, Expense, Active",
    );
  });

  it("creates a standalone category by default, with no parent", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new category"));
    expect(
      root.root
        .findAll((item) => String(item.type) === "Pressable")
        .some((item) =>
          String(item.props.accessibilityLabel).startsWith(
            "Choose Parent category:",
          ),
        ),
    ).toBe(false);

    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Category name");
    act(() => nameInput?.props.onChangeText?.("Gifts given"));
    await act(async () => {
      pressByLabel(root, "Create category");
      await Promise.resolve();
    });
    expect(mocks.repository.createCategory).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Gifts given", parentId: "" }),
    );
  });

  it("offers only standalone categories without subcategories as parents", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new category"));
    act(() => pressByLabel(root, "Choose Category placement: Subcategory"));
    expect(
      root.root
        .findAll((item) => String(item.type) === "Pressable")
        .map((item) => item.props.accessibilityLabel),
    ).toEqual(
      expect.arrayContaining(["Choose Parent category: Food & dining"]),
    );
    const offered = root.root
      .findAll((item) => String(item.type) === "Pressable")
      .map((item) => String(item.props.accessibilityLabel));
    expect(offered).not.toContain("Choose Parent category: Bills");
    expect(offered).not.toContain("Choose Parent category: Electricity");
    expect(offered).not.toContain("Choose Parent category: Salary");
  });

  it("asks for a parent before saving a subcategory", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new category"));
    act(() => pressByLabel(root, "Choose Category placement: Subcategory"));
    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Category name");
    act(() => nameInput?.props.onChangeText?.("Phone"));
    await act(async () => {
      pressByLabel(root, "Create category");
      await Promise.resolve();
    });
    expect(mocks.repository.createCategory).not.toHaveBeenCalled();
    expect(
      renderedTextContaining(root, "Choose a parent category for this subcategory."),
    ).toBe(true);
  });

  it("disables archiving a parent and states the reason", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    const archive = root.root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) => item.props.accessibilityLabel === "Archive Bills");
    expect(archive?.props.disabled).toBe(true);
    expect(
      renderedTextContaining(
        root,
        "Archive is blocked until its 1 subcategory is reparented or archived.",
      ),
    ).toBe(true);
  });

  it("confirms before moving a subcategory and saves only after confirmation", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit Electricity"));
    act(() => pressByLabel(root, "Choose Parent category: Food & dining"));
    await act(async () => {
      pressByLabel(root, "Save category changes");
      await Promise.resolve();
    });
    expect(mocks.repository.updateCategory).not.toHaveBeenCalled();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Move Electricity?");

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Move category")?.onPress?.();
      await Promise.resolve();
    });
    expect(mocks.repository.updateCategory).toHaveBeenCalledWith(
      expect.objectContaining({ id: "expense-child", parentId: "expense-1" }),
    );
  });

  it("shows the repository rejection when a reparent is refused", async () => {
    mocks.repository.updateCategory.mockRejectedValueOnce(
      new Error("A subcategory cannot be placed under another subcategory."),
    );
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit Electricity"));
    act(() => pressByLabel(root, "Choose Parent category: Food & dining"));
    await act(async () => {
      pressByLabel(root, "Save category changes");
      await Promise.resolve();
    });
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Move category")?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      renderedTextContaining(
        root,
        "A subcategory cannot be placed under another subcategory.",
      ),
    ).toBe(true);
  });

  it("hides placement controls for a parent that still has subcategories", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit Bills"));
    expect(
      renderedTextContaining(root, "This category has 1 subcategory"),
    ).toBe(true);
    expect(
      root.root
        .findAll((item) => String(item.type) === "Pressable")
        .some((item) =>
          String(item.props.accessibilityLabel).startsWith(
            "Choose Category placement:",
          ),
        ),
    ).toBe(false);
  });
});

describe("CategoriesScreen lifecycle", () => {
  it("creates an offline income category with parent, color, icon, and active state", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new category"));

    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Category name");
    if (!nameInput) throw new Error("Category name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("  Contract work  "));
    act(() => pressByLabel(root, "Choose Category type: Income"));
    act(() => pressByLabel(root, "Choose Category placement: Subcategory"));
    act(() => pressByLabel(root, "Choose Parent category: Salary"));
    act(() => pressByLabel(root, "Choose Category color: Blue"));
    act(() => pressByLabel(root, "Choose Category icon: Work"));
    act(() => pressByLabel(root, "Choose Category activity: Inactive"));

    await act(async () => {
      pressByLabel(root, "Create category");
      await Promise.resolve();
    });
    expect(mocks.repository.createCategory).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Contract work",
      type: "INCOME",
      parentId: "income-1",
      color: "#1D4ED8",
      icon: "work",
      active: false,
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("edits a seeded default category without changing its type", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit Food & dining"));

    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Category name");
    if (!nameInput) throw new Error("Category name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("Meals"));

    await act(async () => {
      pressByLabel(root, "Save category changes");
      await Promise.resolve();
    });
    expect(mocks.repository.updateCategory).toHaveBeenCalledWith({
      id: "expense-1",
      name: "Meals",
      type: "EXPENSE",
      parentId: "",
      color: "#B45309",
      icon: "food",
      active: true,
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("filters income and expense categories distinctly", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    expect(categoryNames(root)).toEqual([
      "Other income",
      "Salary",
      "Bills",
      "Electricity",
      "Food & dining",
    ]);

    act(() => pressByLabel(root, "Choose Show categories: Income"));
    expect(categoryNames(root)).toEqual(["Other income", "Salary"]);
  });

  it("requires confirmation before archiving and preserves history", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Archive Food & dining"));
    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.repository.archiveCategory).not.toHaveBeenCalled();
    expect(mocks.alert.mock.calls[0]?.[1]).toContain(
      "category label will remain unchanged",
    );

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find(
      (button) => button.text === "Archive category",
    );
    expect(confirm).toBeDefined();
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
    });
    expect(mocks.repository.archiveCategory).toHaveBeenCalledWith("expense-1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("restores an archived category through a confirmed action", async () => {
    mocks.repository.categories.mockResolvedValue([
      ...categories,
      {
        id: "archived-expense",
        name: "Old category",
        type: "EXPENSE" as const,
        color: "#B45309",
        icon: "food",
        active: false,
        archived: true,
        depth: 1,
        role: "INACTIVE" as const,
      },
    ]);
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Restore Old category"));
    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.repository.unarchiveCategory).not.toHaveBeenCalled();
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Restore category")?.onPress?.();
      await Promise.resolve();
    });
    expect(mocks.repository.unarchiveCategory).toHaveBeenCalledWith("archived-expense");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("surfaces the persistence error when a category with children cannot be archived", async () => {
    mocks.repository.archiveCategory.mockRejectedValueOnce(
      new Error("A category with non-archived children cannot be archived. Reparent or archive its children first."),
    );
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Archive Food & dining"));
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find(
      (button) => button.text === "Archive category",
    );
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      root.root
        .findAll((node) => String(node.type) === "Text")
        .some((node) =>
          node.children.some(
            (child) =>
              typeof child === "string" &&
              child.includes("Reparent or archive its children first."),
          ),
        ),
    ).toBe(true);
  });

  it("keeps an invalid category name in the form for correction", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<CategoriesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add a new category"));
    act(() => pressByLabel(root, "Create category"));
    expect(mocks.repository.createCategory).not.toHaveBeenCalled();
    expect(
      root.root
        .findAll((node) => String(node.type) === "Text")
        .some((node) =>
          node.children.some(
            (child) =>
              typeof child === "string" &&
              child.includes("Enter a category name."),
          ),
        ),
    ).toBe(true);
  });
});
