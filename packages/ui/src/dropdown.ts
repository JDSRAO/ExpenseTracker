export type DropdownState = {
  open: boolean;
  selectedId: string;
};

export type DropdownAction =
  | { type: "open" }
  | { type: "cancel" }
  | { type: "select"; id: string };

export function isDropdownDisabled(
  options: readonly unknown[],
  disabled: boolean,
): boolean {
  return disabled || options.length === 0;
}

export function transitionDropdown(
  state: DropdownState,
  action: DropdownAction,
  enabled = true,
): DropdownState {
  if (action.type === "open") {
    return enabled ? { ...state, open: true } : state;
  }
  if (action.type === "select") {
    return { open: false, selectedId: action.id };
  }
  return { ...state, open: false };
}

export function dropdownFieldAccessibilityProps(
  label: string,
  selectedName: string,
  disabled: boolean,
  expanded: boolean,
): {
  accessibilityRole: "button";
  accessibilityLabel: string;
  accessibilityState: { disabled: boolean; expanded: boolean };
} {
  return {
    accessibilityRole: "button",
    accessibilityLabel: selectedName
      ? `${label}: ${selectedName}`
      : `${label}: no selection`,
    accessibilityState: { disabled, expanded },
  };
}

export function dropdownOptionAccessibilityProps(
  name: string,
  selected: boolean,
): {
  accessibilityRole: "button";
  accessibilityLabel: string;
  accessibilityState: { selected: boolean };
} {
  return {
    accessibilityRole: "button",
    accessibilityLabel: `Select ${name}`,
    accessibilityState: { selected },
  };
}
