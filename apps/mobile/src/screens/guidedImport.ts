import type {
  ColumnMapping,
  CsvDelimiter,
  ImportTarget,
} from "@expense/import-export";

export const IMPORT_MAPPING_TARGETS: readonly ImportTarget[] = [
  "financialDate",
  "description",
  "amount",
  "debit",
  "credit",
  "currency",
  "accountId",
  "categoryId",
  "paymentModeId",
  "externalId",
];

export function setColumnMapping(
  mappings: readonly ColumnMapping[],
  sourceColumn: string,
  target: ImportTarget | "",
): readonly ColumnMapping[] {
  const withoutSource = mappings.filter((mapping) => mapping.sourceColumn !== sourceColumn);
  const withoutTarget =
    target === "" ? withoutSource : withoutSource.filter((mapping) => mapping.target !== target);
  return target === ""
    ? withoutTarget
    : [...withoutTarget, { sourceColumn, target }];
}

export function mappingTargetLabel(target: ImportTarget): string {
  const labels: Record<ImportTarget, string> = {
    financialDate: "Transaction date",
    description: "Description",
    amount: "Amount",
    debit: "Debit",
    credit: "Credit",
    currency: "Currency",
    accountId: "Account",
    categoryId: "Category",
    paymentModeId: "Payment mode",
    externalId: "External reference",
  };
  return labels[target];
}

export function delimiterLabel(delimiter: CsvDelimiter): string {
  if (delimiter === "\t") return "Tab";
  if (delimiter === "|") return "Pipe";
  return delimiter === ";" ? "Semicolon" : "Comma";
}

export function validateMappingSelections(input: {
  readonly accountId: string;
  readonly categoryId: string;
  readonly currency: string;
  readonly mappings: readonly ColumnMapping[];
}): string | null {
  if (!input.accountId) return "Select an account explicitly.";
  if (!input.categoryId) return "Select a category explicitly.";
  if (!input.currency && !input.mappings.some((mapping) => mapping.target === "currency"))
    return "Enter or map an explicit currency code.";
  return null;
}

export function importSummaryText(total: number, imported: number, rejected: number, duplicate: number, skipped: number, failed: number): string {
  return `${total} rows: ${imported} imported, ${rejected} rejected, ${duplicate} duplicate, ${skipped} skipped, ${failed} failed`;
}

export function canCancelImport(phase: "file" | "mapping" | "review" | "confirm" | "progress" | "summary"): boolean {
  return phase !== "progress";
}
