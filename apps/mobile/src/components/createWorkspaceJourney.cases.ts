// Shared cross-surface journey table for the create-workspace flow (AC-06).
//
// Both the header workspace picker and the global switcher sheet mount the same
// CreateWorkspaceForm. Each surface suite runs this table with its own driver,
// because vi.mock is file-scoped and each suite owns its react-native/@expense/ui mocks.
//
// This module is data only. It is not named *.test.ts, so Vitest does not collect it.

export type JourneySurface = "header" | "switcher";

export type DismissalPath = "cancel" | "close" | "backdrop" | "androidBack";

export interface DismissalCase {
  readonly path: DismissalPath;
  /** Human label used in test names. */
  readonly title: string;
  /** Surfaces that expose this dismissal path. The header has no backdrop. */
  readonly surfaces: readonly JourneySurface[];
}

export const dismissalCases: readonly DismissalCase[] = [
  { path: "cancel", title: "the Cancel button", surfaces: ["header", "switcher"] },
  { path: "close", title: "the Close control", surfaces: ["header", "switcher"] },
  { path: "backdrop", title: "the backdrop", surfaces: ["switcher"] },
  { path: "androidBack", title: "Android back", surfaces: ["header", "switcher"] },
];

export function dismissalCasesFor(surface: JourneySurface): readonly DismissalCase[] {
  return dismissalCases.filter((item) => item.surfaces.includes(surface));
}
