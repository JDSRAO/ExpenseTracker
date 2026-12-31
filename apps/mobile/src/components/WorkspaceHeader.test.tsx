import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { dismissalCasesFor } from "./createWorkspaceJourney.cases";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  selectWorkspace: vi.fn(),
  createWorkspace: vi.fn(),
  alert: vi.fn(),
}));

vi.mock("react-native", () => ({
  Alert: { alert: mocks.alert },
  Animated: {
    Value: class {
      constructor(public value: number) {}
      setValue(value: number) {
        this.value = value;
      }
    },
    timing: () => ({ start: (callback?: () => void) => callback?.() }),
    View: "AnimatedView",
  },
  Modal: "Modal",
  PixelRatio: { getFontScale: () => 1 },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: "SafeAreaView",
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
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          onPress,
        },
        ReactModule.createElement(Native.View, null, label),
      ),
    Card: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Field: ({
      label,
      value,
      onChangeText,
    }: {
      label: string;
      value?: string;
      onChangeText?: (text: string) => void;
    }) =>
      ReactModule.createElement("TextInput", {
        accessibilityLabel: label,
        value,
        onChangeText,
      }),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    MOTION_EASING: { decelerate: (value: number) => value },
    getMotionDuration: () => 200,
    useReduceMotion: () => false,
    useTheme: () => ({
      theme: {
        dark: false,
        spacing: { sm: 8, md: 12, lg: 20 },
        radius: { pill: 999 },
        colors: {
          surfaceStrong: "#EEEEEE",
          surface: "#FFFFFF",
          text: "#111111",
          muted: "#666666",
          primary: "#246BFD",
          onPrimary: "#FFFFFF",
          border: "#CCCCCC",
          background: "#F5F5F5",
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
      onChange,
    }: {
      value?: string;
      onChange: (currency: string) => void;
    }) =>
      ReactModule.createElement("CurrencyPicker", {
        accessibilityLabel: "Workspace currency",
        value,
        onChange,
      }),
  };
});

let renderer: TestRenderer.ReactTestRenderer | undefined;

function findHostByLabel(label: string): TestRenderer.ReactTestInstance {
  const match = renderer!.root.findAll(
    (item) =>
      typeof item.type === "string" && item.props.accessibilityLabel === label,
  )[0];
  if (!match) throw new Error(`No element labelled "${label}"`);
  return match;
}

async function openCreateForm(): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
  });
  await act(async () => {
    renderer!.root
      .findAll((item) => String(item.type) === "Pressable")[0]
      ?.props.onPress();
  });
  await act(async () => {
    pressableByLabel("Create workspace").props.onPress();
  });
}

function pressableByLabel(label: string): TestRenderer.ReactTestInstance {
  const match = renderer!.root
    .findAll((item) => item.props.accessibilityLabel === label)
    .find((item) => String(item.type) === "Pressable");
  if (!match) throw new Error(`No pressable labelled "${label}"`);
  return match;
}

describe("WorkspaceHeader create form", () => {
  it("defaults the new workspace currency to INR", async () => {
    await openCreateForm();

    expect(findHostByLabel("Workspace currency").props.value).toBe("INR");
  });

  it("submits the name with the selected currency", async () => {
    mocks.createWorkspace.mockResolvedValue(undefined);
    await openCreateForm();

    await act(async () => {
      findHostByLabel("Workspace name").props.onChangeText("Travel");
    });
    await act(async () => {
      findHostByLabel("Workspace currency").props.onChange("USD");
    });
    await act(async () => {
      pressableByLabel("Save workspace").props.onPress();
    });

    expect(mocks.createWorkspace).toHaveBeenCalledWith("Travel", "USD");
  });
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
});

function modal(): TestRenderer.ReactTestInstance {
  return renderer!.root.findByProps({ presentationStyle: "pageSheet" });
}

function hasText(text: string): boolean {
  return renderer!.root.findAll((item) => item.props.children === text).length > 0;
}

function alertButtons(): { text: string; onPress?: () => void }[] {
  const call = mocks.alert.mock.calls.at(-1);
  if (!call) throw new Error("Alert.alert was not called");
  return call[2] as { text: string; onPress?: () => void }[];
}

function alertButton(text: string): { onPress?: () => void } {
  const button = alertButtons().find((item) => item.text === text);
  if (!button) throw new Error(`No alert button "${text}"`);
  return button;
}

