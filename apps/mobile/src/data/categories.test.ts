import { describe, expect, it } from "vitest";
import type { CategoryView } from "./types";
import {
  archiveBlockReason,
  buildCategoryRows,
  categoryReferenceStatus,
  entryCategoryOptions,
  eligibleParentOptions,
  searchCategoryRows,
  validateCategoryDetails,
} from "./categories";

const salary: CategoryView = {
  id: "salary",
  name: "Salary",
  type: "INCOME",
  active: true,
  archived: false,
  depth: 1,
  role: "STANDALONE_LEAF",
};
const bills: CategoryView = {
  id: "bills",
  name: "Bills",
  type: "EXPENSE",
  active: true,
  archived: false,
  depth: 1,
  role: "PARENT",
};
const electricity: CategoryView = {
  id: "electricity",
  name: "Electricity",
  type: "EXPENSE",
  parentId: "bills",
  active: true,
  archived: false,
  depth: 2,
  role: "CHILD_LEAF",
};
const food: CategoryView = {
  id: "food",
  name: "Food & dining",
  type: "EXPENSE",
  active: true,
  archived: false,
  depth: 1,
  role: "STANDALONE_LEAF",
};
const travel: CategoryView = {
  id: "travel",
  name: "Travel",
  type: "EXPENSE",
  active: true,
  archived: false,
  depth: 1,
  role: "STANDALONE_LEAF",
};
const oldFee: CategoryView = {
  id: "old-fee",
  name: "Old fee",
  type: "EXPENSE",
  active: false,
  archived: true,
  depth: 1,
  role: "INACTIVE",
};
const catalog = [salary, bills, electricity, food, travel, oldFee];

describe("buildCategoryRows", () => {
  it("groups children under their parent, orders by type then name, and lists archived last", () => {
    const rows = buildCategoryRows(catalog, "ALL");
    expect(rows.map((row) => row.category.name)).toEqual([
      "Salary",
      "Bills",
      "Electricity",
      "Food & dining",
      "Travel",
      "Old fee",
    ]);
    expect(rows.map((row) => row.section)).toEqual([
      "active",
      "active",
      "active",
      "active",
      "active",
      "archived",
    ]);
  });

  it("marks children as indented and names their parent", () => {
    const electricityRow = buildCategoryRows(catalog, "ALL").find(
      (row) => row.category.id === "electricity",
    );
    expect(electricityRow).toMatchObject({
      indented: true,
      roleLabel: "Subcategory",
      parentName: "Bills",
    });
  });

  it("labels parents with their live subcategory count and standalone categories plainly", () => {
    const rows = buildCategoryRows(catalog, "ALL");
    expect(rows.find((row) => row.category.id === "bills")).toMatchObject({
      indented: false,
      roleLabel: "Parent category",
      subcategoryCount: 1,
    });
    expect(rows.find((row) => row.category.id === "food")).toMatchObject({
      roleLabel: "Standalone category",
      subcategoryCount: 0,
    });
  });

  it("applies the type filter without dropping a parent's visible children", () => {
    const names = buildCategoryRows(catalog, "EXPENSE").map(
      (row) => row.category.name,
    );
    expect(names).toEqual([
      "Bills",
      "Electricity",
      "Food & dining",
      "Travel",
      "Old fee",
    ]);
  });
});

