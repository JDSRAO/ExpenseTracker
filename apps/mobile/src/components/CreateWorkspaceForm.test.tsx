import { defaultWorkspaceDisplayFormats } from "@expense/domain";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CreateWorkspaceForm,
  type CreateWorkspaceFormHandle,
  type CreateWorkspaceFormProps,
} from "./CreateWorkspaceForm";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  View: "View",
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  return {
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement("AppText", null, children),
    Button: ({
      label,
      accessibilityLabel,
      disabled,
      busy,
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      disabled?: boolean;
      busy?: boolean;
      onPress: () => void;
    }) =>
      ReactModule.createElement("Pressable", {
        accessibilityRole: "button",
        accessibilityLabel: accessibilityLabel ?? label,
        accessibilityState: { disabled: Boolean(disabled || busy), busy: Boolean(busy) },
        disabled: Boolean(disabled || busy),
        // Mirrors react-native Pressable: a disabled control does not fire onPress.
        onPress: () => {
          if (!(disabled || busy)) onPress();
        },
      }),
    Field: ({
      label,
      value,
      onChangeText,
      editable,
      error,
    }: {
      label: string;
      value?: string;
      onChangeText?: (text: string) => void;
      editable?: boolean;
      error?: string;
    }) =>
      ReactModule.createElement(
        "View",
        null,
        ReactModule.createElement("TextInput", {
          accessibilityLabel: label,
          value,
          onChangeText,
          editable,
        }),
        error ? ReactModule.createElement("Text", null, error) : null,
      ),
    useTheme: () => ({
      theme: {
        dark: false,
        spacing: { sm: 8, md: 12, lg: 20 },
        radius: { pill: 999, md: 12 },
        colors: {
          surface: "#FFFFFF",
          surfaceStrong: "#EEEEEE",
          text: "#111111",
          muted: "#666666",
          primary: "#246BFD",
          onPrimary: "#FFFFFF",
          border: "#CCCCCC",
          danger: "#C62828",
        },
      },
    }),
  };
});

vi.mock("./CurrencyPicker", async () => {
  const ReactModule = await import("react");
  return {
    CurrencyPicker: ({
      value,
      numberFormat,
      onChange,
    }: {
      value?: string;
      numberFormat: string;
      onChange: (currency: string) => void;
    }) =>
      ReactModule.createElement("CurrencyPicker", {
        value,
        numberFormat,
        onChange,
      }),
  };
});

type AlertButton = { text: string; style?: string; onPress?: () => void };

let renderer: TestRenderer.ReactTestRenderer | undefined;
let formRef: React.RefObject<CreateWorkspaceFormHandle | null>;

function props(overrides: Partial<CreateWorkspaceFormProps> = {}): CreateWorkspaceFormProps {
  return {
    onCreate: vi.fn().mockResolvedValue(undefined),
    onDone: vi.fn(),
    ...overrides,
  };
}

function element(current: CreateWorkspaceFormProps): React.JSX.Element {
  return <CreateWorkspaceForm ref={formRef} {...current} />;
}

function renderForm(overrides: Partial<CreateWorkspaceFormProps> = {}): CreateWorkspaceFormProps {
  const current = props(overrides);
  formRef = React.createRef<CreateWorkspaceFormHandle>();
  act(() => {
    renderer = TestRenderer.create(element(current));
  });
  return current;
}

function rerenderForm(current: CreateWorkspaceFormProps): void {
  act(() => {
    renderer!.update(element(current));
  });
}

function findOne(
  type: string,
  label?: string,
): TestRenderer.ReactTestInstance {
  const matches = renderer!.root.findAll(
    (item) =>
      item.type === type &&
      (label === undefined || item.props.accessibilityLabel === label),
  );
  if (matches.length !== 1) {
    throw new Error(`Expected one ${type} "${label ?? ""}", found ${matches.length}`);
  }
  return matches[0]!;
}

function nameInput(): TestRenderer.ReactTestInstance {
  return findOne("TextInput", "Workspace name");
}

function currencyPicker(): TestRenderer.ReactTestInstance {
  return findOne("CurrencyPicker");
}

