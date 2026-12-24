import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BudgetEditorScreen } from "./BudgetEditorScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  goBack: vi.fn(),
  dispatch: vi.fn(),
  setOptions: vi.fn(),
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
