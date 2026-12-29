import { createRef, type ReactElement, type ReactNode } from "react";
import TestRenderer, { act } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import type { TextInput } from "react-native";
import { Button, DropdownField, Field, LedgerRow } from "./components";
import { ThemeProvider, useTheme, type Theme, type ThemeMode } from "./theme";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

type AnyProps = Record<string, unknown> & { style?: unknown; children?: ReactNode };

vi.mock("react-native", async () => {
  const React = await import("react");
  const flatten = (style: unknown): Record<string, unknown> =>
    Array.isArray(style)
      ? style.reduce<Record<string, unknown>>((acc, item) => ({ ...acc, ...flatten(item) }), {})
      : ((style as Record<string, unknown> | undefined) ?? {});
  const host = (type: string) => (props: AnyProps) =>
    React.createElement(type, props, props.children);
  return {
    AccessibilityInfo: { isReduceMotionEnabled: () => Promise.resolve(false) },
    ActivityIndicator: host("ActivityIndicator"),
    Animated: {
      View: host("Animated.View"),
      Value: class {
        constructor(public value: number) {}
        setValue(value: number) {
          this.value = value;
        }
      },
      timing: () => ({ start: () => undefined }),
      parallel: () => ({ start: () => undefined }),
    },
    Easing: { cubic: () => 0, out: () => () => 0 },
    Modal: ({ visible, children }: AnyProps) =>
      visible ? React.createElement("Modal", null, children) : null,
    Pressable: ({ style, children, ...props }: AnyProps) =>
      React.createElement(
        "Pressable",
        {
          ...props,
          style: typeof style === "function" ? style({ pressed: false }) : style,
        },
        children,
      ),
    ScrollView: host("ScrollView"),
    StyleSheet: { create: <T,>(styles: T) => styles, flatten },
    Text: host("Text"),
    TextInput: host("TextInput"),
    View: host("View"),
    useColorScheme: () => "light",
  };
});

vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

type HostNode = TestRenderer.ReactTestInstance;

function isHost(node: HostNode, type: string): boolean {
  return (node.type as unknown) === type;
}

function ThemeProbe({ onTheme }: { onTheme: (theme: Theme) => void }): null {
  const { theme } = useTheme();
  onTheme(theme);
  return null;
}

function renderInTheme(mode: ThemeMode, ui: ReactElement) {
  let captured: Theme | undefined;
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <ThemeProvider initialMode={mode}>
        <ThemeProbe onTheme={(theme) => (captured = theme)} />
        {ui}
      </ThemeProvider>,
    );
  });
  if (!captured) throw new Error("Theme was not provided");
  return { renderer, colors: captured.colors };
}

function hostPressable(root: HostNode, label: string): HostNode {
  const matches = root.findAll(
    (node) => isHost(node, "Pressable") && node.props.accessibilityLabel === label,
  );
  expect(matches).toHaveLength(1);
  return matches[0]!;
}

function labelText(root: HostNode, label: string): HostNode {
  const matches = root.findAll(
    (node) => isHost(node, "Text") && node.props.children === label,
  );
  expect(matches).toHaveLength(1);
  return matches[0]!;
}

function styleOf(node: HostNode): Record<string, unknown> {
  const style = node.props.style;
  return (Array.isArray(style) ? Object.assign({}, ...style.flat()) : style) as Record<
    string,
    unknown
  >;
}

describe("LedgerRow disabled state", () => {
  it("announces and prevents interaction while loading", () => {
    const onPress = vi.fn();
    const { renderer } = renderInTheme(
      "light",
      <LedgerRow
        onPress={onPress}
        accessibilityLabel="Reconciliation, Loading accounts"
        accessibilityHint="Loading accounts"
        disabled
      >
        Loading accounts
      </LedgerRow>,
    );
    const row = renderer.root.findAll(
      (node) => isHost(node, "Pressable") &&
        node.props.accessibilityLabel === "Reconciliation, Loading accounts",
    )[0]!;

    expect(row.props.disabled).toBe(true);
    expect(row.props.accessibilityState).toEqual({ disabled: true });
  });
});

