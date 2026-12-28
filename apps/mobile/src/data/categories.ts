import type { Category } from "@expense/domain";
import type {
  CategoryView,
  EntryCategoryReference,
  EntryCategoryReferenceStatus,
  EntryOption,
} from "./types";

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

export const CATEGORY_PLACEMENT_OPTIONS = [
  { id: "STANDALONE", name: "Standalone category" },
  { id: "SUBCATEGORY", name: "Subcategory" },
] as const;

export type CategoryPlacement =
  (typeof CATEGORY_PLACEMENT_OPTIONS)[number]["id"];

export type CategoryDraft = {
  name: string;
  type: Category["type"];
  placement: CategoryPlacement;
  parentId: string;
  color: string;
  icon: string;
  active: boolean;
};

export type CategoryDraftErrors = {
  name?: string;
  parentId?: string;
};

export type ValidCategoryDetails = Omit<CategoryDraft, "placement">;

export type CategoryRowSection = "active" | "archived";

export type CategoryRow = {
  category: CategoryView;
  section: CategoryRowSection;
  indented: boolean;
  roleLabel: string;
  parentName: string | null;
  subcategoryCount: number;
};

/** Live means not archived. The repository blocks archiving while any non-archived child exists. */
function liveChildren(
  category: CategoryView,
  categories: readonly CategoryView[],
): readonly CategoryView[] {
  return categories.filter(
    (candidate) => candidate.parentId === category.id && !candidate.archived,
  );
}

export function categoryRoleLabel(
  category: CategoryView,
  categories: readonly CategoryView[],
): string {
  if (category.depth >= 2 || category.parentId !== undefined) {
    return "Subcategory";
  }
  return liveChildren(category, categories).length > 0
    ? "Parent category"
    : "Standalone category";
}

/** Returns why archiving is blocked, or null when the category may be archived. */
export function archiveBlockReason(
  category: CategoryView,
  categories: readonly CategoryView[],
): string | null {
  const count = liveChildren(category, categories).length;
  if (count === 0) return null;
  return `Archive is blocked until its ${count} subcategor${count === 1 ? "y" : "ies"} ${count === 1 ? "is" : "are"} reparented or archived.`;
}

/**
 * Parent choices for a subcategory of the given type. Only standalone categories
 * without subcategories qualify; the currently selected parent stays visible so an
 * existing link is never silently hidden.
 */
export function eligibleParentOptions({
  categories,
  type,
  editingId,
  selectedParentId,
}: {
  categories: readonly CategoryView[];
  type: Category["type"];
  editingId?: string | null;
  selectedParentId?: string;
}): readonly { id: string; name: string }[] {
  return categories
    .filter((category) => {
      if (category.id === editingId || category.archived) return false;
      if (category.type !== type) return false;
      if (category.id === selectedParentId) return true;
      return (
        category.role === "STANDALONE_LEAF" &&
        liveChildren(category, categories).length === 0
      );
    })
    .map(({ id, name }) => ({ id, name }));
}

const TYPE_ORDER: Record<Category["type"], number> = { INCOME: 0, EXPENSE: 1 };

function byTypeThenName(a: CategoryView, b: CategoryView): number {
  return (
    TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.name.localeCompare(b.name)
  );
}

/**
 * Orders category rows for display: live parents and standalone categories by type
 * then name, each parent followed by its live subcategories, archived rows last.
 */
export function buildCategoryRows(
  categories: readonly CategoryView[],
  typeFilter: CategoryTypeFilter,
): readonly CategoryRow[] {
  const visible = categories.filter(
    (category) => typeFilter === "ALL" || category.type === typeFilter,
  );
  const live = visible.filter((category) => !category.archived);
  const liveIds = new Set(live.map((category) => category.id));
  const nameById = new Map(categories.map((c) => [c.id, c.name]));
  const isGroupedChild = (category: CategoryView): boolean =>
    category.parentId !== undefined && liveIds.has(category.parentId);

  const rows: CategoryRow[] = [];
  const makeRow = (
    category: CategoryView,
    section: CategoryRowSection,
    indented: boolean,
  ): CategoryRow => ({
    category,
    section,
    indented,
    roleLabel: categoryRoleLabel(category, categories),
    parentName:
      category.parentId === undefined
        ? null
        : (nameById.get(category.parentId) ?? null),
    subcategoryCount: liveChildren(category, categories).length,
  });

  live
    .filter((category) => !isGroupedChild(category))
    .sort(byTypeThenName)
    .forEach((parent) => {
      rows.push(makeRow(parent, "active", false));
      live
        .filter((child) => child.parentId === parent.id)
        .sort(byTypeThenName)
        .forEach((child) => rows.push(makeRow(child, "active", true)));
    });

  visible
    .filter((category) => category.archived)
    .sort(byTypeThenName)
    .forEach((category) => rows.push(makeRow(category, "archived", false)));

  return rows;
}