function saveButton(): TestRenderer.ReactTestInstance {
  return findOne("Pressable", "Save workspace");
}

function cancelButton(): TestRenderer.ReactTestInstance {
  return findOne("Pressable", "Cancel");
}

function textNodes(): string[] {
  return [
    ...renderer!.root.findAll((item) => (item.type as unknown) === "AppText"),
    ...renderer!.root.findAll((item) => (item.type as unknown) === "Text"),
  ].map((item) => String(item.props.children));
}

async function typeName(value: string): Promise<void> {
  await act(async () => {
    nameInput().props.onChangeText(value);
  });
}

function alertButtons(): AlertButton[] {
  const call = mocks.alert.mock.calls.at(-1);
  if (!call) throw new Error("Alert.alert was not called");
  return call[2] as AlertButton[];
}

function alertButton(text: string): AlertButton {
  const button = alertButtons().find((item) => item.text === text);
  if (!button) throw new Error(`No alert button "${text}"`);
  return button;
}

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
});

describe("CreateWorkspaceForm save state", () => {
  it("disables Save while the name is blank or whitespace-only", async () => {
    const current = renderForm();

    expect(saveButton().props.disabled).toBe(true);

    await typeName("   ");
    expect(saveButton().props.disabled).toBe(true);

    await typeName("Travel");
    expect(saveButton().props.disabled).toBe(false);
    expect(current.onCreate).not.toHaveBeenCalled();
  });

  it("disables Save and ignores presses while saving", async () => {
    const current = renderForm({ saving: true });
    await typeName("Travel");

    expect(saveButton().props.disabled).toBe(true);
    await act(async () => {
      saveButton().props.onPress();
    });

    expect(current.onCreate).not.toHaveBeenCalled();
  });

  it("calls onCreate once when Save is pressed twice in the same tick", async () => {
    const pending = new Promise<void>(() => undefined);
    const current = renderForm({ onCreate: vi.fn().mockReturnValue(pending) });
    await typeName("Travel");

    const save = saveButton();
    act(() => {
      save.props.onPress();
      save.props.onPress();
    });

    expect(current.onCreate).toHaveBeenCalledTimes(1);
    expect(current.onCreate).toHaveBeenCalledWith("Travel", "INR");
    expect(saveButton().props.disabled).toBe(true);
  });

  it("passes the trimmed name and the selected currency through unchanged", async () => {
    const current = renderForm();
    await typeName("  Travel  ");
    await act(async () => {
      currencyPicker().props.onChange("USD");
    });

    await act(async () => {
      saveButton().props.onPress();
    });

    expect(current.onCreate).toHaveBeenCalledWith("Travel", "USD");
  });
});

