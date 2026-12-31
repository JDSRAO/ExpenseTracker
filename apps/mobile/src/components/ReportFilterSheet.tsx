import React, { useEffect, useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Button, Field, Row, useTheme } from "@expense/ui";
import type { EntryOptions } from "../data/types";
import type { ReportFilterState } from "../navigation/types";
import { validateCustomRange } from "../data/period";

export type ReportFilterOptions = {
  readonly options: EntryOptions | null | undefined;
  readonly paymentModes:
    | ReadonlyArray<{ readonly id: string; readonly name: string; readonly active?: boolean }>
    | null
    | undefined;
};

export function ReportFilterSheet({
  open,
  appliedFilters,
  options,
  paymentModes,
  onCancel,
  onApply,
}: ReportFilterOptions & {
  readonly open: boolean;
  readonly appliedFilters: ReportFilterState;
  readonly onCancel: () => void;
  readonly onApply: (filters: ReportFilterState) => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<ReportFilterState>(appliedFilters);

  useEffect(() => {
    if (open) setDraft(appliedFilters);
  }, [open, appliedFilters]);

  const customRangeError =
    draft.date.preset === "CUSTOM"
      ? (() => {
          const validation = validateCustomRange({
            kind: "CUSTOM",
            from: draft.date.from,
            through: draft.date.through,
          });
          return validation.valid ? undefined : validation.error;
        })()
      : undefined;

  const cancel = (): void => {
    setDraft(appliedFilters);
    onCancel();
  };

  return (
    <Modal
      animationType="slide"
      presentationStyle="pageSheet"
      visible={open}
      onRequestClose={cancel}
    >
      <View
        accessibilityViewIsModal
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          paddingHorizontal: theme.spacing.lg,
          paddingTop: Math.max(theme.spacing.lg, insets.top),
          paddingBottom: Math.max(theme.spacing.lg, insets.bottom),
        }}
      >
        <Row style={{ marginBottom: theme.spacing.md }}>
          <AppText variant="heading" accessibilityRole="header">
            Report filters
          </AppText>
          <Button label="Cancel" variant="secondary" onPress={cancel} />
        </Row>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: 8 }}
        >
          <FilterChoices
            label="Date"
            choices={[
              { label: "All time", selected: draft.date.preset === "ALL_TIME", onPress: () => setDraft((c) => ({ ...c, date: { preset: "ALL_TIME" } })) },
              { label: "This month", selected: draft.date.preset === "CURRENT_MONTH", onPress: () => setDraft((c) => ({ ...c, date: { preset: "CURRENT_MONTH" } })) },
              { label: "Last month", selected: draft.date.preset === "LAST_MONTH", onPress: () => setDraft((c) => ({ ...c, date: { preset: "LAST_MONTH" } })) },
              { label: "Custom range", selected: draft.date.preset === "CUSTOM", onPress: () => setDraft((c) => ({ ...c, date: c.date.preset === "CUSTOM" ? c.date : { preset: "CUSTOM", from: "", through: "" } })) },
            ]}
          />
          {draft.date.preset === "CUSTOM" ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Field label="Start date" value={draft.date.from} onChangeText={(from) => setDraft((c) => ({ ...c, date: { preset: "CUSTOM", from, through: c.date.preset === "CUSTOM" ? c.date.through : "" } }))} placeholder="YYYY-MM-DD" autoCapitalize="none" />
              <Field
                label="End date"
                value={draft.date.through}
                onChangeText={(through) => setDraft((c) => ({
                  ...c,
                  date: {
                    preset: "CUSTOM",
                    from: c.date.preset === "CUSTOM" ? c.date.from : "",
                    through,
                  },
                }))}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
                {...(customRangeError ? { error: customRangeError } : {})}
              />
            </View>
          ) : null}
          {options ? (
            <FilterChoices
              label="Accounts"
              choices={[
                { label: "All accounts", selected: draft.accountIds.length === 0, onPress: () => setDraft((c) => ({ ...c, accountIds: [] })) },
                ...options.accounts.map((account) => ({ label: archivedEntryLabel(account.name, account.active), selected: draft.accountIds.includes(account.id), onPress: () => setDraft((c) => ({ ...c, accountIds: toggleFilterValue(c.accountIds, account.id) })) })),
              ]}
            />
          ) : null}
          {options ? (
            <View style={{ marginTop: theme.spacing.sm, gap: theme.spacing.sm }}>
              <AppText variant="caption">Categories</AppText>
              <Choice label="All categories" selected={draft.categoryIds.length === 0} onPress={() => setDraft((c) => ({ ...c, categoryIds: [] }))} />
              {options.incomeCategories.length > 0 ? (
                <FilterChoices label="Income categories" choices={options.incomeCategories.map((category) => ({ label: archivedEntryLabel(category.name, category.active), selected: draft.categoryIds.includes(category.id), onPress: () => setDraft((c) => ({ ...c, categoryIds: toggleFilterValue(c.categoryIds, category.id) })) }))} />
              ) : null}
              {options.expenseCategories.length > 0 ? (
                <FilterChoices label="Expense categories" choices={options.expenseCategories.map((category) => ({ label: archivedEntryLabel(category.name, category.active), selected: draft.categoryIds.includes(category.id), onPress: () => setDraft((c) => ({ ...c, categoryIds: toggleFilterValue(c.categoryIds, category.id) })) }))} />
              ) : null}
            </View>
          ) : null}
          {paymentModes ? (
            <FilterChoices
              label="Payment modes"
              choices={[
                { label: "All payment modes", selected: draft.paymentModeIds.length === 0, onPress: () => setDraft((c) => ({ ...c, paymentModeIds: [] })) },
                ...paymentModes.map((mode) => ({ label: archivedEntryLabel(mode.name, mode.active), selected: draft.paymentModeIds.includes(mode.id), onPress: () => setDraft((c) => ({ ...c, paymentModeIds: toggleFilterValue(c.paymentModeIds, mode.id) })) })),
              ]}
            />
          ) : null}
          <FilterChoices
            label="Refund reporting"
            choices={[
              { label: "Original date", selected: draft.refundPolicy === "ORIGINAL_DATE", onPress: () => setDraft((c) => ({ ...c, refundPolicy: "ORIGINAL_DATE" })) },
              { label: "Refund date", selected: draft.refundPolicy === "REFUND_DATE", onPress: () => setDraft((c) => ({ ...c, refundPolicy: "REFUND_DATE" })) },
            ]}
          />
        </ScrollView>
        <Row style={{ paddingTop: theme.spacing.md }}>
          <Button
            label="Apply filters"
            disabled={Boolean(customRangeError)}
            onPress={() => onApply(draft)}
          />
        </Row>
      </View>
    </Modal>
  );
}

