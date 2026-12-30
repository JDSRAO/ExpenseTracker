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
import { Alert, ScrollView, View } from "react-native";
import { formatMoneyInput, parseExactMoney, parseExactMoneyAllowZero } from "../data/money";
import type { EntryOption, SavingsGoalView, DebtGoalView } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "GoalEditor">;

type Draft = {
  name: string;
  accountId: string;
  targetInput: string;
  allocationInput: string;
  targetDate: string;
};

function createDraft(kind: "savings" | "debt"): Draft {
  return {
    name: "",
    accountId: "",
    targetInput: "",
    allocationInput: kind === "savings" ? "0" : "",
    targetDate: "",
  };
}

function draftFromGoal(
  kind: "savings" | "debt",
  goal: SavingsGoalView | DebtGoalView,
  scale: number,
): Draft {
  if (kind === "savings") {
    const savings = goal as SavingsGoalView;
    return {
      name: savings.name,
      accountId: savings.accountId,
      targetInput: formatMoneyInput(savings.targetAmountMinor, scale),
      allocationInput: "",
      targetDate: savings.targetDate ?? "",
    };
  }
  const debt = goal as DebtGoalView;
  return {
    name: debt.name,
    accountId: debt.accountId,
    targetInput: formatMoneyInput(debt.targetBalanceMinor, scale),
    allocationInput: "",
    targetDate: debt.targetDate ?? "",
  };
}

function draftsMatch(left: Draft, right: Draft): boolean {
  return left.name === right.name &&
    left.accountId === right.accountId &&
    left.targetInput === right.targetInput &&
    left.allocationInput === right.allocationInput &&
    left.targetDate === right.targetDate;
}

