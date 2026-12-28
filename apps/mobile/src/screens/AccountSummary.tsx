import {
  AppText,
  Button,
  EmptyState,
  LedgerGroup,
  LedgerRow,
  Screen,
  useTheme,
} from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import {
  accountBalanceKindLabel,
  accountClassificationLabel,
  accountTypeLabel,
  journalKindLabel,
} from "../data/accounts";
import type {
  AccountActivityView,
  AccountView,
  FinanceRepository,
} from "../data/types";
import type { RootStackParamList } from "../navigation/types";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";
import { displayCalendarDate } from "../data/displayFormat";

const RECENT_ACTIVITY_LIMIT = 20;

type AccountSummaryData = {
  account: AccountView | null;
  recentActivity: readonly AccountActivityView[];
  hasMoreActivity: boolean;
};

async function loadAccountSummary(
  repository: FinanceRepository,
  workspaceId: string,
  accountId: string,
): Promise<AccountSummaryData> {
  const [accounts, activity] = await Promise.all([
    repository.accounts(workspaceId),
    repository.accountActivity(accountId),
  ]);
  return {
    account: accounts.find((item) => item.id === accountId) ?? null,
    recentActivity: activity.slice(0, RECENT_ACTIVITY_LIMIT),
    hasMoreActivity: activity.length > RECENT_ACTIVITY_LIMIT,
  };
}

export function AccountSummaryScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, "AccountSummary">): React.JSX.Element {
  const { accountId } = route.params;
  const { repository, workspace, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();

  const load = useCallback(
    () => loadAccountSummary(repository, workspaceId, accountId),
    [repository, workspaceId, accountId],
  );
  const { data, loading, error, recovery, retry } = useRepositoryData(load, refreshToken);

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
        }}
      >
        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading account summary"
            style={{ margin: 24 }}
          />
        ) : null}

        {error ? (
          <EmptyState
            title={recovery?.title ?? "Account summary unavailable"}
            description={recovery?.description ?? error}
            action={<Button label="Try again" onPress={retry} />}
          />
        ) : null}

        {!loading && !error && data && data.account === null ? (
          <EmptyState
            title="Account not found"
            description="This account is no longer in the current workspace."
          />
        ) : null}

        {!loading && !error && data?.account ? (
          <>
            <LedgerGroup
              title={data.account.name}
              description={`${accountTypeLabel(data.account.type)} · ${accountClassificationLabel(data.account.classification)} · ${data.account.currency}`}
              action={<AppText>{data.account.balanceLabel}</AppText>}
            >
              {data.account.availableCreditLabel ? (
                <LedgerRow>
                  <AppText variant="caption">
                    {data.account.availableCreditLabel}
                  </AppText>
                </LedgerRow>
              ) : null}
              <LedgerRow separator={false}>
                <AppText>
                  {accountBalanceKindLabel(data.account.classification)}:{" "}
                  {data.account.balanceLabel}
                </AppText>
                <AppText variant="caption">
                  Balances are derived from immutable journal postings. This
                  screen is read-only.
                </AppText>
              </LedgerRow>
            </LedgerGroup>

            <LedgerGroup title="Recent activity">
              {data.recentActivity.length === 0 ? (
                <LedgerRow separator={false}>
                  <AppText variant="caption">
                    No posted account activity yet.
                  </AppText>
                </LedgerRow>
              ) : null}
              {data.recentActivity.map((item, index, rows) => (
                <LedgerRow
                  key={item.entryId}
                  separator={index < rows.length - 1}
                >
                  <View style={{ gap: theme.spacing.xs }}>
                    <AppText>
                      {journalKindLabel(item.kind)} · {item.amountLabel}
                    </AppText>
                    <AppText variant="caption">
                      {displayCalendarDate(item.financialDate, workspace.dateFormat)}
                      {item.memo ? ` · ${item.memo}` : ""}
                    </AppText>
                    {item.relationLabel ? (
                      <AppText variant="caption">{item.relationLabel}</AppText>
                    ) : null}
                  </View>
                </LedgerRow>
              ))}
              {data.hasMoreActivity ? (
                <LedgerRow separator={false}>
                  <AppText variant="caption">
                    {`Showing the latest ${RECENT_ACTIVITY_LIMIT} postings.`}
                  </AppText>
                </LedgerRow>
              ) : null}
            </LedgerGroup>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
