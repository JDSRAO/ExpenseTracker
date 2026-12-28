import {
  AppText,
  Button,
  Card,
  EmptyState,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { displayCalendarDate } from "../data/displayFormat";
import type { RootStackParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import {
  readStatementReminderStatus,
  type StatementReminderStatus,
} from "./statementReminderStatus";

type Props = NativeStackScreenProps<RootStackParamList, "CreditCardStatements">;

export function CreditCardStatementsScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, refreshToken, workspace } = useFinance();
  const { theme } = useTheme();
  const accountId = route.params.accountId;
  const [reminderStatus, setReminderStatus] =
    useState<StatementReminderStatus | null>(null);
  const [reminderLoading, setReminderLoading] = useState(true);

  const load = useCallback(
    () => repository.creditCardStatements(accountId),
    [accountId, repository],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);

  const loadReminderStatus = useCallback(async () => {
    setReminderLoading(true);
    try {
      setReminderStatus(await readStatementReminderStatus());
    } finally {
      setReminderLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReminderStatus();
  }, [loadReminderStatus, refreshToken]);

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
        <Button
          label="Back to accounts"
          variant="secondary"
          onPress={() => navigation.goBack()}
        />
        {loading ? (
          <ActivityIndicator accessibilityLabel="Loading card statements" />
        ) : null}
        {error ? (
          <Card>
            <EmptyState
              title="Card statements unavailable"
              description={`${error} No statement snapshots were changed.`}
            />
            <Button label="Retry loading statements" onPress={retry} />
          </Card>
        ) : null}
        {data ? (
          <>
            <AppText variant="title" accessibilityRole="header">
              {data.cardName} statements
            </AppText>
            <AppText variant="caption">
              Statement snapshots are immutable. If a charge posts after a
              cutoff, it appears in a later statement and earlier snapshots
              remain unchanged.
            </AppText>
            <Card accessibilityLabel="Card statement summary">
              <AppText variant="heading" accessibilityRole="header">
                Linked liability
              </AppText>
              <AppText>{data.liabilityAccountName}</AppText>
              {data.issuerName ? (
                <AppText variant="caption">Issuer: {data.issuerName}</AppText>
              ) : null}
              <AppText>
                Remaining liability: {data.remainingLiabilityLabel}
              </AppText>
              <AppText variant="caption">
                Calculated from posted ledger activity as of{" "}
                {displayCalendarDate(data.asOfDate, workspace.dateFormat)}.
              </AppText>
            </Card>
            <Card accessibilityLabel="Statement reminders">
              <AppText variant="heading" accessibilityRole="header">
                Statement reminders
              </AppText>
              <AppText variant="caption">
                Reminder scheduling is local to this device.
              </AppText>
              {reminderLoading ? (
                <ActivityIndicator accessibilityLabel="Checking reminder status" />
              ) : reminderStatus ? (
                <View style={{ gap: theme.spacing.xs }}>
                  <AppText>{reminderStatus.title}</AppText>
                  <AppText variant="caption">{reminderStatus.detail}</AppText>
                </View>
              ) : null}
              <Button
                label="Refresh reminder status"
                variant="secondary"
                onPress={() => void loadReminderStatus()}
              />
            </Card>
            <Card accessibilityLabel="Statement snapshots">
              <AppText variant="heading" accessibilityRole="header">
                Statement snapshots
              </AppText>
              {data.statements.length === 0 ? (
                <EmptyState
                  title="No statement snapshots yet"
                  description="A snapshot appears only after a statement is generated for this card cycle."
                />
              ) : (
                <View style={{ gap: theme.spacing.sm }}>
                  {data.statements.map((statement) => (
                    <View
                      key={statement.id}
                      style={{
                        borderWidth: 1,
                        borderColor: theme.colors.border,
                        borderRadius: theme.radius.md,
                        padding: theme.spacing.md,
                        gap: theme.spacing.xs,
                      }}
                    >
                      <AppText variant="heading">
                        Statement{" "}
                        {displayCalendarDate(statement.statementDate, workspace.dateFormat)}
                      </AppText>
                      <AppText>
                        Statement amount: {statement.statementAmountLabel}
                      </AppText>
                      <AppText>
                        Due date:{" "}
                        {displayCalendarDate(statement.dueDate, workspace.dateFormat)}
                      </AppText>
                      <AppText>
                        Minimum payment: {statement.minimumPaymentLabel}
                      </AppText>
                      <AppText>
                        Paid by due date: {statement.paidByDueDateLabel}
                      </AppText>
                      <AppText>
                        Minimum-payment shortfall:{" "}
                        {statement.minimumPaymentShortfallLabel}
                      </AppText>
                      <AppText variant="caption">
                        {statement.minimumPaymentStatus}
                      </AppText>
                      <AppText variant="caption">
                        Opening {statement.openingBalanceLabel} · Cycle debits{" "}
                        {statement.cycleDebitTotalLabel} · Cycle credits{" "}
                        {statement.cycleCreditTotalLabel} · Net{" "}
                        {statement.cycleNetChangeLabel}
                      </AppText>
                      <AppText variant="caption">
                        Included charges: {statement.includedChargeCount}. Late
                        postings captured in later cycles:{" "}
                        {statement.lateChargeCount}.
                      </AppText>
                      <AppText variant="caption">
                        {statement.interestChargeStatus}
                      </AppText>
                      <AppText variant="caption">
                        {statement.lateFeeStatus}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}
            </Card>
            <Card accessibilityLabel="Repayment history">
              <AppText variant="heading" accessibilityRole="header">
                Repayment history
              </AppText>
              <AppText variant="caption">
                Repayments posted to this liability account are listed below.
              </AppText>
              {data.repaymentHistory.length === 0 ? (
                <EmptyState
                  title="No repayments posted"
                  description="Repayments appear after a card repayment is posted from Fast Entry."
                />
              ) : (
                <View style={{ gap: theme.spacing.sm }}>
                  {data.repaymentHistory.map((repayment) => (
                    <View key={repayment.id} style={{ gap: theme.spacing.xs }}>
                      <AppText>
                        {displayCalendarDate(repayment.financialDate, workspace.dateFormat)} ·{" "}
                        {repayment.amountLabel}
                      </AppText>
                      <AppText variant="caption">
                        {repayment.description} · From{" "}
                        {repayment.payingAccountLabel}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
