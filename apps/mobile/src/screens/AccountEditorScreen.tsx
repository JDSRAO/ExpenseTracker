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
} from "../data/accounts";
import type {
  AccountDetailsDraft,
  AccountDetailsErrors,
} from "../data/accounts";
import type {
  ManagedAccountClassification,
  ManagedAccountType,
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
      </ScrollView>
    </Screen>
  );
}
