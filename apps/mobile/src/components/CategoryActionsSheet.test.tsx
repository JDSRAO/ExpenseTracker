import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CategoryView } from "../data/types";
import { CategoryActionsSheet } from "./CategoryActionsSheet";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  setAccessibilityFocus: vi.fn(),
}));

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(false),
    setAccessibilityFocus: mocks.setAccessibilityFocus,
  },
  Alert: { alert: mocks.alert },
  // Test node mocks carry their label, so focus assertions can name the target.
  findNodeHandle: (node: unknown) => node,
  Modal: "Modal",
  Pressable: "Pressable",
  StyleSheet: { absoluteFill: {}, hairlineWidth: 1 },
  View: "View",
}));

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 34, left: 0 }),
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
      variant,
      onPress,
    }: {
      label: string;
      accessibilityLabel?: string;
      disabled?: boolean;
      busy?: boolean;
      variant?: string;
      onPress: () => void;
    }) =>
      ReactModule.createElement(
        Native.Pressable,
        {
          accessibilityRole: "button",
          accessibilityLabel: accessibilityLabel ?? label,
          accessibilityState: {
            disabled: Boolean(disabled || busy),
            busy: Boolean(busy),
          },
          testID: `variant-${variant ?? "primary"}`,
          // Mirrors react-native Pressable: a disabled control does not fire onPress.
          onPress: () => {
            if (!(disabled || busy)) onPress();
          },
        },
        ReactModule.createElement(Native.View, null, label),
      ),
    Row: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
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

const CATEGORY: CategoryView = {
  id: "cat-groceries",
  name: "Groceries",
  type: "EXPENSE",
  icon: "food",
  active: true,
  archived: false,
  depth: 0,
  role: "STANDALONE_LEAF",
};

const ARCHIVED_CATEGORY: CategoryView = {
  ...CATEGORY,
  id: "cat-archived",
  name: "Old groceries",
  archived: true,
  role: "INACTIVE",
};

const BLOCK_REASON =
  "Archive is blocked until its 2 subcategories are reparented or archived.";

type SheetProps = React.ComponentProps<typeof CategoryActionsSheet>;
type AlertButton = { text: string; style?: string; onPress?: () => void };

