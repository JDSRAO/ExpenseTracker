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
import { ActivityIndicator, ScrollView } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

export function AccountsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const load = useCallback(
    () => repository.accounts(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error } = useRepositoryData(load, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Accounts" />
        <AppText variant="caption">
          Balances are ledger-derived; a liability clearly shows what is owed.
        </AppText>
        {loading ? <ActivityIndicator style={{ margin: 24 }} /> : null}
        {error ? (
          <EmptyState title="Accounts unavailable" description={error} />
        ) : null}
        {!loading && data?.length === 0 ? (
          <EmptyState
            title="No accounts"
            description="A new workspace needs an account before posting transactions."
          />
        ) : null}
        {data?.map((account) => (
          <Card key={account.id} style={{ marginTop: 12 }}>
            <Row>
              <AppText variant="heading">{account.name}</AppText>
              <AppText>{account.balanceLabel}</AppText>
            </Row>
            <Row>
              <AppText variant="caption">{account.type}</AppText>
              <AppText variant="caption">
                {account.classification === "asset" ? "Asset" : "Liability"}
              </AppText>
            </Row>
            {account.availableCreditLabel ? (
              <AppText variant="caption">
                {account.availableCreditLabel}
              </AppText>
            ) : null}
            <Button
              label={
                selected === account.id
                  ? "Hide activity summary"
                  : "View account summary"
              }
              variant="secondary"
              onPress={() =>
                setSelected(selected === account.id ? null : account.id)
              }
            />
            {selected === account.id ? (
              <Card
                style={{
                  marginTop: 12,
                  marginBottom: 0,
                  backgroundColor: theme.colors.surfaceStrong,
                }}
              >
                <AppText>
                  {account.classification === "asset"
                    ? "Owned asset"
                    : "Amount owed"}
                  : {account.balanceLabel}
                </AppText>
                <AppText variant="caption">
                  Activity is derived from immutable journal postings for this
                  account.
                </AppText>
                <AppText variant="caption">
                  Historical corrections remain traceable; posted balances are
                  never directly editable.
                </AppText>
              </Card>
            ) : null}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
