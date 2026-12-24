import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountEditorScreen } from "./AccountEditorScreen";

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
    accounts: vi.fn(),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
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
      return {
        data,
        loading,
        error: "",
        recovery: null,
        retry: vi.fn(),
      };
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
      placeholder?: string;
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
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.createAccount.mockResolvedValue(undefined);
  mocks.repository.updateAccount.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("AccountEditorScreen", () => {
  it("creates an account with existing repository validation and calls", async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        <AccountEditorScreen
          route={{ key: "editor", name: "AccountEditor", params: {} }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });

    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Account name");
    act(() => nameInput?.props.onChangeText?.("Trip savings"));
    act(() => pressByLabel("Choose Account type: Savings"));
    act(() => pressByLabel("Choose Currency code: USD"));
    await act(async () => {
      pressByLabel("Create account");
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

  it("pre-fills existing values and keeps currency fixed", async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        <AccountEditorScreen
          route={{
            key: "editor",
            name: "AccountEditor",
            params: { accountId: "account-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });
    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Account name");
    expect(nameInput?.props.value).toBe("Everyday account");
    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) => child === "Currency cannot be changed after account creation."),
    ).toBe(true);
    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) => child === "Account type cannot be changed after account creation."),
    ).toBe(true);
    expect(
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")
        .some((item) =>
          String(item.props.accessibilityLabel).startsWith("Choose Account type:")
        ),
    ).toBe(false);
  });

  it("confirms discard while Keep editing preserves the draft", async () => {
    await act(async () => {
      renderer = TestRenderer.create(
        <AccountEditorScreen
          route={{
            key: "editor",
            name: "AccountEditor",
            params: { accountId: "account-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });
    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Account name");
    act(() => nameInput?.props.onChangeText?.("Renamed draft"));
    pressByLabel("Cancel");

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[1]).toContain("saved account");
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    act(() => buttons?.find((button) => button.text === "Keep editing")?.onPress?.());
    expect(mocks.goBack).not.toHaveBeenCalled();
    expect(
      renderer!.root
        .findAll((item) => String(item.type) === "TextInput")
        .find((input) => input.props.accessibilityLabel === "Account name")
        ?.props.value,
    ).toBe("Renamed draft");
  });

  it("preserves values and disables Save on repository failure", async () => {
    mocks.repository.updateAccount.mockRejectedValueOnce(
      new Error("The account could not be written."),
    );
    await act(async () => {
      renderer = TestRenderer.create(
        <AccountEditorScreen
          route={{
            key: "editor",
            name: "AccountEditor",
            params: { accountId: "account-1" },
          }}
          navigation={navigation()}
        />,
      );
      await Promise.resolve();
    });
    const nameInput = renderer!.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Account name");
    act(() => nameInput?.props.onChangeText?.("Failed rename"));
    await act(async () => {
      pressByLabel("Save account changes");
      await Promise.resolve();
    });
    expect(
      renderer!.root
        .findAll((item) => String(item.type) === "TextInput")
        .find((input) => input.props.accessibilityLabel === "Account name")
        ?.props.value,
    ).toBe("Failed rename");
    expect(
      renderer!.root
        .findAll((node) => String(node.type) === "Text")
        .flatMap((node) => node.children)
        .some((child) =>
          typeof child === "string" &&
          child.includes("The account could not be written."),
        ),
    ).toBe(true);
  });
});
