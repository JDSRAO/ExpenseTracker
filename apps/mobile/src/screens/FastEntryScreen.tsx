import {
  AppText,
  Button,
  DropdownField,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { currencyScale } from "@expense/validation";
import type { EntryOption } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import {
  dateAfterPickerChange,
  dateForFinancialDate,
  formatLocalFinancialDate,
  sortEntryOptionsAlphabetically,
  validCategoryId,
} from "./entryForm";
import {
  classifyEntryRepositoryError,
  firstInvalidEntryField,
  validateEntryForm,
  type EntryField,
  type EntryFieldErrors,
} from "./entryFormValidation";

type Props = NativeStackScreenProps<RootStackParamList, "FastEntry">;

export function FastEntryScreen({ navigation }: Props): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspaceId, refresh, workspace } = useFinance();
  const [type, setType] = useState<"expense" | "income">("expense");
  const typeRef = useRef(type);
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState(() => formatLocalFinancialDate(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerDraft, setDatePickerDraft] = useState(() =>
    dateForFinancialDate(date),
  );
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [paymentModeId, setPaymentModeId] = useState("");
  const [accounts, setAccounts] = useState<readonly EntryOption[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<
    readonly EntryOption[]
  >([]);
  const [expenseCategories, setExpenseCategories] = useState<
    readonly EntryOption[]
  >([]);
  const [paymentModes, setPaymentModes] = useState<readonly EntryOption[]>([]);
  const [activePaymentModes, setActivePaymentModes] = useState<
    readonly EntryOption[]
  >([]);
  const [note, setNote] = useState("");
  const [generalError, setGeneralError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<EntryFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const fieldAnchors = useRef<
    Partial<Record<EntryField, React.ElementRef<typeof View>>>
  >({});
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const firstInvalidField = firstInvalidEntryField(fieldErrors);
  useEffect(() => {
    if (!firstInvalidField) return;
    if (keyboardVisible) {
      Keyboard.dismiss();
      return;
    }

    const anchor = fieldAnchors.current[firstInvalidField];
    const scrollView = scrollRef.current;
    if (!anchor || !scrollView) return;

    const frame = requestAnimationFrame(() => {
      anchor.measureLayout(
        scrollView,
        (_x, y) => scrollView.scrollTo({ y: Math.max(0, y - 16), animated: true }),
        () => undefined,
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [fieldErrors, firstInvalidField, keyboardVisible]);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const options = await repository.entryOptions(workspaceId);
      setAccounts(options.accounts);
      setIncomeCategories(options.incomeCategories);
      setExpenseCategories(options.expenseCategories);
      // Entry options are fetched from the active-mode repository contract.
      const activeModes = options.paymentModes.filter(
        (mode) => mode.active !== false,
      );
      setPaymentModes(activeModes);
      setActivePaymentModes(activeModes);
      setAccountId(options.accounts[0]?.id ?? "");
      setCategoryId(
        validCategoryId(
          "",
          typeRef.current === "income"
            ? options.incomeCategories
            : options.expenseCategories,
        ),
      );
      setPaymentModeId((current) =>
        activeModes.some((mode) => mode.id === current)
          ? current
          : activeModes[0]?.id ?? "",
      );
    } catch (cause) {
      setGeneralError(
        cause instanceof Error
          ? cause.message
          : "Could not load entry choices.",
      );
    } finally {
      setLoadingOptions(false);
    }
  }, [repository, workspaceId]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      void loadOptions();
    });
    return unsubscribe;
  }, [loadOptions, navigation]);

  const activeCategories =
    type === "income" ? incomeCategories : expenseCategories;
  const sortedCategories = useMemo(
    () => sortEntryOptionsAlphabetically(activeCategories),
    [activeCategories],
  );
  const sortedAccounts = useMemo(
    () => sortEntryOptionsAlphabetically(accounts),
    [accounts],
  );
  const sortedPaymentModes = useMemo(
    () => sortEntryOptionsAlphabetically(activePaymentModes),
    [activePaymentModes],
  );

  const submit = async (): Promise<void> => {
    setGeneralError("");
    const validation = validateEntryForm({
      amount,
      currency: workspace.currency,
      scale: currencyScale(workspace.currency),
      merchant,
      date,
      categoryId,
      accountId,
      paymentModeId,
      categories: activeCategories,
      accounts,
      paymentModes,
    });
    setFieldErrors(validation.errors);
    if (firstInvalidEntryField(validation.errors)) {
      Keyboard.dismiss();
      return;
    }
    if (validation.amountMinor === undefined) return;

    setSaving(true);
    try {
      const transaction = await repository.addTransaction({
        workspaceId,
        type,
        amountMinor: validation.amountMinor,
        currency: workspace.currency,
        scale: currencyScale(workspace.currency),
        merchant,
        date,
        categoryId,
        accountId,
        paymentModeId,
        note,
      });
      refresh();
      navigation.replace("TransactionDetail", {
        transactionId: transaction.id,
      });
    } catch (cause) {
      const failure = classifyEntryRepositoryError(cause);
      if (failure.kind === "field") {
        setFieldErrors(failure.errors);
        setGeneralError("");
        Keyboard.dismiss();
      } else {
        setFieldErrors({});
        setGeneralError(failure.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const changeType = (nextType: "expense" | "income"): void => {
    const categories =
      nextType === "income" ? incomeCategories : expenseCategories;
    typeRef.current = nextType;
    setType(nextType);
    setCategoryId((current) => validCategoryId(current, categories));
  };

  const openDatePicker = (): void => {
    setDatePickerDraft(dateForFinancialDate(date));
    setShowDatePicker(true);
  };

  const handleDatePickerChange = (
    eventType: string,
    selectedDate?: Date,
  ): void => {
    if (Platform.OS === "ios") {
      if (eventType === "set" && selectedDate) {
        setDatePickerDraft(selectedDate);
      }
      return;
    }
    setShowDatePicker(false);
    setDate(dateAfterPickerChange(date, eventType, selectedDate));
  };

  const setFieldAnchor = (
    field: EntryField,
    node: React.ElementRef<typeof View> | null,
  ): void => {
    if (node) fieldAnchors.current[field] = node;
    else delete fieldAnchors.current[field];
  };

  return (
    <Screen padded={false}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 64 }}
      >
        <AppText variant="title" accessibilityRole="header">
          Fast transaction entry
        </AppText>
        <AppText variant="caption">
          The transaction and balanced journal are posted together in one local
          SQLite transaction.
        </AppText>
        <Row style={{ marginVertical: 16, justifyContent: "flex-start" }}>
          <Choice
            selected={type === "expense"}
            label="Expense"
            onPress={() => changeType("expense")}
          />
          <Choice
            selected={type === "income"}
            label="Income"
            onPress={() => changeType("income")}
          />
        </Row>
        <View
          ref={(node) => setFieldAnchor("amount", node)}
          collapsable={false}
        >
          <Field
            label={`Amount (${workspace.currency})`}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            {...(fieldErrors.amount
              ? {
                  error: fieldErrors.amount,
                  accessibilityHint: fieldErrors.amount,
                }
              : {})}
          />
        </View>
        <View
          ref={(node) => setFieldAnchor("merchant", node)}
          collapsable={false}
        >
          <Field
            label="Description or merchant"
            value={merchant}
            onChangeText={setMerchant}
            autoCapitalize="sentences"
            {...(fieldErrors.merchant
              ? {
                  error: fieldErrors.merchant,
                  accessibilityHint: fieldErrors.merchant,
                }
              : {})}
          />
        </View>
        <View
          ref={(node) => setFieldAnchor("date", node)}
          collapsable={false}
        >
          <ViewDateControl
            date={date}
            onOpen={openDatePicker}
            expanded={showDatePicker}
            error={fieldErrors.date}
          />
          <InlineFieldError message={fieldErrors.date} />
        </View>
        {showDatePicker && Platform.OS === "ios" ? (
          <Modal
            animationType="slide"
            presentationStyle="pageSheet"
            visible
            onRequestClose={() => setShowDatePicker(false)}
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
                  label="Cancel date"
                  variant="secondary"
                  onPress={() => setShowDatePicker(false)}
                />
                <Button
                  label="Done"
                  onPress={() => {
                    setDate(formatLocalFinancialDate(datePickerDraft));
                    setShowDatePicker(false);
                  }}
                />
              </Row>
              <DateTimePicker
                mode="date"
                display="spinner"
                value={datePickerDraft}
                onChange={(event, selectedDate) =>
                  handleDatePickerChange(event.type, selectedDate)
                }
              />
            </View>
          </Modal>
        ) : showDatePicker ? (
          <DateTimePicker
            mode="date"
            display="default"
            value={dateForFinancialDate(date)}
            onChange={(event, selectedDate) =>
              handleDatePickerChange(event.type, selectedDate)
            }
          />
        ) : null}
        <View
          ref={(node) => setFieldAnchor("category", node)}
          collapsable={false}
        >
          <DropdownField
            label="Category"
            options={sortedCategories}
            selectedId={categoryId}
            onSelect={setCategoryId}
            disabled={loadingOptions}
            emptyMessage={
              loadingOptions
                ? "Loading categories…"
                : "No categories available."
            }
          />
          <InlineFieldError message={fieldErrors.category} />
        </View>
        <View
          ref={(node) => setFieldAnchor("account", node)}
          collapsable={false}
        >
          <DropdownField
            label="Account"
            options={sortedAccounts}
            selectedId={accountId}
            onSelect={setAccountId}
            disabled={loadingOptions}
            emptyMessage={
              loadingOptions ? "Loading accounts…" : "No accounts available."
            }
          />
          <InlineFieldError message={fieldErrors.account} />
        </View>
        <View
          ref={(node) => setFieldAnchor("paymentMode", node)}
          collapsable={false}
        >
          <DropdownField
            label="Payment mode"
            options={sortedPaymentModes}
            selectedId={paymentModeId}
            onSelect={setPaymentModeId}
            disabled={loadingOptions}
            emptyMessage={
              loadingOptions
                ? "Loading payment modes…"
                : activePaymentModes.length === 0
                  ? "No payment modes available."
                  : "No active payment modes available. Add a payment mode first."
            }
          />
          <InlineFieldError message={fieldErrors.paymentMode} />
        </View>
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />
        {generalError ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            style={{ color: theme.colors.danger }}
          >
            {generalError}
          </Text>
        ) : null}
        <Button
          label="Save transaction offline"
          busy={saving || loadingOptions}
          disabled={loadingOptions || accounts.length === 0}
          onPress={() => void submit()}
        />
        <Button
          label="Cancel"
          variant="secondary"
          onPress={() => {
            if (amount || merchant || note) {
              Alert.alert(
                "Discard entry?",
                "Your unsaved transaction will be lost.",
                [
                  { text: "Keep editing", style: "cancel" },
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () => navigation.goBack(),
                  },
                ],
              );
            } else navigation.goBack();
          }}
        />
      </ScrollView>
    </Screen>
  );
}

