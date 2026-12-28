import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CurrencyPicker } from "./CurrencyPicker";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("react-native", async () => {
  const ReactModule = await import("react");
  return {
    FlatList: ({
      data,
      renderItem,
      keyExtractor,
      ListHeaderComponent,
    }: {
      data: readonly unknown[];
      renderItem: (info: { item: unknown; index: number }) => React.ReactNode;
      keyExtractor: (item: unknown, index: number) => string;
      ListHeaderComponent?: React.ReactNode;
    }) =>
      ReactModule.createElement(
        "FlatList",
        null,
        ListHeaderComponent,
        data.map((item, index) =>
          ReactModule.createElement(
            ReactModule.Fragment,
            { key: keyExtractor(item, index) },
            renderItem({ item, index }),
          ),
        ),
      ),
    Pressable: "Pressable",
    TextInput: "TextInput",
    View: "View",
  };
});

vi.mock("@expense/ui", () => {
  return {
    AppText: "AppText",
    useTheme: () => ({
      theme: {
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
        },
      },
    }),
  };
});

let renderer: TestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  if (renderer) {
    act(() => renderer?.unmount());
    renderer = undefined;
  }
});

function render(props: { value?: string; onChange?: (code: string) => void } = {}) {
  act(() => {
    renderer = TestRenderer.create(
      <CurrencyPicker
        numberFormat="indian"
        onChange={props.onChange ?? vi.fn()}
        value={props.value}
      />,
    );
  });
  return renderer!.root;
}

function radioByLabel(root: TestRenderer.ReactTestInstance, label: string) {
  return root.findAll(
    (item) =>
      item.props.accessibilityRole === "radio" &&
      item.props.accessibilityLabel === label,
  );
}

function textNodes(root: TestRenderer.ReactTestInstance): string[] {
  return root
    .findAll((item) => String(item.type) === "AppText")
    .map((item) => String(item.props.children));
}

describe("CurrencyPicker", () => {
  it("renders quick options as a radio group with INR selected by default", () => {
    const root = render();

    const group = root.findAll(
      (item) => item.props.accessibilityRole === "radiogroup",
    );
    expect(group).toHaveLength(1);
    expect(group[0]!.props.accessibilityLabel).toBe("Quick currency options");

    const quick = group[0]!.findAll(
      (item) => item.props.accessibilityRole === "radio",
    );
    expect(quick.map((item) => item.props.accessibilityLabel)).toEqual([
      "Indian Rupee, INR",
      "US Dollar, USD",
      "Euro, EUR",
    ]);
    expect(
      radioByLabel(root, "Indian Rupee, INR")[0]!.props.accessibilityState,
    ).toEqual({ checked: true });
    expect(
      radioByLabel(root, "US Dollar, USD")[0]!.props.accessibilityState,
    ).toEqual({ checked: false });
  });

  it("calls onChange with the chosen currency code", () => {
    const onChange = vi.fn();
    const root = render({ value: "INR", onChange });

    act(() => {
      radioByLabel(root, "Euro, EUR")[0]!.props.onPress();
    });

    expect(onChange).toHaveBeenCalledWith("EUR");
  });

  it("finds Japanese Yen by name and by code, and USD by symbol", () => {
    const root = render();
    const search = root.findByProps({ accessibilityLabel: "Search currencies" });

    for (const query of ["yen", "jpy"]) {
      act(() => search.props.onChangeText(query));
      expect(radioByLabel(root, "Japanese Yen, JPY")).toHaveLength(1);
    }

    act(() => search.props.onChangeText("$"));
    const fullList = root.findByProps({ accessibilityLabel: "All currencies" });
    expect(
      fullList.findAll(
        (item) =>
          item.props.accessibilityRole === "radio" &&
          item.props.accessibilityLabel === "US Dollar, USD",
      ),
    ).toHaveLength(1);
  });

  it("shows the no-match message when the search has no results", () => {
    const root = render();
    const search = root.findByProps({ accessibilityLabel: "Search currencies" });

    act(() => search.props.onChangeText("zzzz-no-such-currency"));

    expect(textNodes(root)).toContain("No currencies match");
  });

  it("formats sample amounts using the currency scale (JPY 0 decimals, KWD 3 decimals)", () => {
    const root = render();
    const search = root.findByProps({ accessibilityLabel: "Search currencies" });

    act(() => search.props.onChangeText("jpy"));
    expect(textNodes(root)).toContain("JPY 12,345");

    act(() => search.props.onChangeText("kwd"));
    expect(textNodes(root)).toContain("KWD 12.345");
  });
});
