import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Screen,
  useTheme,
} from "@expense/ui";
import type { Money } from "@expense/domain";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  parseStatementBalance,
  validateReconciliationDate,
} from "../data/reconciliation";
import type {
  AccountActivityView,
  AccountView,
  ReconciliationOffsetAccountView,
  ReconciliationPreviewView,
  ReconciliationSessionView,
} from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import { displayCalendarDate } from "../data/displayFormat";

type Props = NativeStackScreenProps<RootStackParamList, "Reconciliation">;

type ScreenData = {
  account: AccountView;
  activity: readonly AccountActivityView[];
  sessions: readonly ReconciliationSessionView[];
  offsets: readonly ReconciliationOffsetAccountView[];
};

function currentFinancialDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

export function ReconciliationScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, workspace, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const dateFormat = workspace.dateFormat;
  const accountId = route.params.accountId;
  const [statementDate, setStatementDate] = useState(currentFinancialDate);
  const [statementBalanceInput, setStatementBalanceInput] = useState("");
  const [statementBalance, setStatementBalance] = useState<Money | null>(null);
  const [preview, setPreview] = useState<ReconciliationPreviewView | null>(null);
  const [matchedEntryIds, setMatchedEntryIds] = useState<readonly string[]>([]);
  const [formError, setFormError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [adjustmentError, setAdjustmentError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [selectedOffsetId, setSelectedOffsetId] = useState("");
  const [reviewedSession, setReviewedSession] =
    useState<ReconciliationSessionView | null>(null);
  const [sessions, setSessions] = useState<
    readonly ReconciliationSessionView[]
  >([]);
  const [activityRows, setActivityRows] = useState<
    readonly AccountActivityView[]
  >([]);

  const load = useCallback(async (): Promise<ScreenData> => {
    const [accounts, activity, saved, offsets] = await Promise.all([
      repository.accounts(workspaceId),
      repository.accountActivity(accountId),
      repository.reconciliations(workspaceId, accountId),
      repository.reconciliationOffsetAccounts(accountId),
    ]);
    const account = accounts.find((item) => item.id === accountId);
    if (account === undefined) {
      throw new Error("This account is no longer available. Return to Accounts and retry.");
    }
    return { account, activity, sessions: saved, offsets };
  }, [accountId, repository, workspaceId]);
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);

  useEffect(() => {
    if (data === null) return;
    setActivityRows(data.activity);
    setSessions(data.sessions);
    if (
      selectedOffsetId === "" ||
      !data.offsets.some((item) => item.id === selectedOffsetId)
    ) {
      setSelectedOffsetId(data.offsets[0]?.id ?? "");
    }
  }, [data, selectedOffsetId]);

  const account = data?.account;
  const eligibleActivity =
    account === undefined
      ? []
      : activityRows.filter((item) => item.financialDate <= statementDate);
  const previewRows = eligibleActivity;
  const allActivityMatched = eligibleActivity.every((item) =>
    matchedEntryIds.includes(item.entryId),
  );

  const updateSession = (session: ReconciliationSessionView): void => {
    setSessions((current) => [
      session,
      ...current.filter((item) => item.id !== session.id),
    ]);
    setReviewedSession(session);
  };

  const startReview = async (): Promise<void> => {
    if (account === undefined) return;
    const dateError = validateReconciliationDate(statementDate);
    if (dateError !== null) {
      setFormError(dateError);
      return;
    }
    const amount = parseStatementBalance(statementBalanceInput, account.currency);
    if (!amount.valid) {
      setFormError(amount.error);
      return;
    }
    setFormError("");
    setSaveError("");
    setSuccessMessage("");
    setHasSavedDraft(false);
    setStatementBalance(amount.value);
    setMatchedEntryIds([]);
    try {
      const nextPreview = await repository.previewReconciliation({
        accountId,
        statementDate,
        statementBalance: amount.value,
      });
      setPreview(nextPreview);
      setReviewedSession(null);
    } catch (cause) {
      setFormError(
        `${errorMessage(cause, "The statement could not be reviewed.")} Check the date and balance, then retry.`,
      );
    }
  };

  const cancelReview = (): void => {
    setPreview(null);
    setStatementBalance(null);
    setMatchedEntryIds([]);
    setFormError("");
    setSaveError("");
    setAdjustmentError("");
    setSuccessMessage("");
    setHasSavedDraft(false);
  };

  const toggleMatched = (entryId: string): void => {
    setMatchedEntryIds((current) =>
      current.includes(entryId)
        ? current.filter((id) => id !== entryId)
        : [...current, entryId],
    );
  };

  const saveReconciliation = async (): Promise<void> => {
    if (account === undefined || statementBalance === null || preview === null) {
      return;
    }
    if (preview.isMatched && !allActivityMatched) {
      setSaveError(
        "The balances match, but mark every listed activity item as matched before completing this reconciliation.",
      );
      return;
    }
    setSaving(true);
    setSaveError("");
    setSuccessMessage("");
    try {
      let saved = await repository.createReconciliation({
        workspaceId,
        accountId,
        statementDate,
        statementBalance,
        includedJournalEntryIds: matchedEntryIds,
      });
      if (preview.isMatched) {
        try {
          saved = await repository.completeReconciliation(saved.id);
        } catch (cause) {
          updateSession(saved);
          setHasSavedDraft(true);
          setSaveError(
            `The snapshot was saved, but it could not be marked complete. ${errorMessage(cause, "Retry completing this reconciliation from its saved record.")}`,
          );
          refresh();
          return;
        }
      }
      updateSession(saved);
      setHasSavedDraft(true);
      setSuccessMessage(
        saved.status === "RECONCILED"
          ? "Reconciliation saved and completed on this device."
          : "Reconciliation snapshot saved on this device. Its difference remains open for review.",
      );
      refresh();
    } catch (cause) {
      setSaveError(
        `${errorMessage(cause, "The reconciliation could not be saved.")} Your entries are still here. Retry saving or cancel without changing posted activity.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const postAdjustment = (): void => {
    if (
      account === undefined ||
      statementBalance === null ||
      preview === null ||
      selectedOffsetId === ""
    ) {
      setAdjustmentError("Choose an available offset account before continuing.");
      return;
    }
    Alert.alert(
      "Post a separate adjustment?",
      `This will post a separate balanced journal dated ${displayCalendarDate(statementDate, dateFormat)} for ${preview.differenceLabel} using ${data?.offsets.find((item) => item.id === selectedOffsetId)?.name ?? "the selected offset account"}. It will not edit posted entries or change this saved snapshot.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Post adjustment",
          onPress: () => {
            setAdjusting(true);
            setAdjustmentError("");
            setSuccessMessage("");
            void (async () => {
              try {
                const { entryId } =
                  await repository.postReconciliationAdjustment({
                    accountId,
                    statementDate,
                    statementBalance,
                    offsetAccountId: selectedOffsetId,
                    expectedDifferenceMinor: preview.differenceMinor,
                  });
                setMatchedEntryIds((current) =>
                  current.includes(entryId) ? current : [...current, entryId],
                );
                setHasSavedDraft(false);
                refresh();
                try {
                  const [nextActivity, nextPreview] = await Promise.all([
                    repository.accountActivity(accountId),
                    repository.previewReconciliation({
                      accountId,
                      statementDate,
                      statementBalance,
                    }),
                  ]);
                  setActivityRows(nextActivity);
                  setPreview(nextPreview);
                  setSuccessMessage(
                    "A separate adjustment was posted. Review the updated activity and save a new snapshot; the earlier snapshot remains unchanged.",
                  );
                } catch (cause) {
                  setAdjustmentError(
                    `The adjustment was posted, but the updated activity could not be loaded. Do not post it again yet. Retry loading reconciliation data to review the local ledger. ${errorMessage(cause, "Refresh failed.")}`,
                  );
                }
              } catch (cause) {
                setAdjustmentError(
                  `${errorMessage(cause, "The adjustment post could not be confirmed.")} Refresh account activity before retrying; the adjustment request is idempotent.`,
                );
              } finally {
                setAdjusting(false);
              }
            })();
          },
        },
      ],
    );
  };

  const changeSessionStatus = async (
    session: ReconciliationSessionView,
  ): Promise<void> => {
    try {
      const changed =
        session.status === "RECONCILED"
          ? await repository.reopenReconciliation(session.id)
          : await repository.completeReconciliation(session.id);
      updateSession(changed);
      setSuccessMessage(
        changed.status === "OPEN"
          ? "Reconciliation reopened. Its saved balance, difference, and activity history are unchanged."
          : "Reconciliation marked complete.",
      );
      refresh();
    } catch (cause) {
      setSaveError(
        `${errorMessage(cause, "The reconciliation status could not be changed.")} The saved snapshot remains available to review.`,
      );
    }
  };

  const viewSession = (session: ReconciliationSessionView): void => {
    setReviewedSession((current) => current?.id === session.id ? null : session);
  };

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          gap: theme.spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Button
          label="Back to accounts"
          variant="secondary"
          onPress={() => navigation.goBack()}
        />
        {loading ? (
          <ActivityIndicator accessibilityLabel="Loading reconciliation data" />
        ) : null}
        {error ? (
          <Card>
            <EmptyState
              title="Reconciliation unavailable"
              description={`${error} No saved ledger activity was changed.`}
            />
            <Button label="Retry loading reconciliation" onPress={retry} />
          </Card>
        ) : null}
        {account ? (
          <>
            <AppText variant="title" accessibilityRole="header">
              Reconcile {account.name}
            </AppText>
            <AppText variant="caption">
              Compare this device’s posted ledger with a statement. Review is
              available offline; the statement balance and difference are
              recalculated from saved journal entries.
            </AppText>
            {!preview && successMessage ? (
              <AppText accessibilityRole="alert" color={theme.colors.primary}>
                {successMessage}
              </AppText>
            ) : null}
            {!preview && saveError ? (
              <AppText accessibilityRole="alert" color={theme.colors.danger}>
                {saveError}
              </AppText>
            ) : null}

            {!preview ? (
              <Card accessibilityLabel="Statement details">
                <AppText variant="heading" accessibilityRole="header">
                  Statement details
                </AppText>
                <Field
                  label="Statement date"
                  value={statementDate}
                  onChangeText={(value) => {
                    setStatementDate(value);
                    setFormError("");
                  }}
                  placeholder="YYYY-MM-DD"
                  autoCorrect={false}
                  autoCapitalize="none"
                />
                <Field
                  label={`Statement balance in ${account.currency}`}
                  value={statementBalanceInput}
                  onChangeText={(value) => {
                    setStatementBalanceInput(value);
                    setFormError("");
                  }}
                  placeholder="0.00 or -0.00"
                  keyboardType="decimal-pad"
                  autoCorrect={false}
                />
                {formError ? (
                  <AppText accessibilityRole="alert" color={theme.colors.danger}>
                    {formError}
                  </AppText>
                ) : null}
                <Button label="Review activity" onPress={() => void startReview()} />
              </Card>
            ) : (
              <>
                <Card accessibilityLabel="Reconciliation balance comparison">
                  <AppText variant="heading" accessibilityRole="header">
                    Balance comparison · {displayCalendarDate(preview.statementDate, dateFormat)}
                  </AppText>
                  <AppText>
                    Statement balance: {preview.statementBalanceLabel}
                  </AppText>
                  <AppText>
                    Ledger balance: {preview.ledgerBalanceLabel}
                  </AppText>
                  <AppText accessibilityRole="summary">
                    Difference: {preview.differenceLabel}. {preview.differenceExplanation}
                  </AppText>
                  <AppText variant="caption">
                    A positive difference means the statement balance is higher
                    than the ledger balance. A negative difference means it is
                    lower. Neither value changes a posted entry.
                  </AppText>
                </Card>
                <Card accessibilityLabel="Review account activity">
                  <AppText variant="heading" accessibilityRole="header">
                    Activity through {displayCalendarDate(statementDate, dateFormat)}
                  </AppText>
                  <AppText variant="caption">
                    Mark only statement lines you have checked as matched.
                    Unmatched lines stay visible in this review.
                  </AppText>
                  {previewRows.length === 0 ? (
                    <EmptyState
                      title="No posted activity"
                      description="There are no posted entries for this account on or before the statement date. The balance comparison still uses the ledger balance of zero."
                    />
                  ) : (
                    previewRows.map((item) => {
                      const matched = matchedEntryIds.includes(item.entryId);
                      return (
                        <View
                          key={item.entryId}
                          style={{
                            gap: theme.spacing.sm,
                            paddingVertical: theme.spacing.sm,
                            borderBottomWidth: 1,
                            borderBottomColor: theme.colors.border,
                          }}
                        >
                          <AppText>
                            {displayCalendarDate(item.financialDate, dateFormat)} · {item.memo || "Account activity"}
                          </AppText>
                          <AppText>
                            {item.amountLabel}
                          </AppText>
                          {item.relationLabel ? (
                            <AppText variant="caption">{item.relationLabel}</AppText>
                          ) : null}
                          <AppText variant="caption">
                            {matched ? "Matched" : "Unmatched"}
                          </AppText>
                          <Button
                            label={matched ? "Mark as unmatched" : "Mark as matched"}
                            variant="secondary"
                            accessibilityLabel={`${matched ? "Mark as unmatched" : "Mark as matched"} activity ${displayCalendarDate(item.financialDate, dateFormat)} ${item.amountLabel}`}
                            onPress={() => toggleMatched(item.entryId)}
                          />
                        </View>
                      );
                    })
                  )}
                </Card>

                {preview.isMatched ? (
                  <AppText variant="caption">
                    The statement and ledger balances match.
                    {allActivityMatched
                      ? " Saving will also mark this snapshot complete."
                      : " Mark every listed activity item as matched before completing it."}
                  </AppText>
                ) : (
                  <Card accessibilityLabel="Optional reconciliation adjustment">
                    <AppText variant="heading" accessibilityRole="header">
                      Optional adjustment
                    </AppText>
                    <AppText variant="caption">
                      If you choose to post an adjustment, it creates a separate
                      balanced journal. The earlier ledger entries and saved
                      snapshots remain unchanged.
                    </AppText>
                    {data.offsets.length > 0 ? (
                      <>
                        <DropdownField
                          label="Offset account"
                          options={data.offsets}
                          selectedId={selectedOffsetId}
                          onSelect={setSelectedOffsetId}
                        />
                        <Button
                          label="Review and confirm adjustment"
                          variant="secondary"
                          busy={adjusting}
                          disabled={adjusting}
                          onPress={postAdjustment}
                        />
                      </>
                    ) : (
                      <AppText variant="caption">
                        No active same-currency offset account is available, so
                        an adjustment cannot be posted from this screen.
                      </AppText>
                    )}
                    {adjustmentError ? (
                      <>
                        <AppText accessibilityRole="alert" color={theme.colors.danger}>
                          {adjustmentError}
                        </AppText>
                        <Button
                          label="Return to accounts to refresh"
                          variant="secondary"
                          onPress={() => navigation.goBack()}
                        />
                      </>
                    ) : null}
                  </Card>
                )}
                {successMessage ? (
                  <AppText accessibilityRole="alert" color={theme.colors.primary}>
                    {successMessage}
                  </AppText>
                ) : null}
                {saveError ? (
                  <AppText accessibilityRole="alert" color={theme.colors.danger}>
                    {saveError}
                  </AppText>
                ) : null}
                <Button
                  label={
                    hasSavedDraft
                      ? "Snapshot saved"
                      : preview.isMatched && !allActivityMatched
                        ? "Match activity to complete"
                      : "Save reconciliation snapshot"
                  }
                  busy={saving}
                  disabled={
                    hasSavedDraft ||
                    saving ||
                    adjusting ||
                    (preview.isMatched && !allActivityMatched)
                  }
                  onPress={() => void saveReconciliation()}
                />
                <Button
                  label="Cancel review"
                  variant="secondary"
                  disabled={saving || adjusting}
                  onPress={cancelReview}
                />
              </>
            )}

            <Card accessibilityLabel="Saved reconciliation history">
              <AppText variant="heading" accessibilityRole="header">
                Saved reconciliation history
              </AppText>
              {sessions.length === 0 ? (
                <EmptyState
                  title="No saved reconciliations"
                  description="Saved statement comparisons will appear here for offline review."
                />
              ) : (
                sessions.map((session) => (
                  <View key={session.id} style={{ gap: theme.spacing.sm }}>
                    <AppText>
                      {displayCalendarDate(session.statementDate, dateFormat)} · {session.status === "RECONCILED" ? "Complete" : "Open"}
                    </AppText>
                    <AppText variant="caption">
                      Statement {session.statementBalanceLabel} · Ledger {session.ledgerBalanceLabel}
                    </AppText>
                    <AppText variant="caption">
                      Difference {session.differenceLabel}. {session.differenceExplanation}
                    </AppText>
                    <Button
                      label={reviewedSession?.id === session.id ? "Hide saved review" : "Review saved reconciliation"}
                      variant="secondary"
                      accessibilityLabel={`Review reconciliation from ${displayCalendarDate(session.statementDate, dateFormat)}`}
                      onPress={() => viewSession(session)}
                    />
                    {reviewedSession?.id === session.id ? (
                      <View accessibilityLabel="Saved activity match statuses" style={{ gap: theme.spacing.sm }}>
                        <AppText variant="caption">
                          The list below reflects current local activity through
                          this statement date. The saved snapshot and its
                          matched-entry list remain unchanged.
                        </AppText>
                        {activityRows.filter((item) => item.financialDate <= session.statementDate).length === 0 ? (
                          <AppText variant="caption">No posted activity was present by this statement date.</AppText>
                        ) : (
                          activityRows
                            .filter((item) => item.financialDate <= session.statementDate)
                            .map((item) => (
                              <AppText key={item.entryId} variant="caption">
                                {displayCalendarDate(item.financialDate, dateFormat)} · {item.amountLabel} · {session.includedJournalEntryIds.includes(item.entryId) ? "Matched" : "Unmatched"}
                              </AppText>
                            ))
                        )}
                        <AppText variant="caption">
                          The saved matched-entry list and balances do not
                          change. New activity posted since the snapshot may
                          appear as unmatched here.
                        </AppText>
                        {session.status === "OPEN" &&
                        session.isMatched &&
                        activityRows
                          .filter((item) => item.financialDate <= session.statementDate)
                          .every((item) =>
                            session.includedJournalEntryIds.includes(item.entryId),
                          ) ? (
                          <Button
                            label="Complete reconciliation"
                            onPress={() => void changeSessionStatus(session)}
                          />
                        ) : null}
                        {session.status === "RECONCILED" ? (
                          <Button
                            label="Reopen reconciliation"
                            variant="secondary"
                            onPress={() => void changeSessionStatus(session)}
                          />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
