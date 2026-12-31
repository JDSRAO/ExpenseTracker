import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, View } from "react-native";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { RefundPolicy } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { ExpoReceiptAttachmentStore } from "../data/receiptAttachmentStore";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { displayCalendarDate } from "../data/displayFormat";
import { createRepeatDraft, formatLocalFinancialDate } from "./entryForm";

type Props = NativeStackScreenProps<RootStackParamList, "TransactionDetail">;
type ActionMode = "refund" | "correction";

const REFUND_POLICIES: readonly { id: RefundPolicy; name: string }[] = [
  { id: "ORIGINAL_DATE", name: "Original transaction date" },
  { id: "REFUND_DATE", name: "Refund date" },
];

export function TransactionDetailScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspace, workspaceId, refreshToken, refresh } = useFinance();
  const load = useCallback(
    () => repository.transaction(workspaceId, route.params.transactionId),
    [repository, route.params.transactionId, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  const [mode, setMode] = useState<ActionMode | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [repeatLoading, setRepeatLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachmentError, setAttachmentError] = useState(
    route.params.receiptAttachmentError ?? "",
  );
  const [attachmentSuccess, setAttachmentSuccess] = useState("");
  const [previewAttachmentId, setPreviewAttachmentId] = useState("");
  const [previewUri, setPreviewUri] = useState("");
  const [refundDraft, setRefundDraft] = useState({
    amount: "",
    originalSplitId: "",
    destinationAccountId: "",
    financialDate: formatLocalFinancialDate(new Date()),
    refundPolicy: "ORIGINAL_DATE" as RefundPolicy,
  });
  const [correctionDraft, setCorrectionDraft] = useState({
    amount: "",
    categoryId: "",
    accountId: "",
    description: "",
    financialDate: formatLocalFinancialDate(new Date()),
  });

  const startRefund = (): void => {
    if (!data) return;
    const firstEligible = data.refundAllocations.find(
      (allocation) => allocation.remainingMinor > 0,
    );
    setRefundDraft({
      amount: "",
      originalSplitId: firstEligible?.originalSplitId ?? "",
      destinationAccountId: "",
      financialDate: formatLocalFinancialDate(new Date()),
      refundPolicy: "ORIGINAL_DATE",
    });
    setMode("refund");
    setConfirming(false);
    setFormError("");
    setSuccessMessage("");
  };

  const startCorrection = (): void => {
    if (!data) return;
    setCorrectionDraft({
      amount: data.correctionAmountInput,
      categoryId: data.correctionCategoryId,
      accountId: data.correctionAccountId,
      description: data.merchant,
      financialDate: data.date,
    });
    setMode("correction");
    setConfirming(false);
    setFormError("");
    setSuccessMessage("");
  };

  const startRepeat = async (): Promise<void> => {
    if (!data) return;
    setRepeatLoading(true);
    setFormError("");
    try {
      const options = await repository.entryOptions(workspaceId);
      const result = createRepeatDraft(data, options);
      if (!result.eligible) {
        setFormError(result.reason);
        return;
      }
      navigation.navigate("FastEntry", { repeatDraft: result.draft });
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "Could not prepare a repeat entry. Try again.",
      );
    } finally {
      setRepeatLoading(false);
    }
  };

  const startRecurring = async (): Promise<void> => {
    if (!data) return;
    setRepeatLoading(true);
    setFormError("");
    try {
      const options = await repository.entryOptions(workspaceId);
      const result = createRepeatDraft(data, options);
      if (!result.eligible) {
        setFormError(result.reason);
        return;
      }
      navigation.navigate("RecurringTransactions", { repeatDraft: result.draft });
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "Could not prepare a recurring rule. Try again.",
      );
    } finally {
      setRepeatLoading(false);
    }
  };

  const cancelAction = (): void => {
    setMode(null);
    setConfirming(false);
    setFormError("");
  };

  const reviewRefund = (): void => {
    if (
      !refundDraft.amount.trim() ||
      !refundDraft.originalSplitId ||
      !refundDraft.destinationAccountId ||
      !refundDraft.financialDate.trim()
    ) {
      setFormError(
        "Enter an amount and date, choose an eligible category split, and select where the refund actually landed.",
      );
      return;
    }
    setFormError("");
    setConfirming(true);
  };

  const confirmRefund = async (): Promise<void> => {
    if (!data) return;
    setSaving(true);
    setFormError("");
    try {
      await repository.postRefund({
        originalTransactionId: data.id,
        originalSplitId: refundDraft.originalSplitId,
        destinationAccountId: refundDraft.destinationAccountId,
        amount: refundDraft.amount,
        financialDate: refundDraft.financialDate,
        refundPolicy: refundDraft.refundPolicy,
      });
      setMode(null);
      setConfirming(false);
      setSuccessMessage(
        "Refund posted as an expense reduction. It is not recorded as income.",
      );
      refresh();
    } catch (cause) {
      setConfirming(false);
      setFormError(
        cause instanceof Error
          ? cause.message
          : "The refund could not be posted. Your saved transaction history was not changed; review the amount and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const reviewCorrection = (): void => {
    if (
      !correctionDraft.amount.trim() ||
      !correctionDraft.categoryId ||
      !correctionDraft.accountId ||
      !correctionDraft.description.trim() ||
      !correctionDraft.financialDate.trim()
    ) {
      setFormError(
        "Enter the replacement details and choose an eligible category and account.",
      );
      return;
    }
    setFormError("");
    setConfirming(true);
  };

  const confirmCorrection = async (): Promise<void> => {
    if (!data) return;
    setSaving(true);
    setFormError("");
    try {
      await repository.correctTransaction({
        transactionId: data.id,
        amount: correctionDraft.amount,
        categoryId: correctionDraft.categoryId,
        accountId: correctionDraft.accountId,
        description: correctionDraft.description,
        financialDate: correctionDraft.financialDate,
      });
      setMode(null);
      setConfirming(false);
      setSuccessMessage(
        "Correction posted as an immutable reversal and replacement. The original entry remains in history.",
      );
      refresh();
    } catch (cause) {
      setConfirming(false);
      setFormError(
        cause instanceof Error
          ? cause.message
          : "The correction could not be posted. The original entry remains unchanged; review the replacement and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const attachmentStore = new ExpoReceiptAttachmentStore();

  const persistPickedAttachment = async (
    uri: string,
    fileName: string,
    contentType: string,
  ): Promise<void> => {
    if (!data) return;
    setAttachmentLoading(true);
    setAttachmentError("");
    setAttachmentSuccess("");
    try {
      const file = new File(uri);
      if (!file.exists) throw new Error("The selected receipt file is unavailable. Choose it again.");
      const attachment = await attachmentStore.persist({
        id: Crypto.randomUUID(),
        workspaceId: data.workspaceId,
        transactionId: data.id,
        fileName,
        sourceUri: uri,
        contentType,
      });
      await repository.upsertTransactionAttachment(attachment);
      setAttachmentSuccess(`${fileName} attached successfully.`);
      refresh();
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? cause.message
          : "The receipt could not be attached. Check permission and available storage, then try again.",
      );
    } finally {
      setAttachmentLoading(false);
    }
  };

  const addFromCamera = async (): Promise<void> => {
    setAttachmentError("");
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setAttachmentError("Camera permission was denied. Enable it in device settings, then try again.");
        return;
      }
      const picked = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsEditing: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (!asset) return;
      await persistPickedAttachment(
        asset.uri,
        asset.fileName ?? `camera-${Date.now()}.jpg`,
        asset.mimeType ?? "image/jpeg",
      );
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? `Camera could not be opened. ${cause.message}`
          : "Camera could not be opened. Check permission and try again.",
      );
    }
  };

  const addFromPhotoLibrary = async (): Promise<void> => {
    setAttachmentError("");
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setAttachmentError("Photo library permission was denied. Enable it in device settings, then try again.");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsMultipleSelection: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (!asset) return;
      await persistPickedAttachment(
        asset.uri,
        asset.fileName ?? `photo-${Date.now()}.jpg`,
        asset.mimeType ?? "image/jpeg",
      );
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? `Photo library could not be opened. ${cause.message}`
          : "Photo library could not be opened. Check permission and try again.",
      );
    }
  };

  const addFromDocument = async (): Promise<void> => {
    setAttachmentError("");
    try {
      const DocumentPicker = await import("expo-document-picker");
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/jpeg", "image/png", "image/heic", "image/heif"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      if (!asset) return;
      await persistPickedAttachment(
        asset.uri,
        asset.name,
        asset.mimeType ?? (
          asset.name.toLowerCase().endsWith(".pdf")
            ? "application/pdf"
            : "application/octet-stream"
        ),
      );
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? `Document could not be selected. ${cause.message}`
          : "Document could not be selected. Try again.",
      );
    }
  };

  const previewAttachment = async (id: string, mediaKey: string): Promise<void> => {
    setAttachmentError("");
    try {
      const file = await attachmentStore.read(mediaKey);
      setPreviewAttachmentId(id);
      setPreviewUri(file.uri);
    } catch (cause) {
      setPreviewAttachmentId("");
      setPreviewUri("");
      setAttachmentError(
        cause instanceof Error
          ? `Receipt preview is unavailable. ${cause.message}`
          : "Receipt file is missing. Restore or reattach the receipt.",
      );
    }
  };

  const openAttachment = async (mediaKey: string): Promise<void> => {
    setAttachmentError("");
    try {
      const file = await attachmentStore.read(mediaKey);
      await Sharing.shareAsync(file.uri, {
        dialogTitle: "Open receipt",
      });
    } catch (cause) {
      setAttachmentError(
        cause instanceof Error
          ? `Receipt could not be opened. ${cause.message}`
          : "Receipt could not be opened. Check available file storage.",
      );
    }
  };

  const removeAttachment = (id: string, fileName: string, mediaKey: string): void => {
    Alert.alert(
      "Remove receipt?",
      `Remove ${fileName} from this transaction? The transaction itself will not change.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove receipt",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setAttachmentLoading(true);
              setAttachmentError("");
              setAttachmentSuccess("");
              try {
                await repository.archiveTransactionAttachment(id);
                await attachmentStore.remove(mediaKey);
                if (previewAttachmentId === id) {
                  setPreviewAttachmentId("");
                  setPreviewUri("");
                }
                setAttachmentSuccess(`${fileName} removed.`);
                refresh();
              } catch (cause) {
                setAttachmentError(
                  cause instanceof Error
                    ? `Receipt metadata was handled, but cleanup may be incomplete. ${cause.message}`
                    : "Receipt removal was not complete. The transaction was not changed.",
                );
                refresh();
              } finally {
                setAttachmentLoading(false);
              }
            })();
          },
        },
      ],
      { cancelable: true },
    );
  };

  const selectedSplit = data?.refundAllocations.find(
    (allocation) => allocation.originalSplitId === refundDraft.originalSplitId,
  );
  const selectedDestination = data?.refundDestinations.find(
    (destination) => destination.id === refundDraft.destinationAccountId,
  );
  const selectedPolicy = REFUND_POLICIES.find(
    (policy) => policy.id === refundDraft.refundPolicy,
  );

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: theme.spacing.xl,
          gap: theme.spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading transaction details"
            style={{ margin: 32 }}
          />
        ) : null}
        {error ? (
          <Card>
            <EmptyState title="Could not open transaction" description={error} />
            <Button label="Retry loading transaction" onPress={retry} />
          </Card>
        ) : null}
        {!loading && !error && !data ? (
          <EmptyState
            title="Transaction not found"
            description="It may belong to a different workspace or may no longer be active."
          />
        ) : null}
        {data ? (
          <>
            {route.params.reportContext ? (
              <Card accessibilityLabel="Report source context">
                <Detail
                  label="Report period"
                  value={route.params.reportContext.period}
                />
                <Detail
                  label="Reporting currency"
                  value={route.params.reportContext.reportingCurrency}
                />
                <Detail
                  label="Report filters"
                  value={route.params.reportContext.filters}
                />
              </Card>
            ) : null}
            <AppText variant="title" accessibilityRole="header">
              {data.merchant}
            </AppText>
            <AppText variant="caption">Original posted transaction</AppText>
            <AppText variant="amount" accessibilityRole="summary">
              {data.direction === "out" ? "−" : data.direction === "in" ? "+" : ""}
              {data.amountLabel}
            </AppText>
            {successMessage ? (
              <AppText accessibilityRole="alert" color={theme.colors.primary}>
                {successMessage}
              </AppText>
            ) : null}
            <Card accessibilityLabel="Transaction details">
              <Detail label="Type" value={data.type} />
              <Detail label="Financial date" value={displayCalendarDate(data.date, workspace.dateFormat)} />
              <Detail label="Category" value={data.category} />
              <Detail label="Account" value={data.account} />
              {data.destinationAccount ? (
                <Detail label="Destination account" value={data.destinationAccount} />
              ) : null}
              {data.destinationAmountLabel ? (
                <Detail label="Destination amount" value={data.destinationAmountLabel} />
              ) : null}
              {data.feeAmountLabel ? (
                <Detail label="Transfer fee" value={data.feeAmountLabel} />
              ) : null}
              <Detail label="Payment mode" value={data.paymentMode} />
              <Detail label="Status" value={data.status} />
              {data.note ? <Detail label="Note" value={data.note} /> : null}
            </Card>

            <Card accessibilityLabel="Receipt attachments">
              <AppText variant="heading" accessibilityRole="header">
                Receipts
              </AppText>
              <AppText variant="caption">
                Attach up to 25 MiB per JPEG, PNG, HEIC, HEIF, or PDF. Receipts stay
                on this device and may contain sensitive information.
              </AppText>
              {attachmentError ? (
                <AppText accessibilityRole="alert" color={theme.colors.danger}>
                  {attachmentError}
                </AppText>
              ) : null}
              {attachmentSuccess ? (
                <AppText accessibilityRole="alert" color={theme.colors.primary}>
                  {attachmentSuccess}
                </AppText>
              ) : null}
              <Button
                label="Take receipt photo"
                accessibilityLabel="Take receipt photo"
                variant="secondary"
                busy={attachmentLoading}
                disabled={attachmentLoading}
                onPress={() => void addFromCamera()}
              />
              <Button
                label="Choose photo"
                accessibilityLabel="Choose receipt photo"
                variant="secondary"
                busy={attachmentLoading}
                disabled={attachmentLoading}
                onPress={() => void addFromPhotoLibrary()}
              />
              <Button
                label="Choose PDF or document"
                accessibilityLabel="Choose receipt PDF or document"
                variant="secondary"
                busy={attachmentLoading}
                disabled={attachmentLoading}
                onPress={() => void addFromDocument()}
              />
              {(data.attachments ?? []).length === 0 ? (
                <EmptyState
                  title="No receipts attached"
                  description="No receipt files are stored for this transaction."
                />
              ) : (
                (data.attachments ?? []).map((attachment) => (
                  <Card
                    key={attachment.id}
                    accessibilityLabel={`Receipt ${attachment.fileName}`}
                  >
                    <AppText>{attachment.fileName}</AppText>
                    <AppText variant="caption">
                      {attachment.contentType} ·{" "}
                      {Math.ceil(attachment.byteLength / 1024)} KiB
                    </AppText>
                    <Button
                      label="Preview receipt"
                      accessibilityLabel={`Preview receipt ${attachment.fileName}`}
                      variant="secondary"
                      onPress={() =>
                        void previewAttachment(attachment.id, attachment.mediaKey)
                      }
                    />
                    <Button
                      label="Open receipt"
                      accessibilityLabel={`Open receipt ${attachment.fileName}`}
                      variant="secondary"
                      onPress={() => void openAttachment(attachment.mediaKey)}
                    />
                    <Button
                      label="Remove receipt"
                      accessibilityLabel={`Remove receipt ${attachment.fileName}`}
                      variant="secondary"
                      onPress={() =>
                        removeAttachment(
                          attachment.id,
                          attachment.fileName,
                          attachment.mediaKey,
                        )
                      }
                    />
                  </Card>
                ))
              )}
              {previewAttachmentId && previewUri ? (
                <Card accessibilityLabel="Receipt preview">
                  <AppText variant="heading" accessibilityRole="header">
                    Receipt preview
                  </AppText>
                  {(data.attachments ?? []).find(
                    (attachment) => attachment.id === previewAttachmentId,
                  )?.contentType.startsWith("image/") ? (
                    <Image
                      source={{ uri: previewUri }}
                      accessibilityLabel="Receipt image preview"
                      style={{ width: "100%", height: 260, resizeMode: "contain" }}
                    />
                  ) : (
                    <AppText>
                      PDF preview is not embedded. Use Open receipt to share or open
                      it in a device PDF viewer.
                    </AppText>
                  )}
                </Card>
              ) : null}
            </Card>

            {data.refundOf ? (
              <Card accessibilityLabel="Refund source">
                <AppText variant="heading" accessibilityRole="header">
                  Refund source
                </AppText>
                <AppText>
                  Refund of {data.refundOf.description} · {data.refundOf.amountLabel}
                </AppText>
              </Card>
            ) : null}

            {data.originalType === "expense" ? (
              <Card accessibilityLabel="Refund status">
                <AppText variant="heading" accessibilityRole="header">
                  Refund status
                </AppText>
                <Detail label="Purchase amount" value={data.amountLabel} />
                <Detail label="Refunded to date" value={data.refundedToDateLabel} />
                <Detail
                  label="Remaining refundable"
                  value={data.remainingRefundableLabel}
                />
                <AppText variant="caption">
                  Purchase refunds reduce the original expense category and are never income.
                  The selected policy controls report attribution; the actual balance posts on
                  the refund date.
                </AppText>
                {data.relatedRefunds.map((refund) => (
                  <View
                    key={refund.id}
                    accessibilityLabel={`Refund ${refund.amountLabel} on ${displayCalendarDate(refund.financialDate, workspace.dateFormat)}`}
                  >
                    <AppText>
                      {refund.amountLabel} on {displayCalendarDate(refund.financialDate, workspace.dateFormat)} · {refund.destinationLabel}
                    </AppText>
                    <AppText variant="caption">{refund.policyLabel}</AppText>
                  </View>
                ))}
                {data.canRefund ? (
                  <Button
                    label="Start a refund"
                    accessibilityLabel={`Start a refund for ${data.merchant}`}
                    onPress={startRefund}
                  />
                ) : data.refundUnavailableReason ? (
                  <AppText variant="caption">{data.refundUnavailableReason}</AppText>
                ) : null}
              </Card>
            ) : null}

            {mode === "refund" ? (
              <Card accessibilityLabel="Refund form">
                <AppText variant="heading" accessibilityRole="header">
                  Record a purchase refund
                </AppText>
                <AppText variant="caption">
                  Choose the original split and explicitly record where the money landed.
                  No destination is inferred.
                </AppText>
                <Field
                  label={`Refund amount in ${data.currency}`}
                  value={refundDraft.amount}
                  onChangeText={(amount) => {
                    setRefundDraft((draft) => ({ ...draft, amount }));
                    setFormError("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  editable={!confirming && !saving}
                />
                <DropdownField
                  label="Original category split"
                  options={data.refundAllocations
                    .filter((allocation) => allocation.remainingMinor > 0)
                    .map((allocation) => ({
                      id: allocation.originalSplitId,
                      name: `${allocation.categoryName} · ${allocation.remainingLabel} remaining`,
                    }))}
                  selectedId={refundDraft.originalSplitId}
                  onSelect={(originalSplitId) => {
                    setRefundDraft((draft) => ({ ...draft, originalSplitId }));
                    setFormError("");
                  }}
                  emptyMessage="No refundable splits remain."
                />
                {selectedSplit ? (
                  <AppText variant="caption">
                    Original {selectedSplit.originalAmountLabel}; already refunded{" "}
                    {selectedSplit.refundedToDateLabel}; remaining{" "}
                    {selectedSplit.remainingLabel}.
                  </AppText>
                ) : null}
                <DropdownField
                  label="Where did the refund actually land?"
                  options={data.refundDestinations}
                  selectedId={refundDraft.destinationAccountId}
                  onSelect={(destinationAccountId) => {
                    setRefundDraft((draft) => ({ ...draft, destinationAccountId }));
                    setFormError("");
                  }}
                  emptyMessage="No same-currency destination is available."
                />
                <Field
                  label="Refund financial date (YYYY-MM-DD)"
                  value={refundDraft.financialDate}
                  onChangeText={(financialDate) => {
                    setRefundDraft((draft) => ({ ...draft, financialDate }));
                    setFormError("");
                  }}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  editable={!confirming && !saving}
                />
                <DropdownField
                  label="Report attribution policy"
                  options={REFUND_POLICIES}
                  selectedId={refundDraft.refundPolicy}
                  onSelect={(policy) =>
                    {
                      setRefundDraft((draft) => ({
                        ...draft,
                        refundPolicy: policy as RefundPolicy,
                      }));
                      setFormError("");
                    }
                  }
                />
                <AppText variant="caption">
                  {refundDraft.refundPolicy === "ORIGINAL_DATE"
                    ? "This reduces spending in the original purchase period. Account balances still change on the refund date."
                    : "This reduces spending in the period the refund is recorded. Account balances still change on the refund date."}
                </AppText>
                {formError ? (
                  <AppText accessibilityRole="alert" color={theme.colors.danger}>
                    {formError}
                  </AppText>
                ) : null}
                {confirming ? (
                  <Card accessibilityLabel="Confirm refund">
                    <AppText variant="heading" accessibilityRole="header">
                      Confirm refund
                    </AppText>
                    <AppText>
                      Post {refundDraft.amount} {data.currency} to{" "}
                      {selectedDestination?.name ?? "the selected destination"} for{" "}
                      {selectedSplit?.categoryName ?? "the selected original split"}. This is
                      an expense reduction, not income.
                    </AppText>
                    <AppText variant="caption">
                      {selectedPolicy?.name}:{" "}
                      {refundDraft.refundPolicy === "ORIGINAL_DATE"
                        ? "report attribution follows the original purchase period."
                        : "report attribution follows the refund period."}
                    </AppText>
                    <Button
                      label="Confirm and post refund"
                      busy={saving}
                      onPress={() => void confirmRefund()}
                    />
                    <Button
                      label="Back to refund details"
                      variant="secondary"
                      disabled={saving}
                      onPress={() => setConfirming(false)}
                    />
                  </Card>
                ) : (
                  <>
                    <Button
                      label="Review refund"
                      disabled={
                        !refundDraft.amount.trim() ||
                        !refundDraft.destinationAccountId ||
                        !refundDraft.originalSplitId
                      }
                      onPress={reviewRefund}
                    />
                    <Button
                      label="Cancel refund"
                      variant="secondary"
                      onPress={cancelAction}
                    />
                  </>
                )}
              </Card>
            ) : null}

            {data.originalType === "income" || data.originalType === "expense" ? (
              <Card accessibilityLabel="Repeat transaction">
                <AppText variant="heading" accessibilityRole="header">
                  Create another transaction
                </AppText>
                <AppText variant="caption">
                  Prefill a new income or expense for review. This will not edit or reverse the source transaction.
                </AppText>
                {formError ? (
                  <AppText accessibilityRole="alert" color={theme.colors.danger}>
                    {formError}
                  </AppText>
                ) : null}
                <Button
                  label="Use as a starting point"
                  accessibilityLabel={`Create a new transaction from ${data.merchant}`}
                  busy={repeatLoading}
                  disabled={repeatLoading}
                  onPress={() => void startRepeat()}
                />
                <Button
                  label="Create a recurring rule"
                  accessibilityLabel={`Create a recurring rule from ${data.merchant}`}
                  variant="secondary"
                  busy={repeatLoading}
                  disabled={repeatLoading}
                  onPress={() => void startRecurring()}
                />
              </Card>
            ) : (
              <Card accessibilityLabel="Repeat availability">
                <AppText variant="caption">
                  Repeating is unavailable for this transaction type. Only income and expense transactions can be repeated.
                </AppText>
              </Card>
            )}

            {data.canCorrect ? (
              <Button
                label="Correct transaction"
                accessibilityLabel={`Correct ${data.merchant} with a reversal and replacement`}
                onPress={startCorrection}
              />
            ) : data.correctionUnavailableReason ? (
              <Card accessibilityLabel="Correction availability">
                <AppText variant="heading" accessibilityRole="header">
                  Corrections
                </AppText>
                <AppText>
                  Posted entries are immutable. {data.correctionUnavailableReason}
                </AppText>
              </Card>
            ) : null}

            {mode === "correction" ? (
              <Card accessibilityLabel="Correction form">
                <AppText variant="heading" accessibilityRole="header">
                  Correct transaction
                </AppText>
                <AppText variant="caption">
                  This appends a reversal and replacement. The original posted entry is never
                  edited or deleted.
                </AppText>
                <Field
                  label={`Replacement amount in ${data.currency}`}
                  value={correctionDraft.amount}
                  onChangeText={(amount) => {
                    setCorrectionDraft((draft) => ({ ...draft, amount }));
                    setFormError("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  editable={!confirming && !saving}
                />
                <Field
                  label="Replacement description"
                  value={correctionDraft.description}
                  onChangeText={(description) => {
                    setCorrectionDraft((draft) => ({ ...draft, description }));
                    setFormError("");
                  }}
                  editable={!confirming && !saving}
                  maxLength={120}
                />
                <DropdownField
                  label="Replacement category"
                  options={data.correctionCategories}
                  selectedId={correctionDraft.categoryId}
                  onSelect={(categoryId) => {
                    setCorrectionDraft((draft) => ({ ...draft, categoryId }));
                    setFormError("");
                  }}
                />
                <DropdownField
                  label="Replacement account"
                  options={data.correctionAccounts}
                  selectedId={correctionDraft.accountId}
                  onSelect={(accountId) => {
                    setCorrectionDraft((draft) => ({ ...draft, accountId }));
                    setFormError("");
                  }}
                />
                <Field
                  label="Replacement financial date (YYYY-MM-DD)"
                  value={correctionDraft.financialDate}
                  onChangeText={(financialDate) => {
                    setCorrectionDraft((draft) => ({ ...draft, financialDate }));
                    setFormError("");
                  }}
                  placeholder="YYYY-MM-DD"
                  autoCapitalize="none"
                  editable={!confirming && !saving}
                />
                {formError ? (
                  <AppText accessibilityRole="alert" color={theme.colors.danger}>
                    {formError}
                  </AppText>
                ) : null}
                {confirming ? (
                  <Card accessibilityLabel="Confirm correction">
                    <AppText variant="heading" accessibilityRole="header">
                      Confirm correction
                    </AppText>
                    <AppText>
                      Append a reversal and replacement for {correctionDraft.amount}{" "}
                      {data.currency}. Prior journal entries remain unchanged.
                    </AppText>
                    <Button
                      label="Confirm and post correction"
                      busy={saving}
                      onPress={() => void confirmCorrection()}
                    />
                    <Button
                      label="Back to correction details"
                      variant="secondary"
                      disabled={saving}
                      onPress={() => setConfirming(false)}
                    />
                  </Card>
                ) : (
                  <>
                    <Button
                      label="Review correction"
                      disabled={
                        !correctionDraft.amount.trim() ||
                        !correctionDraft.categoryId ||
                        !correctionDraft.accountId ||
                        !correctionDraft.description.trim()
                      }
                      onPress={reviewCorrection}
                    />
                    <Button
                      label="Cancel correction"
                      variant="secondary"
                      onPress={cancelAction}
                    />
                  </>
                )}
              </Card>
            ) : null}

            <Card accessibilityLabel="History and integrity">
              <AppText variant="heading" accessibilityRole="header">
                History and integrity
              </AppText>
              <AppText>
                {data.status === "pending"
                  ? "Saved offline and awaiting the validated ledger posting adapter. No balance was changed."
                  : "Posted entries are immutable. Corrections append a reversal and replacement; refunds are linked to the original expense and split."}
              </AppText>
              {data.journalHistory.map((entry) => (
                <View key={entry.id} accessibilityLabel={entry.relationshipLabel}>
                  <AppText>
                    {entry.relationshipLabel} · {displayCalendarDate(entry.financialDate, workspace.dateFormat)}
                  </AppText>
                  <AppText variant="caption">{entry.memo}</AppText>
                </View>
              ))}
            </Card>
          </>
        ) : null}
        <Button
          label="Back"
          variant="secondary"
          onPress={() => navigation.goBack()}
        />
      </ScrollView>
    </Screen>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <Row>
      <AppText variant="caption">{label}</AppText>
      <AppText>{value}</AppText>
    </Row>
  );
}
