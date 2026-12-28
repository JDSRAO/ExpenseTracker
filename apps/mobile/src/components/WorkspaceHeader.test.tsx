import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceHeader } from "./WorkspaceHeader";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  selectWorkspace: vi.fn(),
  createWorkspace: vi.fn(),
}));

vi.mock("react-native", () => ({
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
