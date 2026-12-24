import { AppText, Button, LedgerGroup, Row, Screen, useTheme } from "@expense/ui";
import type { BackupSnapshot } from "@expense/database";
import type { ThemeMode } from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Alert, ScrollView, Share } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { localOnlySyncAdapter } from "../data/sqliteRepository";
import { ExpoReceiptAttachmentStore } from "../data/receiptAttachmentStore";
import {
  base64ToBytes,
  buildReceiptMediaBackupPackage,
  detectLegacyBackupJson,
  validateReceiptMediaPackage,
  type ValidatedMediaBackup,
} from "../data/mediaBackup";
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
  return `expense-tracker-backup-${timestamp}.zip`;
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
  const [mediaPreview, setMediaPreview] = useState<ValidatedMediaBackup | null>(null);
  const [legacyPreview, setLegacyPreview] = useState(false);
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
      const store = new ExpoReceiptAttachmentStore();
      const mediaPackage = await buildReceiptMediaBackupPackage(snapshot, store);
      temporaryFile = new File(Paths.cache, backupFileName(snapshot.createdAt));
      temporaryFile.create({ overwrite: true });
      temporaryFile.write(mediaPackage.bytes);
      await Sharing.shareAsync(temporaryFile.uri, {
        dialogTitle: "Save unencrypted Expense Tracker backup",
        mimeType: "application/zip",
        UTI: "public.zip-archive",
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
    setMediaPreview(null);
    setLegacyPreview(false);
    setRestorePhase("choosing");
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/zip", "application/json", "text/plain"],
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
      const pickedFile = new File(asset.uri);
      if (
        asset.name.toLowerCase().endsWith(".zip") ||
        asset.mimeType === "application/zip"
      ) {
        if (typeof pickedFile.base64 !== "function") {
          throw new Error("This device file API cannot read ZIP backup contents.");
        }
        const packageBytes = base64ToBytes(await pickedFile.base64());
        const validatedPackage = await validateReceiptMediaPackage(
          packageBytes,
          (snapshot) => repository.validateBackup(snapshot),
        );
        setPreview(validatedPackage.snapshot);
        setMediaPreview(validatedPackage);
      } else {
        const fileContents = await pickedFile.text();
        let rawSnapshot: unknown;
        try {
          rawSnapshot = JSON.parse(fileContents) as unknown;
        } catch {
          throw new Error(
            "The selected file is not valid JSON or ZIP. Choose an Expense Tracker backup file.",
          );
        }
        const legacy = detectLegacyBackupJson(rawSnapshot);
        if (!legacy.compatible) {
          throw new Error(legacy.issues.join("; ") || "This legacy backup is not supported.");
        }
        const validated = await repository.validateBackup(rawSnapshot);
        setPreview(validated);
        setLegacyPreview(true);
      }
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
    setMediaPreview(null);
    setLegacyPreview(false);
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
      if (mediaPreview === null) {
        await repository.restoreBackup(preview);
      } else {
        const store = new ExpoReceiptAttachmentStore();
        const activeSnapshot = await repository.createBackup();
        const activeAttachments = activeSnapshot.contents.attachments ?? [];
        const recoveryDirectory = new Directory(Paths.cache, "receipt-restore-recovery");
        if (recoveryDirectory.exists) recoveryDirectory.delete();
        recoveryDirectory.create({ intermediates: true });
        for (const attachment of activeAttachments) {
          try {
            const source = await store.read(attachment.mediaKey);
            source.copy(new File(recoveryDirectory, attachment.id));
          } catch (cause) {
            throw new Error(
              `Could not protect active receipt ${attachment.fileName} before replacement. ${errorText(cause, "The restore was stopped.")}`,
            );
          }
        }
        const stagedDirectory = new Directory(Paths.cache, "receipt-restore-staging");
        if (stagedDirectory.exists) stagedDirectory.delete();
        stagedDirectory.create({ intermediates: true });
        for (const [mediaKey, bytes] of mediaPreview.stagedMedia) {
          const id = mediaKey.slice("media/".length);
          const stagedFile = new File(stagedDirectory, id);
          stagedFile.write(bytes);
        }
        await repository.restoreBackup(preview);
        restored = true;
        try {
          const mediaDirectory = new Directory(Paths.document, "receipts");
          if (mediaDirectory.exists) mediaDirectory.delete();
          mediaDirectory.create({ intermediates: true });
          for (const [mediaKey] of mediaPreview.stagedMedia) {
            const id = mediaKey.slice("media/".length);
            const stagedFile = new File(stagedDirectory, id);
            if (!stagedFile.exists) throw new Error(`Missing staged receipt ${id}`);
            stagedFile.copy(new File(mediaDirectory, id));
          }
        } catch (cause) {
          try {
            await repository.restoreBackup(activeSnapshot);
            const mediaDirectory = new Directory(Paths.document, "receipts");
            if (mediaDirectory.exists) mediaDirectory.delete();
            mediaDirectory.create({ intermediates: true });
            for (const attachment of activeAttachments) {
              const recoveryFile = new File(recoveryDirectory, attachment.id);
              if (recoveryFile.exists) {
                recoveryFile.copy(new File(mediaDirectory, attachment.id));
              }
            }
            restored = false;
          } catch (recoveryCause) {
            throw new Error(
              `Media replacement failed and prior-dataset recovery also failed. Protected backup: ${selectedFileName}. ${errorText(recoveryCause, "Restore the protected backup manually.")}`,
            );
          }
          throw new Error(
            `Receipt media replacement failed. The prior database and available active receipts were recovered. ${errorText(cause, "Choose another backup and retry.")}`,
          );
        }
        if (recoveryDirectory.exists) {
          try {
            recoveryDirectory.delete();
          } catch {
            setRestoreMessage(
              "Backup restored, but the temporary prior-media recovery copy could not be removed. Review app storage and keep your backup secure.",
            );
          }
        }
        if (stagedDirectory.exists) {
          try {
            stagedDirectory.delete();
          } catch {
            setRestoreMessage(
              "Backup restored, but the temporary staged receipt copy could not be removed. Review app storage and keep your backup secure.",
            );
          }
        }
      }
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
        const message = errorText(cause, "Try again after checking the backup file.");
        if (message.includes("prior database") || message.includes("prior-dataset")) {
          setRestoreError(`Restore failed and the prior usable dataset was recovered. ${message}`);
        } else {
          setRestoreError(
            `Restore failed. The active database was not changed. You can retry this validated backup or choose another file. ${message}`,
          );
        }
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
          paddingBottom: theme.spacing.xl,
        }}
      >
        <WorkspaceHeader title="Settings" />
        <LedgerGroup title="Preferences">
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
        </LedgerGroup>
        <LedgerGroup title="Data and financial setup">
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
          <Button
            label="Manage recurring transactions"
            variant="secondary"
            onPress={() => navigation.navigate("RecurringTransactions")}
          />
          <AppText variant="heading">Synchronization</AppText>
          <AppText>
            The MVP is local-only. Cloud sync, sign-in, and shared workspaces
            are intentionally not presented as available controls.
          </AppText>
          <AppText variant="caption">
            Sync contract adapter: {localOnlySyncAdapter.id} ·{" "}
            {localOnlySyncAdapter.available ? "available" : "not configured"}
          </AppText>
        </LedgerGroup>
        <LedgerGroup title="Import and backup">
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
            Backups are unencrypted versioned ZIP packages containing sensitive
            financial data and receipt file bytes. Legacy JSON restores remain
            supported but contain no receipts. Protect exported files and choose
            a secure destination.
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
                {"\n"}Receipt attachments: {
                  mediaPreview?.manifest.attachments.length ??
                  preview.contents.attachments?.length ??
                  0
                }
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
              {legacyPreview ? (
                <AppText variant="caption" accessibilityRole="alert">
                  Warning: this is a legacy JSON backup and contains no receipt file bytes.
                  Any existing receipt files will not be recovered from this backup.
                </AppText>
              ) : null}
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
        </LedgerGroup>
        <LedgerGroup title="About">
          <AppText>
            Review app version, build metadata, local-data behavior, and bundled
            licensing information.
          </AppText>
          <Button
            label="About Expense Tracker"
            variant="secondary"
            onPress={() => navigation.navigate("About")}
          />
        </LedgerGroup>
      </ScrollView>
    </Screen>
  );
}
