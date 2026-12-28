import { AppText, Button, LedgerGroup, LedgerRow, Screen, useTheme } from "@expense/ui";
import type { CurrencyChangeStatus } from "@expense/database";
import type { DateFormat, FirstDayOfWeek, NumberFormatPreset } from "@expense/domain";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import {
  PixelRatio,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { currencyScale } from "@expense/validation";
import { CurrencyPicker } from "../components/CurrencyPicker";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  formatCalendarDate,
  formatMinorAmount,
  weeklyBudgetRange,
} from "../data/displayFormat";
import type { AccountView, BudgetView } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type LoadState<T> =
  | { status: "loading" }
  | { status: "loaded"; items: readonly T[] }
  | { status: "error"; message: string };

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

type CurrencyStatusState =
  | { status: "loading" }
  | { status: "loaded"; value: CurrencyChangeStatus }
  | { status: "error"; message: string };

const BLOCKING_TABLE_LABELS: Record<string, string> = {
  transactions: "Transactions",
  journal_entries: "Journal entries",
  journal_postings: "Journal postings",
  import_batches: "Import batches",
  refund_relations: "Refund links",
  budgets: "Budgets",
};

function blockingTableLabel(table: string): string {
  return BLOCKING_TABLE_LABELS[table] ?? table.replace(/_/g, " ");
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function messageFrom(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function accountSummary(state: LoadState<AccountView>): string {
  if (state.status === "loading") return "Loading…";
  if (state.status === "error") return state.message;
  if (state.items.length === 0) return "No accounts yet";
  const liabilities = state.items.filter(
    (account) => account.classification === "LIABILITY",
  ).length;
  const parts = [plural(state.items.length, "account")];
  if (liabilities > 0) {
    parts.push(plural(liabilities, "liability", "liabilities"));
  }
  return parts.join(" · ");
}

function budgetSummary(state: LoadState<BudgetView>): string {
  if (state.status === "loading") return "Loading…";
  if (state.status === "error") return state.message;
  if (state.items.length === 0) return "No budgets yet";
  return plural(state.items.length, "budget");
}

export function WorkspaceSettingsScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const wideLayout = width >= 768 && fontScale < 1.3;
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspace, workspaceId, refreshToken, reload } = useFinance();
  const [accountState, setAccountState] = useState<LoadState<AccountView>>({
    status: "loading",
  });
  const [budgetState, setBudgetState] = useState<LoadState<BudgetView>>({
    status: "loading",
  });
  const [accountAttempt, setAccountAttempt] = useState(0);
  const [budgetAttempt, setBudgetAttempt] = useState(0);
  const [currencyState, setCurrencyState] = useState<CurrencyStatusState>({
    status: "loading",
  });
  const [currencyAttempt, setCurrencyAttempt] = useState(0);
  const [picking, setPicking] = useState(false);
  const [pendingCurrency, setPendingCurrency] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [changeError, setChangeError] = useState("");
  const [changedTo, setChangedTo] = useState<string | null>(null);
  const [showBlockingItems, setShowBlockingItems] = useState(false);
  const { dateFormat, numberFormat, firstDayOfWeek } = workspace;
  const [formats, setFormats] = useState<DisplayFormats>({
    dateFormat,
    numberFormat,
    firstDayOfWeek,
  });
  const [savingFormats, setSavingFormats] = useState(false);
  const [formatError, setFormatError] = useState("");

  // Keep the selection in step with the saved workspace after a reload.
  useEffect(() => {
    setFormats({ dateFormat, numberFormat, firstDayOfWeek });
  }, [dateFormat, numberFormat, firstDayOfWeek]);

  useEffect(() => {
    let active = true;
    setCurrencyState({ status: "loading" });
    void repository
      .getCurrencyChangeStatus(workspaceId)
      .then((value) => {
        if (active) setCurrencyState({ status: "loaded", value });
      })
      .catch((cause: unknown) => {
        if (active) {
          setCurrencyState({
            status: "error",
            message: messageFrom(cause, "Could not check the currency lock."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [currencyAttempt, refreshToken, repository, workspaceId]);

  // Accounts and budgets load independently so each row can show its own error and retry.
  useEffect(() => {
    let active = true;
    setAccountState({ status: "loading" });
    void repository
      .accounts(workspaceId)
      .then((items) => {
        if (active) setAccountState({ status: "loaded", items });
      })
      .catch((cause: unknown) => {
        if (active) {
          setAccountState({
            status: "error",
            message: messageFrom(cause, "Could not load accounts."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [accountAttempt, refreshToken, repository, workspaceId]);

  useEffect(() => {
    let active = true;
    setBudgetState({ status: "loading" });
    void repository
      .budgets(workspaceId)
      .then((items) => {
        if (active) setBudgetState({ status: "loaded", items });
      })
      .catch((cause: unknown) => {
        if (active) {
          setBudgetState({
            status: "error",
            message: messageFrom(cause, "Could not load budgets."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [budgetAttempt, refreshToken, repository, workspaceId]);

  const openReconciliation = (): void => {
    if (accountState.status === "loading") return;
    if (accountState.status === "loaded" && accountState.items.length === 1) {
      navigation.navigate("Reconciliation", { accountId: accountState.items[0]!.id });
    } else {
      navigation.navigate("Tabs", { screen: "Accounts" });
    }
  };

  // The status count includes archived accounts, matching what the retag transaction changes.
  const accountCount =
    currencyState.status === "loaded" ? currencyState.value.accountCount : null;

  const confirmCurrencyChange = async (): Promise<void> => {
    if (pendingCurrency === null || changing) return;
    setChanging(true);
    setChangeError("");
    setChangedTo(null);
    try {
      await repository.changeWorkspaceCurrency(workspaceId, pendingCurrency);
    } catch (cause) {
      setChanging(false);
      setChangeError(messageFrom(cause, "Could not change the currency."));
      return;
    }
    setChanging(false);
    setChangedTo(pendingCurrency);
    setPendingCurrency(null);
    try {
      await reload();
    } catch {
      setChangeError("Currency changed, but the workspace could not refresh. Reopen this screen.");
    }
  };

  const cancelCurrencyChange = (): void => {
    setPendingCurrency(null);
    setChangeError("");
  };

  // Each choice saves immediately. On failure the previous selection comes back and the error shows.
  const chooseFormat = async (next: DisplayFormats): Promise<void> => {
    if (savingFormats) return;
    if (
      next.dateFormat === formats.dateFormat &&
      next.numberFormat === formats.numberFormat &&
      next.firstDayOfWeek === formats.firstDayOfWeek
    ) {
      return;
    }
    const previous = formats;
    setFormats(next);
    setSavingFormats(true);
    setFormatError("");
    try {
      await repository.updateWorkspaceDisplayFormats(workspaceId, next);
    } catch (cause) {
      setFormats(previous);
      setSavingFormats(false);
      setFormatError(`Formats were not changed. ${messageFrom(cause, "Could not save formats.")}`);
      return;
    }
    setSavingFormats(false);
    try {
      await reload();
    } catch {
      setFormatError("Formats saved, but the workspace could not refresh. Reopen this screen.");
    }
  };

  const accountSummaryText = accountSummary(accountState);
  const budgetSummaryText = budgetSummary(budgetState);

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          flexDirection: wideLayout ? "row" : "column",
          flexWrap: wideLayout ? "wrap" : "nowrap",
          columnGap: wideLayout ? theme.spacing.lg : undefined,
          rowGap: theme.spacing.md,
        }}
      >
        <WorkspaceHeader />

        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="heading" accessibilityRole="header">
            Active workspace
          </AppText>
          <AppText>{`${workspace.name} · ${workspace.currency}`}</AppText>
        </View>

        <LedgerGroup
          title="Currency"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <View style={{ gap: theme.spacing.sm, padding: theme.spacing.md }}>
            {currencyState.status === "loading" ? (
              <AppText variant="caption" color={theme.colors.muted}>
                Checking currency lock…
              </AppText>
            ) : null}

            {currencyState.status === "error" ? (
              <>
                <AppText color={theme.colors.danger}>
                  {`Could not check the currency lock. ${currencyState.message}`}
                </AppText>
                <Button
                  label="Retry currency status"
                  variant="secondary"
                  onPress={() => setCurrencyAttempt((value) => value + 1)}
                />
              </>
            ) : null}

            {currencyState.status === "loaded" && currencyState.value.locked ? (
              <>
                <AppText variant="caption" color={theme.colors.muted}>
                  {`Currency is locked because this workspace has ${currencyState.value.financialRecordCount} financial records.`}
                </AppText>
                <Button
                  label="Change currency"
                  variant="secondary"
                  disabled
                  onPress={() => undefined}
                />
                <Button
                  label="View blocking items"
                  variant="secondary"
                  onPress={() => setShowBlockingItems((value) => !value)}
                />
                {showBlockingItems
                  ? currencyState.value.blockingItems.map((item) => (
                      <AppText key={item.table} variant="caption">
                        {`${blockingTableLabel(item.table)} · ${item.count}`}
                      </AppText>
                    ))
                  : null}
              </>
            ) : null}

            {currencyState.status === "loaded" && !currencyState.value.locked ? (
              <>
                {pendingCurrency === null && !picking ? (
                  <Button
                    label="Change currency"
                    variant="secondary"
                    onPress={() => setPicking(true)}
                  />
                ) : null}

                {picking ? (
                  <CurrencyPicker
                    value={workspace.currency}
                    numberFormat={workspace.numberFormat}
                    onChange={(code) => {
                      setPicking(false);
                      setChangedTo(null);
                      setChangeError("");
                      setPendingCurrency(code);
                    }}
                  />
                ) : null}

                {pendingCurrency !== null ? (
                  <>
                    <AppText>
                      {accountCount === null
                        ? `Change workspace currency from ${workspace.currency} to ${pendingCurrency}. Counting accounts…`
                        : `Change workspace currency from ${workspace.currency} to ${pendingCurrency}? ${plural(accountCount, "account")} will be retagged.`}
                    </AppText>
                    {changeError !== "" ? (
                      <AppText color={theme.colors.danger}>
                        {`Currency was not changed. ${changeError}`}
                      </AppText>
                    ) : null}
                    <Button
                      label={changeError !== "" ? "Retry currency change" : "Confirm currency change"}
                      disabled={changing || accountCount === null}
                      onPress={() => void confirmCurrencyChange()}
                    />
                    <Button
                      label="Cancel currency change"
                      variant="secondary"
                      onPress={cancelCurrencyChange}
                    />
                    {changing ? (
                      <AppText variant="caption" color={theme.colors.muted}>
                        Saving currency change…
                      </AppText>
                    ) : null}
                  </>
                ) : null}

                {changedTo !== null ? (
                  <AppText variant="caption" color={theme.colors.muted}>
                    {`Workspace currency changed to ${changedTo}.`}
                  </AppText>
                ) : null}
              </>
            ) : null}
          </View>
        </LedgerGroup>

        <LedgerGroup
          title="Formats"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <View style={{ gap: theme.spacing.md, padding: theme.spacing.md }}>
            <FormatRadioGroup
              title="Date format"
              options={DATE_FORMAT_OPTIONS}
              selected={formats.dateFormat}
              disabled={savingFormats}
              onSelect={(value) => void chooseFormat({ ...formats, dateFormat: value })}
            />
            <FormatRadioGroup
              title="Number preset"
              options={NUMBER_PRESET_OPTIONS}
              selected={formats.numberFormat}
              disabled={savingFormats}
              onSelect={(value) => void chooseFormat({ ...formats, numberFormat: value })}
            />
            <FormatRadioGroup
              title="First day of week"
              options={FIRST_DAY_OPTIONS}
              selected={formats.firstDayOfWeek}
              disabled={savingFormats}
              onSelect={(value) => void chooseFormat({ ...formats, firstDayOfWeek: value })}
            />

            <View
              accessibilityLiveRegion="polite"
              style={{
                gap: theme.spacing.xs,
                padding: theme.spacing.sm,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surface,
              }}
            >
              <AppText variant="caption" color={theme.colors.muted}>
                {`Preview: ${formatCalendarDate(PREVIEW_DATE, formats.dateFormat)} · ${formatMinorAmount(PREVIEW_AMOUNT_MINOR, currencyScale(workspace.currency), formats.numberFormat)}`}
              </AppText>
            </View>

            {formats.firstDayOfWeek === "sunday" ? (
              <AppText variant="caption" color={theme.colors.muted}>
                {weeklyNote(formats.dateFormat)}
              </AppText>
            ) : null}

            {savingFormats ? (
              <AppText variant="caption" color={theme.colors.muted}>
                Saving formats…
              </AppText>
            ) : null}
            {formatError !== "" ? (
              <AppText color={theme.colors.danger}>{formatError}</AppText>
            ) : null}
          </View>
        </LedgerGroup>

        <LedgerGroup
          title="Money"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <RowWithAction
            icon="wallet-outline"
            title="Accounts"
            summary={accountSummaryText}
            accessibilityLabel={`Accounts, ${accountSummaryText}`}
            onPress={() => navigation.navigate("Tabs", { screen: "Accounts" })}
            addLabel="Add account"
            onAdd={() => navigation.navigate("AccountEditor", {})}
          />
          {accountState.status === "error" ? (
            <Button
              label="Retry accounts"
              accessibilityLabel="Retry accounts"
              variant="secondary"
              onPress={() => setAccountAttempt((value) => value + 1)}
            />
          ) : null}
          <RowWithAction
            icon="chart-pie"
            title="Budgets"
            summary={budgetSummaryText}
            accessibilityLabel={`Budgets, ${budgetSummaryText}`}
            onPress={() => navigation.navigate("Tabs", { screen: "Budgets" })}
            addLabel="Add budget"
            onAdd={() => navigation.navigate("BudgetEditor", {})}
          />
          {budgetState.status === "error" ? (
            <Button
              label="Retry budgets"
              accessibilityLabel="Retry budgets"
              variant="secondary"
              onPress={() => setBudgetAttempt((value) => value + 1)}
            />
          ) : null}
          <SettingsRow
            icon="flag-outline"
            title="Goals"
            summary="Savings targets and progress"
            onPress={() => navigation.navigate("Goals")}
          />
        </LedgerGroup>

        <LedgerGroup
          title="Setup"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <SettingsRow
            icon="shape-outline"
            title="Categories"
            summary="Income and expense categories"
            onPress={() => navigation.navigate("Categories")}
          />
          <SettingsRow
            icon="credit-card-outline"
            title="Payment modes"
            summary="Cards, wallets and bank modes"
            onPress={() => navigation.navigate("PaymentModes")}
          />
          <SettingsRow
            icon="repeat"
            title="Recurring"
            summary="Scheduled and repeating transactions"
            onPress={() => navigation.navigate("RecurringTransactions")}
          />
        </LedgerGroup>

        <LedgerGroup
          title="Planning"
          style={
            wideLayout
              ? { flexGrow: 1, flexBasis: "48%", maxWidth: "48%" }
              : undefined
          }
        >
          <SettingsRow
            icon="scale-balance"
            title="Reconciliation"
            summary={
              accountState.status === "loading"
                ? "Loading accounts…"
                : "Match account balances with statements"
            }
            accessibilityHint={
              accountState.status === "loading" ? "Loading accounts" : undefined
            }
            disabled={accountState.status === "loading"}
            onPress={openReconciliation}
          />
        </LedgerGroup>
      </ScrollView>
    </Screen>
  );
}

type SettingsRowProps = {
  icon: IconName;
  title: string;
  summary: string;
  accessibilityLabel?: string | undefined;
  accessibilityHint?: string | undefined;
  disabled?: boolean | undefined;
  onPress: () => void;
};

function SettingsRow({
  icon,
  title,
  summary,
  accessibilityLabel,
  accessibilityHint,
  disabled,
  onPress,
}: SettingsRowProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <LedgerRow
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? `${title}, ${summary}`}
      {...(accessibilityHint !== undefined ? { accessibilityHint } : {})}
      {...(disabled !== undefined ? { disabled } : {})}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: theme.spacing.md,
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={24}
          color={theme.colors.primary}
          accessible={false}
          importantForAccessibility="no"
        />
        <View style={{ flex: 1, gap: theme.spacing.xs }}>
          <AppText>{title}</AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {summary}
          </AppText>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={22}
          color={theme.colors.muted}
          accessible={false}
          importantForAccessibility="no"
        />
      </View>
    </LedgerRow>
  );
}

type DisplayFormats = {
  dateFormat: DateFormat;
  numberFormat: NumberFormatPreset;
  firstDayOfWeek: FirstDayOfWeek;
};

type FormatOption<T extends string> = { value: T; label: string };

const DATE_FORMAT_OPTIONS: readonly FormatOption<DateFormat>[] = [
  { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
  { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
  { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
];

const NUMBER_PRESET_OPTIONS: readonly FormatOption<NumberFormatPreset>[] = [
  { value: "indian", label: "Indian" },
  { value: "international", label: "International" },
  { value: "european", label: "European" },
];

const FIRST_DAY_OPTIONS: readonly FormatOption<FirstDayOfWeek>[] = [
  { value: "monday", label: "Monday" },
  { value: "sunday", label: "Sunday" },
];

// Fixed sample for the live preview; the amount is only a display sample, not a workspace value.
// Its decimals follow the workspace currency scale (for example JPY has none).
const PREVIEW_DATE = "2025-03-07";
const PREVIEW_AMOUNT_MINOR = 123456789;

// Weekly budgets use the ledger's UTC calendar, so "today" is taken in UTC to match.
function weeklyNote(dateFormat: DateFormat): string {
  const { start, end } = weeklyBudgetRange(new Date().toISOString().slice(0, 10));
  return `Weekly budgets run Monday to Sunday. This week: ${formatCalendarDate(start, dateFormat)} to ${formatCalendarDate(end, dateFormat)}.`;
}

type FormatRadioGroupProps<T extends string> = {
  title: string;
  options: readonly FormatOption<T>[];
  selected: T;
  disabled: boolean;
  onSelect: (value: T) => void;
};

function FormatRadioGroup<T extends string>({
  title,
  options,
  selected,
  disabled,
  onSelect,
}: FormatRadioGroupProps<T>): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption" color={theme.colors.muted}>
        {title}
      </AppText>
      {options.map((option) => {
        const checked = option.value === selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${title}: ${option.label}`}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onSelect(option.value)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: theme.spacing.sm,
              minHeight: 44,
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <MaterialCommunityIcons
              name={checked ? "radiobox-marked" : "radiobox-blank"}
              size={22}
              color={checked ? theme.colors.primary : theme.colors.muted}
              accessible={false}
              importantForAccessibility="no"
            />
            <AppText>{option.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

type RowWithActionProps = SettingsRowProps & {
  addLabel: string;
  onAdd: () => void;
};

function RowWithAction({
  addLabel,
  onAdd,
  ...rowProps
}: RowWithActionProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
      <View style={{ flex: 1 }}>
        <SettingsRow {...rowProps} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        onPress={onAdd}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.primary,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <MaterialCommunityIcons
          name="plus"
          size={22}
          color={theme.colors.onPrimary}
          accessible={false}
          importantForAccessibility="no"
        />
      </Pressable>
    </View>
  );
}
