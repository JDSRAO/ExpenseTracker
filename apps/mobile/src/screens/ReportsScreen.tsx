import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, TextInput, View } from "react-native";
import type { ReportKind } from "@expense/reporting";
import { formatMoney } from "../data/money";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

export function ReportsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selectedKind, setSelectedKind] = useState<ReportKind | null>(null);
  const [datePreset, setDatePreset] = useState<"ALL_TIME" | "CUSTOM">("ALL_TIME");
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [paymentModeIds, setPaymentModeIds] = useState<string[]>([]);
  const load = useCallback(
    () => {
      if (datePreset === "CUSTOM" && (!from || !through)) {
        throw new Error("Enter both a start date and end date.");
      }
      if (datePreset === "CUSTOM" && from > through) {
        throw new Error("Start date must not be after end date.");
      }
      return repository.reports(workspaceId, {
        ...(selectedKind ? { kind: selectedKind } : {}),
        dateRange: datePreset === "CUSTOM"
          ? { preset: "CUSTOM", from, through }
          : { preset: "ALL_TIME" },
        ...(accountIds.length ? { accountIds } : {}),
        ...(categoryIds.length ? { categoryIds } : {}),
        ...(paymentModeIds.length ? { paymentModeIds } : {}),
      });
    },
    [
      repository,
      workspaceId,
      selectedKind,
      datePreset,
      from,
      through,
      accountIds,
      categoryIds,
      paymentModeIds,
    ],
  );
  const { data, loading, error } = useRepositoryData(load, refreshToken);
  const optionsLoad = useCallback(
    () => repository.entryOptions(workspaceId),
    [repository, workspaceId],
  );
  const modesLoad = useCallback(
    () => repository.paymentModes(workspaceId),
    [repository, workspaceId],
  );
  const { data: options } = useRepositoryData(optionsLoad, refreshToken);
  const { data: paymentModes } = useRepositoryData(modesLoad, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Reports" />
        <Card>
          <AppText variant="heading">Local report filters</AppText>
          <FilterChoices
            label="Date"
            choices={[
              { label: "All time", selected: datePreset === "ALL_TIME", onPress: () => setDatePreset("ALL_TIME") },
              { label: "Custom range", selected: datePreset === "CUSTOM", onPress: () => setDatePreset("CUSTOM") },
            ]}
          />
          {datePreset === "CUSTOM" ? (
            <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
              <TextInput
                value={from}
                onChangeText={setFrom}
                placeholder="Start date YYYY-MM-DD"
                placeholderTextColor={theme.colors.muted}
                style={{ color: theme.colors.text, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 10, padding: 10 }}
                accessibilityLabel="Report start date"
              />
              <TextInput
                value={through}
                onChangeText={setThrough}
                placeholder="End date YYYY-MM-DD"
                placeholderTextColor={theme.colors.muted}
                style={{ color: theme.colors.text, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 10, padding: 10 }}
                accessibilityLabel="Report end date"
              />
            </View>
          ) : null}
          {options ? (
            <FilterChoices
              label="Accounts"
              choices={options.accounts.map((account) => ({
                label: account.name,
                selected: accountIds.includes(account.id),
                onPress: () => setAccountIds((current) =>
                  current.includes(account.id)
                    ? current.filter((id) => id !== account.id)
                    : [...current, account.id]),
              }))}
            />
          ) : null}
          {options ? (
            <FilterChoices
              label="Categories"
              choices={[
                ...options.incomeCategories,
                ...options.expenseCategories,
              ].map((category) => ({
                label: category.name,
                selected: categoryIds.includes(category.id),
                onPress: () => setCategoryIds((current) =>
                  current.includes(category.id)
                    ? current.filter((id) => id !== category.id)
                    : [...current, category.id]),
              }))}
            />
          ) : null}
          {paymentModes ? (
            <FilterChoices
              label="Payment modes"
              choices={paymentModes.map((mode) => ({
                label: mode.name,
                selected: paymentModeIds.includes(mode.id),
                onPress: () => setPaymentModeIds((current) =>
                  current.includes(mode.id)
                    ? current.filter((id) => id !== mode.id)
                    : [...current, mode.id]),
              }))}
            />
          ) : null}
        </Card>
        <FilterChoices
          label="Report"
          choices={[
            { label: "All reports", selected: selectedKind === null, onPress: () => setSelectedKind(null) },
            { label: "Cash flow", selected: selectedKind === "CASH_FLOW", onPress: () => setSelectedKind("CASH_FLOW") },
            { label: "Categories", selected: selectedKind === "CATEGORY", onPress: () => setSelectedKind("CATEGORY") },
            { label: "Accounts", selected: selectedKind === "ACCOUNT_BALANCE", onPress: () => setSelectedKind("ACCOUNT_BALANCE") },
            { label: "Account activity", selected: selectedKind === "ACCOUNT_ACTIVITY", onPress: () => setSelectedKind("ACCOUNT_ACTIVITY") },
            { label: "Payment modes", selected: selectedKind === "PAYMENT_MODE", onPress: () => setSelectedKind("PAYMENT_MODE") },
            { label: "Budget", selected: selectedKind === "BUDGET_VS_ACTUAL", onPress: () => setSelectedKind("BUDGET_VS_ACTUAL") },
            { label: "Card outstanding", selected: selectedKind === "CREDIT_CARD_OUTSTANDING", onPress: () => setSelectedKind("CREDIT_CARD_OUTSTANDING") },
            { label: "Net worth", selected: selectedKind === "NET_WORTH", onPress: () => setSelectedKind("NET_WORTH") },
            { label: "Exposure", selected: selectedKind === "CURRENCY_EXPOSURE", onPress: () => setSelectedKind("CURRENCY_EXPOSURE") },
            { label: "Monthly", selected: selectedKind === "MONTHLY_COMPARISON", onPress: () => setSelectedKind("MONTHLY_COMPARISON") },
            { label: "Yearly", selected: selectedKind === "YEARLY_COMPARISON", onPress: () => setSelectedKind("YEARLY_COMPARISON") },
            { label: "Income", selected: selectedKind === "INCOME", onPress: () => setSelectedKind("INCOME") },
            { label: "Expenses", selected: selectedKind === "EXPENSES", onPress: () => setSelectedKind("EXPENSES") },
          ]}
        />
        {loading ? <ActivityIndicator /> : null}
        {error ? (
          <EmptyState title="Reports unavailable" description={error} />
        ) : null}
        {data?.map((report) => (
          <Card key={report.id}>
            <Row>
              <AppText variant="heading">{report.name}</AppText>
              <AppText variant="caption">
                {report.status === "available" ? "Ready" : "No linked data"}
              </AppText>
            </Row>
            <AppText>{report.description}</AppText>
            {report.status === "available" ? (
              <Button
                label={
                  expanded === report.id
                    ? "Close summary"
                    : "View local summary"
                }
                variant="secondary"
                onPress={() =>
                  setExpanded(expanded === report.id ? null : report.id)
                }
              />
            ) : (
              <AppText variant="caption">
                No posted data is available for this report in the selected
                workspace.
              </AppText>
            )}
            {expanded === report.id ? (
              <Card
                style={{
                  backgroundColor: theme.colors.surfaceStrong,
                  marginTop: 12,
                  marginBottom: 0,
                }}
              >
                {report.highlights.map((highlight) => (
                  <AppText key={highlight}>{highlight}</AppText>
                ))}
                <AppText variant="caption">
                  {report.filterSummary}
                </AppText>
                {report.rows.map((row) => (
                  <Row key={row.key} style={{ marginTop: 8 }}>
                    <AppText>{row.label}</AppText>
                    <AppText variant="caption">
                      {formatMoney(
                        row.amount.converted.amountMinor,
                        row.amount.converted.currency,
                        row.amount.converted.scale,
                      )}
                    </AppText>
                  </Row>
                ))}
                {report.empty ? (
                  <AppText variant="caption" color={theme.colors.muted}>
                    No posted data matches these report filters.
                  </AppText>
                ) : null}
              </Card>
            ) : null}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}

function FilterChoices({
  label,
  choices,
}: {
  label: string;
  choices: readonly {
    label: string;
    selected: boolean;
    onPress: () => void;
  }[];
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ marginTop: theme.spacing.sm, gap: 8 }}>
      <AppText variant="caption">{label}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {choices.map((choice) => (
          <Choice
            key={choice.label}
            label={choice.label}
            selected={choice.selected}
            onPress={choice.onPress}
          />
        ))}
      </View>
    </View>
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
