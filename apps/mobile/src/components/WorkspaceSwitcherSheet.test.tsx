import { defaultWorkspaceDisplayFormats } from "@expense/domain";
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSwitcherSheet } from "./WorkspaceSwitcherSheet";
import { dismissalCasesFor } from "./createWorkspaceJourney.cases";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  selectWorkspace: vi.fn(),
  createWorkspace: vi.fn(),
  alert: vi.fn(),
  setAccessibilityFocus: vi.fn(),
  reduceMotion: false,
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(false),
    setAccessibilityFocus: mocks.setAccessibilityFocus,
  },
  // Test node mocks carry their label, so focus assertions can name the target.
  findNodeHandle: (node: unknown) => node,
  Modal: "Modal",
  Animated: {
    Value: class {
      constructor(public value: number) {}
      setValue(value: number) {
        this.value = value;
      }
      interpolate = () => 1;
    },
    timing: () => ({ start: (callback?: () => void) => callback?.() }),
    View: "AnimatedView",
  },
  PixelRatio: { getFontScale: () => 1 },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: { absoluteFill: {}, hairlineWidth: 1 },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 34, left: 0 }),
}));

vi.mock("@expo/vector-icons", () => ({
  MaterialCommunityIcons: "MaterialCommunityIcons",
}));

vi.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: mocks.navigate,
  }),
}));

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
    }) => ReactModule.createElement(Native.View, props, children),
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
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityState: { disabled: Boolean(disabled || busy), busy: Boolean(busy) },
          // Mirrors react-native Pressable: a disabled control does not fire onPress.
          onPress: () => {
            if (!(disabled || busy)) onPress();
          },
        },
        ReactModule.createElement(Native.View, null, label),
      ),
    Field: ({
      label,
      value,
      onChangeText,
      editable,
    }: {
      label: string;
      value?: string;
      onChangeText?: (text: string) => void;
      editable?: boolean;
    }) =>
      ReactModule.createElement("TextInput", {
        accessibilityLabel: label,
        value,
        onChangeText,
        editable,
      }),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    MOTION_DURATIONS: {
      immediate: 100,
      press: 110,
      state: 200,
      sheet: 300,
      reveal: 240,
      exit: 160,
    },
    MOTION_EASING: { decelerate: (value: number) => value },
    getMotionDuration: (name: string, reduce: boolean) =>
      reduce ? 0 : ({ state: 200, sheet: 300, exit: 160 } as Record<string, number>)[name] ?? 200,
    useReduceMotion: () => mocks.reduceMotion,
    useTheme: () => ({
      theme: {
        dark: false,
        spacing: { sm: 8, md: 12, lg: 20 },
        radius: { pill: 999, md: 12, lg: 16 },
        colors: {
          surface: "#FFFFFF",
          surfaceStrong: "#EEEEEE",
          text: "#111111",
          muted: "#666666",
          primary: "#246BFD",
          onPrimary: "#FFFFFF",
          border: "#CCCCCC",
          background: "#F5F5F5",
          danger: "#C62828",
        },
      },
    }),
  };
});

vi.mock("../state/FinanceProvider", () => ({
  useFinance: () => ({
    workspace: { id: "personal", name: "Personal", currency: "INR" },
    workspaces: [{ id: "personal", name: "Personal", currency: "INR" }],
    selectWorkspace: mocks.selectWorkspace,
    createWorkspace: mocks.createWorkspace,
  }),
}));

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

type SheetProps = React.ComponentProps<typeof WorkspaceSwitcherSheet>;
type AlertButton = { text: string; style?: string; onPress?: () => void };

let renderer: TestRenderer.ReactTestRenderer | undefined;

async function renderSheet(overrides: Partial<SheetProps> = {}): Promise<SheetProps> {
  const current: SheetProps = { visible: true, onClose: vi.fn(), ...overrides };
  await act(async () => {
    renderer = TestRenderer.create(<WorkspaceSwitcherSheet {...current} />, {
      createNodeMock: (element) => ({
        label:
          (element.props as { accessibilityLabel?: string }).accessibilityLabel ??
          String(element.type),
      }),
    });
  });
  return current;
}

