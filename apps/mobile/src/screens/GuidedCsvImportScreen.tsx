import {
  AppText,
  Button,
  Card,
  DropdownField,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import {
  decodeCsvBytes,
  parseCsv,
  suggestColumnMappings,
  validateCsvImport,
  type ColumnMapping,
  type CsvDelimiter,
  type CsvParseResult,
  type ImportDuplicateDecision,
  type ImportValidationSummary,
  type ImportTarget,
} from "@expense/import-export";
import type { ImportCommitResult } from "@expense/database";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import type { EntryOptions } from "../data/types";
import {
  canCancelImport,
  delimiterLabel,
  importSummaryText,
  IMPORT_MAPPING_TARGETS,
  mappingTargetLabel,
  validateMappingSelections,
} from "./guidedImport";

type Phase = "file" | "mapping" | "review" | "confirm" | "progress" | "summary";

export function GuidedCsvImportScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspaceId, workspace, refresh } = useFinance();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [phase, setPhase] = useState<Phase>("file");
  const [fileName, setFileName] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [csv, setCsv] = useState<CsvParseResult | null>(null);
  const [mappings, setMappings] = useState<readonly ColumnMapping[]>([]);
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(",");
  const [dateFormat, setDateFormat] = useState<"YYYY-MM-DD" | "DD.MM.YYYY" | "MM/DD/YYYY">("YYYY-MM-DD");
  const [decimalSeparator, setDecimalSeparator] = useState<"." | ",">(".");
  const [negativeConvention, setNegativeConvention] = useState<"MINUS" | "PARENTHESES">("MINUS");
  const [currency, setCurrency] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentModeId, setPaymentModeId] = useState("");
  const [options, setOptions] = useState<EntryOptions>({
    accounts: [],
    incomeCategories: [],
    expenseCategories: [],
    paymentModes: [],
  });
  const [batchId, setBatchId] = useState("");
  const [summary, setSummary] = useState<ImportValidationSummary | null>(null);
  const [duplicateDecisions, setDuplicateDecisions] = useState<
    Readonly<Record<string, ImportDuplicateDecision>>
  >({});
  const [result, setResult] = useState<ImportCommitResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void repository.entryOptions(workspaceId)
      .then(setOptions)
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load import options."));
  }, [repository, workspaceId]);

  const selectFile = async (): Promise<void> => {
    setError("");
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/plain", "application/vnd.ms-excel"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (asset === undefined) return;
      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error("Could not read the selected file.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      const decoded = decodeCsvBytes(bytes);
      const parsed = parseCsv(decoded.text);
      if (parsed.rows.length > 100)
        throw new Error("This wizard supports at most 100 source rows per batch.");
      setFileName(asset.name);
      setOriginalText(decoded.text);
      setCsv(parsed);
      setDelimiter(parsed.delimiter);
      setMappings(suggestColumnMappings(parsed.headers));
      setBatchId(Crypto.randomUUID());
      setSummary(null);
      setDuplicateDecisions({});
      setPhase("mapping");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the CSV file.");
    }
  };

  const buildConfiguration = () => ({
    batchId,
    dateFormat,
    decimalSeparator,
    groupingSeparator: (decimalSeparator === "." ? "," : ".") as "," | ".",
    negativeConvention,
    ...(currency.trim() ? { currency: currency.trim().toUpperCase() } : {}),
    ...(accountId ? { accountId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(paymentModeId ? { paymentModeId } : {}),
    columns: mappings,
    constants: [
      ...(accountId ? [{ target: "accountId" as const, value: accountId }] : []),
      ...(categoryId ? [{ target: "categoryId" as const, value: categoryId }] : []),
      ...(currency.trim() ? [{ target: "currency" as const, value: currency.trim().toUpperCase() }] : []),
      ...(paymentModeId ? [{ target: "paymentModeId" as const, value: paymentModeId }] : []),
    ],
  });

  const preview = (): void => {
    setError("");
    try {
      const mappingError = validateMappingSelections({ accountId, categoryId, currency, mappings });
      if (mappingError) throw new Error(mappingError);
      const parsed = parseCsv(originalText, { delimiter });
      if (parsed.rows.length > 100)
        throw new Error("This wizard supports at most 100 source rows per batch.");
      setCsv(parsed);
      const nextSummary = validateCsvImport(
        parsed,
        buildConfiguration(),
        { workspaceId, clientId: "mobile-local", source: "csv" },
      );
      setSummary(nextSummary);
      setPhase("review");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not preview the CSV.");
    }
  };

  const commit = async (): Promise<void> => {
    if (csv === null || summary === null) return;
    setPhase("progress");
    setError("");
    try {
      const nextResult = await repository.commitCsvImport({
        csv,
        summary,
        configuration: buildConfiguration(),
        context: { workspaceId, clientId: "mobile-local", source: "csv" },
        duplicateDecisions,
      });
      setResult(nextResult);
      refresh();
      setPhase("summary");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The import could not be committed.");
      setPhase("confirm");
    }
  };

  const cancel = (): void => navigation.goBack();

  const accountOptions = options.accounts.map((account) => ({ id: account.id, name: account.name }));
  const categoryOptions = [
    ...options.incomeCategories,
    ...options.expenseCategories,
  ].map((category) => ({ id: category.id, name: category.name }));
  const paymentModeOptions = options.paymentModes.map((mode) => ({ id: mode.id, name: mode.name }));

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 110 }}>
        {phase !== "summary" ? (
          <Row style={{ justifyContent: "space-between" }}>
            <AppText variant="title">Guided CSV import</AppText>
            <Button
              label="Cancel"
              variant="secondary"
              disabled={!canCancelImport(phase)}
              onPress={cancel}
            />
          </Row>
        ) : null}
        {error ? <AppText accessibilityRole="alert" color={theme.colors.danger}>{error}</AppText> : null}

        {phase === "file" ? (
          <Card>
            <AppText variant="heading">1. Choose a local CSV</AppText>
            <AppText>
              The file stays on this device. Choose UTF-8 CSV text with at most 100 rows.
            </AppText>
            <Button label="Choose CSV file" onPress={() => void selectFile()} />
          </Card>
        ) : null}

        {phase === "mapping" && csv ? (
          <Card>
            <AppText variant="heading">2. Preview and map</AppText>
            <AppText>{fileName} · {csv.rows.length} data rows</AppText>
            <DropdownField
              label="CSV delimiter"
              options={(["," , ";" , "\t" , "|"] as readonly CsvDelimiter[]).map((item) => ({
                id: item,
                name: delimiterLabel(item),
              }))}
              selectedId={delimiter}
              onSelect={(id) => setDelimiter(id as CsvDelimiter)}
            />
            <AppText variant="caption">Preview</AppText>
            {csv.headers.map((header) => (
              <DropdownField
                key={header}
                label={`Map column: ${header}`}
                options={[
                  { id: "", name: "Do not map" },
                  ...IMPORT_MAPPING_TARGETS.map((target) => ({
                    id: target,
                    name: mappingTargetLabel(target),
                  })),
                ]}
                selectedId={mappings.find((mapping) => mapping.sourceColumn === header)?.target ?? ""}
                onSelect={(target) => {
                  const next = mappings.filter((mapping) => mapping.sourceColumn !== header);
                  if (target) next.push({ sourceColumn: header, target: target as ImportTarget });
                  setMappings(next);
                }}
              />
            ))}
            {csv.rows.slice(0, 3).map((row, index) => (
              <View key={csv.rowNumbers[index]} style={{ gap: 4, marginTop: 8 }}>
                <AppText variant="caption">Row {csv.rowNumbers[index]}</AppText>
                <AppText>{row.join(" · ")}</AppText>
              </View>
            ))}
            <DropdownField
              label="Date format"
              options={[
                { id: "YYYY-MM-DD", name: "YYYY-MM-DD" },
                { id: "DD.MM.YYYY", name: "DD.MM.YYYY" },
                { id: "MM/DD/YYYY", name: "MM/DD/YYYY" },
              ]}
              selectedId={dateFormat}
              onSelect={(id) => setDateFormat(id as typeof dateFormat)}
            />
            <DropdownField
              label="Decimal separator"
              options={[{ id: ".", name: "Dot ." }, { id: ",", name: "Comma ," }]}
              selectedId={decimalSeparator}
              onSelect={(id) => setDecimalSeparator(id as "." | ",")}
            />
            <DropdownField
              label="Negative amount convention"
              options={[
                { id: "MINUS", name: "Minus sign" },
                { id: "PARENTHESES", name: "Parentheses" },
              ]}
              selectedId={negativeConvention}
              onSelect={(id) => setNegativeConvention(id as "MINUS" | "PARENTHESES")}
            />
            <Field
              label="Currency code"
              value={currency}
              onChangeText={(value) => setCurrency(value.toUpperCase())}
              autoCapitalize="characters"
              maxLength={3}
              placeholder={currency ? undefined : "Required, for example INR"}
            />
            <DropdownField
              label="Account"
              options={accountOptions}
              selectedId={accountId}
              onSelect={setAccountId}
              emptyMessage="No active accounts"
            />
            <DropdownField
              label="Category"
              options={categoryOptions}
              selectedId={categoryId}
              onSelect={setCategoryId}
              emptyMessage="No active categories"
            />
            <DropdownField
              label="Payment mode (optional)"
              options={[{ id: "", name: "No payment mode" }, ...paymentModeOptions]}
              selectedId={paymentModeId}
              onSelect={setPaymentModeId}
            />
            <Button label="Validate rows" onPress={preview} />
          </Card>
        ) : null}

        {phase === "review" && summary ? (
          <Card>
            <AppText variant="heading">3. Row review</AppText>
            <AppText>
              {summary.validRows.length} valid · {summary.rejectedRows.length} rejected ·
              {" "}{summary.duplicateRows.length} duplicate
            </AppText>
            <DropdownField
              label="Existing database duplicate decision"
              options={[
                { id: "SKIP", name: "Skip existing matches" },
                { id: "IMPORT_AS_NEW", name: "Import existing matches as new" },
              ]}
              selectedId={duplicateDecisions["*"] ?? "SKIP"}
              onSelect={(decision) =>
                setDuplicateDecisions((current) => ({
                  ...current,
                  "*": decision as ImportDuplicateDecision,
                }))
              }
            />
            {summary.validRows.map((row) => (
              <AppText key={row.sourceRowId}>
                Row {row.sourceRowNumber}: imported candidate · {row.description} · {row.amount.amountMinor} minor units
              </AppText>
            ))}
            {summary.rejectedRows.map((row) => (
              <View key={row.sourceRowId} style={{ marginTop: 8 }}>
                <AppText color={theme.colors.danger}>
                  Row {row.sourceRowNumber}: rejected
                </AppText>
                {row.issues.map((issue) => (
                  <AppText key={`${row.sourceRowId}:${issue.code}`} variant="caption">
                    {issue.code}: {issue.message}
                  </AppText>
                ))}
              </View>
            ))}
            {summary.duplicateRows.map((row) => (
              <View key={row.sourceRowId} style={{ marginTop: 8 }}>
                <AppText color={theme.colors.danger}>Row {row.sourceRowNumber}: duplicate candidate</AppText>
                <DropdownField
                  label={`Duplicate decision for row ${row.sourceRowNumber}`}
                  options={[
                    { id: "SKIP", name: "Skip duplicate" },
                    { id: "IMPORT_AS_NEW", name: "Import as new" },
                  ]}
                  selectedId={duplicateDecisions[row.sourceRowId] ?? "SKIP"}
                  onSelect={(decision) =>
                    setDuplicateDecisions((current) => ({
                      ...current,
                      [row.sourceRowId]: decision as ImportDuplicateDecision,
                    }))
                  }
                />
              </View>
            ))}
            <Row>
              <Button label="Back" variant="secondary" onPress={() => setPhase("mapping")} />
              <Button
                label="Continue"
                onPress={() => setPhase("confirm")}
                disabled={summary.validRows.length === 0 &&
                  !Object.values(duplicateDecisions).some((decision) => decision === "IMPORT_AS_NEW")}
              />
            </Row>
          </Card>
        ) : null}

        {phase === "confirm" && summary ? (
          <Card>
            <AppText variant="heading">4. Confirm import</AppText>
            <AppText>
              Workspace: {workspace.name}. Only {summary.validRows.length + Object.values(duplicateDecisions).filter((decision) => decision === "IMPORT_AS_NEW").length} valid rows
              {" "}will be posted. Rejected and skipped rows remain in the audit summary.
            </AppText>
            <Row>
              <Button label="Back" variant="secondary" onPress={() => setPhase("review")} />
              <Button label="Post import" onPress={() => void commit()} />
            </Row>
          </Card>
        ) : null}

        {phase === "progress" ? (
          <Card>
            <AppText variant="heading">Importing locally</AppText>
            <AppText>Posting each row in the SQLite import audit. Do not cancel during progress.</AppText>
            <Button label="Importing…" busy disabled onPress={() => undefined} />
          </Card>
        ) : null}

        {phase === "summary" && result ? (
          <Card>
            <AppText variant="heading">Import complete</AppText>
            <AppText>
              Batch {result.batch.status}: {importSummaryText(
                result.rows.length,
                result.importedRows,
                result.rejectedRows,
                result.duplicateRows,
                result.skippedRows,
                result.failedRows,
              )}
            </AppText>
            {result.rows.map((row) => (
              <View key={row.sourceRowId} style={{ marginTop: 8 }}>
                <AppText>
                  Row {row.sourceRowNumber}: {row.outcome}
                </AppText>
                {row.lastError ? <AppText variant="caption" color={theme.colors.danger}>{row.lastError}</AppText> : null}
                {row.issues.map((issue) => (
                  <AppText key={`${row.sourceRowId}:${issue.code}`} variant="caption" color={theme.colors.danger}>
                    {issue.code}: {issue.message}
                  </AppText>
                ))}
              </View>
            ))}
            {result.batch.status === "failed" ? (
              <Button label="Retry failed batch" onPress={() => void commit()} />
            ) : null}
            <Button label="Done" onPress={() => navigation.navigate("Tabs", { screen: "Settings" })} />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
