import { AppText, Button, Card, DropdownField, EmptyState, Field, LedgerGroup, LedgerRow, Row, Screen, useTheme } from "@expense/ui";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { formatMoneyInput, parseExactMoney } from "../data/money";
import type { BudgetView, EntryOption } from "../data/types";
import { currencyScale } from "@expense/validation";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

export function BudgetsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.budgets(workspaceId),
    [repository, workspaceId],
  );
  const optionsLoad = useCallback(
    () => repository.entryOptions(workspaceId),
    [repository, workspaceId],
  );
  const budgets = useRepositoryData(load, refreshToken);
  const options = useRepositoryData(optionsLoad, refreshToken);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetView | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [periodType, setPeriodType] = useState<"MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM">("MONTHLY");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [rollover, setRollover] = useState(false);
  const [warningPercent, setWarningPercent] = useState("80");
  const [refundPolicy, setRefundPolicy] = useState<"ORIGINAL_DATE" | "REFUND_DATE">("ORIGINAL_DATE");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const resetForm = (): void => {
    setFormOpen(false);
    setEditing(null);
    setName("");
    setCategoryId("");
    setAmountInput("");
    setPeriodType("MONTHLY");
    setStartsOn("");
    setEndsOn("");
    setRollover(false);
    setWarningPercent("80");
    setRefundPolicy("ORIGINAL_DATE");
    setFormError("");
  };

  const openCreate = (): void => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (budget: BudgetView): void => {
    setEditing(budget);
    setName(budget.name);
    setCategoryId(budget.categoryId ?? "");
    setAmountInput(formatMoneyInput(budget.amountMinor, budget.scale));
    setPeriodType(budget.periodType);
    setStartsOn(budget.startsOn);
    setEndsOn(budget.endsOn);
    setRollover(budget.rollover);
    setWarningPercent(String(Math.round(budget.warningBasisPoints / 100)));
    setRefundPolicy(budget.refundPolicy);
    setFormError("");
    setFormOpen(true);
  };

  const save = async (): Promise<void> => {
    if (!name.trim()) {
      setFormError("Enter a budget name.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const first = periodStart(periodType, today);
    const last = periodEnd(periodType, today);
    const periodStarts = periodType === "CUSTOM" ? startsOn : first;
    const periodEnds = periodType === "CUSTOM" ? endsOn : last;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(periodStarts) || !/^\d{4}-\d{2}-\d{2}$/.test(periodEnds) || periodEnds < periodStarts) {
      setFormError("Enter valid custom period start and end dates.");
      return;
    }
    const warning = Number(warningPercent);
    if (!Number.isSafeInteger(warning) || warning < 0 || warning > 100) {
      setFormError("Warning threshold must be from 0 to 100 percent.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const workspaces = await repository.workspaces();
      const workspaceData = workspaces.find((item) => item.id === workspaceId);
      if (!workspaceData) throw new Error("This workspace is unavailable.");
      const amount = parseExactMoney(
        amountInput,
        workspaceData.currency,
        currencyScale(workspaceData.currency),
      );
      const input = {
        workspaceId,
        name: name.trim(),
        ...(categoryId ? { categoryId } : {}),
        amount,
        periodType,
        startsOn: periodStarts,
        endsOn: periodEnds,
        rollover,
        warningBasisPoints: warning * 100,
        refundPolicy,
      };
      if (editing) await repository.updateBudget({ ...input, id: editing.id });
      else await repository.createBudget(input);
      resetForm();
      refresh();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save the budget.");
    } finally {
      setSaving(false);
    }
  };

  const confirmArchive = (budget: BudgetView): void => {
    Alert.alert(
      "Archive budget?",
      "Archiving hides this budget while preserving its history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            try {
              await repository.archiveBudget(budget.id);
              refresh();
            } catch (cause) {
              setFormError(cause instanceof Error ? cause.message : "Could not archive the budget.");
            }
          },
        },
      ],
    );
  };

  const categoryOptions: readonly EntryOption[] = [
    { id: "", name: "Overall" },
    ...(options.data?.expenseCategories ?? []),
  ];

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 110 }}>
        <WorkspaceHeader title="Budgets" />
        <AppText variant="caption">Amounts come from ledger-posted expense splits and refunds. Transfers and card repayments are excluded.</AppText>
        <Row>
          <Button label={formOpen ? "Close" : "Add budget"} onPress={formOpen ? resetForm : openCreate} variant="primary" />
        </Row>
        {budgets.loading ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {budgets.error ? <EmptyState title="Budgets unavailable" description={budgets.error} action={<Button label="Try again" onPress={budgets.retry} />} /> : null}
        {formError ? <Card><AppText color={theme.colors.danger}>{formError}</AppText></Card> : null}
        {formOpen ? (
          <Card>
            <AppText variant="heading">{editing ? "Edit budget" : "New budget"}</AppText>
            <Field label="Name" value={name} onChangeText={setName} />
            <DropdownField
              label="Scope"
              options={categoryOptions}
              selectedId={categoryId}
              onSelect={setCategoryId}
            />
            <Field label="Amount" value={amountInput} onChangeText={setAmountInput} />
            <DropdownField
              label="Period"
              options={[
                { id: "MONTHLY", name: "Monthly" },
                { id: "WEEKLY", name: "Weekly" },
                { id: "YEARLY", name: "Yearly" },
                { id: "CUSTOM", name: "Custom" },
              ]}
              selectedId={periodType}
              onSelect={(value) => setPeriodType(value as typeof periodType)}
            />
            {periodType === "CUSTOM" ? (
              <>
                <Field label="Start date (YYYY-MM-DD)" value={startsOn} onChangeText={setStartsOn} />
                <Field label="End date (YYYY-MM-DD)" value={endsOn} onChangeText={setEndsOn} />
              </>
            ) : null}
            <Field label="Warning threshold (%)" value={warningPercent} onChangeText={setWarningPercent} />
            <DropdownField
              label="Rollover"
              options={[{ id: "false", name: "Off" }, { id: "true", name: "Carry unused amount" }]}
              selectedId={rollover ? "true" : "false"}
              onSelect={(value) => setRollover(value === "true")}
            />
            <DropdownField
              label="Refund attribution"
              options={[{ id: "ORIGINAL_DATE", name: "Original transaction date" }, { id: "REFUND_DATE", name: "Refund date" }]}
              selectedId={refundPolicy}
              onSelect={(value) => setRefundPolicy(value as typeof refundPolicy)}
            />
            <Row>
              <Button label="Cancel" onPress={resetForm} variant="secondary" />
              <Button label={saving ? "Saving..." : "Save"} onPress={save} disabled={saving} busy={saving} />
            </Row>
          </Card>
        ) : null}
        {!budgets.loading && budgets.data?.length === 0 ? (
          <EmptyState title="No budgets yet" description="Create an overall or category budget for this workspace." />
        ) : null}
        {budgets.data?.map((budget) => (
          <LedgerGroup
            key={budget.id}
            title={budget.name}
            description={`${budget.categoryName} · ${budget.period}`}
            action={<Status state={budget.state} />}
          >
            <LedgerRow>
              <View
                style={{
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: theme.colors.surfaceStrong,
                }}
              >
                <View
                  accessibilityLabel={`${budget.utilization}% of budget used`}
                  style={{
                    height: 10,
                    width: `${Math.min(budget.utilization, 100)}%`,
                    borderRadius: 5,
                    backgroundColor: budget.state === "exceeded" ? theme.colors.danger : budget.state === "warning" ? theme.colors.warning : theme.colors.primary,
                  }}
                />
              </View>
            </LedgerRow>
            <LedgerRow>
              <Row>
                <AppText>{budget.spentLabel} of {budget.limitLabel}</AppText>
                <AppText>{budget.remainingLabel} left</AppText>
              </Row>
            </LedgerRow>
            <LedgerRow
              onPress={() => openEdit(budget)}
              accessibilityLabel={`Edit ${budget.name}`}
            >
              <AppText>Edit</AppText>
            </LedgerRow>
            <LedgerRow
              onPress={() => confirmArchive(budget)}
              accessibilityLabel={`Archive ${budget.name}`}
              separator={false}
            >
              <AppText color={theme.colors.danger}>Archive</AppText>
            </LedgerRow>
          </LedgerGroup>
        ))}
      </ScrollView>
    </Screen>
  );
}

function periodStart(periodType: "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM", today: string): string {
  if (periodType === "YEARLY") return `${today.slice(0, 4)}-01-01`;
  if (periodType === "MONTHLY") return `${today.slice(0, 7)}-01`;
  if (periodType === "WEEKLY") {
    const date = new Date(`${today}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  return today;
}

function periodEnd(periodType: "MONTHLY" | "WEEKLY" | "YEARLY" | "CUSTOM", today: string): string {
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

function Status({ state }: { state: "on-track" | "warning" | "exceeded" }): React.JSX.Element {
  const { theme } = useTheme();
  const color = state === "exceeded" ? theme.colors.danger : state === "warning" ? theme.colors.warning : theme.colors.success;
  return <AppText variant="caption" color={color}>{state.replace("-", " ")}</AppText>;
}
