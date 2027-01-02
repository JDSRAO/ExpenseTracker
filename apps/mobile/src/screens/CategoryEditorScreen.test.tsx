import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryEditorScreen } from "./CategoryEditorScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  goBack: vi.fn(),
  dispatch: vi.fn(),
  setOptions: vi.fn(),
  showToast: vi.fn(),
  preventRemove: null as null | {
    preventRemove: boolean;
    onConfirm: (options: { data: { action: unknown } }) => void;
  },
  refresh: vi.fn(),
  repository: {
    categories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
  },
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
}));

vi.mock("@react-navigation/native", () => ({
  usePreventRemove: (
    preventRemove: boolean,
    onConfirm: (options: { data: { action: unknown } }) => void,
  ) => {
    mocks.preventRemove = { preventRemove, onConfirm };
  },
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

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>) => {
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
                title: "Category unavailable",
                description: message,
                details: message,
              });
            }
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
        return () => {
          mounted = false;
        };
      }, [load, attempt]);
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
    Card: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, props, children),
    DropdownField: ({
      label,
      options,
      selectedId,
      onSelect,
      emptyMessage,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      selectedId: string;
      onSelect: (id: string) => void;
      emptyMessage?: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, label),
        ReactModule.createElement(
          Native.Text,
          { accessibilityLabel: `${label} selected` },
          options.find((option) => option.id === selectedId)?.name ??
            emptyMessage ??
            "",
        ),
        ...options.map((option) =>
          ReactModule.createElement(
            Native.Pressable,
            {
              key: option.id,
              accessibilityLabel: `Choose ${label}: ${option.name}`,
              accessibilityState: { selected: option.id === selectedId },
              onPress: () => onSelect(option.id),
            },
            ReactModule.createElement(Native.Text, null, option.name),
          ),
        ),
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
        action ?? null,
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
    useToast: () => ({ showToast: mocks.showToast }),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20, xl: 24 },
        colors: {
          primary: "#176B45",
          danger: "#B42318",
          muted: "#667085",
        },
      },
    }),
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
    name: "Freelance",
    type: "INCOME" as const,
    color: "#1D4ED8",
    icon: "work",
    active: true,
    archived: false,
    depth: 1,
    role: "STANDALONE_LEAF" as const,
  },
  {
    id: "income-archived",
    name: "Old income",
    type: "INCOME" as const,
    color: "#1D4ED8",
    icon: "work",
    active: false,
    archived: true,
    depth: 1,
    role: "INACTIVE" as const,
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
    id: "expense-2",
    name: "Transport",
    type: "EXPENSE" as const,
    color: "#C2410C",
    icon: "transport",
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
    id: "expense-archived",
    name: "Old expense",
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

function navigation() {
  return {
    goBack: mocks.goBack,
    dispatch: mocks.dispatch,
    setOptions: mocks.setOptions,
  } as never;
}

function pressByLabel(label: string): void {
  const control = (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

function findInput(label: string) {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "TextInput")
    .find((input) => input.props.accessibilityLabel === label);
}

function findPressable(label: string) {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
}

function hasText(text: string): boolean {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .some((child) => child === text);
}

function renderedTextContaining(fragment: string): boolean {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .some((child) => typeof child === "string" && child.includes(fragment));
}

function selectedOption(label: string): string {
  const node = (renderer as TestRenderer.ReactTestRenderer).root
    .findAll(
      (item) =>
        String(item.type) === "Text" &&
        item.props.accessibilityLabel === `${label} selected`,
    )[0];
  return (node?.children ?? [])
    .filter((child): child is string => typeof child === "string")
    .join("");
}

function pressableLabelsStartingWith(prefix: string): string[] {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .map((item) => String(item.props.accessibilityLabel))
    .filter((label) => label.startsWith(prefix));
}

function hasPressableLabelPrefix(prefix: string): boolean {
  return pressableLabelsStartingWith(prefix).length > 0;
}

function alertButtons(): { text?: string; style?: string; onPress?: () => void }[] {
  return (mocks.alert.mock.calls.at(-1)?.[2] ?? []) as {
    text?: string;
    style?: string;
    onPress?: () => void;
  }[];
}

async function renderScreen(params: {
  categoryId?: string;
}): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(
      <CategoryEditorScreen
        route={{ key: "editor", name: "CategoryEditor", params }}
        navigation={navigation()}
      />,
    );
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preventRemove = null;
  mocks.repository.categories.mockResolvedValue(categories);
  mocks.repository.createCategory.mockResolvedValue(undefined);
  mocks.repository.updateCategory.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("CategoryEditorScreen create mode", () => {
  it("starts from create defaults with no color control", async () => {
    await renderScreen({});

    expect(findInput("Category name")?.props.value).toBe("");
    expect(selectedOption("Category type")).toBe("Expense");
    expect(selectedOption("Category placement")).toBe("Standalone category");
    expect(selectedOption("Category icon")).toBe("Food");
    expect(selectedOption("Category activity")).toBe("Active");
    expect(hasPressableLabelPrefix("Choose Category type:")).toBe(true);
    expect(hasText("Category color")).toBe(false);
    expect(hasPressableLabelPrefix("Choose Category color:")).toBe(false);
  });

  it("requires a category name and retains the draft after failure", async () => {
    await renderScreen({});
    act(() => findInput("Category name")?.props.onChangeText?.("   "));
    await act(async () => {
      pressByLabel("Create category");
      await Promise.resolve();
    });

    expect(mocks.repository.createCategory).not.toHaveBeenCalled();
    expect(findInput("Category name")?.props.value).toBe("   ");
    expect(renderedTextContaining("Enter a category name.")).toBe(true);
    expect(
      renderedTextContaining(
        "Check the highlighted category details and try again.",
      ),
    ).toBe(true);
  });

  it("requires a parent for a subcategory and retains the entered name", async () => {
    await renderScreen({});
    act(() => findInput("Category name")?.props.onChangeText?.("Phone"));
    act(() => pressByLabel("Choose Category placement: Subcategory"));
    await act(async () => {
      pressByLabel("Create category");
      await Promise.resolve();
    });

    expect(mocks.repository.createCategory).not.toHaveBeenCalled();
    expect(findInput("Category name")?.props.value).toBe("Phone");
    expect(
      renderedTextContaining(
        "Choose a parent category for this subcategory.",
      ),
    ).toBe(true);
  });

  it("creates a category with icon and no color, then shows toast and returns", async () => {
    await renderScreen({});
    act(() =>
      findInput("Category name")?.props.onChangeText?.("  Contract work  "),
    );
    act(() => pressByLabel("Choose Category type: Income"));
    act(() => pressByLabel("Choose Category placement: Subcategory"));
    act(() => pressByLabel("Choose Parent category: Salary"));
    act(() => pressByLabel("Choose Category icon: Work"));
    act(() => pressByLabel("Choose Category activity: Inactive"));

    await act(async () => {
      pressByLabel("Create category");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.createCategory).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Contract work",
      type: "INCOME",
      parentId: "income-1",
      icon: "work",
      active: false,
    });
    expect(mocks.repository.createCategory.mock.calls[0]?.[0]).not.toHaveProperty(
      "color",
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Category created");
    expect(mocks.goBack).toHaveBeenCalledOnce();
    expect(mocks.alert).not.toHaveBeenCalled();
  });
});

describe("CategoryEditorScreen edit mode", () => {
  it("loads the category, keeps type read-only, and has no color field", async () => {
    await renderScreen({ categoryId: "expense-1" });

    expect(findInput("Category name")?.props.value).toBe("Food & dining");
    expect(selectedOption("Category icon")).toBe("Food");
    expect(selectedOption("Category activity")).toBe("Active");
    expect(hasText("Category type")).toBe(true);
    expect(hasText("Expense")).toBe(true);
    expect(
      hasText("Type cannot be changed after creation, to preserve history."),
    ).toBe(true);
    expect(hasPressableLabelPrefix("Choose Category type:")).toBe(false);
    expect(hasText("Category color")).toBe(false);
    expect(hasPressableLabelPrefix("Choose Category color:")).toBe(false);
  });

  it("updates the category without sending color, shows toast, and returns", async () => {
    await renderScreen({ categoryId: "expense-1" });
    act(() => findInput("Category name")?.props.onChangeText?.("Meals"));

    await act(async () => {
      pressByLabel("Save category changes");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.updateCategory).toHaveBeenCalledWith({
      id: "expense-1",
      name: "Meals",
      type: "EXPENSE",
      parentId: "",
      icon: "food",
      active: true,
    });
    expect(mocks.repository.updateCategory.mock.calls[0]?.[0]).not.toHaveProperty(
      "color",
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Category updated");
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });
});

describe("CategoryEditorScreen parent rules", () => {
  it("offers only eligible standalone same-type parents for a new subcategory", async () => {
    await renderScreen({});
    act(() => pressByLabel("Choose Category placement: Subcategory"));

    expect(pressableLabelsStartingWith("Choose Parent category:")).toEqual([
      "Choose Parent category: Food & dining",
      "Choose Parent category: Transport",
    ]);
  });

  it("excludes the edited category from its own parent choices", async () => {
    await renderScreen({ categoryId: "expense-1" });
    act(() => pressByLabel("Choose Category placement: Subcategory"));

    expect(pressableLabelsStartingWith("Choose Parent category:")).toEqual([
      "Choose Parent category: Transport",
    ]);
  });

  it("keeps the currently selected parent visible even when it has live children", async () => {
    await renderScreen({ categoryId: "expense-child" });

    expect(selectedOption("Category placement")).toBe("Subcategory");
    expect(selectedOption("Parent category")).toBe("Bills");
    expect(pressableLabelsStartingWith("Choose Parent category:")).toEqual([
      "Choose Parent category: Food & dining",
      "Choose Parent category: Transport",
      "Choose Parent category: Bills",
    ]);
  });

  it("locks placement and parent controls when the category has live children", async () => {
    await renderScreen({ categoryId: "expense-parent" });

    expect(
      renderedTextContaining(
        "This category has 1 subcategory. Reparent or archive them before changing its placement.",
      ),
    ).toBe(true);
    expect(hasPressableLabelPrefix("Choose Category placement:")).toBe(false);
    expect(hasPressableLabelPrefix("Choose Parent category:")).toBe(false);
  });

  it("confirms before moving a subcategory and updates without color only after confirmation", async () => {
    await renderScreen({ categoryId: "expense-child" });
    act(() => pressByLabel("Choose Parent category: Food & dining"));
    await act(async () => {
      pressByLabel("Save category changes");
      await Promise.resolve();
    });

    expect(mocks.repository.updateCategory).not.toHaveBeenCalled();
    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Move Electricity?");
    expect(mocks.alert.mock.calls[0]?.[1]).toContain(
      "Electricity will move to under Food & dining.",
    );
    expect(
      alertButtons().find((button) => button.text === "Move category")?.onPress,
    ).toBeDefined();

    await act(async () => {
      alertButtons()
        .find((button) => button.text === "Move category")
        ?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.updateCategory).toHaveBeenCalledWith({
      id: "expense-child",
      name: "Electricity",
      type: "EXPENSE",
      parentId: "expense-1",
      icon: "home",
      active: true,
    });
    expect(mocks.repository.updateCategory.mock.calls[0]?.[0]).not.toHaveProperty(
      "color",
    );
    expect(mocks.showToast).toHaveBeenCalledWith("Category updated");
  });
});

describe("CategoryEditorScreen loading and recovery states", () => {
  it("shows loading while the category list is loading", async () => {
    mocks.repository.categories.mockReturnValueOnce(new Promise(() => undefined));
    await renderScreen({ categoryId: "expense-1" });

    expect(hasText("Loading category")).toBe(true);
    expect(findInput("Category name")).toBeUndefined();
  });

  it("shows a load failure with retry and recovers after retrying", async () => {
    mocks.repository.categories.mockRejectedValueOnce(
      new Error("Category list could not be read."),
    );
    await renderScreen({ categoryId: "expense-1" });

    expect(hasText("Category unavailable")).toBe(true);
    expect(renderedTextContaining("Category list could not be read.")).toBe(true);
    expect(findPressable("Save category changes")).toBeUndefined();

    await act(async () => {
      pressByLabel("Try again");
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(findInput("Category name")?.props.value).toBe("Food & dining");
  });

  it("shows a missing-category recovery state and blocks save", async () => {
    await renderScreen({ categoryId: "missing-id" });

    expect(hasText("Category unavailable")).toBe(true);
    expect(
      renderedTextContaining(
        "This category is no longer available. Return to Manage categories and refresh.",
      ),
    ).toBe(true);
    expect(findPressable("Save category changes")).toBeUndefined();
    expect(findPressable("Create category")).toBeUndefined();

    act(() => pressByLabel("Back to categories"));
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("shows an archived-category recovery state and blocks save", async () => {
    await renderScreen({ categoryId: "expense-archived" });

    expect(hasText("Category archived")).toBe(true);
    expect(
      renderedTextContaining(
        "This category is archived and cannot be edited. Restore it from Manage categories before making changes.",
      ),
    ).toBe(true);
    expect(findPressable("Save category changes")).toBeUndefined();
    expect(findPressable("Create category")).toBeUndefined();

    act(() => pressByLabel("Back to categories"));
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });
});

describe("CategoryEditorScreen leaving, busy guard, and failures", () => {
  it("keeps the native back control visible", async () => {
    await renderScreen({});

    const lastOptions = mocks.setOptions.mock.calls.at(-1)?.[0] as
      | Record<string, unknown>
      | undefined;
    expect(lastOptions).toBeDefined();
    expect(lastOptions).not.toHaveProperty("headerBackVisible", false);
    expect(lastOptions).not.toHaveProperty("headerLeft");
  });

  it("asks before discarding when native back is used with unsaved changes", async () => {
    await renderScreen({ categoryId: "expense-1" });
    act(() => findInput("Category name")?.props.onChangeText?.("Renamed category"));
    expect(mocks.preventRemove?.preventRemove).toBe(true);

    const action = { type: "GO_BACK" };
    act(() =>
      mocks.preventRemove?.onConfirm({ data: { action } }),
    );

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Discard unsaved changes?");
    expect(mocks.alert.mock.calls[0]?.[1]).toContain("saved category");
    expect(mocks.dispatch).not.toHaveBeenCalled();

    act(() =>
      alertButtons()
        .find((button) => button.text === "Discard changes")
        ?.onPress?.(),
    );

    expect(mocks.dispatch).toHaveBeenCalledWith(action);
    expect(mocks.repository.updateCategory).not.toHaveBeenCalled();
  });

  it("keeps the draft when the discard prompt is cancelled", async () => {
    await renderScreen({ categoryId: "expense-1" });
    act(() => findInput("Category name")?.props.onChangeText?.("Renamed category"));
    const action = { type: "GO_BACK" };
    act(() => mocks.preventRemove?.onConfirm({ data: { action } }));
    act(() =>
      alertButtons()
        .find((button) => button.text === "Keep editing")
        ?.onPress?.(),
    );

    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(findInput("Category name")?.props.value).toBe("Renamed category");
  });

  it("does not prompt on clean back and exits immediately", async () => {
    await renderScreen({});
    expect(mocks.preventRemove?.preventRemove).toBe(false);

    act(() => pressByLabel("Cancel"));
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("ignores a second save tap in the same frame so the category saves once", async () => {
    mocks.repository.updateCategory.mockReturnValueOnce(
      new Promise(() => undefined),
    );
    await renderScreen({ categoryId: "expense-1" });
    act(() => findInput("Category name")?.props.onChangeText?.("Saving category"));

    await act(async () => {
      pressByLabel("Save category changes");
      pressByLabel("Save category changes");
      await Promise.resolve();
    });

    expect(mocks.repository.updateCategory).toHaveBeenCalledOnce();
  });

  it("shows a save failure inline with alert semantics and retains the draft", async () => {
    mocks.repository.updateCategory.mockRejectedValueOnce(
      new Error("The category could not be written."),
    );
    await renderScreen({ categoryId: "expense-1" });
    act(() => findInput("Category name")?.props.onChangeText?.("Failed rename"));

    await act(async () => {
      pressByLabel("Save category changes");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(findInput("Category name")?.props.value).toBe("Failed rename");
    expect(
      (renderer as TestRenderer.ReactTestRenderer).root
        .findAll(
          (node) =>
            String(node.type) === "Text" &&
            node.props.accessibilityRole === "alert" &&
            node.children.some(
              (child) =>
                typeof child === "string" &&
                child.includes("The category could not be written."),
            ),
        )
        .length,
    ).toBeGreaterThan(0);
    expect(mocks.showToast).not.toHaveBeenCalled();
    expect(mocks.goBack).not.toHaveBeenCalled();
  });
});