export function GoalEditorScreen({ route, navigation }: Props): React.JSX.Element {
  const { kind, goalId } = route.params;
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const [draft, setDraft] = useState<Draft>(() => createDraft(kind));
  const [initialDraft, setInitialDraft] = useState<Draft>(() => createDraft(kind));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [discarded, setDiscarded] = useState(false);
  const initialized = useRef(false);
  const savingRef = useRef(false);
  const savedRef = useRef(false);

  const goalsLoad = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const goals = useRepositoryData(goalsLoad, refreshToken);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: goalId ? `Edit ${kind} goal` : `New ${kind} goal`,
    });
  }, [goalId, kind, navigation]);

  useEffect(() => {
    if (initialized.current || goals.loading || goals.data === null) return;
    if (!goalId) {
      const accounts = kind === "savings" ? goals.data.assetAccounts : goals.data.liabilityAccounts;
      if (accounts[0]?.id) {
        setDraft((current) => ({ ...current, accountId: accounts[0]!.id }));
        setInitialDraft((current) => ({ ...current, accountId: accounts[0]!.id }));
      }
      initialized.current = true;
      return;
    }
    const goal = kind === "savings"
      ? goals.data.savingsGoals.find((item) => item.id === goalId)
      : goals.data.debtGoals.find((item) => item.id === goalId);
    if (goal) {
      const account = kind === "savings"
        ? goals.data.assetAccounts.find((item) => item.id === (goal as SavingsGoalView).accountId)
        : goals.data.liabilityAccounts.find((item) => item.id === (goal as DebtGoalView).accountId);
      const next = draftFromGoal(kind, goal, account?.scale ?? 2);
      setDraft(next);
      setInitialDraft(next);
    }
    initialized.current = true;
  }, [goalId, goals.data, goals.loading, kind]);

  const dirty = !discarded && !draftsMatch(draft, initialDraft);

  const confirmDiscard = (onDiscard: () => void): void => {
    Alert.alert(
      "Discard unsaved changes?",
      "Your draft changes will be removed. The saved goal will not be changed.",
      [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard changes", style: "destructive", onPress: onDiscard },
      ],
    );
  };

  usePreventRemove(dirty || saving, ({ data: removeData }) => {
    if (savedRef.current) {
      navigation.dispatch(removeData.action);
      return;
    }
    if (saving) return;
    confirmDiscard(() => {
      setDiscarded(true);
      navigation.dispatch(removeData.action);
    });
  });

  const requestClose = (): void => {
    if (saving) return;
    if (!dirty) {
      navigation.goBack();
      return;
    }
    confirmDiscard(() => {
      setDiscarded(true);
      navigation.goBack();
    });
  };

  const selectedGoal = goalId
    ? kind === "savings"
      ? goals.data?.savingsGoals.find((item) => item.id === goalId)
      : goals.data?.debtGoals.find((item) => item.id === goalId)
    : null;
  const accountOptions: readonly EntryOption[] = kind === "savings"
    ? goals.data?.assetAccounts ?? []
    : goals.data?.liabilityAccounts ?? [];
  const selectedAccount = accountOptions.find((item) => item.id === draft.accountId);
  const scale = selectedAccount?.scale ?? 2;

  const save = async (): Promise<void> => {
    if (savingRef.current) return;
    if (!draft.name.trim()) {
      setError("Enter a goal name.");
      return;
    }
    if (!draft.accountId) {
      setError("Choose an available account.");
      return;
    }
    if (draft.targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(draft.targetDate)) {
      setError("Enter an optional target date as YYYY-MM-DD.");
      return;
    }
    if (!selectedAccount?.currency || selectedAccount.scale === undefined) {
      setError("This account is unavailable. Refresh and try again.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      if (kind === "savings") {
        const targetAmount = parseExactMoney(draft.targetInput, selectedAccount.currency, scale);
        const allocation = goalId
          ? (selectedGoal as SavingsGoalView).allocationMinor
            ? { amountMinor: (selectedGoal as SavingsGoalView).allocationMinor, currency: selectedAccount.currency, scale }
            : { amountMinor: 0, currency: selectedAccount.currency, scale }
          : parseExactMoneyAllowZero(draft.allocationInput, selectedAccount.currency, scale);
        if (goalId) {
          await repository.updateSavingsGoal({
            id: goalId,
            workspaceId,
            name: draft.name.trim(),
            accountId: draft.accountId,
            targetAmount,
            allocation,
            ...(draft.targetDate ? { targetDate: draft.targetDate } : {}),
          });
        } else {
          await repository.createSavingsGoal({
            workspaceId,
            name: draft.name.trim(),
            accountId: draft.accountId,
            targetAmount,
            allocation,
            ...(draft.targetDate ? { targetDate: draft.targetDate } : {}),
          });
        }
      } else {
        const startingBalance = selectedAccount.outstandingMinor === undefined
          ? null
          : { amountMinor: selectedAccount.outstandingMinor, currency: selectedAccount.currency, scale };
        if (startingBalance === null || startingBalance.amountMinor <= 0) {
          throw new Error("Debt goals require a liability account with a positive balance.");
        }
        const targetBalance = parseExactMoneyAllowZero(draft.targetInput, selectedAccount.currency, scale);
        if (targetBalance.amountMinor > startingBalance.amountMinor) {
          throw new Error("Debt target cannot exceed the captured starting balance.");
        }
        if (goalId) {
          await repository.updateDebtGoal({
            id: goalId,
            workspaceId,
            name: draft.name.trim(),
            accountId: draft.accountId,
            startingBalance: {
              amountMinor: (selectedGoal as DebtGoalView).startingBalanceMinor,
              currency: selectedAccount.currency,
              scale,
            },
            targetBalance,
            ...(draft.targetDate ? { targetDate: draft.targetDate } : {}),
          });
        } else {
          await repository.createDebtGoal({
            workspaceId,
            name: draft.name.trim(),
            accountId: draft.accountId,
            startingBalance,
            targetBalance,
            ...(draft.targetDate ? { targetDate: draft.targetDate } : {}),
          });
        }
      }
      savedRef.current = true;
      setDiscarded(true);
      refresh();
      navigation.navigate("Tabs", { screen: "Goals" });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setError(message || "Could not save the goal.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };


  if (goalId && goals.loading) {
    return (
      <Screen padded>
        <AppText variant="heading">Loading goal</AppText>
      </Screen>
    );
  }
  if (goalId && !goals.loading && !selectedGoal) {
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

  if (kind === "savings" && !goalId && (goals.data?.assetAccounts.length ?? 0) === 0) {
    return (
      <Screen padded>
        <EmptyState
          title="No available asset account"
          description="Create or restore an active asset account before creating a savings goal."
          action={<Button label="Try again" onPress={goals.retry} />}
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl, gap: theme.spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <Card accessibilityLabel={goalId ? "Edit goal form" : "New goal form"}>
          <Field
            label="Goal name"
            value={draft.name}
            onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
            placeholder={kind === "savings" ? "Emergency fund" : "Card payoff"}
          />
          <DropdownField
            label={kind === "savings" ? "Asset account" : "Liability account"}
            options={accountOptions}
            selectedId={draft.accountId}
            onSelect={(accountId) => setDraft((current) => ({ ...current, accountId }))}
            disabled={goalId !== undefined}
            emptyMessage="No available account."
          />
          {kind === "savings" ? (
            selectedAccount?.savingsAvailableForIncreaseLabel ? (
              <Card>
                <AppText variant="caption" color={theme.colors.muted}>Available to allocate</AppText>
                <AppText>{selectedAccount.savingsAvailableForIncreaseLabel}</AppText>
              </Card>
            ) : null
          ) : null}
          <Field
            label={kind === "savings" ? "Target amount" : "Target liability balance"}
            value={draft.targetInput}
            onChangeText={(targetInput) => setDraft((current) => ({ ...current, targetInput }))}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          {!goalId && kind === "savings" ? (
            <Field
              label="Amount earmarked now"
              value={draft.allocationInput}
              onChangeText={(allocationInput) => setDraft((current) => ({ ...current, allocationInput }))}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
          ) : null}
          <Field
            label="Optional target date (YYYY-MM-DD)"
            value={draft.targetDate}
            onChangeText={(targetDate) => setDraft((current) => ({ ...current, targetDate }))}
            placeholder="2027-12-31"
          />
          {error ? <AppText color={theme.colors.danger}>{error}</AppText> : null}
          <View style={{ gap: theme.spacing.sm }}>
            <Button
              label={saving ? "Saving..." : "Save goal"}
              onPress={() => void save()}
              disabled={saving}
              busy={saving}
            />
            <Button label="Cancel" variant="secondary" onPress={requestClose} disabled={saving} />
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
