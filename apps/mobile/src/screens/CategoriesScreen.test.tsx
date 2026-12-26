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
  },
  {
    id: "income-2",
    name: "Other income",
    type: "INCOME" as const,
    color: "#1D4ED8",
    icon: "work",
    active: true,
    archived: false,
  },
  {
    id: "expense-1",
    name: "Food & dining",
    type: "EXPENSE" as const,
    color: "#B45309",
    icon: "food",
    active: true,
    archived: false,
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
    .filter((label) => label.endsWith(" category"));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.categories.mockResolvedValue(categories);
  mocks.repository.createCategory.mockResolvedValue(undefined);
  mocks.repository.updateCategory.mockResolvedValue(undefined);
  mocks.repository.archiveCategory.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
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
    expect(categoryCards(root)).toEqual([
      "Salary income category",
      "Other income income category",
      "Food & dining expense category",
    ]);

    act(() => pressByLabel(root, "Choose Show categories: Income"));
    expect(categoryCards(root)).toEqual([
      "Salary income category",
      "Other income income category",
    ]);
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
