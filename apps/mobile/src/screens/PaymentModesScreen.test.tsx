import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentModesScreen } from "./PaymentModesScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  repository: {
    paymentModes: vi.fn(),
    createPaymentMode: vi.fn(),
    updatePaymentMode: vi.fn(),
    archivePaymentMode: vi.fn(),
  },
  refresh: vi.fn(),
}));

vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  Alert: { alert: mocks.alert },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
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

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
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
      variant?: string;
      color?: string;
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
    Card: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      accessibilityLabel?: string;
    }) => ReactModule.createElement(Native.View, props, children),
    DropdownField: ({
      label,
      options,
      selectedId,
      onSelect,
    }: {
      label: string;
      options: readonly { id: string; name: string }[];
      selectedId: string;
      onSelect: (id: string) => void;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(
          Native.Text,
          null,
          options.find((option) => option.id === selectedId)?.name ?? "",
        ),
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
    EmptyState: ({
      title,
      description,
    }: {
      title: string;
      description: string;
    }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        ReactModule.createElement(Native.Text, null, description),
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
      placeholder?: string;
      maxLength?: number;
      returnKeyType?: "done" | "next" | "search" | "send";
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
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { sm: 8, md: 12, lg: 20 },
        colors: { primary: "#176B45", danger: "#B42318", muted: "#667085" },
      },
    }),
  };
});

vi.mock("../hooks/useRepositoryData", async () => {
  const ReactModule = await import("react");
  return {
    useRepositoryData: (load: () => Promise<unknown>, refreshKey = 0) => {
      const [data, setData] = ReactModule.useState<unknown>(null);
      const [loading, setLoading] = ReactModule.useState(true);
      const [error, setError] = ReactModule.useState("");
      ReactModule.useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError("");
        void load()
          .then((value) => {
            if (mounted) setData(value);
          })
          .catch((cause: unknown) => {
            if (mounted) {
              setError(
                cause instanceof Error ? cause.message : "Could not load.",
              );
            }
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
        return () => {
          mounted = false;
        };
      }, [load, refreshKey]);
      return {
        data,
        loading,
        error,
        retry: () => undefined,
      };
    },
  };
});

const paymentModes = [
  {
    id: "cash-1",
    name: "Cash",
    active: true,
    archived: false,
  },
  {
    id: "upi-1",
    name: "UPI",
    active: true,
    archived: false,
  },
  {
    id: "inactive-1",
    name: "Inactive Mode",
    active: false,
    archived: false,
  },
  {
    id: "archived-1",
    name: "Archived Mode",
    active: true,
    archived: true,
  },
];

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("PaymentModesScreen header", () => {
  it("renders no in-body title; the native header is the only title", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    expect(renderedText(renderer!)).not.toContain("Payment modes");
  });
});

function pressByLabel(
  root: TestRenderer.ReactTestRenderer,
  label: string,
): void {
  const control = root.root
    .findAll((item) => String(item.type) === "Pressable")
    .find((item) => item.props.accessibilityLabel === label);
  if (!control) throw new Error(`Could not find control: ${label}`);
  control.props.onPress();
}

function paymentModeCards(root: TestRenderer.ReactTestRenderer): string[] {
  return root.root
    .findAll((item) => String(item.type) === "View")
    .map((item) => item.props.accessibilityLabel)
    .filter((label): label is string => typeof label === "string")
    .filter((label) => label.endsWith(" payment mode"));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.repository.paymentModes.mockResolvedValue(paymentModes);
  mocks.repository.createPaymentMode.mockResolvedValue(undefined);
  mocks.repository.updatePaymentMode.mockResolvedValue(undefined);
  mocks.repository.archivePaymentMode.mockResolvedValue(undefined);
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
  vi.restoreAllMocks();
});