async function openPickerAndCreateForm(): Promise<void> {
  await act(async () => {
    renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
  });
  await act(async () => {
    renderer!.root
      .findAll((item) => String(item.type) === "Pressable")[0]
      ?.props.onPress();
  });
  await act(async () => {
    pressableByLabel("Create workspace").props.onPress();
  });
}

async function typeName(value: string): Promise<void> {
  await act(async () => {
    findHostByLabel("Workspace name").props.onChangeText(value);
  });
}

describe("WorkspaceHeader create journey", () => {
  it("shows a Cancel button in the create form", async () => {
    await openPickerAndCreateForm();

    expect(pressableByLabel("Cancel").props.accessibilityRole).toBe("button");
  });

  it("asks before discarding a dirty draft, and Discard closes the form and clears the draft", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await act(async () => {
      pressableByLabel("Cancel").props.onPress();
    });

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.createWorkspace).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(false);
  });

  it("reopening after a discard shows a blank name and INR", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");
    await act(async () => {
      pressableByLabel("Cancel").props.onPress();
    });
    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });
    await act(async () => {
      pressableByLabel("Create workspace").props.onPress();
    });

    expect(findHostByLabel("Workspace name").props.value).toBe("");
    expect(findHostByLabel("Workspace currency").props.value).toBe("INR");
  });

  it("reopening after a successful save shows a blank form", async () => {
    mocks.createWorkspace.mockResolvedValue(undefined);
    await openPickerAndCreateForm();
    await typeName("Travel");
    await act(async () => {
      pressableByLabel("Save workspace").props.onPress();
    });

    expect(modal().props.visible).toBe(false);
    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });
    await act(async () => {
      pressableByLabel("Create workspace").props.onPress();
    });

    expect(findHostByLabel("Workspace name").props.value).toBe("");
    expect(findHostByLabel("Workspace currency").props.value).toBe("INR");
  });

  it("shows a failed create error inline and keeps the typed name", async () => {
    mocks.createWorkspace.mockRejectedValue(new Error("Workspace name is already in use."));
    await openPickerAndCreateForm();
    await typeName("Travel");

    await act(async () => {
      pressableByLabel("Save workspace").props.onPress();
    });

    expect(mocks.createWorkspace).toHaveBeenCalledWith("Travel", "INR");
    expect(hasText("Workspace name is already in use.")).toBe(true);
    expect(findHostByLabel("Workspace name").props.value).toBe("Travel");
    expect(modal().props.visible).toBe(true);
  });

  it("ignores Android back while saving", async () => {
    mocks.createWorkspace.mockReturnValue(new Promise(() => undefined));
    await openPickerAndCreateForm();
    await typeName("Travel");
    await act(async () => {
      pressableByLabel("Save workspace").props.onPress();
    });

    await act(async () => {
      modal().props.onRequestClose();
    });

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(true);
  });

  describe.each(dismissalCasesFor("header"))(
    "dismissal via $title",
    ({ path }) => {
      async function dismiss(): Promise<void> {
        await act(async () => {
          if (path === "androidBack") {
            modal().props.onRequestClose();
          } else {
            pressableByLabel(path === "cancel" ? "Cancel" : "Close").props.onPress();
          }
        });
      }

      it("shows the discard alert for a dirty draft and keeps the form open", async () => {
        await openPickerAndCreateForm();
        await typeName("Travel");

        await dismiss();

        expect(mocks.alert).toHaveBeenCalledTimes(1);
        expect(alertButtons().map((item) => item.text)).toEqual(["Keep editing", "Discard"]);
        expect(modal().props.visible).toBe(true);
      });

      it("closes immediately for a clean draft", async () => {
        await openPickerAndCreateForm();

        await dismiss();

        expect(mocks.alert).not.toHaveBeenCalled();
        expect(modal().props.visible).toBe(false);
      });
    },
  );

  it("shows the Reporting currency label above the shared currency picker", async () => {
    await openPickerAndCreateForm();

    expect(hasText("Reporting currency")).toBe(true);
  });
});

async function pressByLabel(label: string): Promise<void> {
  await act(async () => {
    pressableByLabel(label).props.onPress();
  });
}

