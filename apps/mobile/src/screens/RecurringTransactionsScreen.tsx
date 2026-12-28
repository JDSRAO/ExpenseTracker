import {
  AppText,
  Button,
  Card,
  DropdownField,
  EmptyState,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import type {
  RecurrenceFrequency,
  RecurringOccurrenceView,
  RecurringRuleView,
  RepeatDraft,
  TransactionView,
} from "../data/types";
import { ALL_TRANSACTIONS_QUERY } from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { displayCalendarDate } from "../data/displayFormat";
import { formatLocalFinancialDate } from "./entryForm";
import {
  endConfirmationCopy,
  recurrenceValidation,
  recurringGenerationFailureMessage,
} from "./recurringTransactions";

type Props = NativeStackScreenProps<RootStackParamList, "RecurringTransactions">;

const frequencies: readonly { id: RecurrenceFrequency; name: string }[] = [
  { id: "DAILY", name: "Daily" },
  { id: "WEEKLY", name: "Weekly" },
  { id: "MONTHLY", name: "Monthly" },
  { id: "YEARLY", name: "Yearly" },
];

export function RecurringTransactionsScreen({ route }: Props): React.JSX.Element {
  const { theme } = useTheme();
  const { repository, workspace, workspaceId, refreshToken, refresh } = useFinance();
  const dateFormat = workspace.dateFormat;
  const repeatDraft = route.params?.repeatDraft;
  const load = useCallback(async () => ({
    rules: await repository.recurringRules(workspaceId),
    transactions: await repository.transactions(workspaceId, {
      ...ALL_TRANSACTIONS_QUERY,
      types: ["income", "expense"],
      sort: "newest",
    }),
  }), [repository, workspaceId]);
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  const [formOpen, setFormOpen] = useState(repeatDraft !== undefined);
  const [editing, setEditing] = useState<RecurringRuleView | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("MONTHLY");
  const [interval, setInterval] = useState("1");
  const [weekdays, setWeekdays] = useState("1");
  const [monthDay, setMonthDay] = useState("");
  const [startsOn, setStartsOn] = useState(
    repeatDraft?.date ?? formatLocalFinancialDate(new Date()),
  );
  const [endsOn, setEndsOn] = useState("");
  const [occurrenceLimit, setOccurrenceLimit] = useState("");
  const [through, setThrough] = useState(
    formatLocalFinancialDate(new Date(Date.now() + 365 * 86400000)),
  );
  const [previewDates, setPreviewDates] = useState<readonly string[]>([]);
  const [history, setHistory] = useState<readonly RecurringOccurrenceView[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const templates = (data?.transactions ?? []).filter(
    (item) => item.type === "income" || item.type === "expense",
  );

  const resetForm = (): void => {
    setFormOpen(false);
    setEditing(null);
    setTemplateId("");
    setFrequency("MONTHLY");
    setInterval("1");
    setWeekdays("1");
    setMonthDay("");
    setStartsOn(repeatDraft?.date ?? formatLocalFinancialDate(new Date()));
    setEndsOn("");
    setOccurrenceLimit("");
    setFormError("");
  };

  const openCreate = (): void => {
    resetForm();
    setTemplateId(templates[0]?.id ?? "");
    setFormOpen(true);
  };

  const openEdit = (rule: RecurringRuleView): void => {
    setEditing(rule);
    setTemplateId(rule.templateTransactionId);
    setFrequency(rule.frequency);
    setInterval(String(rule.interval));
    setWeekdays(String(rule.weekdays[0] ?? 1));
    setMonthDay(rule.monthDay === null ? "" : String(rule.monthDay));
    setStartsOn(rule.startsOn);
    setEndsOn(rule.endsOn ?? "");
    setOccurrenceLimit(rule.occurrenceLimit === null ? "" : String(rule.occurrenceLimit));
    setFormOpen(true);
    setFormError("");
  };

  const persistTemplateFromDraft = async (draft: RepeatDraft): Promise<string> => {
    if (draft.account.status !== "available" ||
      draft.category.status !== "available" ||
      draft.paymentMode.status !== "available") {
      throw new Error("The repeat draft contains an unavailable account, category, or payment mode.");
    }
    const created = await repository.addTransaction({
      workspaceId,
      type: draft.type,
      amountMinor: draft.amountMinor,
      currency: draft.currency,
      scale: draft.scale,
      merchant: draft.merchant,
      accountId: draft.account.id,
      categoryId: draft.category.id,
      paymentModeId: draft.paymentMode.id,
      note: draft.note,
      date: draft.date,
      ...(draft.splitEnabled
        ? {
            splits: draft.allocations
              .filter((allocation) => allocation.categoryStatus === "available")
              .map((allocation) => ({
                categoryId: allocation.categoryId,
                amountMinor: allocation.amountMinor,
                ...(allocation.note === undefined ? {} : { note: allocation.note }),
              })),
          }
        : {}),
    });
    return created.id;
  };

  const save = async (): Promise<void> => {
    const validation = recurrenceValidation({
      startsOn,
      endsOn,
      interval,
      monthDay,
      occurrenceLimit,
    });
    if (validation) {
      setFormError(validation);
      return;
    }
    let resolvedTemplateId = templateId;
    if (!editing && repeatDraft) resolvedTemplateId = await persistTemplateFromDraft(repeatDraft);
    if (!resolvedTemplateId) {
      setFormError("Choose an existing income or expense transaction as the template.");
      return;
    }
    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      const weekdaysValue = frequency === "WEEKLY"
        ? [Number(weekdays) as 0 | 1 | 2 | 3 | 4 | 5 | 6]
        : undefined;
      const monthDayValue = frequency === "MONTHLY" || frequency === "YEARLY"
        ? monthDay
          ? Number(monthDay)
          : Number(startsOn.slice(-2))
        : undefined;
      const common = {
        workspaceId,
        templateTransactionId: resolvedTemplateId,
        frequency,
        interval: Number(interval),
        ...(weekdaysValue === undefined ? {} : { weekdays: weekdaysValue }),
        ...(monthDayValue === undefined ? {} : { monthDay: monthDayValue }),
        startsOn,
        ...(endsOn ? { endsOn } : {}),
        ...(occurrenceLimit ? { occurrenceLimit: Number(occurrenceLimit) } : {}),
      };
      const saved = editing
        ? await repository.updateRecurringRule({
            ...common,
            id: editing.id,
            state: editing.state,
          })
        : await repository.createRecurringRule(common);
      setSelectedRuleId(saved.id);
      setSuccessMessage(editing ? "Recurring rule updated." : "Recurring rule created.");
      setFormOpen(false);
      setEditing(null);
      refresh();
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "Could not save the recurring rule locally. Try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const showPreview = async (ruleId: string): Promise<void> => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(through)) {
      setFormError("Enter a preview end date as YYYY-MM-DD.");
      return;
    }
    setFormError("");
    try {
      setPreviewDates(await repository.previewRecurringRule(ruleId, through, 12));
      setSuccessMessage("Preview refreshed.");
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not preview occurrences.");
    }
  };

  const generate = async (ruleId: string): Promise<void> => {
    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      await repository.generateRecurringOccurrences(ruleId);
      setHistory(await repository.listRecurringOccurrences(ruleId));
      setSelectedRuleId(ruleId);
      setSuccessMessage("Generation completed. No duplicates were created.");
      refresh();
    } catch (cause) {
      setFormError(recurringGenerationFailureMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (ruleId: string): Promise<void> => {
    setSelectedRuleId(ruleId);
    setFormError("");
    try {
      setHistory(await repository.listRecurringOccurrences(ruleId));
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not load recurring history.");
    }
  };

  const confirmEnd = (rule: RecurringRuleView): void => {
    const copy = endConfirmationCopy();
    Alert.alert(
      copy.title,
      copy.message,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: copy.confirmLabel,
          style: "destructive",
          onPress: () => void (async () => {
            try {
              await repository.endRecurringRule(rule.id);
              setSuccessMessage("Recurring rule ended. Generated history is unchanged.");
              refresh();
            } catch (cause) {
              setFormError(cause instanceof Error ? cause.message : "Could not end the recurring rule.");
            }
          })(),
        },
      ],
    );
  };

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel="Loading recurring transactions" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <Card>
          <AppText variant="heading">Could not load recurring transactions</AppText>
          <AppText color={theme.colors.danger} accessibilityRole="alert">{error}</AppText>
          <Button label="Try again" onPress={retry} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md }}>
        <WorkspaceHeader />
        {formError ? <AppText color={theme.colors.danger} accessibilityRole="alert">{formError}</AppText> : null}
        {successMessage ? <AppText color={theme.colors.primary} accessibilityRole="alert">{successMessage}</AppText> : null}

        <Button
          label={repeatDraft ? "Create rule from repeated draft" : "Create recurring rule"}
          onPress={openCreate}
        />

        {formOpen ? (
          <Card accessibilityLabel="Recurring rule editor">
            <AppText variant="heading">{editing ? "Edit recurring rule" : "New recurring rule"}</AppText>
            {!editing && repeatDraft ? (
              <AppText>
                Template: {repeatDraft.merchant || repeatDraft.type}
              </AppText>
            ) : (
              <DropdownField
                label="Income or expense template"
                options={templates.map((item: TransactionView) => ({
                  id: item.id,
                  name: `${item.merchant || item.type} · ${item.amountLabel}`,
                }))}
                selectedId={templateId}
                onSelect={setTemplateId}
                emptyMessage="No eligible income or expense transaction"
              />
            )}
            <DropdownField
              label="Frequency"
              options={frequencies}
              selectedId={frequency}
              onSelect={(id) => setFrequency(id as RecurrenceFrequency)}
            />
            <Field label="Interval" value={interval} onChangeText={setInterval} keyboardType="number-pad" />
            {frequency === "WEEKLY" ? (
              <DropdownField
                label="Weekday"
                options={[
                  { id: "0", name: "Sunday" },
                  { id: "1", name: "Monday" },
                  { id: "2", name: "Tuesday" },
                  { id: "3", name: "Wednesday" },
                  { id: "4", name: "Thursday" },
                  { id: "5", name: "Friday" },
                  { id: "6", name: "Saturday" },
                ]}
                selectedId={weekdays}
                onSelect={setWeekdays}
              />
            ) : null}
            {frequency === "MONTHLY" || frequency === "YEARLY" ? (
              <Field
                label="Month day (1–31; leave blank to use start day)"
                value={monthDay}
                onChangeText={setMonthDay}
                keyboardType="number-pad"
              />
            ) : null}
            <Field label="Start date (YYYY-MM-DD)" value={startsOn} onChangeText={setStartsOn} />
            <Field label="Optional end date (YYYY-MM-DD)" value={endsOn} onChangeText={setEndsOn} />
            <Field
              label="Optional inclusive occurrence limit"
              value={occurrenceLimit}
              onChangeText={setOccurrenceLimit}
              keyboardType="number-pad"
            />
            <Button label={editing ? "Save rule changes" : "Create rule"} busy={saving} onPress={() => void save()} />
            <Button label="Cancel" variant="secondary" onPress={resetForm} />
          </Card>
        ) : null}

        {data?.rules.length === 0 ? (
          <EmptyState
            title="No recurring rules"
            description="Create a rule from an income or expense transaction. Rules remain local and do not need network access."
          />
        ) : (
          data?.rules.map((rule) => (
            <Card key={rule.id} accessibilityLabel={`Recurring rule ${rule.templateLabel}`}>
              <AppText variant="heading">{rule.templateLabel}</AppText>
              <AppText>{rule.frequency} · every {rule.interval} · {rule.state}</AppText>
              <AppText variant="caption">
                Starts {displayCalendarDate(rule.startsOn, dateFormat)}
                {rule.endsOn ? ` · ends ${displayCalendarDate(rule.endsOn, dateFormat)}` : " · no end date"}
                {rule.occurrenceLimit !== null ? ` · limit ${rule.occurrenceLimit}` : ""}
              </AppText>
              <AppText variant="caption">
                Missed dates: SKIP · Next: {rule.nextOccurrence ?? "none"} · Local calendar dates
              </AppText>
              <Row>
                <Button
                  label="Edit"
                  variant="secondary"
                  onPress={() => openEdit(rule)}
                  disabled={rule.state === "ENDED"}
                />
                {rule.state === "ACTIVE" ? (
                  <Button
                    label="Pause"
                    variant="secondary"
                    onPress={() => void (async () => {
                      await repository.pauseRecurringRule(rule.id);
                      setSuccessMessage("Recurring rule paused.");
                      refresh();
                    })().catch((cause) => setFormError(cause instanceof Error ? cause.message : "Could not pause the rule."))}
                  />
                ) : rule.state === "PAUSED" ? (
                  <Button
                    label="Resume"
                    onPress={() => void (async () => {
                      await repository.resumeRecurringRule(rule.id);
                      setSuccessMessage("Recurring rule resumed.");
                      refresh();
                    })().catch((cause) => setFormError(cause instanceof Error ? cause.message : "Could not resume the rule."))}
                  />
                ) : null}
                {rule.state !== "ENDED" ? (
                  <Button label="End" variant="danger" onPress={() => confirmEnd(rule)} />
                ) : null}
              </Row>
              <Row>
                <Button label="Preview" variant="secondary" onPress={() => void showPreview(rule.id)} />
                <Button label="Generate" variant="secondary" busy={saving} onPress={() => void generate(rule.id)} />
                <Button label="History" variant="secondary" onPress={() => void openHistory(rule.id)} />
              </Row>
            </Card>
          ))
        )}

        {data?.rules.length ? (
          <Card accessibilityLabel="Occurrence preview">
            <AppText variant="heading">Preview</AppText>
            <Field label="Preview through (YYYY-MM-DD)" value={through} onChangeText={setThrough} />
            {previewDates.length === 0 ? (
              <AppText variant="caption">No preview dates yet. Choose Preview on a rule.</AppText>
            ) : previewDates.map((date) => (
              <AppText key={date}>{displayCalendarDate(date, dateFormat)}</AppText>
            ))}
          </Card>
        ) : null}

        {selectedRuleId ? (
          <Card accessibilityLabel="Generated occurrence history">
            <AppText variant="heading">Generation history</AppText>
            {history.length === 0 ? (
              <AppText variant="caption">No occurrences have been generated or skipped for this rule.</AppText>
            ) : history.map((item) => (
              <View key={item.id}>
                <AppText>{displayCalendarDate(item.occurrenceDate, dateFormat)} · {item.status}</AppText>
                <AppText variant="caption">
                  {item.transactionId ? `Transaction ${item.transactionId}` : "No transaction"} ·
                  {item.journalBatchId ? ` Journal ${item.journalBatchId}` : " No journal"}
                </AppText>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
