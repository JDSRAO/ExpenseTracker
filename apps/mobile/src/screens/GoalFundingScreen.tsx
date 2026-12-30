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
import type { CompoundGoalFundingInput } from "@expense/domain";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { parseExactMoney } from "../data/money";
import type { EntryOption } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "GoalFunding">;
type FundingMode = "ALLOCATION_ONLY" | "INCOME" | "TRANSFER";

function fundingIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint32Array(4);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 0x100000000);
  }
  return Array.from(bytes, (value) => value.toString(16).padStart(8, "0")).join("-");
}

export function GoalFundingScreen({ route, navigation }: Props): React.JSX.Element {
  const { goalId } = route.params;
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const [mode, setMode] = useState<FundingMode | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [incomeCategoryId, setIncomeCategoryId] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [retryKey, setRetryKey] = useState("");
  const savingRef = useRef(false);

  const load = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const goals = useRepositoryData(load, refreshToken);
  const goal = goals.data?.savingsGoals.find((item) => item.id === goalId);
  const account = goals.data?.assetAccounts.find((item) => item.id === goal?.accountId);
  const [incomeCategories, setIncomeCategories] = useState<readonly EntryOption[]>([]);

  const loadOptions = async (): Promise<void> => {
    try {
      const options = await repository.entryOptions(workspaceId);
      setIncomeCategories(options.incomeCategories);
      setIncomeCategoryId((current) => current || options.incomeCategories[0]?.id || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load funding options.");
    }
  };

  const selectMode = (nextMode: FundingMode): void => {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setReviewing(false);
    if (nextMode === "INCOME" && incomeCategories.length === 0) {
      void loadOptions();
    }
  };

  const review = (): void => {
    if (!goal || !mode) return;
    if (!account?.currency || account.scale === undefined) {
      setError("This account is unavailable. Refresh and try again.");
      return;
    }
    const amount = parseExactMoney(amountInput, account.currency, account.scale);
    if (amount.amountMinor <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (mode === "INCOME" && !incomeCategoryId) {
      setError("Choose an income category.");
      return;
    }
    if (mode === "TRANSFER" && !sourceAccountId) {
      setError("Choose a source asset account.");
      return;
    }
    if (mode === "TRANSFER" && sourceAccountId === goal.accountId) {
      setError("Choose a source account other than the goal account.");
      return;
    }
    setError("");
    setReviewing(true);
  };

  const confirm = async (): Promise<void> => {
    if (savingRef.current || !goal || !mode || !account?.currency || account.scale === undefined) return;
    const amount = parseExactMoney(amountInput, account.currency, account.scale);
    const operationKey = retryKey || fundingIdempotencyKey();
    setRetryKey(operationKey);
    savingRef.current = true;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const input: CompoundGoalFundingInput = mode === "ALLOCATION_ONLY"
        ? {
            mode,
            workspaceId,
            goalId,
            accountId: goal.accountId,
            amount,
            financialDate: new Date().toISOString().slice(0, 10),
            idempotencyKey: operationKey,
          }
        : mode === "INCOME"
          ? {
              mode,
              workspaceId,
              goalId,
              accountId: goal.accountId,
              incomeCategoryId,
              amount,
              financialDate: new Date().toISOString().slice(0, 10),
              idempotencyKey: operationKey,
            }
          : {
              mode,
              workspaceId,
              goalId,
              sourceAccountId,
              destinationAccountId: goal.accountId,
              amount,
              financialDate: new Date().toISOString().slice(0, 10),
              idempotencyKey: operationKey,
            };
      await repository.fundSavingsGoal(input);
      setReviewing(false);
      setSuccess(
        mode === "ALLOCATION_ONLY"
          ? "Funding succeeded. Existing funds earmarked; no money moved."
          : "Funding succeeded. The journal and goal allocation were committed together.",
      );
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not fund the goal.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (goals.loading) {
    return <Screen padded><AppText variant="heading">Loading goal</AppText></Screen>;
  }
  if (!goal) {
    return (
      <Screen padded>
        <EmptyState
          title="Goal unavailable"
          description="This goal could not be loaded. Try again."
          action={<Button label="Try again" onPress={goals.retry} />}
        />
      </Screen>
    );
  }

  const sourceAccounts = (goals.data?.assetAccounts ?? []).filter((item) => item.id !== goal.accountId);

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl, gap: theme.spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <Card accessibilityLabel={`Add to goal: ${goal.name}`}>
          <AppText variant="heading">{goal.name}</AppText>
          {success ? (
            <>
              <AppText color={theme.colors.success}>{success}</AppText>
              <Button label="Done" onPress={() => navigation.goBack()} />
            </>
          ) : (
            <>
              {!mode ? (
                <>
                  <AppText variant="caption" color={theme.colors.muted}>
                    Choose how to add to this goal.
                  </AppText>
                  <View style={{ gap: theme.spacing.sm }}>
                    <Button label="Allocate existing funds" onPress={() => selectMode("ALLOCATION_ONLY")} />
                    <Button label="Add income" onPress={() => selectMode("INCOME")} />
                    <Button label="Transfer money" onPress={() => selectMode("TRANSFER")} />
                  </View>
                </>
              ) : !reviewing ? (
                <>
                  <AppText variant="caption" color={theme.colors.muted}>
                    {mode === "ALLOCATION_ONLY"
                      ? "Allocate existing funds — planning earmark only; this does not move money."
                      : mode === "INCOME"
                        ? "Add income — posts income to the goal account and increases the earmark."
                        : "Transfer money — posts a same-currency transfer and increases the earmark."}
                  </AppText>
                  {mode === "INCOME" ? (
                    <DropdownField
                      label="Income category"
                      options={incomeCategories}
                      selectedId={incomeCategoryId}
                      onSelect={setIncomeCategoryId}
                      emptyMessage="No available income category."
                    />
                  ) : null}
                  {mode === "TRANSFER" ? (
                    <DropdownField
                      label="Source asset account"
                      options={sourceAccounts}
                      selectedId={sourceAccountId}
                      onSelect={setSourceAccountId}
                      emptyMessage="No other available asset account."
                    />
                  ) : null}
                  <Field
                    label="Amount to add"
                    value={amountInput}
                    onChangeText={setAmountInput}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />
                  <AppText>Ledger balance: {goal.ledgerBalanceLabel}</AppText>
                  <AppText>Shared allocations: {goal.allocatedTotalLabel}</AppText>
                  <AppText>Available to earmark: {goal.availableForIncreaseLabel}</AppText>
                  <AppText>Target remaining: {goal.targetRemainingLabel ?? "Unavailable"}</AppText>
                  {error ? <AppText color={theme.colors.danger}>{error}</AppText> : null}
                  <View style={{ gap: theme.spacing.sm }}>
                    <Button label="Review funding" onPress={review} />
                    <Button label="Cancel" variant="secondary" onPress={() => navigation.goBack()} />
                  </View>
                </>
              ) : (
                <>
                  <AppText variant="heading">Review funding</AppText>
                  <AppText>Destination: {goal.accountName}</AppText>
                  {mode === "TRANSFER" ? (
                    <AppText>
                      Source account: {sourceAccounts.find((item) => item.id === sourceAccountId)?.name ?? "Unavailable"}
                    </AppText>
                  ) : null}
                  {mode === "INCOME" ? (
                    <AppText>
                      Income category: {incomeCategories.find((item) => item.id === incomeCategoryId)?.name ?? "Unavailable"}
                    </AppText>
                  ) : null}
                  <AppText>Amount: {amountInput}</AppText>
                  <AppText>Current ledger balance: {goal.ledgerBalanceLabel}</AppText>
                  <AppText>Shared allocations: {goal.allocatedTotalLabel}</AppText>
                  <AppText>Available to earmark: {goal.availableForIncreaseLabel}</AppText>
                  <AppText>Target remaining: {goal.targetRemainingLabel ?? "Unavailable"}</AppText>
                  <AppText variant="caption" color={theme.colors.muted}>
                    {mode === "ALLOCATION_ONLY"
                      ? "This allocation changes earmarks only and does not move money."
                      : "This action posts ledger activity and then updates the goal allocation together."}
                  </AppText>
                  {error ? <AppText color={theme.colors.danger}>{error}</AppText> : null}
                  <View style={{ gap: theme.spacing.sm }}>
                    <Button
                      label={saving ? "Saving..." : "Confirm funding"}
                      accessibilityLabel={error ? "Retry funding" : "Confirm funding"}
                      onPress={() => void confirm()}
                      disabled={saving}
                      busy={saving}
                    />
                    <Button
                      label="Back"
                      variant="secondary"
                      onPress={() => setReviewing(false)}
                      disabled={saving}
                    />
                  </View>
                </>
              )}
            </>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}
