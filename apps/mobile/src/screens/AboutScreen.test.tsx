import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AboutScreen, appBuildMetadata } from "./AboutScreen";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("react-native", () => ({
  ScrollView: "ScrollView",
  Text: "Text",
  View: "View",
}));

vi.mock("@expense/ui", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    AppText: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.Text, null, children),
    LedgerGroup: ({ title, children }: { title?: string; children?: React.ReactNode }) =>
      ReactModule.createElement(
        Native.View,
        null,
        ReactModule.createElement(Native.Text, null, title),
        children,
      ),
    Screen: ({ children }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Native.View, null, children),
    useTheme: () => ({
      theme: {
        spacing: { lg: 20, xl: 32 },
      },
    }),
  };
});

vi.mock("expo-constants", () => ({
  default: {
    nativeAppVersion: "1.0.0",
    nativeBuildVersion: "42",
    expoConfig: { version: "1.0.0", ios: { buildNumber: "42" } },
  },
}));

vi.mock("../components/WorkspaceHeader", async () => {
  const ReactModule = await import("react");
  const Native = await import("react-native");
  return {
    WorkspaceHeader: ({ title }: { title: string }) =>
      ReactModule.createElement(Native.Text, null, title),
  };
});

let renderer: TestRenderer.ReactTestRenderer | undefined;

function renderedText(instance: TestRenderer.ReactTestRenderer): string[] {
  return instance.root
    .findAll((node) => typeof node.type === "string")
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === "string");
}

describe("About header", () => {
  it("renders no in-body title; the native header is the only title", () => {
    act(() => {
      renderer = TestRenderer.create(<AboutScreen />);
    });
    expect(renderedText(renderer!)).not.toContain("About");
  });
});

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

describe("About", () => {
  it("shows the approved public name, category, and tagline", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AboutScreen />);
    });
    const text = renderedText(renderer!).join(" ");
    expect(text).toContain("Finora");
    expect(text).toContain("Personal Finance OS");
    expect(text).toContain("Your financial life, in focus.");
  });

  it("uses native Expo metadata and bundled license data", async () => {
    await act(async () => {
      renderer = TestRenderer.create(<AboutScreen />);
    });
    const text = renderer!.root
      .findAll((item) => String(item.type) === "Text")
      .flatMap((item) => item.children)
      .filter((child): child is string => typeof child === "string")
      .join(" ");
    expect(text).toMatch(/Marketing version:\s+1\.0\.0/);
    expect(text).toMatch(/Build number:\s+42/);
    expect(text).toContain("local SQLite database");
    expect(text).toContain("SIL Open Font License");
  });

  it("shows a visible fallback for missing build metadata", () => {
    expect(
      appBuildMetadata({
        nativeAppVersion: null,
        nativeBuildVersion: null,
        expoConfig: null,
      }),
    ).toEqual({
      marketingVersion: "Unavailable",
      buildNumber: "Unavailable",
    });
  });
});