describe("searchCategoryRows", () => {
  it("matches category names", () => {
    const rows = searchCategoryRows(catalog, "salary", "ALL");
    expect(rows.map((row) => row.category.id)).toEqual(["salary"]);
  });

  it("matches parent names and full category paths", () => {
    expect(
      searchCategoryRows(catalog, "bills", "ALL").map(
        (row) => row.category.id,
      ),
    ).toEqual(["bills", "electricity"]);
    expect(
      searchCategoryRows(catalog, "bills -> electricity", "ALL").map(
        (row) => row.category.id,
      ),
    ).toEqual(["electricity"]);
  });

  it("normalizes trimmed, case-insensitive, multi-term queries", () => {
    expect(
      searchCategoryRows(catalog, "  BILLS   Elec  ", "ALL").map(
        (row) => row.category.id,
      ),
    ).toEqual(["electricity"]);
    expect(
      searchCategoryRows(catalog, "FOOD dining", "ALL").map(
        (row) => row.category.id,
      ),
    ).toEqual(["food"]);
  });

  it("preserves hierarchy for blank or whitespace-only queries", () => {
    expect(searchCategoryRows(catalog, "", "ALL")).toEqual(
      buildCategoryRows(catalog, "ALL"),
    );
    expect(searchCategoryRows(catalog, "   \t ", "ALL")).toEqual(
      buildCategoryRows(catalog, "ALL"),
    );
    expect(searchCategoryRows(catalog, "  ", "EXPENSE")).toEqual(
      buildCategoryRows(catalog, "EXPENSE"),
    );
  });

  it("returns flat results with archived rows last", () => {
    const rows = searchCategoryRows(catalog, "e", "ALL");
    expect(rows.map((row) => row.category.name)).toEqual([
      "Electricity",
      "Travel",
      "Old fee",
    ]);
    expect(rows.every((row) => row.indented === false)).toBe(true);
    expect(rows.map((row) => row.section)).toEqual([
      "active",
      "active",
      "archived",
    ]);
  });

  it("combines search with the type filter", () => {
    expect(
      searchCategoryRows(catalog, "bills", "EXPENSE").map(
        (row) => row.category.id,
      ),
    ).toEqual(["bills", "electricity"]);
    expect(searchCategoryRows(catalog, "bills", "INCOME")).toEqual([]);
    expect(
      searchCategoryRows(catalog, "a", "INCOME").map(
        (row) => row.category.id,
      ),
    ).toEqual(["salary"]);
    expect(
      searchCategoryRows(catalog, "a", "EXPENSE").map(
        (row) => row.category.id,
      ),
    ).toEqual(["travel"]);
  });

  it("returns no rows when nothing matches", () => {
    expect(searchCategoryRows(catalog, "zzz", "ALL")).toEqual([]);
  });

  it("uses full category data for roles, counts, and archive blockers while searching and filtering", () => {
    const rows = searchCategoryRows(catalog, "electricity", "EXPENSE");
    expect(rows.map((row) => row.category.id)).toEqual(["electricity"]);
    expect(rows[0]).toMatchObject({
      indented: false,
      roleLabel: "Subcategory",
      parentName: "Bills",
      subcategoryCount: 0,
    });

    const billsRows = searchCategoryRows(catalog, "bills", "EXPENSE");
    expect(
      billsRows.find((row) => row.category.id === "bills"),
    ).toMatchObject({
      roleLabel: "Parent category",
      subcategoryCount: 1,
    });
    expect(archiveBlockReason(bills, catalog)).toBe(
      "Archive is blocked until its 1 subcategory is reparented or archived.",
    );
  });
});

describe("eligibleParentOptions", () => {
  it("offers only standalone categories of the same type that have no live children", () => {
    const options = eligibleParentOptions({
      categories: catalog,
      type: "EXPENSE",
    });
    expect(options.map((option) => option.id)).toEqual(["food", "travel"]);
  });

  it("never offers the category being edited", () => {
    const options = eligibleParentOptions({
      categories: catalog,
      type: "EXPENSE",
      editingId: "travel",
    });
    expect(options.map((option) => option.id)).toEqual(["food"]);
  });

  it("keeps the currently selected parent visible even though it is not eligible", () => {
    const options = eligibleParentOptions({
      categories: catalog,
      type: "EXPENSE",
      editingId: "electricity",
      selectedParentId: "bills",
    });
    expect(options.map((option) => option.id)).toEqual([
      "bills",
      "food",
      "travel",
    ]);
  });
});

describe("archiveBlockReason", () => {
  it("explains why a parent cannot be archived while its subcategory is live", () => {
    expect(archiveBlockReason(bills, catalog)).toBe(
      "Archive is blocked until its 1 subcategory is reparented or archived.",
    );
  });

  it("allows archiving a standalone category or a subcategory", () => {
    expect(archiveBlockReason(food, catalog)).toBeNull();
    expect(archiveBlockReason(electricity, catalog)).toBeNull();
  });
});

