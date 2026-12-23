import type {
  ColumnMapping,
  CsvDelimiter,
  CsvImportProfile,
  CsvParseResult,
  ImportTarget,
} from "@expense/import-export";
import { matchCsvImportProfile, validateCsvImportProfile } from "@expense/import-export";
import type { EntryOptions } from "../data/types";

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

export function profileSuggestionLabel(profileName: string): string {
  return `Matched configuration suggestion: ${profileName}`;
}

export function profileUsedLabel(profileName: string): string {
  return `Profile used: ${profileName} (suggestion)`;
}

export function profileLayoutIssue(
  profile: CsvImportProfile,
  csv: CsvParseResult,
  workspaceId: string,
  delimiter: CsvDelimiter,
): string | null {
  if (profile.archivedAt !== undefined) {
    return "This profile is archived. Choose another profile or continue manually.";
  }
  const match = matchCsvImportProfile(profile, workspaceId, csv.headers, delimiter);
  if (match.status === "exact") return null;
  if (match.status === "duplicate") {
    return "CSV headers are duplicated after normalization. Correct the column mapping before preview.";
  }
  return "The CSV headers or delimiter changed. Correct the layout before preview.";
}

export function profileReferenceIssue(
  profile: CsvImportProfile,
  workspaceId: string,
  options: EntryOptions,
): string | null {
  if (profile.archivedAt !== undefined) {
    return "This profile is archived. Choose another profile or continue manually.";
  }
  const accountIds = options.accounts.filter((option) => option.active !== false).map((option) => option.id);
  const categoryIds = [
    ...options.incomeCategories,
    ...options.expenseCategories,
  ].filter((option) => option.active !== false).map((option) => option.id);
  const paymentModeIds = options.paymentModes.filter((option) => option.active !== false).map((option) => option.id);
  const currencyCodes = [...new Set(options.accounts.map((option) => option.currency).filter((value): value is string => Boolean(value)))];
  const validation = validateCsvImportProfile(profile, {
    workspaceId,
    accountIds,
    categoryIds,
    paymentModeIds,
    currencyCodes,
  });
  return validation.valid ? null : `Profile reference correction required: ${validation.issues.join("; ")}`;
}

export function profileActionConfirmationLabel(action: "save" | "update" | "archive"): string {
  if (action === "save") return "Confirm save profile?";
  if (action === "update") return "Confirm update profile?";
  return "Confirm archive profile?";
}

export function profileLoadFailureText(message: string): string {
  return `${message} Profiles are optional. Continue manually or retry profile loading.`;
}
