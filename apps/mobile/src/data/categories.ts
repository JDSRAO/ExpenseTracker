import type { Category } from "@expense/domain";

export const CATEGORY_TYPE_OPTIONS = [
  { id: "INCOME", name: "Income" },
  { id: "EXPENSE", name: "Expense" },
] as const satisfies readonly { id: Category["type"]; name: string }[];

export const CATEGORY_FILTER_OPTIONS = [
  { id: "ALL", name: "All categories" },
  ...CATEGORY_TYPE_OPTIONS,
] as const;

export const CATEGORY_COLOR_OPTIONS = [
  { id: "#15803D", name: "Green" },
  { id: "#1D4ED8", name: "Blue" },
  { id: "#B45309", name: "Amber" },
  { id: "#BE185D", name: "Pink" },
  { id: "#6D28D9", name: "Violet" },
  { id: "#C2410C", name: "Orange" },
] as const;

export const CATEGORY_ICON_OPTIONS = [
  { id: "food", name: "Food" },
  { id: "home", name: "Home" },
  { id: "transport", name: "Transport" },
  { id: "health", name: "Health" },
  { id: "shopping", name: "Shopping" },
  { id: "work", name: "Work" },
] as const;

export const CATEGORY_ACTIVE_OPTIONS = [
  { id: "active", name: "Active" },
  { id: "inactive", name: "Inactive" },
] as const;

export type CategoryTypeFilter = "ALL" | Category["type"];

export type CategoryDraft = {
  name: string;
  type: Category["type"];
  parentId: string;
  color: string;
  icon: string;
  active: boolean;
};

export type CategoryDraftErrors = {
  name?: string;
};

export type ValidCategoryDetails = CategoryDraft;

export function validateCategoryDetails(
  draft: CategoryDraft,
):
  | { valid: true; value: ValidCategoryDetails }
  | { valid: false; errors: CategoryDraftErrors } {
  const name = draft.name.trim();
  if (!name) {
    return {
      valid: false,
      errors: { name: "Enter a category name." },
    };
  }
  return {
    valid: true,
    value: {
      name,
      type: draft.type,
      parentId: draft.parentId,
      color: draft.color,
      icon: draft.icon,
      active: draft.active,
    },
  };
}