describe("validateCategoryDetails placement", () => {
  const base = {
    name: "Gym",
    type: "EXPENSE" as const,
    parentId: "",
    icon: "health",
    active: true,
  };

  it("omits color from the saved value and retains the icon", () => {
    const result = validateCategoryDetails({
      ...base,
      placement: "STANDALONE",
    });
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.value).toEqual({
      name: "Gym",
      type: "EXPENSE",
      parentId: "",
      icon: "health",
      active: true,
    });
    expect(result.value).not.toHaveProperty("color");
  });

  it("requires a parent for a subcategory", () => {
    const result = validateCategoryDetails({
      ...base,
      placement: "SUBCATEGORY",
    });
    expect(result).toEqual({
      valid: false,
      errors: { parentId: "Choose a parent category for this subcategory." },
    });
  });

  it("forces a standalone category to have no parent and omits the placement from the saved value", () => {
    const result = validateCategoryDetails({
      ...base,
      placement: "STANDALONE",
      parentId: "bills",
    });
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.value.parentId).toBe("");
    expect(result.value).not.toHaveProperty("placement");
  });

  it("keeps the chosen parent for a valid subcategory", () => {
    const result = validateCategoryDetails({
      ...base,
      placement: "SUBCATEGORY",
      parentId: "food",
    });
    expect(result.valid && result.value.parentId).toBe("food");
  });
});

describe("entry category eligibility", () => {
  const groceries: CategoryView = {
    id: "groceries",
    name: "Groceries",
    type: "EXPENSE",
    parentId: "bills",
    active: true,
    archived: false,
    depth: 2,
    role: "CHILD_LEAF",
  };
  const archivedChild: CategoryView = {
    id: "archived-child",
    name: "Old gym",
    type: "EXPENSE",
    parentId: "bills",
    active: true,
    archived: true,
    depth: 2,
    role: "INACTIVE",
  };
  const catalog = [salary, bills, electricity, groceries, archivedChild, food, travel, oldFee];

  it("offers standalone leaves and child leaves, never a parent with active children", () => {
    const ids = entryCategoryOptions(catalog, "EXPENSE").map((option) => option.id);

    expect(ids).toEqual(expect.arrayContaining(["electricity", "groceries", "food", "travel"]));
    expect(ids).not.toContain("bills");
    expect(ids).not.toContain("archived-child");
    expect(ids).not.toContain("old-fee");
    expect(ids).not.toContain("salary");
  });

  it("keeps standalone leaves ungrouped and labels child leaves as Parent -> Child", () => {
    const options = entryCategoryOptions(catalog, "EXPENSE");

    expect(options.find((option) => option.id === "travel")).toEqual({
      id: "travel",
      name: "Travel",
      path: "Travel",
      group: undefined,
    });
    expect(options.find((option) => option.id === "electricity")).toEqual({
      id: "electricity",
      name: "Electricity",
      path: "Bills -> Electricity",
      group: "Bills",
    });
  });

  it("filters by type and lists standalone leaves before grouped children", () => {
    expect(entryCategoryOptions(catalog, "INCOME").map((option) => option.id)).toEqual(["salary"]);

    const expense = entryCategoryOptions(catalog, "EXPENSE").map((option) => option.id);
    expect(expense.indexOf("food")).toBeLessThan(expense.indexOf("electricity"));
    expect(expense.indexOf("travel")).toBeLessThan(expense.indexOf("electricity"));
  });

  it("classifies a stored category reference as available, not-leaf, archived, or missing", () => {
    expect(categoryReferenceStatus("travel", catalog)).toEqual({
      status: "available",
      path: "Travel",
    });
    expect(categoryReferenceStatus("electricity", catalog)).toEqual({
      status: "available",
      path: "Bills -> Electricity",
    });
    expect(categoryReferenceStatus("bills", catalog)).toEqual({
      status: "not-leaf",
      path: "Bills",
    });
    expect(categoryReferenceStatus("old-fee", catalog)).toEqual({
      status: "archived",
      path: "Old fee",
    });
    expect(categoryReferenceStatus("archived-child", catalog)).toEqual({
      status: "archived",
      path: "Bills -> Old gym",
    });
    expect(categoryReferenceStatus("gone", catalog)).toEqual({
      status: "missing",
      path: null,
    });
  });
});
