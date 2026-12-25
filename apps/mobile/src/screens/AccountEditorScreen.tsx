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
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import {
  ACCOUNT_CLASSIFICATION_OPTIONS,
  ACCOUNT_CURRENCY_OPTIONS,
  ACCOUNT_TYPE_OPTIONS,
  classificationForAccountType,
  validateAccountDetails,
  validateOpeningBalance,
} from "../data/accounts";
import type {
  AccountDetailsDraft,
  AccountDetailsErrors,
} from "../data/accounts";
import type {
  ManagedAccountClassification,
  ManagedAccountType,
  OpeningEquityAccountView,
} from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "AccountEditor">;

function createDraft(currency: string): AccountDetailsDraft {
  return {
    name: "",
    type: "CASH",
    classification: "ASSET",
    currency,
  };
}

function draftsMatch(
  left: AccountDetailsDraft,
  right: AccountDetailsDraft,
): boolean {
  return (
    left.name === right.name &&
    left.type === right.type &&
    left.classification === right.classification &&
    left.currency === right.currency
  );
}

function todayFinancialDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

// Presence check only: empty or all-zero input has no non-zero amount to post.
function isEmptyOrZeroAmount(input: string): boolean {
  const trimmed = input.trim();
  return trimmed === "" || /^-?0+(\.0+)?$/.test(trimmed);
}

// Returns the first applicable disabled reason, in the order the editor shows them.
function openingBalanceReason(state: {
  equityLoading: boolean;
  equityError: string;
  equityCount: number;
  amount: string;
  dirty: boolean;
}): string | null {
  if (state.equityLoading) return "Checking the opening-equity account.";
  if (state.equityError) {
    return "Opening-equity accounts could not be loaded. Reopen this account to try again.";
  }
  if (state.equityCount !== 1) {
    return "Create one opening-equity account to record opening balances.";
  }
  if (isEmptyOrZeroAmount(state.amount)) return "Enter a non-zero amount.";
  if (state.dirty) return "Save or discard your changes first.";
  return null;
}