function toggleFilterValue(values: readonly string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function archivedEntryLabel(label: string, active?: boolean): string {
  return active === false ? `${label} (Archived)` : label;
}

function FilterChoices({ label, choices }: { label: string; choices: readonly { label: string; selected: boolean; onPress: () => void }[] }): React.JSX.Element {
  const { theme } = useTheme();
  const icon = filterSectionIcon(label);
  return (
    <View style={{ marginTop: theme.spacing.sm, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.sm }}>
        {icon ? (
          <MaterialCommunityIcons
            name={icon}
            size={18}
            color={theme.colors.primary}
          />
        ) : null}
        <AppText variant="caption">{label}</AppText>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {choices.map((choice) => <Choice key={choice.label} {...choice} />)}
      </View>
    </View>
  );
}

type FilterIconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

function filterSectionIcon(label: string): FilterIconName | null {
  if (label === "Date") return "calendar-range";
  if (label === "Accounts") return "bank-outline";
  if (label === "Categories" || label === "Income categories" || label === "Expense categories") return "shape-outline";
  if (label === "Payment modes") return "credit-card-outline";
  if (label === "Refund reporting") return "cash-refund";
  return null;
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }): React.JSX.Element {
  return (
    <Button
      label={label}
      variant={selected ? "primary" : "secondary"}
      accessibilityState={{ selected }}
      onPress={onPress}
    />
  );
}