/** Display path for a category, for example "Bills -> Electricity". */
export function categoryPath(
  category: CategoryView,
  categories: readonly CategoryView[],
): string {
  if (category.parentId === undefined) return category.name;
  const parent = categories.find((candidate) => candidate.id === category.parentId);
  return parent ? `${parent.name} -> ${category.name}` : category.name;
}

/**
 * Exact leaves of the given type that may receive a posting. Parents with active
 * children are excluded. Standalone leaves are ungrouped; child leaves carry their
 * parent's name as a section group. Standalone leaves are listed first.
 */
export function entryCategoryOptions(
  categories: readonly CategoryView[],
  type: Category["type"],
): readonly EntryOption[] {
  const leaves = categories.filter(
    (category) =>
      category.type === type &&
      (category.role === "STANDALONE_LEAF" || category.role === "CHILD_LEAF"),
  );
  const nameOf = (id: string | undefined): string | undefined =>
    id === undefined
      ? undefined
      : categories.find((candidate) => candidate.id === id)?.name;
  const standalone = leaves
    .filter((category) => category.parentId === undefined)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((category) => ({
      id: category.id,
      name: category.name,
      path: categoryPath(category, categories),
      group: undefined,
    }));
  const children = leaves
    .filter((category) => category.parentId !== undefined)
    .sort(
      (a, b) =>
        (nameOf(a.parentId) ?? "").localeCompare(nameOf(b.parentId) ?? "") ||
        a.name.localeCompare(b.name),
    )
    .map((category) => ({
      id: category.id,
      name: category.name,
      path: categoryPath(category, categories),
      group: nameOf(category.parentId),
    }));
  return [...standalone, ...children];
}

/**
 * Categories a transaction filter may offer: every non-parent category, including
 * archived leaves, so historical rows remain filterable.
 */
export function filterCategoryOptions(
  categories: readonly CategoryView[],
): readonly EntryOption[] {
  return categories
    .filter((category) => category.role !== "PARENT")
    .map((category) => ({
      id: category.id,
      name: category.name,
      path: categoryPath(category, categories),
      active: !category.archived,
    }))
    .sort((a, b) => (a.path ?? a.name).localeCompare(b.path ?? b.name));
}

/** Eligibility status for any stored category reference, with its display path. */
export function categoryReferenceStatus(
  id: string,
  categories: readonly CategoryView[],
): { status: EntryCategoryReferenceStatus; path: string | null } {
  const category = categories.find((candidate) => candidate.id === id);
  if (!category) return { status: "missing", path: null };
  const path = categoryPath(category, categories);
  if (category.role === "PARENT") return { status: "not-leaf", path };
  if (category.archived || category.role === "INACTIVE") {
    return { status: "archived", path };
  }
  return { status: "available", path };
}

export function categoryReferences(
  categories: readonly CategoryView[],
): readonly EntryCategoryReference[] {
  return categories.map((category) => ({
    id: category.id,
    ...categoryReferenceStatus(category.id, categories),
  }));
}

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
  if (draft.placement === "SUBCATEGORY" && draft.parentId === "") {
    return {
      valid: false,
      errors: { parentId: "Choose a parent category for this subcategory." },
    };
  }
  return {
    valid: true,
    value: {
      name,
      type: draft.type,
      parentId: draft.placement === "SUBCATEGORY" ? draft.parentId : "",
      color: draft.color,
      icon: draft.icon,
      active: draft.active,
    },
  };
}