function pressableByLabel(label: string): TestRenderer.ReactTestInstance {
  const match = renderer!.root
    .findAll((item) => item.props.accessibilityLabel === label)
    .find((item) => String(item.type) === "Pressable");
  if (!match) throw new Error(`No pressable labelled "${label}"`);
  return match;
}

function hostByLabel(type: string, label: string): TestRenderer.ReactTestInstance {
  const matches = renderer!.root.findAll(
    (item) => item.type === type && item.props.accessibilityLabel === label,
  );
  if (matches.length !== 1) {
    throw new Error(`Expected one ${type} "${label}", found ${matches.length}`);
  }
  return matches[0]!;
}

function currencyPicker(): TestRenderer.ReactTestInstance {
  const matches = renderer!.root.findAll(
    (item) => (item.type as unknown) === "CurrencyPicker",
  );
  if (matches.length !== 1) {
    throw new Error(`Expected one CurrencyPicker, found ${matches.length}`);
  }
  return matches[0]!;
}

function nameInput(): TestRenderer.ReactTestInstance {
  return hostByLabel("TextInput", "Workspace name");
}

function modal(): TestRenderer.ReactTestInstance {
  const matches = renderer!.root.findAll((item) => (item.type as unknown) === "Modal");
  if (matches.length !== 1) throw new Error("Expected one Modal");
  return matches[0]!;
}

function hasText(text: string): boolean {
  return renderer!.root.findAll((item) => item.props.children === text).length > 0;
}

async function press(label: string): Promise<void> {
  await act(async () => {
    pressableByLabel(label).props.onPress();
  });
}

async function typeName(value: string): Promise<void> {
  await act(async () => {
    nameInput().props.onChangeText(value);
  });
}

async function openCreateForm(): Promise<void> {
  await press("Create workspace");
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

async function pressAlert(text: string): Promise<void> {
  await act(async () => {
    alertButton(text).onPress?.();
  });
}

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
});

describe("WorkspaceSwitcherSheet create form", () => {
  it("shows Cancel, the shared currency picker, and the Reporting currency label", async () => {
    await renderSheet();
    await openCreateForm();

    expect(pressableByLabel("Cancel").props.accessibilityRole).toBe("button");
    expect(hasText("Reporting currency")).toBe(true);
    expect(currencyPicker().props.value).toBe("INR");
    expect(currencyPicker().props.numberFormat).toBe(
      defaultWorkspaceDisplayFormats("INR").numberFormat,
    );
  });

  it("passes the chosen currency to createWorkspace, defaulting to INR", async () => {
    mocks.createWorkspace.mockResolvedValue(undefined);
    await renderSheet();
    await openCreateForm();
    await typeName("Travel");
    await act(async () => {
      currencyPicker().props.onChange("USD");
    });

    await press("Save workspace");

    expect(mocks.createWorkspace).toHaveBeenCalledWith("Travel", "USD");
  });

  it("returns focus to the Create workspace tile after a clean Cancel", async () => {
    const current = await renderSheet();
    await openCreateForm();
    await typeName("Travel");
    await press("Cancel");

    await pressAlert("Discard");

    expect(current.onClose).toHaveBeenCalledTimes(1);
    expect(mocks.createWorkspace).not.toHaveBeenCalled();

    await openCreateForm();
    expect(nameInput().props.value).toBe("");
    expect(currencyPicker().props.value).toBe("INR");
  });

  it("returns focus to the Create workspace tile after a clean Cancel", async () => {
    await renderSheet();
    await openCreateForm();

    await press("Cancel");

    expect(mocks.setAccessibilityFocus).toHaveBeenLastCalledWith({
      label: "Create workspace",
    });
  });

  it("returns focus to the Create workspace tile after Discard", async () => {
    await renderSheet();
    await openCreateForm();
    await typeName("Travel");
    await press("Cancel");

    await pressAlert("Discard");

    expect(mocks.setAccessibilityFocus).toHaveBeenLastCalledWith({
      label: "Create workspace",
    });
  });

  it("shows a failed create error inline, keeps the draft open, and clears the error on retry", async () => {
    const current = await renderSheet();
    mocks.createWorkspace.mockRejectedValueOnce(new Error("Workspace name is already in use."));
    await openCreateForm();
    await typeName("Travel");

    await press("Save workspace");

    expect(mocks.createWorkspace).toHaveBeenCalledWith("Travel", "INR");
    expect(hasText("Workspace name is already in use.")).toBe(true);
    expect(nameInput().props.value).toBe("Travel");
    expect(current.onClose).not.toHaveBeenCalled();

    mocks.createWorkspace.mockResolvedValueOnce(undefined);
    await press("Save workspace");

    expect(hasText("Workspace name is already in use.")).toBe(false);
  });

  it("closes after a successful create and clears the draft", async () => {
    const current = await renderSheet();
    mocks.createWorkspace.mockResolvedValue(undefined);
    await openCreateForm();
    await typeName("Travel");

    await press("Save workspace");

    expect(current.onClose).toHaveBeenCalledTimes(1);
    await openCreateForm();
    expect(nameInput().props.value).toBe("");
  });

  it("ignores Cancel while a save is in progress", async () => {
    const current = await renderSheet();
    mocks.createWorkspace.mockReturnValue(new Promise(() => undefined));
    await openCreateForm();
    await typeName("Travel");
    await press("Save workspace");

    await press("Cancel");

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();
  });
});