describe("CreateWorkspaceForm dismissal", () => {
  it("closes immediately on Cancel for a clean draft", async () => {
    const current = renderForm();

    await act(async () => {
      cancelButton().props.onPress();
    });

    expect(current.onDone).toHaveBeenCalledTimes(1);
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("shows Keep editing / Discard for a dirty name and keeps the draft on Keep editing", async () => {
    const current = renderForm();
    await typeName("Travel");

    await act(async () => {
      cancelButton().props.onPress();
    });

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(alertButtons().map((item) => item.text)).toEqual(["Keep editing", "Discard"]);

    await act(async () => {
      alertButton("Keep editing").onPress?.();
    });

    expect(current.onDone).not.toHaveBeenCalled();
    expect(nameInput().props.value).toBe("Travel");
  });

  it("treats a non-default currency as dirty even with a blank name", async () => {
    const current = renderForm();
    await act(async () => {
      currencyPicker().props.onChange("EUR");
    });

    await act(async () => {
      cancelButton().props.onPress();
    });

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(current.onDone).not.toHaveBeenCalled();
  });

  it("resets fields and calls onDone when Discard is chosen", async () => {
    const current = renderForm();
    await typeName("Travel");
    await act(async () => {
      currencyPicker().props.onChange("USD");
    });
    await act(async () => {
      cancelButton().props.onPress();
    });

    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(current.onDone).toHaveBeenCalledTimes(1);
    expect(nameInput().props.value).toBe("");
    expect(currencyPicker().props.value).toBe("INR");
    expect(saveButton().props.disabled).toBe(true);
  });

  it("requestDismiss() closes a clean draft", () => {
    const current = renderForm();

    act(() => {
      formRef.current?.requestDismiss();
    });

    expect(current.onDone).toHaveBeenCalledTimes(1);
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("requestDismiss() shows the discard alert for a dirty draft", async () => {
    const current = renderForm();
    await typeName("Travel");

    act(() => {
      formRef.current?.requestDismiss();
    });

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(current.onDone).not.toHaveBeenCalled();
  });

  it("requestDismiss() does nothing while saving", async () => {
    const current = renderForm({ saving: true });
    await typeName("Travel");

    act(() => {
      formRef.current?.requestDismiss();
    });

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(current.onDone).not.toHaveBeenCalled();
  });

  it("calls onKeepEditing when Keep editing is chosen, and not onDone", async () => {
    const current = renderForm({ onKeepEditing: vi.fn() });
    await typeName("Travel");
    await act(async () => {
      cancelButton().props.onPress();
    });

    await act(async () => {
      alertButton("Keep editing").onPress?.();
    });

    expect(current.onKeepEditing).toHaveBeenCalledTimes(1);
    expect(current.onDone).not.toHaveBeenCalled();
  });

  it("does not call onKeepEditing when Discard is chosen or on a clean dismiss", async () => {
    const current = renderForm({ onKeepEditing: vi.fn() });

    await act(async () => {
      cancelButton().props.onPress();
    });
    expect(current.onKeepEditing).not.toHaveBeenCalled();
    expect(current.onDone).toHaveBeenCalledTimes(1);

    await typeName("Travel");
    await act(async () => {
      cancelButton().props.onPress();
    });
    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(current.onKeepEditing).not.toHaveBeenCalled();
    expect(current.onDone).toHaveBeenCalledTimes(2);
  });

});

describe("CreateWorkspaceForm errors and busy state", () => {
  it("shows the caller error inline and keeps the typed name", async () => {
    const current = renderForm();
    await typeName("Travel");

    rerenderForm({ ...current, error: "A workspace with this name already exists." });

    expect(textNodes()).toContain("A workspace with this name already exists.");
    expect(nameInput().props.value).toBe("Travel");
  });

  it("keeps fields and does not close when onCreate rejects", async () => {
    const current = renderForm({
      onCreate: vi.fn().mockRejectedValue(new Error("Database is busy.")),
    });
    await typeName("Travel");
    await act(async () => {
      currencyPicker().props.onChange("USD");
    });

    await act(async () => {
      saveButton().props.onPress();
    });

    expect(current.onCreate).toHaveBeenCalledTimes(1);
    expect(current.onDone).not.toHaveBeenCalled();
    expect(nameInput().props.value).toBe("Travel");
    expect(currencyPicker().props.value).toBe("USD");
    expect(saveButton().props.disabled).toBe(false);
  });

  it("disables Cancel and ignores presses while saving", async () => {
    const current = renderForm({ saving: true });
    await typeName("Travel");

    expect(cancelButton().props.disabled).toBe(true);
    await act(async () => {
      cancelButton().props.onPress();
    });

    expect(current.onDone).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("disables the name input and ignores currency changes while saving", async () => {
    renderForm({ saving: true });

    expect(nameInput().props.editable).toBe(false);
    await act(async () => {
      currencyPicker().props.onChange("USD");
    });
    expect(currencyPicker().props.value).toBe("INR");
  });
});

describe("CreateWorkspaceForm currency picker", () => {
  it("uses the reporting currency label and the workspace number-format hint", async () => {
    renderForm();

    expect(textNodes()).toContain("Reporting currency");
    expect(currencyPicker().props.value).toBe("INR");
    expect(currencyPicker().props.numberFormat).toBe(
      defaultWorkspaceDisplayFormats("INR").numberFormat,
    );

    await act(async () => {
      currencyPicker().props.onChange("USD");
    });

    expect(currencyPicker().props.value).toBe("USD");
    expect(currencyPicker().props.numberFormat).toBe(
      defaultWorkspaceDisplayFormats("USD").numberFormat,
    );
  });
});
