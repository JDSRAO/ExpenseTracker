import {
  AppText,
  Button,
  Card,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView } from "react-native";
import { currencyScale } from "@expense/validation";
import { parseExactMoney } from "../data/money";
import type { EntryOption } from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "FastEntry">;

export function FastEntryScreen({ navigation }: Props): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspaceId, refresh, workspace } = useFinance();
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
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
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const options = await repository.entryOptions(workspaceId);
      setAccounts(options.accounts);
      setIncomeCategories(options.incomeCategories);
      setExpenseCategories(options.expenseCategories);
      setPaymentModes(options.paymentModes);
      setAccountId(options.accounts[0]?.id ?? "");
      setCategoryId(options.expenseCategories[0]?.id ?? "");
      setPaymentModeId(options.paymentModes[0]?.id ?? "");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not load entry choices.",
      );
    } finally {
      setLoadingOptions(false);
    }
  }, [repository, workspaceId]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  const submit = async (): Promise<void> => {
    setSaving(true);
    setError("");
    try {
      const parsed = parseExactMoney(
        amount,
        workspace.currency,
        currencyScale(workspace.currency),
      );
      if (accountId === "" || categoryId === "" || paymentModeId === "") {
        throw new Error("Choose an account, category, and payment mode.");
      }
      const transaction = await repository.addTransaction({
        workspaceId,
        type,
        amountMinor: parsed.amountMinor,
        currency: parsed.currency,
        scale: parsed.scale,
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
      setError(
        cause instanceof Error
          ? cause.message
          : "The transaction could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen padded={false}>
      <ScrollView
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
            onPress={() => {
              setType("expense");
              setCategoryId(expenseCategories[0]?.id ?? "");
            }}
          />
          <Choice
            selected={type === "income"}
            label="Income"
            onPress={() => {
              setType("income");
              setCategoryId(incomeCategories[0]?.id ?? "");
            }}
          />
        </Row>
        <Field
          label={`Amount (${workspace.currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={error.toLowerCase().includes("amount") ? error : ""}
        />
        <Field
          label="Description or merchant"
          value={merchant}
          onChangeText={setMerchant}
          autoCapitalize="sentences"
        />
        <Field
          label="Financial date (YYYY-MM-DD)"
          value={date}
          onChangeText={setDate}
          keyboardType="numbers-and-punctuation"
        />
        <Picker
          label="Category"
          values={type === "income" ? incomeCategories : expenseCategories}
          selected={categoryId}
          onSelect={setCategoryId}
        />
        <Picker
          label="Account"
          values={accounts}
          selected={accountId}
          onSelect={setAccountId}
        />
        <Picker
          label="Payment mode"
          values={paymentModes}
          selected={paymentModeId}
          onSelect={setPaymentModeId}
        />
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
        />
        {error ? (
          <AppText variant="caption" color={theme.colors.danger}>
            {error}
          </AppText>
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

function Picker({
  label,
  values,
  selected,
  onSelect,
}: {
  label: string;
  values: readonly EntryOption[];
  selected: string;
  onSelect: (value: string) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const selectedName =
    values.find((value) => value.id === selected)?.name ?? "";
  return (
    <Card accessibilityLabel={`${label}: ${selectedName}`}>
      <AppText variant="caption">{label}</AppText>
      <Row
        style={{ flexWrap: "wrap", justifyContent: "flex-start", marginTop: 8 }}
      >
        {values.map((value) => (
          <Pressable
            key={value.id}
            accessibilityRole="button"
            accessibilityState={{ selected: value.id === selected }}
            accessibilityLabel={`Choose ${value.name}`}
            onPress={() => onSelect(value.id)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: theme.radius.pill,
              borderWidth: 1,
              borderColor:
                value.id === selected
                  ? theme.colors.primary
                  : theme.colors.border,
              backgroundColor:
                value.id === selected
                  ? theme.colors.surfaceStrong
                  : theme.colors.surface,
            }}
          >
            <AppText variant="caption">{value.name}</AppText>
          </Pressable>
        ))}
      </Row>
    </Card>
  );
}
