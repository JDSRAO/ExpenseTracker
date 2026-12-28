import type { Category } from "./models.js";

/**
 * Two-level category tree: a depth-1 category is standalone or a parent; a depth-2 category is a
 * child (leaf). Parents with active children are organisational only and are never transaction targets.
 */
export const MAX_CATEGORY_DEPTH = 2;

export type CategoryParentRejection =
  | "SELF_PARENT"
  | "PARENT_WORKSPACE_OR_TYPE"
  | "PARENT_ARCHIVED"
  | "CYCLE"
  | "PARENT_NOT_TOP_LEVEL"
  | "DEPTH_EXCEEDED";

export type CategoryParentResult =
  | { readonly ok: true; readonly depth: 1 | 2 }
  | { readonly ok: false; readonly reason: CategoryParentRejection };

export type CategoryHierarchyRole = "STANDALONE_LEAF" | "PARENT" | "CHILD_LEAF" | "INACTIVE";

export interface CategoryHierarchyEntry {
  readonly category: Category;
  readonly depth: number;
  readonly role: CategoryHierarchyRole;
  /** True only for exact leaves that a transaction may reference. */
  readonly eligibleForTransaction: boolean;
}

function isInactive(category: Category): boolean {
  return !category.active || category.archivedAt !== undefined;
}

/**
 * Depth of a category by walking its parent chain. Missing or cyclic ancestors stop the walk so
 * that malformed stored data cannot loop forever.
 */
export function categoryDepth(category: Category, categories: readonly Category[]): number {
  const byId = new Map(categories.map((item) => [item.id, item]));
  let depth = 1;
  let parentId = category.parentId;
  const visited = new Set<string>([category.id]);
  while (parentId !== undefined) {
    if (visited.has(parentId)) break;
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (parent === undefined) break;
    depth += 1;
    parentId = parent.parentId;
  }
  return depth;
}

/**
 * Validates the proposed state of `candidate` (including its new parentId) against the current
 * workspace categories. `categories` may contain the stored version of the candidate; it is replaced
 * by `candidate`. Pure: no I/O, so repositories and adapters share the same rules.
 */
export function evaluateCategoryParent(
  candidate: Category,
  categories: readonly Category[],
): CategoryParentResult {
  const byId = new Map(categories.filter((item) => item.id !== candidate.id).map((item) => [item.id, item]));
  byId.set(candidate.id, candidate);

  if (candidate.parentId === undefined) {
    return { ok: true, depth: 1 };
  }
  if (candidate.parentId === candidate.id) return { ok: false, reason: "SELF_PARENT" };

  const parent = byId.get(candidate.parentId);
  if (parent === undefined || parent.workspaceId !== candidate.workspaceId || parent.type !== candidate.type) {
    return { ok: false, reason: "PARENT_WORKSPACE_OR_TYPE" };
  }
  if (parent.archivedAt !== undefined) return { ok: false, reason: "PARENT_ARCHIVED" };

  const visited = new Set<string>();
  let ancestorId: string | undefined = parent.id;
  while (ancestorId !== undefined) {
    if (ancestorId === candidate.id || visited.has(ancestorId)) return { ok: false, reason: "CYCLE" };
    visited.add(ancestorId);
    ancestorId = byId.get(ancestorId)?.parentId;
  }

  if (parent.parentId !== undefined) return { ok: false, reason: "PARENT_NOT_TOP_LEVEL" };

  const hasChildren = [...byId.values()].some(
    (item) => item.id !== candidate.id && item.parentId === candidate.id,
  );
  if (hasChildren) return { ok: false, reason: "DEPTH_EXCEEDED" };

  return { ok: true, depth: 2 };
}

export interface CategoryTreeNode {
  readonly id: string;
  readonly parentId?: string | undefined;
}

/**
 * The category itself plus every descendant reachable through child links. Pure and cycle-safe:
 * each node is visited once. Archive state is deliberately ignored so that roll-ups stay
 * consistent with exact postings that still reference archived leaves.
 */
export function categorySubtreeIds(
  categoryId: string,
  nodes: readonly CategoryTreeNode[],
): ReadonlySet<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.parentId === undefined) continue;
    const children = childrenByParent.get(node.parentId) ?? [];
    children.push(node.id);
    childrenByParent.set(node.parentId, children);
  }
  const subtree = new Set<string>([categoryId]);
  const queue = [categoryId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    for (const childId of childrenByParent.get(current) ?? []) {
      if (subtree.has(childId)) continue;
      subtree.add(childId);
      queue.push(childId);
    }
  }
  return subtree;
}

/**
 * The top-level ancestor of a category (the category itself when it is standalone or a parent).
 * A missing ancestor or cycle stops the walk at the last valid node.
 */
export function rootCategoryId(categoryId: string, nodes: readonly CategoryTreeNode[]): string {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  let current = categoryId;
  const visited = new Set<string>([current]);
  for (;;) {
    const parentId = byId.get(current)?.parentId;
    if (parentId === undefined || visited.has(parentId) || !byId.has(parentId)) return current;
    visited.add(parentId);
    current = parentId;
  }
}

/**
 * Role and exact-leaf eligibility for every category in a workspace. Role depends on the full set
 * because a parent is only a parent while it has active children.
 */
export function describeCategoryHierarchy(categories: readonly Category[]): readonly CategoryHierarchyEntry[] {
  const activeChildParents = new Set(
    categories
      .filter((category) => !isInactive(category) && category.parentId !== undefined)
      .map((category) => category.parentId as string),
  );
  return categories.map((category) => {
    const depth = categoryDepth(category, categories);
    let role: CategoryHierarchyRole;
    if (isInactive(category)) role = "INACTIVE";
    else if (category.parentId !== undefined) role = "CHILD_LEAF";
    else if (activeChildParents.has(category.id)) role = "PARENT";
    else role = "STANDALONE_LEAF";
    return {
      category,
      depth,
      role,
      eligibleForTransaction: role === "STANDALONE_LEAF" || role === "CHILD_LEAF",
    };
  });
}
