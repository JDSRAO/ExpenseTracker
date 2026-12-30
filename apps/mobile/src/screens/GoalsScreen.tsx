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
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { formatMoneyInput, parseExactMoney, parseExactMoneyAllowZero } from "../data/money";
import { displayCalendarDate } from "../data/displayFormat";
import type { DateFormat } from "@expense/domain";
import type {
  DebtGoalView,
  SavingsGoalView,
  GoalsView,
} from "../data/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

type GoalKind = "savings" | "debt";

export function GoalsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken, refresh, workspace } = useFinance();
  const { theme } = useTheme();
  const load = useCallback(
    () => repository.goals(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  const [kind, setKind] = useState<GoalKind>("savings");
  const [formOpen, setFormOpen] = useState(false);
  const [editingSavings, setEditingSavings] = useState<SavingsGoalView | null>(null);
  const [editingDebt, setEditingDebt] = useState<DebtGoalView | null>(null);
  const [name, setName] = useState("");
  const [accountId, setAccountId] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [allocationInput, setAllocationInput] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const resetForm = (): void => {
    setFormOpen(false);
    setEditingSavings(null);
    setEditingDebt(null);
    setName("");
    setAccountId("");
    setTargetInput("");
    setAllocationInput("");
    setTargetDate("");
    setFormError("");
  };

  const openCreate = (nextKind: GoalKind): void => {
    setKind(nextKind);
    setEditingSavings(null);
    setEditingDebt(null);
    setName("");
    setAllocationInput("");
    setTargetInput("");
    setTargetDate("");
    setFormError("");
    const accounts = nextKind === "savings" ? data?.assetAccounts : data?.liabilityAccounts;
    setAccountId(accounts?.[0]?.id ?? "");
    setFormOpen(true);
  };

  const openSavingsEdit = (goal: SavingsGoalView): void => {
    setKind("savings");
    setEditingSavings(goal);
    setEditingDebt(null);
    setName(goal.name);
    setAccountId(goal.accountId);
    const scale = goalAccountScale(data, goal.accountId, "savings");
    setTargetInput(formatMoneyInput(goal.targetAmountMinor, scale));
    setAllocationInput(formatMoneyInput(goal.allocationMinor, scale));
    setTargetDate(goal.targetDate ?? "");
    setFormError("");
    setFormOpen(true);
  };

  const openDebtEdit = (goal: DebtGoalView): void => {
    setKind("debt");
    setEditingDebt(goal);
    setEditingSavings(null);
    setName(goal.name);
    setAccountId(goal.accountId);
    setTargetInput(formatMoneyInput(
      goal.targetBalanceMinor,
      goalAccountScale(data, goal.accountId, "debt"),
    ));
    setAllocationInput("");
    setTargetDate(goal.targetDate ?? "");
    setFormError("");
    setFormOpen(true);
  };

  const save = async (): Promise<void> => {
    if (!name.trim()) {
      setFormError("Enter a goal name.");
      return;
    }
    if (!accountId) {
      setFormError("Choose an available account.");
      return;
    }
    if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setFormError("Enter an optional target date as YYYY-MM-DD.");
      return;
    }
    const account = kind === "savings"
      ? data?.assetAccounts.find((item) => item.id === accountId)
      : data?.liabilityAccounts.find((item) => item.id === accountId);
    if (!account?.currency || account.scale === undefined) {
      setFormError("This account is unavailable. Refresh and try again.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (kind === "savings") {
        const targetAmount = parseExactMoney(targetInput, account.currency, account.scale);
        const allocation = parseExactMoney(allocationInput, account.currency, account.scale);
        if (editingSavings) {
          await repository.updateSavingsGoal({
            id: editingSavings.id,
            workspaceId,
            name: name.trim(),
            accountId,
            targetAmount,
            allocation,
            ...(targetDate ? { targetDate } : {}),
          });
        } else {
          await repository.createSavingsGoal({
            workspaceId,
            name: name.trim(),
            accountId,
            targetAmount,
            allocation,
            ...(targetDate ? { targetDate } : {}),
          });
        }
      } else {
        const startingBalance = account.outstandingMinor === undefined
          ? null
          : {
              amountMinor: account.outstandingMinor,
              currency: account.currency,
              scale: account.scale,
            };
        if (startingBalance === null || startingBalance.amountMinor <= 0) {
          throw new Error("Debt goals require a liability account with a positive balance.");
        }
        const targetBalance = parseExactMoneyAllowZero(
          targetInput,
          account.currency,
          account.scale,
        );
        if (targetBalance.amountMinor > startingBalance.amountMinor) {
          throw new Error("Debt target cannot exceed the captured starting balance.");
        }
        if (editingDebt) {
          await repository.updateDebtGoal({
            id: editingDebt.id,
            workspaceId,
            name: name.trim(),
            accountId,
            startingBalance,
            targetBalance,
            ...(targetDate ? { targetDate } : {}),
          });
        } else {
          await repository.createDebtGoal({
            workspaceId,
            name: name.trim(),
            accountId,
            startingBalance,
            targetBalance,
            ...(targetDate ? { targetDate } : {}),
          });
        }
      }
      resetForm();
      refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (message === "Savings allocation increase would exceed the ledger-derived account balance") {
        const account = savingsAccounts.find((item) => item.id === accountId);
        setFormError(
          account?.savingsAvailableForIncreaseLabel
            ? `This allocation is too high. The maximum available to allocate from this account is ${account.savingsAvailableForIncreaseLabel}. Reduce the allocation or choose another asset account.`
            : "This allocation is too high for the account balance. Reduce the allocation or choose another asset account.",
        );
      } else if (message === "Savings allocations cannot exceed a negative ledger-derived account balance") {
        setFormError("This account has no positive ledger balance available. Add money to the account or choose another asset account.");
      } else {
        setFormError(message || "Could not save the goal.");
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmArchive = (goalKind: GoalKind, goal: SavingsGoalView | DebtGoalView): void => {
    Alert.alert(
      `Archive ${goalKind} goal?`,
      "Archiving preserves history and releases the savings earmark. It does not move money or change posted journals.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            setArchivingId(goal.id);
            setFormError("");
            try {
              if (goalKind === "savings") await repository.archiveSavingsGoal(goal.id);
              else await repository.archiveDebtGoal(goal.id);
              refresh();
            } catch (cause) {
              setFormError(cause instanceof Error ? cause.message : "Could not archive the goal.");
            } finally {
              setArchivingId(null);
            }
          },
        },
      ],
    );
  };

  const savingsAccounts = data?.assetAccounts ?? [];
  const liabilityAccounts = data?.liabilityAccounts ?? [];
  const selectedSavingsAccount = savingsAccounts.find((item) => item.id === accountId);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}>
        <WorkspaceHeader />
        {loading && !data ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {error ? (
          <EmptyState
            title="Goals unavailable"
            description={error}
            action={<Button label="Try again" onPress={retry} />}
          />
        ) : null}
        {data ? (
          <>
            <Row>
              <Button
                label="Savings"
                onPress={() => setKind("savings")}
                variant={kind === "savings" ? "primary" : "secondary"}
              />
              <Button
                label="Debt"
                onPress={() => setKind("debt")}
                variant={kind === "debt" ? "primary" : "secondary"}
              />
            </Row>
            {formError ? (
              <Card>
                <AppText color={theme.colors.danger}>{formError}</AppText>
              </Card>
            ) : null}
            {kind === "savings" ? (
              <>
                {savingsAccounts.length === 0 ? (
                  <EmptyState
                    title="No available asset account"
                    description="Create or restore an active asset account before creating a savings goal."
                    action={<Button label="Refresh" onPress={retry} />}
                  />
                ) : (
                  <Button
                    label="+ New savings goal"
                    onPress={() => openCreate("savings")}
                    accessibilityLabel="Create savings goal"
                  />
                )}
                {data.savingsGoals.filter((goal) => !goal.archived).length === 0 ? (
                  <EmptyState
                    title="No active savings goals"
                    description="Savings allocations are earmarks, not account balances or transfers."
                  />
                ) : null}
                {data.savingsGoals.filter((goal) => !goal.archived).map((goal) => (
                  <SavingsGoalCard
                    key={goal.id}
                    goal={goal}
                    dateFormat={workspace.dateFormat}
                    archiving={archivingId === goal.id}
                    onEdit={() => openSavingsEdit(goal)}
                    onArchive={() => confirmArchive("savings", goal)}
                  />
                ))}
              </>
            ) : (
              <>
                {liabilityAccounts.length === 0 ? (
                  <EmptyState
                    title="No available liability account"
                    description="Create or restore an active liability account with a positive balance before creating a debt goal."
                    action={<Button label="Refresh" onPress={retry} />}
                  />
                ) : (
                  <Button
                    label="+ New debt goal"
                    onPress={() => openCreate("debt")}
                    accessibilityLabel="Create debt goal"
                  />
                )}
                {data.debtGoals.filter((goal) => !goal.archived).length === 0 ? (
                  <EmptyState
                    title="No active debt goals"
                    description="Debt progress is derived from immutable ledger postings."
                  />
                ) : null}
                {data.debtGoals.filter((goal) => !goal.archived).map((goal) => (
                  <DebtGoalCard
                    key={goal.id}
                    goal={goal}
                    dateFormat={workspace.dateFormat}
                    archiving={archivingId === goal.id}
                    onEdit={() => openDebtEdit(goal)}
                    onArchive={() => confirmArchive("debt", goal)}
                  />
                ))}
              </>
            )}
            {formOpen ? (
              <Card>
                <AppText variant="heading">
                  {editingSavings || editingDebt ? "Edit" : "Create"} {kind === "savings" ? "savings" : "debt"} goal
                </AppText>
                <Field
                  label="Goal name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Emergency fund"
                />
                <DropdownField
                  label={kind === "savings" ? "Asset account" : "Liability account"}
                  options={kind === "savings" ? savingsAccounts : liabilityAccounts}
                  selectedId={accountId}
                  onSelect={setAccountId}
                  disabled={editingSavings !== null || editingDebt !== null}
                  emptyMessage="No available account."
                />
                {accountId ? (
                  <AppText variant="caption" color={theme.colors.muted}>
                    {kind === "savings"
                      ? "Ledger balance is shown in the goal card; this allocation does not move money."
                      : "Starting balance comes from the current ledger-derived liability balance."}
                  </AppText>
                ) : null}
                {kind === "savings" && accountId ? (
                  selectedSavingsAccount?.savingsAvailableForIncreaseLabel ? (
                    <Card>
                      <AppText variant="caption" color={theme.colors.muted}>Available to allocate</AppText>
                      <AppText>{selectedSavingsAccount.savingsAvailableForIncreaseLabel}</AppText>
                      {selectedSavingsAccount.savingsAllocatedLabel ? (
                        <AppText variant="caption" color={theme.colors.muted}>
                          Already earmarked: {selectedSavingsAccount.savingsAllocatedLabel}
                        </AppText>
                      ) : null}
                    </Card>
                  ) : null
                ) : null}
                <Field
                  label={kind === "savings" ? "Target amount" : "Target liability balance"}
                  value={targetInput}
                  onChangeText={setTargetInput}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                />
                {kind === "savings" ? (
                  <Field
                    label="Allocation from ledger asset balance"
                    value={allocationInput}
                    onChangeText={setAllocationInput}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />
                ) : null}
                <Field
                  label="Optional target date (YYYY-MM-DD)"
                  value={targetDate}
                  onChangeText={setTargetDate}
                  placeholder="2027-12-31"
                />
                <Button
                  label={saving ? "Saving..." : "Save goal"}
                  onPress={() => void save()}
                  disabled={saving}
                  busy={saving}
                />
                <Button label="Cancel" onPress={resetForm} variant="secondary" disabled={saving} />
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function goalAccountScale(
  data: GoalsView | null,
  accountId: string,
  kind: "savings" | "debt",
): number {
  const account = kind === "savings"
    ? data?.assetAccounts.find((item) => item.id === accountId)
    : data?.liabilityAccounts.find((item) => item.id === accountId);
  return account?.scale ?? 2;
}

function SavingsGoalCard({
  goal,
  dateFormat,
  archiving,
  onEdit,
  onArchive,
}: {
  goal: SavingsGoalView;
  dateFormat: DateFormat;
  archiving: boolean;
  onEdit: () => void;
  onArchive: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Card
      accessibilityLabel={`${goal.name}. Savings earmark, not ledger balance. Account: ${goal.accountName}.`}
    >
      <Row>
        <AppText variant="heading">{goal.name}</AppText>
        {goal.accountArchived ? (
          <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
        ) : null}
      </Row>
      <AppText variant="caption" color={theme.colors.muted}>
        Savings earmark allocation: {goal.allocationLabel}
      </AppText>
      <AppText>Target: {goal.targetAmountLabel}</AppText>
      {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      <Row style={{ marginTop: theme.spacing.sm }}>
        <AppText variant="caption">Ledger asset balance</AppText>
        <AppText>{goal.ledgerBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">All active allocations</AppText>
        <AppText>{goal.allocatedTotalLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Available to allocate</AppText>
        <AppText>{goal.availableForIncreaseLabel}</AppText>
      </Row>
      {goal.shortfallLabel ? (
        <AppText color={theme.colors.danger}>
          Allocation shortfall: {goal.shortfallLabel}. Allocations are preserved.
        </AppText>
      ) : null}
      <Button label="Edit" onPress={onEdit} variant="secondary" />
      <Button
        label={archiving ? "Archiving..." : "Archive"}
        onPress={onArchive}
        variant="secondary"
        disabled={archiving}
        busy={archiving}
      />
    </Card>
  );
}

function DebtGoalCard({
  goal,
  dateFormat,
  archiving,
  onEdit,
  onArchive,
}: {
  goal: DebtGoalView;
  dateFormat: DateFormat;
  archiving: boolean;
  onEdit: () => void;
  onArchive: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Card accessibilityLabel={`${goal.name}. Debt goal ledger liability balance: ${goal.currentBalanceLabel}.`}>
      <Row>
        <AppText variant="heading">{goal.name}</AppText>
        {goal.accountArchived ? (
          <AppText variant="caption" color={theme.colors.danger}>Archived account</AppText>
        ) : null}
      </Row>
      <AppText variant="caption" color={theme.colors.muted}>Account: {goal.accountName}</AppText>
      <Row style={{ marginTop: theme.spacing.sm }}>
        <AppText variant="caption">Captured starting liability</AppText>
        <AppText>{goal.startingBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Target liability balance</AppText>
        <AppText>{goal.targetBalanceLabel}</AppText>
      </Row>
      <Row>
        <AppText variant="caption">Current ledger liability</AppText>
        <AppText>{goal.currentBalanceLabel}</AppText>
      </Row>
      {goal.targetReached ? (
        <AppText color={theme.colors.success}>Target reached</AppText>
      ) : (
        <AppText>Remaining: {goal.remainingLabel}</AppText>
      )}
      {goal.balanceState === "CREDIT" ? (
        <AppText color={theme.colors.success}>The account is in credit.</AppText>
      ) : goal.balanceState === "ZERO" ? (
        <AppText color={theme.colors.success}>The liability balance is zero.</AppText>
      ) : goal.netLiabilityChangeMinor > 0 ? (
        <AppText color={theme.colors.danger}>
          Debt regressed by {goal.netLiabilityChangeLabel} since the goal baseline.
        </AppText>
      ) : null}
      {goal.targetDate ? <AppText variant="caption">Target date: {displayCalendarDate(goal.targetDate, dateFormat)}</AppText> : null}
      <Button label="Edit" onPress={onEdit} variant="secondary" />
      <Button
        label={archiving ? "Archiving..." : "Archive"}
        onPress={onArchive}
        variant="secondary"
        disabled={archiving}
        busy={archiving}
      />
    </Card>
  );
}