let renderer: TestRenderer.ReactTestRenderer | undefined;

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: () => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderSheet(overrides: Partial<SheetProps> = {}): Promise<SheetProps> {
  const current: SheetProps = {
    visible: true,
    category: CATEGORY,
    archiveBlockReason: null,
    onClose: vi.fn(),
    onArchive: vi.fn().mockResolvedValue(undefined),
    onRestore: vi.fn().mockResolvedValue(undefined),
    onActionSuccess: vi.fn(),
    ...overrides,
  };
  await act(async () => {
    renderer = TestRenderer.create(<CategoryActionsSheet {...current} />, {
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

function hasPressable(label: string): boolean {
  return (
    renderer!.root
      .findAll((item) => item.props.accessibilityLabel === label)
      .filter((item) => String(item.type) === "Pressable").length > 0
  );
}

function modal(): TestRenderer.ReactTestInstance {
  const matches = renderer!.root.findAll((item) => (item.type as unknown) === "Modal");
  if (matches.length !== 1) throw new Error("Expected one Modal");
  return matches[0]!;
}

function hasText(text: string): boolean {
  return renderer!.root.findAll((item) => item.props.children === text).length > 0;
}

function alertTexts(): string[] {
  return renderer!.root
    .findAll((item) => item.props.accessibilityRole === "alert")
    .map((item) => {
      const children = item.props.children as unknown;
      return typeof children === "string"
        ? children
        : Array.isArray(children)
          ? children.join("")
          : "";
    });
}

async function press(label: string): Promise<void> {
  await act(async () => {
    pressableByLabel(label).props.onPress();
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

describe("CategoryActionsSheet action availability", () => {
  it("offers Archive and not Restore for a non-archived category", async () => {
    await renderSheet();

    expect(pressableByLabel("Archive Groceries").props.accessibilityRole).toBe("button");
    expect(pressableByLabel("Archive Groceries").props.testID).toBe("variant-danger");
    expect(hasPressable("Restore Groceries")).toBe(false);
    expect(hasText("Archive category")).toBe(true);
    expect(hasText("Restore category")).toBe(false);
  });

  it("offers Restore and not Archive for an archived category", async () => {
    await renderSheet({ category: ARCHIVED_CATEGORY });

    expect(pressableByLabel("Restore Old groceries").props.accessibilityRole).toBe("button");
    expect(pressableByLabel("Restore Old groceries").props.testID).toBe(
      "variant-secondary",
    );
    expect(hasPressable("Archive Old groceries")).toBe(false);
    expect(hasText("Restore category")).toBe(true);
    expect(hasText("Archive category")).toBe(false);
  });
});

describe("CategoryActionsSheet blocked Archive", () => {
  it("disables Archive and shows the block reason", async () => {
    const current = await renderSheet({ archiveBlockReason: BLOCK_REASON });

    const archiveButton = pressableByLabel("Archive Groceries");
    expect(archiveButton.props.accessibilityState).toMatchObject({
      disabled: true,
      busy: false,
    });
    expect(hasText(BLOCK_REASON)).toBe(true);

    await press("Archive Groceries");

    expect(mocks.alert).not.toHaveBeenCalled();
    expect(current.onArchive).not.toHaveBeenCalled();
  });
});

describe("CategoryActionsSheet confirmation", () => {
  it("confirms Archive with the category name and writes only after confirmation", async () => {
    const current = await renderSheet();

    await press("Archive Groceries");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.alert).toHaveBeenLastCalledWith(
      "Archive Groceries?",
      "The category will be hidden from new activity. Existing transaction history and its category label will remain unchanged.",
      expect.any(Array),
    );
    expect(alertButtons().map((item) => item.text)).toEqual([
      "Cancel",
      "Archive category",
    ]);
    expect(alertButton("Cancel").style).toBe("cancel");
    expect(alertButton("Archive category").style).toBe("destructive");
    expect(current.onArchive).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();

    await pressAlert("Archive category");

    expect(current.onArchive).toHaveBeenCalledTimes(1);
    expect(current.onArchive).toHaveBeenCalledWith(CATEGORY);
    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onActionSuccess).toHaveBeenCalledWith("archive", CATEGORY);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("confirms Restore with the category name and writes only after confirmation", async () => {
    const current = await renderSheet({ category: ARCHIVED_CATEGORY });

    await press("Restore Old groceries");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(mocks.alert).toHaveBeenLastCalledWith(
      "Restore Old groceries?",
      "The category will be available for new activity again. Historical transaction labels stay unchanged.",
      expect.any(Array),
    );
    expect(alertButtons().map((item) => item.text)).toEqual([
      "Cancel",
      "Restore category",
    ]);
    expect(alertButton("Cancel").style).toBe("cancel");
    expect(current.onRestore).not.toHaveBeenCalled();

    await pressAlert("Restore category");

    expect(current.onRestore).toHaveBeenCalledTimes(1);
    expect(current.onRestore).toHaveBeenCalledWith(ARCHIVED_CATEGORY);
    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onActionSuccess).toHaveBeenCalledWith("restore", ARCHIVED_CATEGORY);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("does not write when the confirmation is cancelled", async () => {
    const current = await renderSheet();

    await press("Archive Groceries");
    expect(alertButton("Cancel").onPress).toBeUndefined();

    expect(current.onArchive).not.toHaveBeenCalled();
    expect(current.onActionSuccess).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();
  });
});

describe("CategoryActionsSheet busy state", () => {
  it("shows a busy action and prevents duplicate writes while Archive is pending", async () => {
    const pending = deferred();
    const onArchive = vi.fn().mockReturnValue(pending.promise);
    const current = await renderSheet({ onArchive });

    await press("Archive Groceries");
    await pressAlert("Archive category");

    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(pressableByLabel("Archive Groceries").props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    expect(pressableByLabel("Cancel").props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await press("Archive Groceries");
    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(onArchive).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve();
    });

    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores backdrop, Android back, and Cancel while a write is pending", async () => {
    const pending = deferred();
    const onArchive = vi.fn().mockReturnValue(pending.promise);
    const current = await renderSheet({ onArchive });

    await press("Archive Groceries");
    await pressAlert("Archive category");

    await press("Dismiss category actions");
    await act(async () => {
      modal().props.onRequestClose();
    });
    await press("Cancel");

    expect(current.onClose).not.toHaveBeenCalled();
    expect(onArchive).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve();
    });
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });
});

describe("CategoryActionsSheet failure recovery", () => {
  it("shows an inline alert on Archive failure and Retry re-invokes Archive without confirming again", async () => {
    const onArchive = vi
      .fn()
      .mockRejectedValueOnce(new Error("Database is locked"))
      .mockResolvedValueOnce(undefined);
    const current = await renderSheet({ onArchive });

    await press("Archive Groceries");
    await pressAlert("Archive category");

    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(alertTexts()).toContain("Database is locked");
    expect(hasPressable("Retry")).toBe(true);
    expect(current.onClose).not.toHaveBeenCalled();
    expect(current.onActionSuccess).not.toHaveBeenCalled();
    expect(mocks.alert).toHaveBeenCalledTimes(1);

    await press("Retry");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(onArchive).toHaveBeenCalledTimes(2);
    expect(alertTexts()).toEqual([]);
    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onActionSuccess).toHaveBeenCalledWith("archive", CATEGORY);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("shows an inline alert on Restore failure and Retry re-invokes Restore without confirming again", async () => {
    const onRestore = vi
      .fn()
      .mockRejectedValueOnce(new Error("Category is missing"))
      .mockResolvedValueOnce(undefined);
    const current = await renderSheet({
      category: ARCHIVED_CATEGORY,
      onRestore,
    });

    await press("Restore Old groceries");
    await pressAlert("Restore category");

    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(alertTexts()).toContain("Category is missing");
    expect(hasPressable("Retry")).toBe(true);

    await press("Retry");

    expect(mocks.alert).toHaveBeenCalledTimes(1);
    expect(onRestore).toHaveBeenCalledTimes(2);
    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onActionSuccess).toHaveBeenCalledWith("restore", ARCHIVED_CATEGORY);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });

  it("uses a fallback error message when the failure is not an Error", async () => {
    const onArchive = vi
      .fn()
      .mockRejectedValueOnce("offline")
      .mockResolvedValueOnce(undefined);
    await renderSheet({ onArchive });

    await press("Archive Groceries");
    await pressAlert("Archive category");

    expect(alertTexts()).toContain("The category could not be archived.");
  });
});

describe("CategoryActionsSheet success", () => {
  it("calls the success callback and closes once after a successful write", async () => {
    const pending = deferred();
    const onArchive = vi.fn().mockReturnValue(pending.promise);
    const current = await renderSheet({ onArchive });

    await press("Archive Groceries");
    await pressAlert("Archive category");

    expect(current.onActionSuccess).not.toHaveBeenCalled();
    expect(current.onClose).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve();
    });

    expect(current.onActionSuccess).toHaveBeenCalledTimes(1);
    expect(current.onClose).toHaveBeenCalledTimes(1);
  });
});

describe("CategoryActionsSheet dismissal", () => {
  it("closes on backdrop press without writing", async () => {
    const current = await renderSheet();

    await press("Dismiss category actions");

    expect(current.onClose).toHaveBeenCalledTimes(1);
    expect(current.onArchive).not.toHaveBeenCalled();
    expect(current.onRestore).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("closes on Android back without writing", async () => {
    const current = await renderSheet();

    await act(async () => {
      modal().props.onRequestClose();
    });

    expect(current.onClose).toHaveBeenCalledTimes(1);
    expect(current.onArchive).not.toHaveBeenCalled();
    expect(current.onRestore).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
  });

  it("closes on Cancel without writing", async () => {
    const current = await renderSheet();

    await press("Cancel");

    expect(current.onClose).toHaveBeenCalledTimes(1);
    expect(current.onArchive).not.toHaveBeenCalled();
    expect(current.onRestore).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
  });
});

describe("CategoryActionsSheet accessibility", () => {
  it("exposes the category heading as an accessible header and focuses it when opened", async () => {
    await renderSheet();

    const heading = renderer!.root.find(
      (item) =>
        item.props.accessibilityRole === "header" &&
        item.props.accessibilityLabel === "Actions for Groceries",
    );
    expect(heading.props.accessible).toBe(true);
    expect(hasText("Groceries")).toBe(true);
    expect(mocks.setAccessibilityFocus).toHaveBeenCalledWith({
      label: "Actions for Groceries",
    });
  });

  it("does not move focus when the sheet is not visible", async () => {
    await renderSheet({ visible: false });

    expect(modal().props.visible).toBe(false);
    expect(mocks.setAccessibilityFocus).not.toHaveBeenCalled();
  });

  it("labels the action, backdrop, and Cancel controls", async () => {
    await renderSheet();

    expect(pressableByLabel("Archive Groceries").props.accessibilityRole).toBe("button");
    expect(pressableByLabel("Dismiss category actions").props.accessibilityRole).toBe(
      "button",
    );
    expect(pressableByLabel("Cancel").props.accessibilityLabel).toBe("Cancel");
    expect(modal().props.onRequestClose).toEqual(expect.any(Function));
  });
});