describe("Button theme roles", () => {
  it.each<ThemeMode>(["light", "dark"])(
    "renders the primary role with on-primary label text in %s mode",
    (mode) => {
      const { renderer, colors } = renderInTheme(
        mode,
        <Button label="Save" onPress={() => undefined} />,
      );
      const pressable = hostPressable(renderer.root, "Save");

      expect(styleOf(pressable).backgroundColor).toBe(colors.primary);
      expect(styleOf(labelText(renderer.root, "Save")).color).toBe(colors.onPrimary);
      expect(pressable.props.accessibilityState).toEqual({ disabled: false, busy: false });
    },
  );

  it("renders the secondary role on the raised surface with body text", () => {
    const { renderer, colors } = renderInTheme(
      "dark",
      <Button label="Cancel" variant="secondary" onPress={() => undefined} />,
    );

    expect(styleOf(hostPressable(renderer.root, "Cancel")).backgroundColor).toBe(
      colors.surfaceStrong,
    );
    expect(styleOf(labelText(renderer.root, "Cancel")).color).toBe(colors.text);
  });

  it("disables interaction and dims the control without changing its role colors", () => {
    const onPress = vi.fn();
    const { renderer, colors } = renderInTheme(
      "light",
      <Button label="Save" disabled onPress={onPress} />,
    );
    const pressable = hostPressable(renderer.root, "Save");

    expect(pressable.props.disabled).toBe(true);
    expect(pressable.props.accessibilityState).toEqual({ disabled: true, busy: false });
    expect(styleOf(pressable)).toMatchObject({
      backgroundColor: colors.primary,
      opacity: 0.5,
    });
  });

  it("shows a busy indicator in the foreground role instead of the label", () => {
    const { renderer, colors } = renderInTheme(
      "dark",
      <Button label="Saving" busy onPress={() => undefined} />,
    );
    const indicators = renderer.root.findAll((node) => isHost(node, "ActivityIndicator"));

    expect(indicators).toHaveLength(1);
    expect(indicators[0]!.props.color).toBe(colors.onPrimary);
    expect(
      renderer.root.findAll((node) => isHost(node, "Text") && node.props.children === "Saving"),
    ).toHaveLength(0);
    expect(hostPressable(renderer.root, "Saving").props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
  });

  it.each<ThemeMode>(["light", "dark"])(
    "renders the danger role with on-danger label text in %s mode",
    (mode) => {
      const { renderer, colors } = renderInTheme(
        mode,
        <Button label="Delete" variant="danger" onPress={() => undefined} />,
      );

      expect(styleOf(hostPressable(renderer.root, "Delete")).backgroundColor).toBe(
        colors.danger,
      );
      expect(styleOf(labelText(renderer.root, "Delete")).color).toBe(colors.onDanger);
    },
  );

  it("renders the gold highlight role with on-highlight text", () => {
    const { renderer, colors } = renderInTheme(
      "dark",
      <Button label="Upgrade" variant="highlight" onPress={() => undefined} />,
    );

    expect(styleOf(hostPressable(renderer.root, "Upgrade")).backgroundColor).toBe(
      colors.highlight,
    );
    expect(styleOf(labelText(renderer.root, "Upgrade")).color).toBe(colors.onHighlight);
  });
});

describe("Field trailing slot and ref", () => {
  it("renders a trailing node in the same row as the TextInput", () => {
    const { renderer } = renderInTheme(
      "light",
      <Field
        label="Amount"
        value="12.50"
        onChangeText={() => undefined}
        trailing={<Button label="Clear" variant="secondary" onPress={() => undefined} />}
      />,
    );
    const input = renderer.root.findAll(
      (node) => isHost(node, "TextInput") && node.props.accessibilityLabel === "Amount",
    )[0]!;
    expect(input.props.value).toBe("12.50");
    const rows = renderer.root.findAll(
      (node) => isHost(node, "View") && styleOf(node).flexDirection === "row",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.findAll((node) => isHost(node, "TextInput"))).toHaveLength(1);
    expect(hostPressable(rows[0]!, "Clear")).toBeDefined();
  });

  it("forwards a ref to the TextInput so callers can focus it", () => {
    const focus = vi.fn();
    const ref = createRef<TextInput>();
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <ThemeProvider initialMode="light">
          <Field label="Amount" value="" onChangeText={() => undefined} ref={ref} />
        </ThemeProvider>,
        {
          createNodeMock: (element) =>
            element.type === "TextInput" ? { focus } : null,
        },
      );
    });

    expect(ref.current).not.toBeNull();
    ref.current?.focus();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAll((node) => isHost(node, "TextInput"))).toHaveLength(1);
  });
});

describe("DropdownField selected state", () => {
  it("marks the chosen option with the primary border and surface-strong fill", () => {
    const { renderer, colors } = renderInTheme(
      "light",
      <DropdownField
        label="Category"
        options={[
          { id: "food", name: "Food" },
          { id: "travel", name: "Travel" },
        ]}
        selectedId="food"
        onSelect={() => undefined}
      />,
    );

    act(() => {
      hostPressable(renderer.root, "Category: Food").props.onPress();
    });

    const selected = styleOf(hostPressable(renderer.root, "Select Food"));
    const unselected = styleOf(hostPressable(renderer.root, "Select Travel"));

    expect(selected).toMatchObject({
      backgroundColor: colors.surfaceStrong,
      borderColor: colors.primary,
    });
    expect(unselected).toMatchObject({
      backgroundColor: colors.surface,
      borderColor: colors.border,
    });
  });
});