describe("PaymentModesScreen lifecycle", () => {
  it("creates a new payment mode with name and active state", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add payment mode"));

    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Name");
    if (!nameInput) throw new Error("Name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("Test Mode"));

    const activityDropdown = root.root
      .findAll((item) => String(item.type) === "Pressable")
      .find(
        (item) =>
          item.props.accessibilityLabel?.startsWith("Choose Activity:"),
      );
    if (!activityDropdown) throw new Error("Activity dropdown was not rendered.");
    act(() => activityDropdown.props.onPress());

    await act(async () => {
      pressByLabel(root, "Create payment mode");
      await Promise.resolve();
    });
    expect(mocks.repository.createPaymentMode).toHaveBeenCalledWith({
      workspaceId: "workspace-1",
      name: "Test Mode",
      active: true,
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("edits a payment mode name", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Edit payment mode"));

    const nameInput = root.root
      .findAll((item) => String(item.type) === "TextInput")
      .find((input) => input.props.accessibilityLabel === "Name");
    if (!nameInput) throw new Error("Name field was not rendered.");
    act(() => nameInput.props.onChangeText?.("Updated Mode"));

    await act(async () => {
      pressByLabel(root, "Save payment mode changes");
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.updatePaymentMode).toHaveBeenCalledWith({
      id: paymentModes[0]!.id,
      name: "Updated Mode",
      active: true,
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("archives a payment mode with confirmation and preserves history", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Archive payment mode"));

    expect(mocks.alert).toHaveBeenCalledOnce();
    expect(mocks.repository.archivePaymentMode).not.toHaveBeenCalled();
    expect(mocks.alert.mock.calls[0]?.[1]).toContain(
      "mode label will remain unchanged",
    );

    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find(
      (button) => button.text === "Archive payment mode",
    );
    expect(confirm).toBeDefined();
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.repository.archivePaymentMode).toHaveBeenCalledWith(
      paymentModes[0]!.id,
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("surfaces the persistence error when a payment mode with transactions cannot be archived", async () => {
    mocks.repository.archivePaymentMode.mockRejectedValueOnce(
      new Error("Payment mode has associated transactions. Archive mode retains historical labels."),
    );
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Archive payment mode"));
    const buttons = mocks.alert.mock.calls[0]?.[2] as
      | readonly { text?: string; onPress?: () => void }[]
      | undefined;
    const confirm = buttons?.find(
      (button) => button.text === "Archive payment mode",
    );
    expect(confirm).toBeDefined();
    await act(async () => {
      confirm?.onPress?.();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      root.root
        .findAll((node) => String(node.type) === "Text")
        .some((node) =>
          node.children.some(
            (child) =>
              typeof child === "string" &&
              child.includes("Archive mode retains historical labels"),
          ),
        ),
    ).toBe(true);
  });

  it("requires valid name for creating a payment mode", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    act(() => pressByLabel(root, "Add payment mode"));

    act(() => pressByLabel(root, "Create payment mode"));
    expect(mocks.repository.createPaymentMode).not.toHaveBeenCalled();
    expect(
      root.root
        .findAll((node) => String(node.type) === "Text")
        .some((node) =>
          node.children.some(
            (child) =>
              typeof child === "string" &&
              child.includes("Check the highlighted payment mode details"),
          ),
        ),
    ).toBe(true);
  });

  it("filters to show only active payment modes on the list", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    const cards = paymentModeCards(root);
    // Should show Cash, UPI, and Archived Mode (active, even though archived)
    // But should not show Inactive Mode
    const cardNames = cards.filter(
      (c) => c.includes("Active") || c.includes("Archived"),
    );
    expect(cardNames.length).toBeGreaterThan(0);
    expect(
      cards.some((c) => c.includes("Inactive") && !c.includes("Archived")),
    ).toBe(false);
  });

  it("shows archived payment modes with appropriate labeling", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<PaymentModesScreen />);
      await Promise.resolve();
    });
    const root = renderer!;
    const cards = paymentModeCards(root);
    const archivedCard = cards.find((c) => c.includes("Archived"));
    expect(archivedCard).toBeDefined();
    expect(archivedCard).toContain("Archived");
  });
});