export function AccountEditorScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, workspaceId, workspace, refreshToken, refresh } =
    useFinance();
  const { theme } = useTheme();
  const accountId = route.params.accountId;
  const [draft, setDraft] = useState<AccountDetailsDraft>(() =>
    createDraft(workspace.currency),
  );
  const [initialDraft, setInitialDraft] = useState<AccountDetailsDraft>(() =>
    createDraft(workspace.currency),
  );
  const [existingId, setExistingId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AccountDetailsErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const initialized = useRef(false);

  const load = useCallback(
    () => repository.accounts(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(
    load,
    refreshToken,
  );

  const loadOpeningEquity = useCallback(
    (): Promise<readonly OpeningEquityAccountView[]> =>
      accountId
        ? repository.openingEquityAccounts(workspaceId)
        : Promise.resolve([]),
    [accountId, repository, workspaceId],
  );
  const openingEquity = useRepositoryData(loadOpeningEquity, refreshToken);
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingDate, setOpeningDate] = useState(todayFinancialDate);
  const [openingError, setOpeningError] = useState("");
  const [openingStatus, setOpeningStatus] = useState("");
  const [openingSaving, setOpeningSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (initialized.current || loading || data === null) return;
    if (accountId) {
      const account = data.find((item) => item.id === accountId);
      if (account) {
        const next: AccountDetailsDraft = {
          name: account.name,
          type: account.type,
          classification: account.classification,
          currency: account.currency,
        };
        setDraft(next);
        setInitialDraft(next);
        setExistingId(account.id);
      }
    }
    initialized.current = true;
  }, [accountId, data, loading]);

  const dirty = !discarded && !draftsMatch(draft, initialDraft);

  const confirmDiscard = (onDiscard: () => void): void => {
    Alert.alert(
      "Discard unsaved changes?",
      "Your draft changes will be removed. The saved account will not be changed.",
      [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Discard changes",
          style: "destructive",
          onPress: onDiscard,
        },
      ],
    );
  };

  usePreventRemove(dirty, ({ data: removeData }) => {
    confirmDiscard(() => {
      setDiscarded(true);
      navigation.dispatch(removeData.action);
    });
  });

  const requestClose = (): void => {
    if (!dirty || saving) {
      navigation.goBack();
      return;
    }
    confirmDiscard(() => {
      setDiscarded(true);
      navigation.goBack();
    });
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: accountId ? "Edit account" : "New account",
      headerBackVisible: false,
      headerLeft: () => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel account changes"
          disabled={saving}
          onPress={requestClose}
          style={{ paddingHorizontal: 8, paddingVertical: 10 }}
        >
          <Text
            style={{
              color: saving ? theme.colors.muted : theme.colors.primary,
              fontSize: 16,
              fontWeight: "700",
            }}
          >
            Cancel
          </Text>
        </Pressable>
      ),
    });
  }, [accountId, navigation, saving, dirty, theme]);

  const updateDraft = (
    key: keyof AccountDetailsDraft,
    value: string,
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
    setFormError("");
  };

  const saveAccount = async (): Promise<void> => {
    const result = validateAccountDetails(draft);
    if (!result.valid) {
      setFieldErrors(result.errors);
      setFormError("Check the highlighted account details and try again.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (existingId === null) {
        await repository.createAccount({
          workspaceId,
          name: result.value.name,
          type: result.value.type,
          classification: result.value.classification,
          currency: result.value.currency,
        });
      } else {
        await repository.updateAccount({
          id: existingId,
          name: result.value.name,
          type: result.value.type,
          classification: result.value.classification,
          currency: result.value.currency,
        });
      }
      setDiscarded(true);
      setInitialDraft(draft);
      refresh();
      navigation.goBack();
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? `${cause.message} You can review the details and retry.`
          : "The account could not be saved. Check the details and retry.",
      );
    } finally {
      setSaving(false);
    }
  };

  const openingEquityCount = openingEquity.data?.length ?? 0;
  const showOpeningBalance =
    existingId !== null &&
    (draft.classification === "ASSET" || draft.classification === "LIABILITY");
  const openingReason = openingBalanceReason({
    equityLoading: openingEquity.loading,
    equityError: openingEquity.error,
    equityCount: openingEquityCount,
    amount: openingAmount,
    dirty,
  });
  const openingEnabled = openingReason === null && !openingSaving;

  const submitOpeningBalance = async (
    targetAccountId: string,
    input: { amountMinor: number; financialDate: string },
  ): Promise<void> => {
    setOpeningSaving(true);
    setOpeningError("");
    setOpeningStatus("");
    try {
      await repository.setOpeningBalance({
        accountId: targetAccountId,
        amountMinor: input.amountMinor,
        financialDate: input.financialDate,
      });
      setOpeningAmount("");
      setOpeningStatus("Opening balance posted.");
      refresh();
    } catch (cause) {
      setOpeningError(
        cause instanceof Error
          ? cause.message
          : "The opening balance could not be posted. Check the details and retry.",
      );
    } finally {
      setOpeningSaving(false);
    }
  };

  const requestOpeningBalance = (): void => {
    if (existingId === null) return;
    const parsed = validateOpeningBalance(
      openingAmount,
      openingDate,
      draft.currency,
    );
    if (!parsed.valid) {
      setOpeningStatus("");
      setOpeningError(parsed.error);
      return;
    }
    const input = parsed.value;
    const targetAccountId = existingId;
    Alert.alert(
      "Post opening balance?",
      `This posts an opening balance for ${draft.name.trim() || "this account"} on ${input.financialDate}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Post balance",
          onPress: () => void submitOpeningBalance(targetAccountId, input),
        },
      ],
    );
  };

  const archiveReason = dirty ? "Save or discard your changes first." : null;
  const archiveEnabled = archiveReason === null && !archiving && !saving;

  const submitArchive = async (targetAccountId: string): Promise<void> => {
    setArchiving(true);
    try {
      await repository.archiveAccount(targetAccountId);
      setDiscarded(true);
      refresh();
      navigation.goBack();
    } catch (cause) {
      Alert.alert(
        "Account not archived",
        cause instanceof Error
          ? cause.message
          : "The account could not be archived. Try again.",
      );
    } finally {
      setArchiving(false);
    }
  };

  const requestArchive = (): void => {
    if (existingId === null || !archiveEnabled) return;
    const targetAccountId = existingId;
    Alert.alert(
      `Archive ${draft.name.trim() || "this account"}?`,
      "Archive hides this account from new entries and lists. Existing transactions and reports are kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive account",
          style: "destructive",
          onPress: () => void submitArchive(targetAccountId),
        },
      ],
    );
  };

  const isCustom = draft.type === "CUSTOM";
  const classificationLabel =
    draft.classification === "LIABILITY" ? "Liability" : "Asset";
  const typeLabel =
    ACCOUNT_TYPE_OPTIONS.find((option) => option.id === draft.type)?.name ??
    draft.type;

  if (accountId && loading) {
    return (
      <Screen padded>
        <AppText accessibilityRole="header" variant="heading">
          Loading account
        </AppText>
      </Screen>
    );
  }

  if (accountId && !loading && existingId === null) {
    return (
      <Screen padded>
        {error ? (
          <Card>
            <EmptyState
              title={recovery?.title ?? "Account unavailable"}
              description={
                recovery?.description ??
                "This account could not be loaded. Try again."
              }
              action={
                recovery?.retryability === "non_retryable" ? (
                  <AppText variant="caption" color={theme.colors.muted}>
                    Restore a compatible backup
                  </AppText>
                ) : (
                  <Button label="Try again" onPress={retry} />
                )
              }
            />
          </Card>
        ) : (
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              Account unavailable
            </AppText>
            <AppText>
              This account is no longer available. Return to Accounts and
              refresh.
            </AppText>
            <Button
              label="Back to accounts"
              onPress={() => navigation.goBack()}
            />
          </Card>
        )}
      </Screen>
    );
  }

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
        <Card
          accessibilityLabel={
            existingId ? "Edit account form" : "New account form"
          }
        >
          <Field
            label="Account name"
            value={draft.name}
            onChangeText={(value) => updateDraft("name", value)}
            placeholder="For example, Everyday checking"
            returnKeyType="next"
            {...(fieldErrors.name === undefined
              ? {}
              : { error: fieldErrors.name })}
          />
          {existingId ? (
            <View>
              <AppText variant="caption">Account type</AppText>
              <AppText>{typeLabel}</AppText>
              <AppText variant="caption">
                Account type cannot be changed after account creation.
              </AppText>
            </View>
          ) : (
            <>
              <DropdownField
                label="Account type"
                options={ACCOUNT_TYPE_OPTIONS}
                selectedId={draft.type}
                onSelect={(type) => {
                  const classification =
                    classificationForAccountType(type) ?? draft.classification;
                  updateDraft("type", type as ManagedAccountType);
                  if (type !== "CUSTOM") {
                    updateDraft("classification", classification);
                  }
                }}
              />
              {fieldErrors.type ? (
                <AppText color={theme.colors.danger}>{fieldErrors.type}</AppText>
              ) : null}
            </>
          )}
          {isCustom && existingId === null ? (
            <>
              <DropdownField
                label="Classification"
                options={ACCOUNT_CLASSIFICATION_OPTIONS}
                selectedId={draft.classification}
                onSelect={(classification) =>
                  updateDraft(
                    "classification",
                    classification as ManagedAccountClassification,
                  )
                }
              />
              {fieldErrors.classification ? (
                <AppText color={theme.colors.danger}>
                  {fieldErrors.classification}
                </AppText>
              ) : null}
            </>
          ) : (
            <View>
              <AppText variant="caption">Classification</AppText>
              <AppText>{classificationLabel}</AppText>
              {existingId ? (
                <AppText variant="caption">
                  Classification is fixed to preserve account history.
                </AppText>
              ) : (
                <AppText variant="caption">
                  This classification is determined by the selected type.
                </AppText>
              )}
            </View>
          )}
          {existingId === null ? (
            <>
              <DropdownField
                label="Currency code"
                options={ACCOUNT_CURRENCY_OPTIONS}
                selectedId={draft.currency}
                onSelect={(currency) => updateDraft("currency", currency)}
              />
              {fieldErrors.currency ? (
                <AppText accessibilityRole="alert" color={theme.colors.danger}>
                  {fieldErrors.currency}
                </AppText>
              ) : null}
            </>
          ) : (
            <View>
              <AppText variant="caption">Currency code</AppText>
              <AppText>{draft.currency}</AppText>
              <AppText variant="caption">
                Currency cannot be changed after account creation.
              </AppText>
            </View>
          )}
          {formError ? (
            <AppText accessibilityRole="alert" color={theme.colors.danger}>
              {formError}
            </AppText>
          ) : null}
          <View style={{ gap: theme.spacing.sm }}>
            <Button
              label={existingId ? "Save account changes" : "Create account"}
              busy={saving}
              disabled={saving}
              onPress={() => void saveAccount()}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={requestClose}
            />
          </View>
        </Card>
        {showOpeningBalance ? (
          <Card accessibilityLabel="Opening balance form">
            <AppText variant="heading" accessibilityRole="header">
              Opening balance
            </AppText>
            <AppText variant="caption">
              Records the starting balance against the workspace opening-equity
              account.
            </AppText>
            <Field
              label={`Opening balance amount in ${draft.currency}`}
              value={openingAmount}
              onChangeText={(value) => {
                setOpeningAmount(value);
                setOpeningError("");
                setOpeningStatus("");
              }}
              placeholder="125.00 or -125.00"
              keyboardType="decimal-pad"
              autoCorrect={false}
            />
            <Field
              label="Opening balance date"
              value={openingDate}
              onChangeText={(value) => {
                setOpeningDate(value);
                setOpeningError("");
                setOpeningStatus("");
              }}
              placeholder="YYYY-MM-DD"
              autoCorrect={false}
            />
            {openingError ? (
              <AppText accessibilityRole="alert" color={theme.colors.danger}>
                {openingError}
              </AppText>
            ) : null}
            {openingStatus ? (
              <View accessibilityLiveRegion="polite">
                <AppText>{openingStatus}</AppText>
              </View>
            ) : null}
            {openingReason ? (
              <AppText variant="caption" color={theme.colors.muted}>
                {openingReason}
              </AppText>
            ) : null}
            <Button
              label="Post opening balance"
              busy={openingSaving}
              disabled={!openingEnabled}
              onPress={requestOpeningBalance}
            />
          </Card>
        ) : null}
        {existingId !== null ? (
          <Card accessibilityLabel="Archive account section">
            <AppText variant="heading" accessibilityRole="header">
              Archive account
            </AppText>
            <AppText variant="caption">
              Archive hides this account from new entries and lists. Existing
              transactions and reports are kept.
            </AppText>
            {archiveReason ? (
              <AppText variant="caption" color={theme.colors.muted}>
                {archiveReason}
              </AppText>
            ) : null}
            <Button
              label="Archive account"
              variant="secondary"
              busy={archiving}
              disabled={!archiveEnabled}
              onPress={requestArchive}
            />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
