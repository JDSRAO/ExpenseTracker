import { describe, expect, it } from "vitest";
import {
  dropdownFieldAccessibilityProps,
  dropdownOptionAccessibilityProps,
  isDropdownDisabled,
  transitionDropdown,
} from "./dropdown";

describe("dropdown interaction and accessibility contract", () => {
  it("opens, reports selected options accessibly, and closes without changing on cancel", () => {
    const closed = { open: false, selectedId: "food" };
    const open = transitionDropdown(closed, { type: "open" });

    expect(open.open).toBe(true);
    expect(
      dropdownFieldAccessibilityProps("Category", "Food", false, open.open),
    ).toEqual({
      accessibilityRole: "button",
      accessibilityLabel: "Category: Food",
      accessibilityState: { disabled: false, expanded: true },
    });
    expect(dropdownOptionAccessibilityProps("Food", true)).toEqual({
      accessibilityRole: "button",
      accessibilityLabel: "Select Food",
      accessibilityState: { selected: true },
    });
    expect(dropdownOptionAccessibilityProps("Travel", false).accessibilityState)
      .toEqual({ selected: false });

    expect(transitionDropdown(open, { type: "cancel" })).toEqual(closed);
  });

  it("selects the option and closes; disabled/empty fields cannot open", () => {
    const open = transitionDropdown(
      { open: false, selectedId: "food" },
      { type: "open" },
    );
    expect(
      transitionDropdown(open, { type: "select", id: "travel" }),
    ).toEqual({ open: false, selectedId: "travel" });

    const emptyDisabled = isDropdownDisabled([], false);
    const loadingDisabled = isDropdownDisabled(
      [{ id: "cash", name: "Cash" }],
      true,
    );
    expect(emptyDisabled).toBe(true);
    expect(loadingDisabled).toBe(true);

    const disabled = transitionDropdown(
      { open: false, selectedId: "" },
      { type: "open" },
      !emptyDisabled,
    );
    expect(disabled.open).toBe(false);
    expect(
      dropdownFieldAccessibilityProps("Account", "", true, disabled.open)
        .accessibilityState,
    ).toEqual({ disabled: true, expanded: false });
  });
});
