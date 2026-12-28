import { describe, expect, it } from "vitest";
import type { Category } from "./models";
import {
  categoryDepth,
  describeCategoryHierarchy,
  evaluateCategoryParent,
  MAX_CATEGORY_DEPTH,
} from "./categoryHierarchy";

const workspaceId = "00000000-0000-4000-8000-000000000002";
const id = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`;

function make(n: number, options: { parent?: number; type?: "EXPENSE" | "INCOME"; archived?: boolean } = {}): Category {
  return {
    id: id(n),
    workspaceId,
    createdAt: "2026-12-12T00:00:00.000Z",
    updatedAt: "2026-12-12T00:00:00.000Z",
    schemaVersion: 1,
    source: "hierarchy-test",
    sync: {
      revision: 0,
      originClientId: "00000000-0000-4000-8000-000000000003",
      updatedByClientId: "00000000-0000-4000-8000-000000000003",
      changeId: "00000000-0000-4000-8000-000000000004",
      status: "local-only",
      dependsOnChangeIds: [],
    },
    name: `Category ${n}`,
    type: options.type ?? "EXPENSE",
    parentId: options.parent === undefined ? undefined : id(options.parent),
    active: options.archived !== true,
    archivedAt: options.archived === true ? "2026-12-13T00:00:00.000Z" : undefined,
  };
}

describe("two-level category hierarchy", () => {
  it("caps the hierarchy at two levels", () => {
    expect(MAX_CATEGORY_DEPTH).toBe(2);
  });

  it("reports depth 1 for standalone and parent categories and depth 2 for children", () => {
    const parent = make(1);
    const child = make(2, { parent: 1 });
    const categories = [parent, child];
    expect(categoryDepth(parent, categories)).toBe(1);
    expect(categoryDepth(child, categories)).toBe(2);
  });

  it("accepts a top-level parent and a child under a top-level parent", () => {
    const parent = make(1);
    expect(evaluateCategoryParent(parent, [parent])).toEqual({ ok: true, depth: 1 });
    const child = make(2, { parent: 1 });
    expect(evaluateCategoryParent(child, [parent, child])).toEqual({ ok: true, depth: 2 });
  });

  it("rejects a level-2 category as a parent (third-level relation)", () => {
    const parent = make(1);
    const child = make(2, { parent: 1 });
    const grandchild = make(3, { parent: 2 });
    expect(evaluateCategoryParent(grandchild, [parent, child, grandchild])).toEqual({
      ok: false,
      reason: "PARENT_NOT_TOP_LEVEL",
    });
  });

  it("rejects moving a parent that has children under another category", () => {
    const parent = make(1);
    const child = make(2, { parent: 1 });
    const standalone = make(3);
    const moved = { ...parent, parentId: id(3) };
    expect(evaluateCategoryParent(moved, [parent, child, standalone])).toEqual({
      ok: false,
      reason: "DEPTH_EXCEEDED",
    });
  });

  it("rejects self-parenting, cycles, cross-type parents, and archived parents", () => {
    const a = make(1);
    const b = make(2);
    expect(evaluateCategoryParent({ ...a, parentId: a.id }, [a, b])).toEqual({ ok: false, reason: "SELF_PARENT" });
    expect(evaluateCategoryParent({ ...a, parentId: b.id }, [a, make(2, { parent: 1 })])).toEqual({
      ok: false,
      reason: "CYCLE",
    });
    expect(evaluateCategoryParent(make(4, { parent: 2, type: "INCOME" }), [a, b])).toEqual({
      ok: false,
      reason: "PARENT_WORKSPACE_OR_TYPE",
    });
    const archivedParent = make(5, { archived: true });
    expect(evaluateCategoryParent(make(6, { parent: 5 }), [archivedParent])).toEqual({
      ok: false,
      reason: "PARENT_ARCHIVED",
    });
  });
});

describe("describeCategoryHierarchy exact-leaf eligibility", () => {
  it("distinguishes parent, child leaf, standalone leaf, and inactive categories", () => {
    const parent = make(1);
    const child = make(2, { parent: 1 });
    const standalone = make(3);
    const archivedChild = make(4, { parent: 1, archived: true });
    const archivedStandalone = make(5, { archived: true });
    const entries = describeCategoryHierarchy([parent, child, standalone, archivedChild, archivedStandalone]);
    const byId = new Map(entries.map((entry) => [entry.category.id, entry]));

    expect(byId.get(parent.id)).toMatchObject({ depth: 1, role: "PARENT", eligibleForTransaction: false });
    expect(byId.get(child.id)).toMatchObject({ depth: 2, role: "CHILD_LEAF", eligibleForTransaction: true });
    expect(byId.get(standalone.id)).toMatchObject({ depth: 1, role: "STANDALONE_LEAF", eligibleForTransaction: true });
    expect(byId.get(archivedChild.id)).toMatchObject({ role: "INACTIVE", eligibleForTransaction: false });
    expect(byId.get(archivedStandalone.id)).toMatchObject({ role: "INACTIVE", eligibleForTransaction: false });
  });

  it("makes a parent eligible again once all of its children are archived", () => {
    const parent = make(1);
    const archivedChild = make(2, { parent: 1, archived: true });
    const [entry] = describeCategoryHierarchy([parent, archivedChild]).filter((e) => e.category.id === parent.id);
    expect(entry).toMatchObject({ role: "STANDALONE_LEAF", eligibleForTransaction: true });
  });
});
