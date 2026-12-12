import { AppText, Button, Card, EmptyState, Row, Screen } from "@expense/ui";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback } from "react";
import { ActivityIndicator, ScrollView } from "react-native";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

type Props = NativeStackScreenProps<RootStackParamList, "TransactionDetail">;

export function TransactionDetailScreen({
  route,
  navigation,
}: Props): React.JSX.Element {
  const { repository, workspaceId, refreshToken } = useFinance();
  const load = useCallback(
    () => repository.transaction(workspaceId, route.params.transactionId),
    [repository, route.params.transactionId, workspaceId],
  );
  const { data, loading, error } = useRepositoryData(load, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 64 }}>
        {loading ? <ActivityIndicator style={{ margin: 32 }} /> : null}
        {error ? (
          <EmptyState title="Could not open transaction" description={error} />
        ) : null}
        {!loading && !data ? (
          <EmptyState
            title="Transaction not found"
            description="It may belong to a different workspace or may no longer be active."
          />
        ) : null}
        {data ? (
          <>
            <AppText variant="title">{data.merchant}</AppText>
            <AppText variant="amount">
              {data.direction === "out" ? "−" : "+"}
              {data.amountLabel}
            </AppText>
            <Card style={{ marginTop: 16 }}>
              <Detail label="Type" value={data.type} />
              <Detail label="Financial date" value={data.date} />
              <Detail label="Category" value={data.category} />
              <Detail label="Account" value={data.account} />
              {data.destinationAccount ? (
                <Detail label="Destination account" value={data.destinationAccount} />
              ) : null}
              {data.destinationAmountLabel ? (
                <Detail label="Destination amount" value={data.destinationAmountLabel} />
              ) : null}
              {data.feeAmountLabel ? (
                <Detail label="Transfer fee" value={data.feeAmountLabel} />
              ) : null}
              <Detail label="Payment mode" value={data.paymentMode} />
              <Detail label="Status" value={data.status} />
              {data.note ? <Detail label="Note" value={data.note} /> : null}
            </Card>
            <Card>
              <AppText variant="heading">History and integrity</AppText>
              <AppText>
                {data.status === "pending"
                  ? "Saved offline and awaiting the validated ledger posting adapter. No balance was changed."
                  : "Posted entries are immutable. Future edits require a reversal and replacement journal entry so the audit history remains intact."}
              </AppText>
              <AppText variant="caption">
                Correction, refund, and split controls are omitted until they
                can use the ledger service atomically.
              </AppText>
            </Card>
          </>
        ) : null}
        <Button
          label="Back"
          variant="secondary"
          onPress={() => navigation.goBack()}
        />
      </ScrollView>
    </Screen>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <Row>
      <AppText variant="caption">{label}</AppText>
      <AppText>{value}</AppText>
    </Row>
  );
}
