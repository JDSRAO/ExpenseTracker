import React, { type ReactNode } from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "./theme";
import { ToastProvider, TOAST_AUTO_DISMISS_MS, useToast } from "./toast";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const motion = vi.hoisted(() => ({
  reduceMotion: false,
  timing: vi.fn(),
}));

vi.mock("react-native", async () => {
  const ReactModule = await import("react");
  const host = (type: string) => ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
    ReactModule.createElement(type, props, children);
  class Value {
    constructor(public value: number) {}
    setValue(value: number) {
      this.value = value;
    }
    stopAnimation() {}
  }
  return {
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(motion.reduceMotion),
      addEventListener: () => ({ remove: vi.fn() }),
    },
    Animated: {
      View: host("Animated.View"),
      Value,
      timing: (value: Value, config: Record<string, unknown>) => {
        motion.timing(value, config);
        return { start: (callback?: () => void) => callback?.() };
      },
      parallel: () => ({ start: (callback?: () => void) => callback?.() }),
    },
    Easing: { bezier: () => () => 0 },
    Pressable: host("Pressable"),
    StyleSheet: { create: <T,>(styles: T) => styles },
    Text: host("Text"),
    View: host("View"),
    useColorScheme: () => "light",
  };
});

function ToastProbe(): React.JSX.Element {
  const { showToast } = useToast();
  return (
    <PressableProbe
      label="Show toast"
      onPress={() => showToast("Saved")}
    />
  );
}

function PressableProbe({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return React.createElement("Pressable", { accessibilityLabel: label, onPress });
}

async function renderToast() {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <ThemeProvider>
        <ToastProvider>
          <ToastProbe />
        </ToastProvider>
      </ThemeProvider>,
    );
  });
  return renderer;
}

afterEach(() => {
  vi.useRealTimers();
  motion.reduceMotion = false;
  motion.timing.mockReset();
});

describe("ToastProvider feedback", () => {
  it("uses a polite alert/live toast, manual dismissal, and the 4-second lifecycle", async () => {
    vi.useFakeTimers();
    const renderer = await renderToast();

    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: "Show toast" }).props.onPress();
    });

    const toast = renderer.root.findByProps({ accessibilityRole: "alert", accessibilityLabel: "Saved" });
    expect(toast.props.accessibilityLiveRegion).toBe("polite");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TOAST_AUTO_DISMISS_MS);
    });

    expect(
      renderer.root.findAll((node) => node.props.accessibilityLabel === "Saved"),
    ).toHaveLength(0);

    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: "Show toast" }).props.onPress();
    });
    await act(async () => {
      renderer.root.findByProps({ accessibilityRole: "alert", accessibilityLabel: "Saved" }).props.onPress();
    });
    expect(
      renderer.root.findAll((node) => node.props.accessibilityLabel === "Saved"),
    ).toHaveLength(0);
  });

  it("uses short slide/fade entrance and faster exit without reduced-motion movement", async () => {
    vi.useFakeTimers();
    const renderer = await renderToast();
    await act(async () => {
      renderer.root.findByProps({ accessibilityLabel: "Show toast" }).props.onPress();
    });

    const entranceCalls = motion.timing.mock.calls.filter(([, config]) => config.toValue === 1);
    expect(entranceCalls.length).toBeGreaterThanOrEqual(1);
    const slideEntrance = motion.timing.mock.calls.find(([, config]) =>
      config.toValue === 0 && config.duration === 240,
    );
    expect(slideEntrance).toBeDefined();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(TOAST_AUTO_DISMISS_MS);
    });
    const exitCalls = motion.timing.mock.calls.filter(([, config]) =>
      config.duration === 160,
    );
    expect(exitCalls.length).toBeGreaterThanOrEqual(2);
  });
});