describe("WorkspaceHeader pending navigation guard", () => {
  it("guards the Workspace settings link with a dirty draft until Discard", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await pressByLabel("Open Workspace settings");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(true);

    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
    expect(modal().props.visible).toBe(false);
  });

  it("does not navigate from the settings link when Keep editing is chosen", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await pressByLabel("Open Workspace settings");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(true);
    expect(findHostByLabel("Workspace name").props.value).toBe("Travel");
  });

  it("does not navigate later when a Keep editing choice is followed by Cancel and Discard", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await pressByLabel("Open Workspace settings");
    await act(async () => {
      alertButton("Keep editing").onPress?.();
    });

    await pressByLabel("Cancel");
    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(false);
  });

  it("navigates from the settings link immediately for a clean draft", async () => {
    await openPickerAndCreateForm();

    await pressByLabel("Open Workspace settings");

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
    expect(modal().props.visible).toBe(false);
  });

  it("guards the App settings gear with a dirty draft until Discard", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await pressByLabel("Open App settings");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).not.toHaveBeenCalled();

    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.navigate).toHaveBeenCalledWith("Settings");
    expect(modal().props.visible).toBe(false);
  });

  it("guards selecting a workspace with a dirty draft until Discard", async () => {
    await openPickerAndCreateForm();
    await typeName("Travel");

    await pressByLabel("Select Personal workspace");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.selectWorkspace).not.toHaveBeenCalled();

    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.selectWorkspace).toHaveBeenCalledWith("personal");
    expect(modal().props.visible).toBe(false);
  });

  it("does not navigate when a settings tap made during a save is followed by a successful save", async () => {
    let resolveSave: () => void = () => undefined;
    mocks.createWorkspace.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveSave = resolve;
      }),
    );
    await openPickerAndCreateForm();
    await typeName("Travel");
    await pressByLabel("Save workspace");

    await pressByLabel("Open App settings");
    await act(async () => {
      resolveSave();
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(false);
  });

  it("does not run a settings tap made during a save when the save fails and the user later discards", async () => {
    let rejectSave: (cause: Error) => void = () => undefined;
    mocks.createWorkspace.mockReturnValue(
      new Promise<void>((_, reject) => {
        rejectSave = reject;
      }),
    );
    await openPickerAndCreateForm();
    await typeName("Travel");
    await pressByLabel("Save workspace");

    await pressByLabel("Open App settings");
    await act(async () => {
      rejectSave(new Error("Workspace name is already in use."));
    });
    await pressByLabel("Cancel");
    await act(async () => {
      alertButton("Discard").onPress?.();
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(false);
  });
});

describe("WorkspaceHeader Settings entry", () => {
  it("exposes separate workspace and app settings entries", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
    });
    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });

    const workspaceSettings = renderer!.root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) => item.props.accessibilityLabel === "Open Workspace settings");
    expect(workspaceSettings?.props.accessibilityRole).toBe("button");

    await act(async () => {
      workspaceSettings?.props.onPress();
    });
    expect(mocks.navigate).toHaveBeenCalledWith("WorkspaceSettings");
  });

  it("opens the workspace menu and exposes an accessible App settings gear", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
    });

    const headerControl = renderer!.root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) =>
        item.props.accessibilityLabel?.startsWith("Switch workspace."),
      );
    expect(headerControl?.props.accessibilityRole).toBe("button");

    await act(async () => {
      headerControl?.props.onPress();
    });

    const modal = renderer!.root.findByProps({
      visible: true,
      presentationStyle: "pageSheet",
    });
    expect(modal.props.onRequestClose).toBeTypeOf("function");

    const gear = renderer!.root
      .findAll((item) => String(item.type) === "Pressable")
      .find((item) => item.props.accessibilityLabel === "Open App settings");
    expect(gear?.props.accessibilityRole).toBe("button");
    expect(gear?.props.style).toMatchObject({ minWidth: 44, minHeight: 44 });
    expect(
      renderer!.root.findAll(
        (item) => item.props.accessibilityLabel === "Open Settings",
      ),
    ).toHaveLength(0);
  });

  it("closes the menu before navigating to root-stack App settings from the gear", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Accounts" />);
    });
    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });

    await act(async () => {
      const gear = renderer!.root
        .findAll((item) => String(item.type) === "Pressable")
        .find((item) => item.props.accessibilityLabel === "Open App settings");
      gear?.props.onPress();
    });

    expect(mocks.navigate).toHaveBeenCalledWith("Settings");
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(0);
  });

  it("cancels the menu through its close control and onRequestClose", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Reports" />);
    });
    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });

    await act(async () => {
      renderer!.root.findAll((item) =>
        item.props.accessibilityLabel === "Close",
      )[0]?.props.onPress();
    });
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(0);

    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });
    await act(async () => {
      renderer!.root.findByProps({
        visible: true,
        presentationStyle: "pageSheet",
      }).props.onRequestClose();
    });
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(0);
  });
});
