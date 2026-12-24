import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  LedgerGroup,
  LedgerRow,
  Screen,
  useTheme,
} from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  ACCOUNT_CURRENCY_OPTIONS,
  ACCOUNT_CLASSIFICATION_OPTIONS,
  ACCOUNT_TYPE_OPTIONS,
  accountTypeLabel,
  classificationForAccountType,
  validateAccountDetails,
  validateOpeningBalance,
} from "../data/accounts";
import type { AccountDetailsDraft, AccountDetailsErrors } from "../data/accounts";
import type {
  AccountActivityView,
  AccountView,
  ManagedAccountClassification,
  ManagedAccountType,
} from "../data/types";
import type { RootStackParamList, TabsParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

function newAccountDraft(currency: string): AccountDetailsDraft {
  return {
    name: "",
    type: "CASH",
    classification: "ASSET",
    currency,
  };
}

function accountClassificationLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Asset";
    case "LIABILITY":
      return "Liability";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
    case "EQUITY":
      return "Equity";
  }
}

function accountBalanceKindLabel(
  classification: AccountView["classification"],
): string {
  switch (classification) {
    case "ASSET":
      return "Owned asset";
    case "LIABILITY":
      return "Amount owed";
    case "INCOME":
      return "Income category";
    case "EXPENSE":
      return "Expense category";
    case "EQUITY":
      return "Equity balance";
  }
}

function journalKindLabel(kind: AccountActivityView["kind"]): string {
  switch (kind) {
    case "OPENING_BALANCE":
      return "Opening balance";
    case "ADJUSTMENT":
      return "Reconciliation adjustment";
    case "REVERSAL":
      return "Reversal";
    case "CORRECTION":
      return "Corrected opening balance";
    case "CARD_REPAYMENT":
      return "Card repayment";
    case "CARD_PURCHASE":
      return "Card purchase";
    case "CARD_INTEREST":
      return "Card interest";
    case "CARD_FEE":
      return "Card fee";
    case "TRANSFER_FEE":
      return "Transfer fee";
    case "TRANSFER":
      return "Transfer";
    case "REFUND":
      return "Refund";
    case "INCOME":
      return "Income";
    case "EXPENSE":
      return "Expense";
  }
}

function isManageableAccount(account: AccountView): boolean {
  return (
    (account.classification === "ASSET" ||
      account.classification === "LIABILITY") &&
    ACCOUNT_TYPE_OPTIONS.some((option) => option.id === account.type)
  );
}

