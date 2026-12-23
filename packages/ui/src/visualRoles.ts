export type VisualRole =
  | "hero"
  | "supporting"
  | "groupedSection"
  | "ledgerRow"
  | "utilityControl";

export type VisualRoleTokens = {
  readonly paddingHorizontal: "sm" | "md" | "lg" | "xl";
  readonly paddingVertical: "sm" | "md" | "lg" | "xl";
  readonly gap: "xs" | "sm" | "md" | "lg";
  readonly radius: "sm" | "md" | "lg";
  readonly elevation: 0 | 1 | 2;
  readonly typography: "hero" | "section" | "ledger" | "utility";
};

/** Deliberate content-priority roles. These are semantic, not decorative variants. */
export const visualRoleDescriptions: Readonly<
  Record<VisualRole, { useCase: string }>
> = {
  hero: {
    useCase:
      "One primary financial position or report total that needs the strongest hierarchy.",
  },
  supporting: {
    useCase:
      "A secondary metric, period summary, or small panel that supports the primary task.",
  },
  groupedSection: {
    useCase:
      "A related cluster of settings, filters, or summary rows without making every item a card.",
  },
  ledgerRow: {
    useCase:
      "A compact, scannable record in a date-grouped list; use separators or tonal surfaces instead of nested cards.",
  },
  utilityControl: {
    useCase:
      "A search, filter, form action, dropdown, or other compact control with a 48dp/pt or larger target.",
  },
};

export const visualRoles = {
  hero: {
    paddingHorizontal: "xl",
    paddingVertical: "lg",
    gap: "sm",
    radius: "lg",
    elevation: 2,
    typography: "hero",
  },
  supporting: {
    paddingHorizontal: "lg",
    paddingVertical: "lg",
    gap: "sm",
    radius: "md",
    elevation: 1,
    typography: "section",
  },
  groupedSection: {
    paddingHorizontal: "md",
    paddingVertical: "md",
    gap: "sm",
    radius: "md",
    elevation: 0,
    typography: "section",
  },
  ledgerRow: {
    paddingHorizontal: "md",
    paddingVertical: "sm",
    gap: "md",
    radius: "sm",
    elevation: 0,
    typography: "ledger",
  },
  utilityControl: {
    paddingHorizontal: "md",
    paddingVertical: "sm",
    gap: "xs",
    radius: "sm",
    elevation: 0,
    typography: "utility",
  },
} as const satisfies Record<VisualRole, VisualRoleTokens>;
