import { ConflictError } from "@expense/database";
import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Screen,
  useTheme,
  useToast,
} from "@expense/ui";
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { currencyScale } from "@expense/validation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { formatMoneyInput, parseExactMoney } from "../data/money";
import type { BudgetView, EntryOption } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "BudgetEditor">;
type PeriodType = "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM";

const DUPLICATE_BUDGET_NAME_MESSAGE = "Budget name must be unique";

type BudgetDraft = {
  name: string;
  categoryId: string;
  amountInput: string;
  periodType: PeriodType;
  startsOn: string;
  endsOn: string;
  rollover: boolean;
  warningPercent: string;
  refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE";
};

function createDraft(): BudgetDraft {
  return {
    name: "",
    categoryId: "",
    amountInput: "",
    periodType: "MONTHLY",
    startsOn: "",
    endsOn: "",
    rollover: false,
    warningPercent: "80",
    refundPolicy: "ORIGINAL_DATE",
  };
}

function draftFromBudget(budget: BudgetView): BudgetDraft {
  return {
    name: budget.name,
    categoryId: budget.categoryId ?? "",
    amountInput: formatMoneyInput(budget.amountMinor, budget.scale),
    periodType: budget.periodType,
    startsOn: budget.startsOn,
    endsOn: budget.endsOn,
    rollover: budget.rollover,
    warningPercent: formatWarningPercent(budget.warningBasisPoints),
    refundPolicy: budget.refundPolicy,
  };
}

function formatWarningPercent(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100);
  const remainder = basisPoints % 100;
  if (remainder === 0) return String(whole);
  if (remainder % 10 === 0) return `${whole}.${String(remainder / 10)}`;
  return `${whole}.${String(remainder).padStart(2, "0")}`;
}

function parseWarningBasisPoints(percentInput: string):
  | { valid: true; basisPoints: number }
  | { valid: false } {
  if (!/^(\d{1,3})(?:\.(\d{1,2}))?$/.test(percentInput)) {
    return { valid: false };
  }
  const [wholeText, fractionText = ""] = percentInput.split(".");
  const whole = Number(wholeText);
  let fraction = 0;
  if (fractionText) {
    if (fractionText.length === 1) fraction = Number(fractionText) * 10;
    else fraction = Number(fractionText);
  }
  const basisPoints = whole * 100 + fraction;
  if (whole > 100 || !Number.isSafeInteger(basisPoints) || basisPoints > 10000) {
    return { valid: false };
  }
  return { valid: true, basisPoints };
}

function draftsMatch(left: BudgetDraft, right: BudgetDraft): boolean {
  return (
    left.name === right.name &&
    left.categoryId === right.categoryId &&
    left.amountInput === right.amountInput &&
    left.periodType === right.periodType &&
    left.startsOn === right.startsOn &&
    left.endsOn === right.endsOn &&
    left.rollover === right.rollover &&
    left.warningPercent === right.warningPercent &&
    left.refundPolicy === right.refundPolicy
  );
}