export function AccountsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<
      CompositeNavigationProp<
        BottomTabNavigationProp<TabsParamList, "Accounts">,
        NativeStackNavigationProp<RootStackParamList>
      >
    >();
  const { repository, workspaceId, workspace, refreshToken, refresh } =
    useFinance();
  const { theme } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountView | null>(null);
  const [draft, setDraft] = useState<AccountDetailsDraft>(() =>
    newAccountDraft(workspace.currency),
  );
  const [fieldErrors, setFieldErrors] = useState<AccountDetailsErrors>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [archiveError, setArchiveError] = useState<{
    accountId: string;
    message: string;
  } | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [openingAccountId, setOpeningAccountId] = useState<string | null>(null);
  const [openingAmount, setOpeningAmount] = useState("");
  const [openingDate, setOpeningDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [openingError, setOpeningError] = useState("");
  const [openingSaving, setOpeningSaving] = useState(false);
  const [activityAccountId, setActivityAccountId] = useState<string | null>(null);
  const [activity, setActivity] = useState<readonly AccountActivityView[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");

  const load = useCallback(
    () => repository.accounts(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);

  const openCreateForm = (): void => {
    setEditing(null);
    setDraft(newAccountDraft(workspace.currency));
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const openEditForm = (account: AccountView): void => {
    setEditing(account);
    setDraft({
      name: account.name,
      type: account.type,
      classification: account.classification,
      currency: account.currency,
    });
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setFormOpen(true);
  };

  const closeForm = (): void => {
    setFormOpen(false);
    setEditing(null);
    setFieldErrors({});
    setFormError("");
  };

  const updateDraft = (key: keyof AccountDetailsDraft, value: string): void => {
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
    setSuccessMessage("");
    try {
      if (editing === null) {
        await repository.createAccount({
          workspaceId,
          name: result.value.name,
          type: result.value.type,
          classification: result.value.classification,
          currency: result.value.currency,
        });
        setSuccessMessage("Account created and saved on this device.");
      } else {
        await repository.updateAccount({
          id: editing.id,
          name: result.value.name,
          type: result.value.type,
          classification: result.value.classification,
          currency: result.value.currency,
        });
        setSuccessMessage("Account updated and saved on this device.");
      }
      closeForm();
      refresh();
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

  const archive = async (account: AccountView): Promise<void> => {
    setArchivingId(account.id);
    setArchiveError(null);
    setSuccessMessage("");
    try {
      await repository.archiveAccount(account.id);
      setSuccessMessage(
        `${account.name} archived. Posted transaction history is unchanged.`,
      );
      setSelected(null);
      refresh();
    } catch (cause) {
      setArchiveError({
        accountId: account.id,
        message:
          cause instanceof Error
            ? cause.message
            : "The account could not be archived.",
      });
    } finally {
      setArchivingId(null);
    }
  };

  const confirmArchive = (account: AccountView): void => {
    Alert.alert(
      `Archive ${account.name}?`,
      "The account will be hidden from new activity. Existing posted transactions and ledger history will remain unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive account",
          style: "destructive",
          onPress: () => void archive(account),
        },
      ],
    );
  };

  const openOpeningBalanceForm = (account: AccountView): void => {
    setOpeningAccountId((current) =>
      current === account.id ? null : account.id,
    );
    setOpeningAmount("");
    const now = new Date();
    setOpeningDate(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    );
    setOpeningError("");
  };

  const saveOpeningBalance = (account: AccountView): void => {
    const result = validateOpeningBalance(
      openingAmount,
      openingDate,
      account.currency,
    );
    if (!result.valid) {
      setOpeningError(result.error);
      return;
    }

    Alert.alert(
      "Post opening balance?",
      "This records the balance against opening equity, not income or expense. If an opening balance already exists, the app will add a reversal and replacement; posted entries are never edited.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Post balance",
          onPress: () => {
            setOpeningSaving(true);
            setOpeningError("");
            void repository
              .setOpeningBalance({
                accountId: account.id,
                amountMinor: result.value.amountMinor,
                financialDate: result.value.financialDate,
              })
              .then(() => {
                setOpeningAccountId(null);
                setSuccessMessage(
                  "Opening balance saved. Corrections remain in the account history.",
                );
                refresh();
              })
              .catch((cause: unknown) => {
                setOpeningError(
                  cause instanceof Error
                    ? `${cause.message} You can review the amount and retry.`
                    : "The opening balance could not be saved. Review the amount and retry.",
                );
              })
              .finally(() => setOpeningSaving(false));
          },
        },
      ],
    );
  };

  const toggleActivity = async (account: AccountView): Promise<void> => {
    if (activityAccountId === account.id) {
      setActivityAccountId(null);
      return;
    }
    setActivityAccountId(account.id);
    setActivity([]);
    setActivityError("");
    setActivityLoading(true);
    try {
      const rows = await repository.accountActivity(account.id);
      setActivity(rows);
    } catch (cause) {
      setActivityError(
        cause instanceof Error
          ? cause.message
          : "Account history could not be loaded.",
      );
    } finally {
      setActivityLoading(false);
    }
  };

  const typeOptions = ACCOUNT_TYPE_OPTIONS.filter((option) => {
    if (editing === null) return true;
    return (
      option.id === "CUSTOM" ||
      classificationForAccountType(option.id) === editing.classification
    );
  });
  const isCustom = draft.type === "CUSTOM";
  const classificationLabel =
    draft.classification === "LIABILITY" ? "Liability" : "Asset";

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
          gap: theme.spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <WorkspaceHeader title="Accounts" />
        <AppText variant="caption">
          Balances are derived from posted ledger activity. Creating, editing,
          or archiving an account never changes posted history.
        </AppText>

        {successMessage ? (
          <AppText accessibilityRole="alert" color={theme.colors.primary}>
            {successMessage}
          </AppText>
        ) : null}

        {error ? (
          <Card>
            <EmptyState
              title={recovery?.title ?? "Accounts unavailable"}
              description={`${recovery?.description ?? error} Retrying reloads accounts. No saved account data or unsaved form values are changed.`}
              action={
                recovery?.retryability === "non_retryable"
                  ? <AppText variant="caption" color={theme.colors.muted}>Restore a compatible backup</AppText>
                  : <Button label="Try again" onPress={retry} />
              }
            />
          </Card>
        ) : null}

        <Button
          label="Add account"
          accessibilityLabel="Add a new account"
          onPress={openCreateForm}
        />

        {formOpen ? (
          <Card accessibilityLabel={editing ? "Edit account form" : "New account form"}>
            <AppText variant="heading" accessibilityRole="header">
              {editing ? "Edit account" : "New account"}
            </AppText>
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
            <DropdownField
              label="Account type"
              options={typeOptions}
              selectedId={draft.type}
              onSelect={(type) => {
                const classification =
                  classificationForAccountType(type) ??
                  draft.classification;
                updateDraft("type", type as ManagedAccountType);
                if (type !== "CUSTOM") {
                  updateDraft("classification", classification);
                }
              }}
            />
            {fieldErrors.type ? (
              <AppText color={theme.colors.danger}>{fieldErrors.type}</AppText>
            ) : null}
            {isCustom && editing === null ? (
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
                {editing ? (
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
            {editing === null ? (
              <>
                <DropdownField
                  label="Currency code"
                  options={ACCOUNT_CURRENCY_OPTIONS}
                  selectedId={draft.currency}
                  onSelect={(currency) => updateDraft("currency", currency)}
                />
                {fieldErrors.currency ? (
                  <AppText
                    accessibilityRole="alert"
                    color={theme.colors.danger}
                  >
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
                label={editing ? "Save account changes" : "Create account"}
                busy={saving}
                onPress={() => void saveAccount()}
              />
              <Button
                label="Cancel"
                variant="secondary"
                disabled={saving}
                onPress={closeForm}
              />
            </View>
          </Card>
        ) : null}

        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading accounts"
            style={{ margin: 24 }}
          />
        ) : null}

        {!loading && !error && data?.length === 0 ? (
          <EmptyState
            title="No accounts"
            description="Create an account to organize new activity. Existing transaction history is retained."
          />
        ) : null}

        {data?.map((account) => (
          <LedgerGroup
            key={account.id}
            title={account.name}
            description={`${accountTypeLabel(account.type)} · ${accountClassificationLabel(account.classification)} · ${account.currency}`}
            action={
              <AppText>{account.balanceLabel}</AppText>
            }
          >
            {account.availableCreditLabel ? (
              <LedgerRow>
                <View style={{ gap: theme.spacing.xs }}>
                <AppText variant="caption">
                  {account.availableCreditLabel}
                </AppText>
                <AppText variant="caption">
                  Use Card purchase for spending and Card repayment for payments.
                  Outstanding and available credit come from ledger activity.
                </AppText>
                </View>
              </LedgerRow>
            ) : null}
            <LedgerRow
              onPress={() => setSelected(selected === account.id ? null : account.id)}
              accessibilityLabel={
                selected === account.id
                  ? "Hide activity summary"
                  : "View account summary"
              }
            >
              <AppText>
                {selected === account.id ? "Hide activity summary" : "View account summary"}
              </AppText>
            </LedgerRow>
            {selected === account.id ? (
              <View>
                <LedgerRow>
                  <AppText>
                  {accountBalanceKindLabel(account.classification)}
                  : {account.balanceLabel}
                  </AppText>
                  <AppText variant="caption">
                  Activity is derived from immutable journal postings for this
                  account.
                  </AppText>
                  <AppText variant="caption">
                  Historical corrections remain traceable; posted balances are
                  never directly editable.
                  </AppText>
                </LedgerRow>
                <LedgerRow
                  onPress={() => void toggleActivity(account)}
                  accessibilityLabel={
                    activityAccountId === account.id
                      ? "Hide account history"
                      : "View account history"
                  }
                >
                  <AppText>
                    {activityAccountId === account.id
                      ? "Hide account history"
                      : "View account history"}
                  </AppText>
                </LedgerRow>
                {activityAccountId === account.id ? (
                  <View style={{ gap: theme.spacing.sm }}>
                    {activityLoading ? (
                      <ActivityIndicator accessibilityLabel="Loading account history" />
                    ) : null}
                    {activityError ? (
                      <AppText accessibilityRole="alert" color={theme.colors.danger}>
                        {activityError}
                      </AppText>
                    ) : null}
                    {!activityLoading && !activityError && activity.length === 0 ? (
                      <AppText variant="caption">
                        No posted account activity yet.
                      </AppText>
                    ) : null}
                    {activity.map((item) => (
                      <LedgerRow key={item.entryId}>
                        <AppText>
                          {journalKindLabel(item.kind)} · {item.amountLabel}
                        </AppText>
                        <AppText variant="caption">
                          {item.financialDate}
                          {item.memo ? ` · ${item.memo}` : ""}
                        </AppText>
                        {item.relationLabel ? (
                          <AppText variant="caption">
                            {item.relationLabel}
                          </AppText>
                        ) : null}
                      </LedgerRow>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
            {archiveError?.accountId === account.id ? (
              <>
                <AppText accessibilityRole="alert" color={theme.colors.danger}>
                  {archiveError.message} You can retry archiving this account.
                </AppText>
                <Button
                  label="Retry archive"
                  variant="danger"
                  onPress={() => confirmArchive(account)}
                />
              </>
            ) : null}
            {isManageableAccount(account) ? (
              <View>
                <LedgerRow
                  onPress={() =>
                    navigation.navigate("Reconciliation", {
                      accountId: account.id,
                    })
                  }
                  accessibilityLabel={`Reconcile ${account.name}`}
                >
                  <AppText>Reconcile account</AppText>
                </LedgerRow>
                {account.type === "CREDIT_CARD" &&
                account.classification === "LIABILITY" ? (
                  <LedgerRow
                    onPress={() =>
                      navigation.navigate("CreditCardStatements", {
                        accountId: account.id,
                      })
                    }
                    accessibilityLabel={`View statements and reminders for ${account.name}`}
                  >
                    <AppText>View statements and reminders</AppText>
                  </LedgerRow>
                ) : null}
                <LedgerRow
                  onPress={() => openOpeningBalanceForm(account)}
                  accessibilityLabel={`Set or correct opening balance for ${account.name}`}
                >
                  <AppText>
                    {
                    openingAccountId === account.id
                      ? "Hide opening balance form"
                      : "Set or correct opening balance"
                    }
                  </AppText>
                </LedgerRow>
                {openingAccountId === account.id ? (
                  <Card accessibilityLabel={`Opening balance form for ${account.name}`}>
                    <AppText variant="heading" accessibilityRole="header">
                      Opening balance
                    </AppText>
                    <AppText variant="caption">
                      Use a negative amount for a balance opposite the account's normal direction.
                    </AppText>
                    <Field
                      label={`Opening balance amount in ${account.currency}`}
                      value={openingAmount}
                      onChangeText={setOpeningAmount}
                      placeholder="125.00 or -125.00"
                      autoCorrect={false}
                    />
                    <Field
                      label="Opening balance date"
                      value={openingDate}
                      onChangeText={setOpeningDate}
                      placeholder="YYYY-MM-DD"
                      autoCorrect={false}
                    />
                    {openingError ? (
                      <AppText accessibilityRole="alert" color={theme.colors.danger}>
                        {openingError}
                      </AppText>
                    ) : null}
                    <Button
                      label="Post opening balance"
                      busy={openingSaving}
                      onPress={() => saveOpeningBalance(account)}
                    />
                    <Button
                      label="Cancel opening balance"
                      variant="secondary"
                      disabled={openingSaving}
                      onPress={() => setOpeningAccountId(null)}
                    />
                  </Card>
                ) : null}
                <LedgerRow
                  onPress={() => openEditForm(account)}
                  accessibilityLabel={`Edit ${account.name}`}
                >
                  <AppText>Edit account</AppText>
                </LedgerRow>
                <LedgerRow
                  onPress={() => confirmArchive(account)}
                  accessibilityLabel={`Archive ${account.name}`}
                  style={archivingId === account.id ? { opacity: 0.72 } : undefined}
                >
                  <AppText color={theme.colors.danger}>Archive account</AppText>
                </LedgerRow>
              </View>
            ) : (
              <LedgerRow separator={false}>
                <AppText>{accountClassificationLabel(account.classification)}</AppText>
                <AppText variant="caption">
                  This account type is not directly editable or archivable here.
                </AppText>
              </LedgerRow>
            )}
          </LedgerGroup>
        ))}
      </ScrollView>
    </Screen>
  );
}