describe("WorkspaceSwitcherSheet dismissal paths", () => {
  it("uses instant modal entrance in reduced-motion mode", async () => {
    mocks.reduceMotion = true;
    await renderSheet();

    expect(modal().props.animationType).toBe("none");
    mocks.reduceMotion = false;
  });

  describe.each(dismissalCasesFor("switcher"))("dismissal via $title", ({ path }) => {
    async function dismiss(): Promise<void> {
      if (path === "androidBack") {
        await act(async () => {
          modal().props.onRequestClose();
        });
        return;
      }
      await press(
        path === "cancel" ? "Cancel" : path === "close" ? "Close" : "Dismiss workspace panel",
      );
    }

    it("shows the discard alert for a dirty draft and does not close", async () => {
      const current = await renderSheet();
      await openCreateForm();
      await typeName("Travel");

      await dismiss();

      expect(mocks.alert).toHaveBeenCalledTimes(1);
      expect(alertButtons().map((item) => item.text)).toEqual(["Keep editing", "Discard"]);
      expect(current.onClose).not.toHaveBeenCalled();
    });

    it("closes immediately for a clean draft", async () => {
      const current = await renderSheet();
      await openCreateForm();

      await dismiss();

      expect(mocks.alert).not.toHaveBeenCalled();
      expect(current.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("ignores Android back and the backdrop while saving", async () => {

    const current = await renderSheet();
    mocks.createWorkspace.mockReturnValue(new Promise(() => undefined));
    await openCreateForm();
    await typeName("Travel");
    await press("Save workspace");

    await act(async () => {
      modal().props.onRequestClose();
    });
    await press("Dismiss workspace panel");

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();
  });
});

describe("WorkspaceSwitcherSheet navigation and switching guard", () => {
  it("guards selecting a workspace with a dirty draft until Discard, then selects and closes", async () => {
    const current = await renderSheet();
    await openCreateForm();
    await typeName("Travel");

    await press("Select Personal workspace");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.selectWorkspace).not.toHaveBeenCalled();

    await pressAlert("Discard");

    expect(mocks.selectWorkspace).toHaveBeenCalledWith("personal");
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("does not select a workspace when Keep editing is chosen", async () => {
    const current = await renderSheet();
    await openCreateForm();
    await typeName("Travel");
    await press("Select Personal workspace");

    await pressAlert("Keep editing");

    expect(mocks.selectWorkspace).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();
    expect(nameInput().props.value).toBe("Travel");
  });

  it("guards the Workspace settings link with a dirty draft until Discard", async () => {
    const current = await renderSheet();
    await openCreateForm();
    await typeName("Travel");

    await press("Open Workspace settings");

    expect(mocks.navigate).not.toHaveBeenCalled();
    await pressAlert("Discard");

    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("navigates from the App settings gear immediately with a clean draft", async () => {
    const current = await renderSheet();

    await press("Open App settings");

    expect(mocks.navigate).toHaveBeenCalledWith("Settings");
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("does not navigate later when Keep editing is followed by Cancel and Discard", async () => {
    await renderSheet();
    await openCreateForm();
    await typeName("Travel");
    await press("Open App settings");
    await pressAlert("Keep editing");

    await press("Cancel");
    await pressAlert("Discard");

    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
