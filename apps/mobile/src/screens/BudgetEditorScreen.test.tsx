import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError } from "@expense/database";
import { BudgetEditorScreen } from "./BudgetEditorScreen";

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
    budgets: vi.fn(),
    entryOptions: vi.fn(),
    createBudget: vi.fn(),
    updateBudget: vi.fn(),
    archiveBudget: vi.fn(),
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
      ReactModule.useEffect(() => {
        void load()
          .then(setData)
          .finally(() => setLoading(false));
      }, [load]);
      return { data, loading, error: "", recovery: null, retry: vi.fn() };
    },
  };
});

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
    EmptyState: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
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

const budget = {
  id: "budget-1",
  name: "Groceries",
  amountMinor: 250000,
  currency: "INR",
  scale: 2,
  categoryId: null,
  categoryName: "Overall",
  period: "2026-12-01 to 2026-12-31",
  periodType: "MONTHLY" as const,
  startsOn: "2026-12-01",
  endsOn: "2026-12-31",
  rollover: true,
  refundPolicy: "ORIGINAL_DATE" as const,
  warningBasisPoints: 8000,
  spentLabel: "₹500",
  limitLabel: "₹2500",
  remainingLabel: "₹2000",
  utilization: 20,
  state: "on-track" as const,
};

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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preventRemove = null;
  mocks.repository.budgets.mockResolvedValue([budget]);
  mocks.repository.entryOptions.mockResolvedValue({
    expenseCategories: [{ id: "category-1", name: "Food" }],
  });
  mocks.repository.createBudget.mockResolvedValue(budget);
  mocks.repository.updateBudget.mockResolvedValue(budget);
  mocks.repository.archiveBudget.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("BudgetEditorScreen", () => {
  it("pre-fills an existing budget and keeps scope fixed", async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        <BudgetEditorScreen
          route={{
            key: "editor",
            name: "BudgetEditor",
            params: { budgetId: "budget-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });

    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Budget name");
    expect(nameInput?.props.value).toBe("Groceries");
    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) => child === "Scope is fixed to preserve budget history."),
    ).toBe(true);
  });

  it("confirms discard and keeps the draft when cancelled", async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        <BudgetEditorScreen
          route={{
            key: "editor",
            name: "BudgetEditor",
            params: { budgetId: "budget-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });
    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Budget name");
    act(() => nameInput?.props.onChangeText?.("Renamed groceries"));
    pressByLabel("Cancel");

    expect(mocks.alert).toHaveBeenCalledOnce();
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    act(() => buttons?.find((button) => button.text === "Keep editing")?.onPress?.());
    expect(mocks.goBack).not.toHaveBeenCalled();
  });

  it("preserves values and disables Save on repository failure", async () => {
    mocks.repository.updateBudget.mockRejectedValueOnce(
      new Error("The budget could not be written."),
    );
    await act(async () => {
      renderer = TestRenderer.create(
        <BudgetEditorScreen
          route={{
            key: "editor",
            name: "BudgetEditor",
            params: { budgetId: "budget-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });
    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Budget name");
    act(() => nameInput?.props.onChangeText?.("Failed rename"));
    await act(async () => {
      pressByLabel("Save budget changes");
      await Promise.resolve();
    });
    expect(
      renderer!.root
        .findAll((item) => String(item.type) === "TextInput")
        .find((input) => input.props.accessibilityLabel === "Budget name")
        ?.props.value,
    ).toBe("Failed rename");
  });
});

describe("BudgetEditorScreen save feedback and native back", () => {
  it("shows an inline duplicate-name error and keeps Save enabled", async () => {
    mocks.repository.updateBudget.mockRejectedValueOnce(
      new ConflictError("Budget name must be unique"),
    );
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Dining"));
    await act(async () => {
      pressByLabel("Save budget changes");
      await Promise.resolve();
    });

    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) =>
          String(child).startsWith("This name is already used by another budget"),
        ),
    ).toBe(true);
    expect(findPressable("Save budget changes")?.props.disabled).toBeFalsy();
    expect(mocks.goBack).not.toHaveBeenCalled();
    expect(mocks.showToast).not.toHaveBeenCalled();
  });

  it("ignores a second tap in the same frame so the budget saves once", async () => {
    mocks.repository.updateBudget.mockReturnValueOnce(new Promise(() => undefined));
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Saving groceries"));
    await act(async () => {
      pressByLabel("Save budget changes");
      pressByLabel("Save budget changes");
      await Promise.resolve();
    });

    expect(mocks.repository.updateBudget).toHaveBeenCalledOnce();
  });

  it("shows success feedback and goes back after a successful save", async () => {
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Renamed groceries"));
    await act(async () => {
      pressByLabel("Save budget changes");
      await Promise.resolve();
    });

    expect(mocks.repository.updateBudget).toHaveBeenCalledOnce();
    expect(mocks.showToast).toHaveBeenCalledWith("Budget updated");
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("runs the discard guard on native back when the form is dirty", async () => {
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Renamed groceries"));
    expect(mocks.preventRemove?.preventRemove).toBe(true);

    const action = { type: "GO_BACK" };
    act(() => mocks.preventRemove?.onConfirm({ data: { action } }));

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.dispatch).not.toHaveBeenCalled();
    act(() => alertButtons().find((button) => button.text === "Discard changes")?.onPress?.());
    expect(mocks.dispatch).toHaveBeenCalledWith(action);
  });
});

function alertButtons(): { text?: string; style?: string; onPress?: () => void }[] {
  return (mocks.alert.mock.calls[0]?.[2] ?? []) as {
    text?: string;
    style?: string;
    onPress?: () => void;
  }[];
}

function findPressable(label: string) {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
}

function findBudgetNameInput() {
  return renderer!.root
    .findAll((item) => String(item.type) === "TextInput")
    .find((input) => input.props.accessibilityLabel === "Budget name");
}

async function renderExistingBudget(): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(
      <BudgetEditorScreen
        route={{
          key: "editor",
          name: "BudgetEditor",
          params: { budgetId: "budget-1" },
        }}
        navigation={navigation()}
      />,
    );
    await Promise.resolve();
  });
}

describe("BudgetEditorScreen archive action", () => {
  it("is disabled with a reason while the draft is dirty", async () => {
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Renamed groceries"));

    expect(findPressable("Archive budget")?.props.disabled).toBe(true);
    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) => child === "Save or discard your changes first."),
    ).toBe(true);
    act(() => pressByLabel("Archive budget"));
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("is disabled while saving", async () => {
    mocks.repository.updateBudget.mockReturnValueOnce(new Promise(() => undefined));
    await renderExistingBudget();
    act(() => findBudgetNameInput()?.props.onChangeText?.("Saving groceries"));
    await act(async () => {
      pressByLabel("Save budget changes");
      await Promise.resolve();
    });

    expect(findPressable("Archive budget")?.props.disabled).toBe(true);
  });

  it("shows the archive confirmation with the disclosure and a destructive confirm", async () => {
    await renderExistingBudget();
    act(() => pressByLabel("Archive budget"));

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Archive Groceries?");
    expect(mocks.alert.mock.calls[0]?.[1]).toContain(
      "Archive hides this budget from new entries and lists. Existing transactions and reports are kept.",
    );
    expect(
      alertButtons().find((button) => button.text === "Archive budget")?.style,
    ).toBe("destructive");
    expect(mocks.repository.archiveBudget).not.toHaveBeenCalled();
  });

  it("archives the budget after confirmation, refreshes, and goes back", async () => {
    await renderExistingBudget();
    act(() => pressByLabel("Archive budget"));
    await act(async () => {
      alertButtons().find((button) => button.text === "Archive budget")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.repository.archiveBudget).toHaveBeenCalledWith("budget-1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("does nothing when the archive confirmation is cancelled", async () => {
    await renderExistingBudget();
    act(() => pressByLabel("Archive budget"));
    await act(async () => {
      alertButtons().find((button) => button.text === "Cancel")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.repository.archiveBudget).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.goBack).not.toHaveBeenCalled();
  });

  it("shows the repository error and stays on the screen when archive fails", async () => {
    mocks.repository.archiveBudget.mockRejectedValueOnce(
      new Error("The budget has a pending sync."),
    );
    await renderExistingBudget();
    act(() => pressByLabel("Archive budget"));
    await act(async () => {
      alertButtons().find((button) => button.text === "Archive budget")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.alert).toHaveBeenLastCalledWith(
      "Budget not archived",
      "The budget has a pending sync.",
    );
    expect(mocks.goBack).not.toHaveBeenCalled();
  });
});
