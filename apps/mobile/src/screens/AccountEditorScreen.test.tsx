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
  workspaceCurrency: "INR",
  repository: {
    accounts: vi.fn(),
    createAccount: vi.fn(),
    updateAccount: vi.fn(),
    openingEquityAccounts: vi.fn(),
    setOpeningBalance: vi.fn(),
    archiveAccount: vi.fn(),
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
    workspace: {
      id: "workspace-1",
      name: "Personal",
      currency: mocks.workspaceCurrency,
    },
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

const GO_BACK_ACTION = { type: "GO_BACK" } as const;

// Models the removal pipeline: a removal goes through the last-rendered
// usePreventRemove guard, as react-navigation's beforeRemove listener does.
// A dispatch issued from inside the guard callback is let through, matching
// the screen's "leaving" path.
let insideGuard = false;
function leave(action: unknown): void {
  const guard = mocks.preventRemove;
  if (guard?.preventRemove && !insideGuard) {
    insideGuard = true;
    try {
      guard.onConfirm({ data: { action } });
    } finally {
      insideGuard = false;
    }
    return;
  }
  mocks.goBack(action);
}

function pressNativeBack(): void {
  leave(GO_BACK_ACTION);
}

function navigation() {
  return {
    goBack: () => leave(GO_BACK_ACTION),
    dispatch: (action: unknown) => {
      mocks.dispatch(action);
      leave(action);
    },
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
  mocks.workspaceCurrency = "INR";
  mocks.repository.accounts.mockResolvedValue([account]);
  mocks.repository.createAccount.mockResolvedValue(undefined);
  mocks.repository.updateAccount.mockResolvedValue(undefined);
  mocks.repository.openingEquityAccounts.mockResolvedValue([
    { id: "equity-1", name: "Opening equity", currency: "INR" },
  ]);
  mocks.repository.setOpeningBalance.mockResolvedValue(undefined);
  mocks.repository.archiveAccount.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

function renderEditAccount(): void {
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
}

function findInput(label: string) {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "TextInput")
    .find((input) => input.props.accessibilityLabel === label);
}

function hasText(text: string): boolean {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((node) => String(node.type) === "Text")
    .flatMap((node) => node.children)
    .some((child) => child === text);
}

function openingButtonDisabled(): boolean {
  const control = (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === "Post opening balance");
  if (!control) throw new Error("Opening balance button not found");
  return Boolean(control.props.disabled);
}

async function renderAndSettle(): Promise<void> {
  await act(async () => {
    renderEditAccount();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("AccountEditorScreen leaving the screen", () => {
  function discardButton(): (() => void) | undefined {
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    return buttons?.find((button) => button.text === "Discard changes")?.onPress;
  }

  it("keeps the native back control visible", async () => {
    await renderAndSettle();
    const lastOptions = mocks.setOptions.mock.calls.at(-1)?.[0] as
      | Record<string, unknown>
      | undefined;

    expect(lastOptions).toBeDefined();
    expect(lastOptions).not.toHaveProperty("headerBackVisible", false);
    expect(lastOptions).not.toHaveProperty("headerLeft");
  });

  it("asks before discarding when native back is used with unsaved changes", async () => {
    await renderAndSettle();
    act(() => findInput("Account name")?.props.onChangeText?.("Renamed draft"));

    act(() => pressNativeBack());
    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Discard unsaved changes?");
    expect(mocks.goBack).not.toHaveBeenCalled();

    act(() => discardButton()?.());
    expect(mocks.goBack).toHaveBeenCalledOnce();
    expect(mocks.repository.updateAccount).not.toHaveBeenCalled();
  });

  it("does not guard native back when the draft is clean", async () => {
    await renderAndSettle();

    act(() => pressNativeBack());
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("Cancel exits immediately when the draft is clean", async () => {
    await renderAndSettle();

    act(() => pressByLabel("Cancel"));
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.goBack).toHaveBeenCalledOnce();
    expect(mocks.repository.updateAccount).not.toHaveBeenCalled();
  });

  it("exits without the discard prompt after a successful save", async () => {
    await renderAndSettle();
    act(() => findInput("Account name")?.props.onChangeText?.("Renamed draft"));

    await act(async () => {
      pressByLabel("Save account changes");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.repository.updateAccount).toHaveBeenCalledOnce();
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });
});

describe("AccountEditorScreen opening balance", () => {
  it("disables posting and explains when there is no single opening-equity account", async () => {
    mocks.repository.openingEquityAccounts.mockResolvedValue([]);
    await renderAndSettle();
    act(() => findInput("Opening balance amount in INR")?.props.onChangeText?.("100"));

    expect(openingButtonDisabled()).toBe(true);
    expect(
      hasText("Create one opening-equity account to record opening balances."),
    ).toBe(true);
  });

  it("disables posting and asks for a non-zero amount when the amount is zero", async () => {
    await renderAndSettle();
    act(() => findInput("Opening balance amount in INR")?.props.onChangeText?.("0.00"));

    expect(openingButtonDisabled()).toBe(true);
    expect(hasText("Enter a non-zero amount.")).toBe(true);
  });

  it("disables posting until the account draft is saved or discarded", async () => {
    await renderAndSettle();
    act(() => findInput("Account name")?.props.onChangeText?.("Renamed draft"));
    act(() => findInput("Opening balance amount in INR")?.props.onChangeText?.("100"));

    expect(openingButtonDisabled()).toBe(true);
    expect(hasText("Save or discard your changes first.")).toBe(true);
  });

  it("posts the opening balance with exact minor units after confirmation", async () => {
    await renderAndSettle();
    act(() => findInput("Opening balance amount in INR")?.props.onChangeText?.("125.00"));
    act(() => findInput("Opening balance date")?.props.onChangeText?.("2026-01-15"));
    expect(openingButtonDisabled()).toBe(false);

    act(() => pressByLabel("Post opening balance"));
    expect(mocks.alert).toHaveBeenCalledOnce();
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Post balance")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.repository.setOpeningBalance).toHaveBeenCalledWith({
      accountId: "account-1",
      amountMinor: 12500,
      financialDate: "2026-01-15",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(hasText("Opening balance posted.")).toBe(true);
  });

  it("shows repository failures inline and keeps the entered amount", async () => {
    mocks.repository.setOpeningBalance.mockRejectedValueOnce(
      new Error("Opening equity currency must match."),
    );
    await renderAndSettle();
    act(() => findInput("Opening balance amount in INR")?.props.onChangeText?.("125.00"));
    act(() => pressByLabel("Post opening balance"));
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    await act(async () => {
      buttons?.find((button) => button.text === "Post balance")?.onPress?.();
      await Promise.resolve();
    });

    expect(hasText("Opening equity currency must match.")).toBe(true);
    expect(findInput("Opening balance amount in INR")?.props.value).toBe("125.00");
  });
});

describe("AccountEditorScreen archive", () => {
  function archiveButtonDisabled(): boolean {
    const control = (renderer as TestRenderer.ReactTestRenderer).root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) => item.props.accessibilityLabel === "Archive account");
    if (!control) throw new Error("Archive account button not found");
    return Boolean(control.props.disabled);
  }

  function alertButtons(): readonly { text?: string; style?: string; onPress?: () => void }[] {
    return (mocks.alert.mock.calls[0]?.[2] ?? []) as readonly {
      text?: string;
      style?: string;
      onPress?: () => void;
    }[];
  }

  it("disables archive while the draft is dirty and says why", async () => {
    await renderAndSettle();
    expect(archiveButtonDisabled()).toBe(false);

    act(() => findInput("Account name")?.props.onChangeText?.("Renamed draft"));

    expect(archiveButtonDisabled()).toBe(true);
    expect(hasText("Save or discard your changes first.")).toBe(true);
  });

  it("shows the archive confirmation with the disclosure and a destructive confirm", async () => {
    await renderAndSettle();
    act(() => pressByLabel("Archive account"));

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.alert.mock.calls[0]?.[0]).toBe("Archive Everyday account?");
    expect(mocks.alert.mock.calls[0]?.[1]).toContain(
      "Archive hides this account from new entries and lists. Existing transactions and reports are kept.",
    );
    expect(
      alertButtons().find((button) => button.text === "Archive account")?.style,
    ).toBe("destructive");
    expect(mocks.repository.archiveAccount).not.toHaveBeenCalled();
  });

  it("archives the account after confirmation and refreshes", async () => {
    await renderAndSettle();
    act(() => pressByLabel("Archive account"));
    await act(async () => {
      alertButtons().find((button) => button.text === "Archive account")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.repository.archiveAccount).toHaveBeenCalledWith("account-1");
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.goBack).toHaveBeenCalledOnce();
  });

  it("does nothing when the archive confirmation is cancelled", async () => {
    await renderAndSettle();
    act(() => pressByLabel("Archive account"));
    await act(async () => {
      alertButtons().find((button) => button.text === "Cancel")?.onPress?.();
      await Promise.resolve();
    });

    expect(mocks.repository.archiveAccount).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.goBack).not.toHaveBeenCalled();
  });
});

function hasPressableLabelPrefix(prefix: string): boolean {
  return (renderer as TestRenderer.ReactTestRenderer).root
    .findAll((item) => String(item.type) === "Pressable")
    .some((item) => String(item.props.accessibilityLabel).startsWith(prefix));
}

async function renderCreateAccount(): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(
      <AccountEditorScreen
        route={{ key: "editor", name: "AccountEditor", params: {} }}
        navigation={navigation()}
      />,
    );
    await Promise.resolve();
  });
}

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
    await act(async () => {
      pressByLabel("Create account");
      await Promise.resolve();
    });

    expect(mocks.repository.createAccount).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Trip savings",
      type: "SAVINGS",
      classification: "ASSET",
      currency: "INR",
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("shows no currency picker when creating an account", async () => {
    await renderCreateAccount();

    expect(hasPressableLabelPrefix("Choose Currency code:")).toBe(false);
  });

  it("shows the workspace currency as read-only text when creating an account", async () => {
    mocks.workspaceCurrency = "EUR";
    await renderCreateAccount();

    expect(hasText("EUR")).toBe(true);
    expect(hasText("Uses the workspace currency.")).toBe(true);
    expect(hasPressableLabelPrefix("Choose Currency code:")).toBe(false);
  });

  it("creates a new account in the workspace currency", async () => {
    mocks.workspaceCurrency = "EUR";
    await renderCreateAccount();
    act(() => findInput("Account name")?.props.onChangeText?.("Trip savings"));
    await act(async () => {
      pressByLabel("Create account");
      await Promise.resolve();
    });

    expect(mocks.repository.createAccount).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Trip savings",
      type: "CASH",
      classification: "ASSET",
      currency: "EUR",
    });
  });

  it("keeps the stored currency of an existing account when the workspace currency differs", async () => {
    mocks.workspaceCurrency = "EUR";
    await renderAndSettle();
    await act(async () => {
      pressByLabel("Save account changes");
      await Promise.resolve();
    });

    expect(mocks.repository.updateAccount).toHaveBeenCalledWith(
      expect.objectContaining({ id: "account-1", currency: "INR" }),
    );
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
