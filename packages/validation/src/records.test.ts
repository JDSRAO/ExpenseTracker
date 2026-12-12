import { describe, expect, it } from "vitest";
import { assertCategory } from "./records";

const category = {
  id: "00000000-0000-4000-8000-000000000001",
  workspaceId: "00000000-0000-4000-8000-000000000002",
  createdAt: "2026-12-12T00:00:00.000Z",
  updatedAt: "2026-12-12T00:00:00.000Z",
  schemaVersion: 1,
  source: "category-test",
  sync: {
    revision: 0,
    originClientId: "00000000-0000-4000-8000-000000000003",
    updatedByClientId: "00000000-0000-4000-8000-000000000003",
    changeId: "00000000-0000-4000-8000-000000000004",
    status: "local-only" as const,
    dependsOnChangeIds: [],
  },
  name: "Food",
  type: "EXPENSE" as const,
  color: "#15803D",
  icon: "food",
  active: true,
};

describe("assertCategory", () => {
  it("accepts a durable category with accessible presentation metadata", () => {
    expect(() => assertCategory(category)).not.toThrow();
  });

  it("rejects blank names and invalid colors", () => {
    expect(() => assertCategory({ ...category, name: " " })).toThrow(
      "category name is required",
    );
    expect(() => assertCategory({ ...category, color: "green" })).toThrow(
      "category color must be a six-digit hex color",
    );
  });
});
