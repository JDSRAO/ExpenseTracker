import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceHeader } from "./WorkspaceHeader";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  selectWorkspace: vi.fn(),
  createWorkspace: vi.fn(),
  setAccessibilityFocus: vi.fn(),
}));

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(false),
    setAccessibilityFocus: mocks.setAccessibilityFocus,
  },
  Modal: "Modal",
  PixelRatio: { getFontScale: () => 1 },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: { absoluteFill: {}, hairlineWidth: 1 },
  findNodeHandle: () => 1,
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
      busy,
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      busy?: boolean;
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityState: { busy: Boolean(busy), disabled: Boolean(busy) },
          disabled: Boolean(busy),
          onPress,
        },
        ReactModule.createElement(Native.View, null, label),
      ),
    Card: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Field: ({
      label,
      value,
      error,
      onChangeText,
    }: {
      label: string;
      value?: string;
      error?: string;
      onChangeText?: (text: string) => void;
    }) =>
      ReactModule.createElement(
        "Field",
        { accessibilityLabel: label, value, error, onChangeText },
        error ? ReactModule.createElement(Native.View, null, error) : null,
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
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

let renderer: TestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.clearAllMocks();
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
      .find(
        (item) => item.props.accessibilityLabel === "Open Workspace settings",
      );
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
      transparent: true,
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
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(
      0,
    );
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
      renderer!.root
        .findAll((item) => item.props.accessibilityLabel === "Close")[0]
        ?.props.onPress();
    });
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(
      0,
    );

    await act(async () => {
      renderer!.root
        .findAll((item) => String(item.type) === "Pressable")[0]
        ?.props.onPress();
    });
    await act(async () => {
      renderer!.root
        .findByProps({
          visible: true,
          transparent: true,
        })
        .props.onRequestClose();
    });
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(
      0,
    );
  });
});

async function openPanel(): Promise<void> {
  await act(async () => {
    renderer!.root
      .findAll((item) => String(item.type) === "Pressable")[0]
      ?.props.onPress();
  });
}

function control(label: string) {
  return renderer!.root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
}

describe("WorkspaceHeader control center panel", () => {
  it("closes the panel after selecting a workspace", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
    });
    await openPanel();

    await act(async () => {
      control("Select Personal workspace")?.props.onPress();
    });

    expect(mocks.selectWorkspace).toHaveBeenCalledWith("personal");
    expect(renderer!.root.findAllByProps({ visible: false })).not.toHaveLength(
      0,
    );
  });

  it("disables Save while the create call runs and keeps the typed name on failure", async () => {
    let rejectCreate: (cause: Error) => void = () => undefined;
    mocks.createWorkspace.mockReturnValueOnce(
      new Promise<void>((_resolve, reject) => {
        rejectCreate = reject;
      }),
    );

    await act(async () => {
      renderer = TestRenderer.create(<WorkspaceHeader title="Overview" />);
    });
    await openPanel();
    await act(async () => {
      control("Create workspace")?.props.onPress();
    });
    await act(async () => {
      renderer!.root
        .findAll((item) => item.props.accessibilityLabel === "Workspace name")
        .find((item) => typeof item.props.onChangeText === "function")
        ?.props.onChangeText("Travel");
    });

    await act(async () => {
      control("Save workspace")?.props.onPress();
    });
    expect(control("Save workspace")?.props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });

    await act(async () => {
      rejectCreate(new Error("Workspace name is unavailable"));
    });

    const field = renderer!.root
      .findAll((item) => item.props.accessibilityLabel === "Workspace name")
      .find((item) => typeof item.props.onChangeText === "function");
    expect(field?.props.value).toBe("Travel");
    expect(field?.props.error).toBe("Workspace name is unavailable");
    expect(control("Save workspace")?.props.accessibilityState).toMatchObject({
      busy: false,
      disabled: false,
    });
    expect(renderer!.root.findAllByProps({ visible: true })).not.toHaveLength(
      0,
    );
  });
});
