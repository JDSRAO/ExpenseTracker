import {
  AppText,
  Button,
  LedgerGroup,
  LedgerRow,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import type { BackupSnapshot } from "@expense/database";
import type { ThemeMode } from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  PixelRatio,
  Platform,
  ScrollView,
  Share,
  Switch,
  useWindowDimensions,
  View,
} from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { ExpoReceiptAttachmentStore } from "../data/receiptAttachmentStore";
import { expenseReminderService } from "../reminders/expenseReminderAdapter";
import {
  createDefaultReminderPreference,
  type ExpenseReminderPreference,
  type ReminderEffectiveState,
} from "../reminders/reminderContract";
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

function formatReminderTime(hour: number, minute: number): string {
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function SettingsScreen(): React.JSX.Element {
  const { theme, setMode } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const wideLayout = width >= 768 && fontScale < 1.3;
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
  const [reminderPreference, setReminderPreference] =
    useState<ExpenseReminderPreference>(createDefaultReminderPreference);
  const [reminderState, setReminderState] =
    useState<ReminderEffectiveState>("off");
  const [reminderLoaded, setReminderLoaded] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [reminderPickerDraft, setReminderPickerDraft] = useState(
    () => new Date(2026, 0, 1, 20, 30),
  );
  const modes: readonly ThemeMode[] = ["system", "light", "dark"];
  const busy = exporting || restorePhase !== "idle";

  useEffect(() => {
    let active = true;
    void expenseReminderService
      .reconcile("startup")
      .then((result) => {
        if (!active) return;
        setReminderPreference(result.preference);
        setReminderState(result.effectiveState);
      })
      .catch(async () => {
        if (!active) return;
        try {
          const preference = await expenseReminderService.loadPreference();
          setReminderPreference(preference);
        } catch {
          setReminderPreference(createDefaultReminderPreference());
        }
        setReminderState("off");
      })
      .finally(() => {
        if (active) setReminderLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setReminderPickerDraft(
      new Date(
        2026,
        0,
        1,
        reminderPreference.hour,
        reminderPreference.minute,
      ),
    );
  }, [reminderPreference.hour, reminderPreference.minute]);

  const applyReminderResult = (
    result: { preference: ExpenseReminderPreference; effectiveState: ReminderEffectiveState },
  ): void => {
    setReminderPreference(result.preference);
    setReminderState(result.effectiveState);
  };

  const enableReminder = async (): Promise<void> => {
    if (reminderBusy) return;
    setReminderBusy(true);
    setReminderState("setup");
    try {
      applyReminderResult(
        await expenseReminderService.enable(
          reminderPreference.hour,
          reminderPreference.minute,
        ),
      );
    } catch {
      setReminderPreference((current) => ({
        ...current,
        enabled: false,
        lastSchedulingStatus: "failed",
      }));
      setReminderState("scheduling-failed");
    } finally {
      setReminderBusy(false);
    }
  };

  const disableReminder = async (): Promise<void> => {
    if (reminderBusy) return;
    setReminderBusy(true);
    try {
      applyReminderResult(await expenseReminderService.disable());
    } catch {
      setReminderPreference((current) => ({
        ...current,
        enabled: true,
        lastSchedulingStatus: "failed",
      }));
      setReminderState("enabled");
    } finally {
      setReminderBusy(false);
    }
  };

  const changeReminderTime = async (hour: number, minute: number): Promise<void> => {
    if (reminderBusy) return;
    setReminderBusy(true);
    try {
      applyReminderResult(await expenseReminderService.changeTime(hour, minute));
    } catch {
      setReminderPreference((current) => ({
        ...current,
        lastSchedulingStatus: "failed",
      }));
      setReminderState("scheduling-failed");
    } finally {
      setReminderBusy(false);
    }
  };

  const refreshReminderStatus = async (): Promise<void> => {
    if (reminderBusy) return;
    setReminderBusy(true);
    try {
      applyReminderResult(await expenseReminderService.reconcile("startup"));
    } catch {
      setReminderPreference((current) => ({
        ...current,
        lastSchedulingStatus: "failed",
      }));
      setReminderState("scheduling-failed");
    } finally {
      setReminderBusy(false);
    }
  };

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
        "Backup prepared. Confirm that you saved it somewhere secure.",
      );
    } catch (cause) {
      setBackupError(
        `Backup not prepared. Your data is unchanged. ${errorText(
          cause,
          "Check storage or sharing access, then try again.",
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
          "The backup was prepared, but the temporary copy could not be removed. Review app storage and keep the backup secure.",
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
        `Backup not restored. ${errorText(
          cause,
          "This file is not a supported Expense Tracker backup.",
        )} Choose another backup file.`,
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
        "Backup restored. All local workspaces and data now match this backup.",
      );
      setRestorePhase("idle");
    } catch (cause) {
      if (restored) {
        setPreview(null);
        setSelectedFileName("");
        setRestoreError(
          `The backup was restored, but this screen could not reload the workspace. Retry before continuing. ${errorText(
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
            `Restore not completed. Your active data is unchanged. Retry this backup or choose another file. ${message}`,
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
      "This replaces every workspace and all local transactions, accounts, and receipts. It cannot be undone.",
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

  const reminderTimeLabel = formatReminderTime(
    reminderPreference.hour,
    reminderPreference.minute,
  );
  const reminderStatusText =
    reminderState === "enabled" &&
    reminderPreference.lastSchedulingStatus === "failed"
      ? "Could not turn off the daily expense reminder. Retry disabling it."
      : reminderState === "enabled"
      ? `Daily expense reminder is enabled for ${reminderTimeLabel}.`
      : reminderState === "setup"
        ? "Setting up your daily expense reminder…"
        : reminderState === "permission-required"
          ? "Notification permission is required to enable the daily expense reminder."
          : reminderState === "permission-denied"
            ? "Notification permission was denied. Open system settings to allow notifications, then check the reminder status."
            : reminderState === "scheduling-failed"
              ? "Could not schedule the daily expense reminder. Retry setup or change the reminder time."
              : reminderState === "unsupported"
                ? "Daily expense reminders are unavailable on this build."
                : "Daily expense reminder is off.";

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          flexDirection: wideLayout ? "row" : "column",
          flexWrap: wideLayout ? "wrap" : "nowrap",
          columnGap: wideLayout ? theme.spacing.lg : undefined,
          rowGap: wideLayout ? theme.spacing.md : undefined,
        }}
      >
        <WorkspaceHeader title="Settings" />
        <LedgerGroup
          title="Preferences"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <AppText variant="heading">Appearance</AppText>
          <AppText variant="caption">
            Choose light or dark, or follow the device.
          </AppText>
          <Row
            style={{
              justifyContent: "flex-start",
              flexWrap: "wrap",
              gap: theme.spacing.sm,
              marginTop: 12,
            }}
          >
            {modes.map((mode) => (
              <Button
                key={mode}
                label={mode[0]!.toUpperCase() + mode.slice(1)}
                variant={theme.mode === mode ? "primary" : "secondary"}
                accessibilityState={{ selected: theme.mode === mode }}
                onPress={() => setMode(mode)}
              />
            ))}
          </Row>
          {Platform.OS !== "web" ? (
            <>
              <AppText variant="heading">Daily expense reminder</AppText>
              <AppText variant="caption">
                Opt in to a daily notification that opens an empty expense entry.
              </AppText>
              {reminderState === "unsupported" ? (
                <AppText accessibilityRole="alert">
                  {reminderStatusText}
                </AppText>
              ) : (
                <>
                  <Row
                    style={{
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: 8,
                    }}
                  >
                    <AppText>
                      {reminderState === "enabled"
                        ? "Enabled"
                        : reminderState === "setup"
                          ? "Setting up"
                          : "Off"}
                    </AppText>
                    <Switch
                      accessibilityLabel="Daily expense reminder"
                      accessibilityRole="switch"
                      accessibilityState={{
                        checked: reminderState === "enabled",
                        disabled: reminderBusy,
                        busy: reminderBusy,
                      }}
                      value={reminderState === "enabled"}
                      disabled={reminderBusy || !reminderLoaded}
                      onValueChange={(enabled) => {
                        if (enabled) void enableReminder();
                        else void disableReminder();
                      }}
                    />
                  </Row>
                  {reminderState === "enabled" &&
                  reminderPreference.lastSchedulingStatus === "failed" ? (
                    <Button
                      label="Retry disabling reminder"
                      busy={reminderBusy}
                      disabled={reminderBusy}
                      onPress={() => void disableReminder()}
                    />
                  ) : null}
                  <Button
                    label={`Reminder time: ${reminderTimeLabel}`}
                    variant="secondary"
                    disabled={reminderBusy || !reminderLoaded}
                    onPress={() => setShowReminderPicker(true)}
                  />
                  <AppText
                    variant="caption"
                    accessibilityRole="alert"
                  >
                    {reminderLoaded
                      ? reminderStatusText
                      : "Loading daily reminder preference…"}
                  </AppText>
                  {reminderState === "permission-denied" ? (
                    <>
                      <Button
                        label="Open system settings"
                        variant="secondary"
                        disabled={reminderBusy}
                        onPress={() => {
                          void Linking.openSettings();
                        }}
                      />
                      <Button
                        label="Check reminder permission"
                        variant="secondary"
                        busy={reminderBusy}
                        disabled={reminderBusy}
                        onPress={() => void refreshReminderStatus()}
                      />
                    </>
                  ) : null}
                  {reminderState === "scheduling-failed" ? (
                    <Button
                      label="Retry reminder setup"
                      busy={reminderBusy}
                      disabled={reminderBusy}
                      onPress={() => void enableReminder()}
                    />
                  ) : null}
                  {showReminderPicker && Platform.OS === "ios" ? (
                    <Modal
                      animationType="slide"
                      presentationStyle="pageSheet"
                      visible
                      onRequestClose={() => setShowReminderPicker(false)}
                    >
                      <View
                        style={{
                          flex: 1,
                          justifyContent: "center",
                          backgroundColor: theme.colors.background,
                          padding: theme.spacing.lg,
                        }}
                      >
                        <Row>
                          <Button
                            label="Cancel time change"
                            variant="secondary"
                            onPress={() => setShowReminderPicker(false)}
                          />
                          <Button
                            label="Done"
                            disabled={reminderBusy}
                            onPress={() => {
                              setShowReminderPicker(false);
                              void changeReminderTime(
                                reminderPickerDraft.getHours(),
                                reminderPickerDraft.getMinutes(),
                              );
                            }}
                          />
                        </Row>
                        <DateTimePicker
                          mode="time"
                          display="spinner"
                          value={reminderPickerDraft}
                          onChange={(event, selectedDate) => {
                            if (event.type === "set" && selectedDate) {
                              setReminderPickerDraft(selectedDate);
                            }
                          }}
                        />
                      </View>
                    </Modal>
                  ) : showReminderPicker && Platform.OS === "android" ? (
                    <DateTimePicker
                      mode="time"
                      display="default"
                      value={reminderPickerDraft}
                      onChange={(event, selectedDate) => {
                        setShowReminderPicker(false);
                        if (event.type === "set" && selectedDate) {
                          void changeReminderTime(
                            selectedDate.getHours(),
                            selectedDate.getMinutes(),
                          );
                        }
                      }}
                    />
                  ) : null}
                </>
              )}
            </>
          ) : null}
        </LedgerGroup>
        <LedgerGroup
          title="Data"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <LedgerRow>
            <AppText>Saved on this device</AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              Transactions and workspaces remain available offline
            </AppText>
          </LedgerRow>
          <LedgerRow separator={false}>
            <AppText>Cloud sync</AppText>
            <AppText variant="caption" color={theme.colors.muted}>
              Not configured
            </AppText>
          </LedgerRow>
        </LedgerGroup>
        <LedgerGroup
          title="Transfer and backup"
          style={
            wideLayout
              ? { flexBasis: "100%", width: "100%" }
              : undefined
          }
        >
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
                      : "The transaction file could not be prepared. Try again.",
                  );
                })
                .finally(() => setExporting(false));
            }}
          />
          <AppText variant="caption">
            Backups contain sensitive financial data and are not encrypted.
            Protect exported files and choose a secure destination.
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
                variant="danger"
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
        <LedgerGroup
          title="About"
          style={
            wideLayout
              ? { flexBasis: "100%", width: "100%" }
              : undefined
          }
        >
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
