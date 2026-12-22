import { AppText, Button, Card, Row, Screen, useTheme } from "@expense/ui";
import type { BackupSnapshot } from "@expense/database";
import type { ThemeMode } from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Alert, ScrollView, Share } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { localOnlySyncAdapter } from "../data/sqliteRepository";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type RestorePhase =
  | "idle"
  | "choosing"
  | "validating"
  | "preview"
  | "restoring";

function errorText(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function backupFileName(createdAt: string): string {
  const timestamp = createdAt.replace(/[^0-9TZ]/g, "");
  return `expense-tracker-backup-${timestamp}.json`;
}

function backupWarnings(snapshot: BackupSnapshot): readonly string[] {
  const warnings: string[] = [];
  if (
    snapshot.contents.importBatches === undefined ||
    snapshot.contents.importRows === undefined
  ) {
    warnings.push(
      "This backup does not include complete CSV import audit history.",
    );
  }
  return warnings;
}

export function SettingsScreen(): React.JSX.Element {
  const { theme, setMode } = useTheme();
  const { repository, workspaceId, reload } = useFinance();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [exporting, setExporting] = useState(false);
  const [backupError, setBackupError] = useState("");
  const [backupMessage, setBackupMessage] = useState("");
  const [restorePhase, setRestorePhase] = useState<RestorePhase>("idle");
  const [restoreError, setRestoreError] = useState("");
  const [restoreMessage, setRestoreMessage] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [preview, setPreview] = useState<BackupSnapshot | null>(null);
  const modes: readonly ThemeMode[] = ["system", "light", "dark"];
  const busy = exporting || restorePhase !== "idle";

  const exportBackup = async (): Promise<void> => {
    setExporting(true);
    setBackupError("");
    setBackupMessage("");
    let temporaryFile: File | null = null;
    let cleanupFailed = false;
    try {
      const snapshot = await repository.createBackup();
      temporaryFile = new File(Paths.cache, backupFileName(snapshot.createdAt));
      temporaryFile.create({ overwrite: true });
      temporaryFile.write(JSON.stringify(snapshot, null, 2));
      await Sharing.shareAsync(temporaryFile.uri, {
        dialogTitle: "Save unencrypted Expense Tracker backup",
        mimeType: "application/json",
        UTI: "public.json",
      });
      setBackupMessage(
        "Backup file prepared. Confirm that you saved it to a secure location; Expense Tracker cannot verify the share destination.",
      );
    } catch (cause) {
      setBackupError(
        `Could not create or share the backup. Your active data was not changed. ${errorText(
          cause,
          "Try again or check available storage and sharing options.",
        )}`,
      );
    } finally {
      try {
        if (temporaryFile?.exists) temporaryFile.delete();
      } catch {
        cleanupFailed = true;
      }
      if (cleanupFailed) {
        setBackupMessage("");
        setBackupError(
          "The backup was prepared, but its temporary copy could not be removed from this device. Review your app storage and keep the exported file secure.",
        );
      }
      setExporting(false);
    }
  };

  const chooseBackup = async (): Promise<void> => {
    setRestoreError("");
    setRestoreMessage("");
    setPreview(null);
    setRestorePhase("choosing");
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled) {
        setRestorePhase("idle");
        return;
      }
      const asset = picked.assets[0];
      if (asset === undefined) {
        setRestorePhase("idle");
        return;
      }

      setSelectedFileName(asset.name);
      setRestorePhase("validating");
      const fileContents = await new File(asset.uri).text();
      let rawSnapshot: unknown;
      try {
        rawSnapshot = JSON.parse(fileContents) as unknown;
      } catch {
        throw new Error(
          "The selected file is not valid JSON. Choose an Expense Tracker backup file.",
        );
      }
      const validated = await repository.validateBackup(rawSnapshot);
      setPreview(validated);
      setRestorePhase("preview");
    } catch (cause) {
      setRestoreError(
        `Could not validate this backup. ${errorText(
          cause,
          "The file format or contents are not supported.",
        )} Choose another Expense Tracker backup file and try again.`,
      );
      setRestorePhase("idle");
    }
  };

  const cancelRestore = (): void => {
    setPreview(null);
    setSelectedFileName("");
    setRestoreError("");
    setRestoreMessage("");
    setRestorePhase("idle");
  };

  const restoreValidatedBackup = async (): Promise<void> => {
    if (preview === null) return;
    setRestorePhase("restoring");
    setRestoreError("");
    setRestoreMessage("");
    let restored = false;
    try {
      await repository.restoreBackup(preview);
      restored = true;
      await reload();
      setPreview(null);
      setSelectedFileName("");
      setRestoreMessage(
        "Backup restored successfully. All local workspaces and data now match the selected backup.",
      );
      setRestorePhase("idle");
    } catch (cause) {
      if (restored) {
        setPreview(null);
        setSelectedFileName("");
        setRestoreError(
          `The backup was restored, but the app could not reload the active workspace. Use the app's retry action before continuing. ${errorText(
            cause,
            "Retry loading the local workspace.",
          )}`,
        );
        setRestorePhase("idle");
      } else {
        setRestoreError(
          `Restore failed. The active database was not changed. You can retry this validated backup or choose another file. ${errorText(
            cause,
            "Try again after checking the backup file.",
          )}`,
        );
        setRestorePhase("preview");
      }
    }
  };

  const confirmRestore = (): void => {
    if (preview === null) return;
    Alert.alert(
      "Replace all local data?",
      "Restoring replaces every workspace and all local database contents—not just the currently selected workspace. The replacement cannot be undone. Continue only if you have protected any data you want to keep.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Replace all local data",
          style: "destructive",
          onPress: () => void restoreValidatedBackup(),
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Settings" />
        <Card>
          <AppText variant="heading">Appearance</AppText>
          <AppText variant="caption">
            Choose a high-contrast light or dark presentation, or follow the
            device.
          </AppText>
          <Row style={{ justifyContent: "flex-start", marginTop: 12 }}>
            {modes.map((mode) => (
              <Button
                key={mode}
                label={mode[0]!.toUpperCase() + mode.slice(1)}
                variant={theme.mode === mode ? "primary" : "secondary"}
                onPress={() => setMode(mode)}
              />
            ))}
          </Row>
        </Card>
        <Card>
          <AppText variant="heading">Offline data</AppText>
          <AppText>
            Transactions, workspaces, and journal postings are persisted in the
            local Expense Tracker SQLite database. Core workflows do not require
            network access.
          </AppText>
          <Button
            label="Manage categories"
            variant="secondary"
            onPress={() => navigation.navigate("Categories")}
          />
          <Button
            label="Manage payment modes"
            variant="secondary"
            onPress={() => navigation.navigate("PaymentModes")}
          />
        </Card>
        <Card>
          <AppText variant="heading">Export and backup</AppText>
          <AppText>
            CSV export shares transaction records for the selected workspace.
            A backup contains all local workspaces and database records.
          </AppText>
          <Button
            label="Import transactions from CSV"
            variant="secondary"
            disabled={busy}
            onPress={() => navigation.navigate("GuidedCsvImport")}
          />
          <Button
            label="Export transactions as CSV"
            busy={exporting}
            disabled={restorePhase !== "idle"}
            variant="secondary"
            onPress={() => {
              setExporting(true);
              void repository
                .exportTransactionsCsv(workspaceId)
                .then((csv) =>
                  Share.share({
                    title: "Expense Tracker transactions",
                    message: csv,
                  }),
                )
                .catch((cause) => {
                  Alert.alert(
                    "CSV export failed",
                    cause instanceof Error
                      ? cause.message
                      : "Could not export transactions.",
                  );
                })
                .finally(() => setExporting(false));
            }}
          />
          <AppText variant="caption">
            Backups are unencrypted JSON files containing sensitive financial
            data. Protect exported files and choose a secure destination.
          </AppText>
          {backupError ? (
            <AppText variant="caption" accessibilityRole="alert">
              {backupError}
            </AppText>
          ) : null}
          {backupMessage ? (
            <AppText variant="caption" accessibilityRole="alert">
              {backupMessage}
            </AppText>
          ) : null}
          {exporting ? (
            <AppText variant="caption" accessibilityRole="alert">
              Creating backup and opening the share sheet…
            </AppText>
          ) : null}
          <Button
            label="Create and share unencrypted backup"
            busy={exporting}
            disabled={restorePhase !== "idle"}
            onPress={() => void exportBackup()}
          />
          <AppText variant="heading">Restore backup</AppText>
          <AppText>
            The backup is checked for supported format, schema compatibility,
            checksum, and record relationships before any replacement begins.
          </AppText>
          {restoreError ? (
            <AppText variant="caption" accessibilityRole="alert">
              {restoreError}
            </AppText>
          ) : null}
          {restoreMessage ? (
            <AppText variant="caption" accessibilityRole="alert">
              {restoreMessage}
            </AppText>
          ) : null}
          {restorePhase === "choosing" || restorePhase === "validating" ? (
            <AppText variant="caption" accessibilityRole="alert">
              {restorePhase === "choosing"
                ? "Choose a local backup file…"
                : "Validating backup. Your active database has not been changed…"}
            </AppText>
          ) : null}
          {restorePhase === "restoring" ? (
            <AppText variant="caption" accessibilityRole="alert">
              Restoring backup. Keep the app open; the database replacement is
              atomic.
            </AppText>
          ) : null}
          {preview !== null ? (
            <>
              <AppText variant="heading">Backup preview</AppText>
              <AppText>
                File: {selectedFileName}
                {"\n"}Created: {preview.createdAt}
                {"\n"}Schema version: {preview.schemaVersion} — accepted by
                this app
                {"\n"}Workspaces: {preview.contents.workspaces.length}
                {"\n"}Accounts: {preview.contents.accounts.length}
                {"\n"}Transactions: {preview.contents.transactions.length}
                {"\n"}Journal entries: {preview.contents.entries.length}
              </AppText>
              <AppText variant="caption">
                Compatibility checks passed. The checksum detects accidental
                changes; it does not prove who created the file.
              </AppText>
              {backupWarnings(preview).map((warning) => (
                <AppText
                  key={warning}
                  variant="caption"
                  accessibilityRole="alert"
                >
                  Warning: {warning}
                </AppText>
              ))}
              <AppText variant="caption" accessibilityRole="alert">
                Warning: this is unencrypted and replaces all current local
                workspaces and data.
              </AppText>
              <Button
                label="Restore this backup"
                variant="primary"
                disabled={restorePhase !== "preview"}
                onPress={confirmRestore}
              />
              <Button
                label="Cancel restore"
                variant="secondary"
                disabled={restorePhase === "restoring"}
                onPress={cancelRestore}
              />
            </>
          ) : (
            <Button
              label="Choose backup file"
              variant="secondary"
              busy={restorePhase === "choosing" || restorePhase === "validating"}
              disabled={exporting || restorePhase !== "idle"}
              onPress={() => void chooseBackup()}
            />
          )}
        </Card>
        <Card>
          <AppText variant="heading">Synchronization</AppText>
          <AppText>
            The MVP is local-only. Cloud sync, sign-in, and shared workspaces
            are intentionally not presented as available controls.
          </AppText>
          <AppText variant="caption">
            Sync contract adapter: {localOnlySyncAdapter.id} ·{" "}
            {localOnlySyncAdapter.available ? "available" : "not configured"}
          </AppText>
        </Card>
        <Card>
          <AppText variant="heading">Version</AppText>
          <AppText>Expense Tracker 1.0.0 · Local SQLite repository</AppText>
        </Card>
      </ScrollView>
    </Screen>
  );
}