function periodStart(periodType: PeriodType, today: string): string {
  if (periodType === "YEARLY") return `${today.slice(0, 4)}-01-01`;
  if (periodType === "MONTHLY") return `${today.slice(0, 7)}-01`;
  if (periodType === "WEEKLY") {
    const date = new Date(`${today}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  return today;
}

function periodEnd(periodType: PeriodType, today: string): string {
  if (periodType === "YEARLY") return `${today.slice(0, 4)}-12-31`;
  if (periodType === "MONTHLY") {
    const date = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
    date.setUTCMonth(date.getUTCMonth() + 1);
    date.setUTCDate(0);
    return date.toISOString().slice(0, 10);
  }
  if (periodType === "WEEKLY") {
    const start = new Date(`${periodStart("WEEKLY", today)}T00:00:00.000Z`);
    start.setUTCDate(start.getUTCDate() + 6);
    return start.toISOString().slice(0, 10);
  }
  return today;
}

export function BudgetEditorScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, workspaceId, workspace, refreshToken, refresh } =
    useFinance();
  const { theme } = useTheme();
  const budgetId = route.params.budgetId;
  const [draft, setDraft] = useState<BudgetDraft>(() =>
    createDraft(),
  );
  const [initialDraft, setInitialDraft] = useState<BudgetDraft>(() =>
    createDraft(),
  );
  const [existingId, setExistingId] = useState<string | null>(null);
  const [existingBudget, setExistingBudget] = useState<BudgetView | null>(null);
  const [formError, setFormError] = useState("");
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const savingRef = useRef(false);
  const savedRef = useRef(false);
  const initialized = useRef(false);
  const { showToast } = useToast();

  const budgetLoad = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const optionsLoad = useCallback(
    () => repository.entryOptions(workspaceId),
    [repository, workspaceId],
  );
  const budgets = useRepositoryData(budgetLoad, refreshToken);
  const options = useRepositoryData(optionsLoad, refreshToken);

  useEffect(() => {
    if (initialized.current || budgets.loading || budgets.data === null) return;
    if (budgetId) {
      const budget = budgets.data.find((item) => item.id === budgetId);
      if (budget) {
        const next = draftFromBudget(budget);
        setDraft(next);
        setInitialDraft(next);
        setExistingId(budget.id);
        setExistingBudget(budget);
      }
    }
    initialized.current = true;
  }, [budgetId, budgets.data, budgets.loading]);

  const dirty = !discarded && !draftsMatch(draft, initialDraft);

  const confirmDiscard = (onDiscard: () => void): void => {
    Alert.alert(
      "Discard unsaved changes?",
      "Your draft changes will be removed. The saved budget will not be changed.",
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

  useLayoutEffect(() => {
    navigation.setOptions({
      title: budgetId ? "Edit budget" : "New budget",
    });
  }, [budgetId, navigation]);

  const updateDraft = (
    key:
      | "name"
      | "categoryId"
      | "amountInput"
      | "startsOn"
      | "endsOn"
      | "warningPercent",
    value: string,
  ): void => {
    setDraft((current) => ({ ...current, [key]: value }));
    setFormError("");
    if (key === "name") setNameError("");
  };

  const saveBudget = async (): Promise<void> => {
    if (savingRef.current) return;
    setNameError("");
    if (!draft.name.trim()) {
      setNameError("Enter a budget name.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const periodStarts =
      draft.periodType === "CUSTOM"
        ? draft.startsOn
        : existingBudget?.periodType === draft.periodType
          ? existingBudget.startsOn
          : periodStart(draft.periodType, today);
    const periodEnds =
      draft.periodType === "CUSTOM"
        ? draft.endsOn
        : existingBudget?.periodType === draft.periodType
          ? existingBudget.endsOn
          : periodEnd(draft.periodType, today);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(periodStarts) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(periodEnds) ||
      periodEnds < periodStarts
    ) {
      setFormError("Enter valid custom period start and end dates.");
      return;
    }
    const warning = parseWarningBasisPoints(draft.warningPercent);
    if (!warning.valid) {
      setFormError("Warning threshold must be from 0 to 100 percent.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      const amount = parseExactMoney(
        draft.amountInput,
        workspace.currency,
        currencyScale(workspace.currency),
      );
      const input = {
        workspaceId,
        name: draft.name.trim(),
        ...(draft.categoryId ? { categoryId: draft.categoryId } : {}),
        amount,
        periodType: draft.periodType,
        startsOn: periodStarts,
        endsOn: periodEnds,
        rollover: draft.rollover,
        warningBasisPoints: warning.basisPoints,
        refundPolicy: draft.refundPolicy,
      };
      if (existingId) {
        await repository.updateBudget({ ...input, id: existingId });
      } else {
        await repository.createBudget(input);
      }
      savedRef.current = true;
      setDiscarded(true);
      setInitialDraft(draft);
      refresh();
      showToast(existingId ? "Budget updated" : "Budget created");
      navigation.goBack();
    } catch (cause) {
      savingRef.current = false;
      if (
        cause instanceof ConflictError &&
        cause.message === DUPLICATE_BUDGET_NAME_MESSAGE
      ) {
        setNameError(
          "This name is already used by another budget. Choose a different name to save.",
        );
      } else {
        setFormError(
          cause instanceof Error
            ? `${cause.message} You can review the details and retry.`
            : "The budget could not be saved. Check the details and retry.",
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const archiveReason = dirty ? "Save or discard your changes first." : null;
  const archiveEnabled = archiveReason === null && !archiving && !saving;

  const submitArchive = async (targetBudgetId: string): Promise<void> => {
    setArchiving(true);
    try {
      await repository.archiveBudget(targetBudgetId);
      setDiscarded(true);
      refresh();
      navigation.goBack();
    } catch (cause) {
      Alert.alert(
        "Budget not archived",
        cause instanceof Error
          ? cause.message
          : "The budget could not be archived. Try again.",
      );
    } finally {
      setArchiving(false);
    }
  };

  const requestArchive = (): void => {
    if (existingId === null || !archiveEnabled) return;
    const targetBudgetId = existingId;
    Alert.alert(
      `Archive ${draft.name.trim() || "this budget"}?`,
      "Archive hides this budget from new entries and lists. Existing transactions and reports are kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive budget",
          style: "destructive",
          onPress: () => void submitArchive(targetBudgetId),
        },
      ],
    );
  };

  if (budgetId && budgets.loading) {
    return (
      <Screen padded>
        <AppText accessibilityRole="header" variant="heading">
          Loading budget
        </AppText>
      </Screen>
    );
  }

  if (budgetId && !budgets.loading && existingId === null) {
    return (
      <Screen padded>
        <Card>
          <EmptyState
            title={budgets.recovery?.title ?? "Budget unavailable"}
            description={
              budgets.recovery?.description ??
              "This budget could not be loaded. Try again."
            }
            action={
              budgets.recovery?.retryability === "non_retryable" ? (
                <AppText variant="caption" color={theme.colors.muted}>
                  Restore a compatible backup
                </AppText>
              ) : (
                <Button label="Try again" onPress={budgets.retry} />
              )
            }
          />
          <Button label="Back to budgets" onPress={() => navigation.goBack()} />
        </Card>
      </Screen>
    );
  }

  const categoryOptions: readonly EntryOption[] = [
    { id: "", name: "Overall" },
    ...(options.data?.expenseCategories ?? []),
  ];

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
        <Card accessibilityLabel={existingId ? "Edit budget form" : "New budget form"}>
          <Field
            label="Budget name"
            value={draft.name}
            onChangeText={(value) => updateDraft("name", value)}
            placeholder="For example, Groceries"
            returnKeyType="next"
            error={nameError}
          />
          {existingId ? (
            <View>
              <AppText variant="caption">Scope</AppText>
              <AppText>{existingBudget?.categoryName ?? "Overall"}</AppText>
              <AppText variant="caption">
                Scope is fixed to preserve budget history.
              </AppText>
            </View>
          ) : (
            <DropdownField
              label="Scope"
              options={categoryOptions}
              selectedId={draft.categoryId}
              onSelect={(categoryId) => updateDraft("categoryId", categoryId)}
            />
          )}
          <Field
            label="Amount"
            value={draft.amountInput}
            onChangeText={(value) => updateDraft("amountInput", value)}
            keyboardType="decimal-pad"
          />
          <DropdownField
            label="Period"
            options={[
              { id: "MONTHLY", name: "Monthly" },
              { id: "WEEKLY", name: "Weekly" },
              { id: "YEARLY", name: "Yearly" },
              { id: "CUSTOM", name: "Custom" },
            ]}
            selectedId={draft.periodType}
            onSelect={(value) =>
              setDraft((current) => ({
                ...current,
                periodType: value as PeriodType,
              }))
            }
          />
          {draft.periodType === "CUSTOM" ? (
            <>
              <Field
                label="Start date (YYYY-MM-DD)"
                value={draft.startsOn}
                onChangeText={(value) => updateDraft("startsOn", value)}
              />
              <Field
                label="End date (YYYY-MM-DD)"
                value={draft.endsOn}
                onChangeText={(value) => updateDraft("endsOn", value)}
              />
            </>
          ) : null}
          <Field
            label="Warning threshold (%)"
            value={draft.warningPercent}
            onChangeText={(value) => updateDraft("warningPercent", value)}
            keyboardType="decimal-pad"
          />
          <DropdownField
            label="Rollover"
            options={[
              { id: "false", name: "Off" },
              { id: "true", name: "Carry unused amount" },
            ]}
            selectedId={draft.rollover ? "true" : "false"}
            onSelect={(value) =>
              setDraft((current) => ({
                ...current,
                rollover: value === "true",
              }))
            }
          />
          <DropdownField
            label="Refund attribution"
            options={[
              { id: "ORIGINAL_DATE", name: "Original transaction date" },
              { id: "REFUND_DATE", name: "Refund date" },
            ]}
            selectedId={draft.refundPolicy}
            onSelect={(value) =>
              setDraft((current) => ({
                ...current,
                refundPolicy: value as "ORIGINAL_DATE" | "REFUND_DATE",
              }))
            }
          />
          {formError ? (
            <AppText accessibilityRole="alert" color={theme.colors.danger}>
              {formError}
            </AppText>
          ) : null}
          <View style={{ gap: theme.spacing.sm }}>
            <Button
              label={existingId ? "Save budget changes" : "Create budget"}
              busy={saving}
              disabled={saving}
              onPress={() => void saveBudget()}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={requestClose}
            />
          </View>
        </Card>
        {existingId !== null ? (
          <Card accessibilityLabel="Archive budget section">
            <AppText variant="heading" accessibilityRole="header">
              Archive budget
            </AppText>
            <AppText variant="caption">
              Archive hides this budget from new entries and lists. Existing
              transactions and reports are kept.
            </AppText>
            {archiveReason ? (
              <AppText variant="caption" color={theme.colors.muted}>
                {archiveReason}
              </AppText>
            ) : null}
            <Button
              label="Archive budget"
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