function ViewDateControl({
  date,
  onOpen,
  expanded,
  error,
}: {
  date: string;
  onOpen: () => void;
  expanded: boolean;
  error: string | undefined;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Financial date: ${date}. Choose date${
        error ? `. Error: ${error}` : ""
      }`}
      accessibilityHint={error}
      accessibilityState={{ expanded }}
      onPress={onOpen}
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.md,
        marginBottom: theme.spacing.md,
        borderWidth: 1,
        borderColor: error ? theme.colors.danger : theme.colors.border,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
      }}
    >
      <View
        accessible={false}
        style={{
          width: 36,
          height: 36,
          borderRadius: theme.radius.sm,
          backgroundColor: theme.colors.surfaceStrong,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons
          name="calendar-month-outline"
          size={20}
          color={theme.colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="caption" color={theme.colors.muted}>
          Financial date
        </AppText>
        <AppText>{date}</AppText>
      </View>
    </Pressable>
  );
}

function InlineFieldError({
  message,
}: {
  message: string | undefined;
}): React.JSX.Element | null {
  const { theme } = useTheme();
  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={{ color: theme.colors.danger, marginBottom: theme.spacing.md }}
    >
      {message}
    </Text>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Button
      label={label}
      variant={selected ? "primary" : "secondary"}
      onPress={onPress}
    />
  );
}
