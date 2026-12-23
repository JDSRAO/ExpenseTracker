import { AppText, LedgerRow, useTheme } from "@expense/ui";
import { View } from "react-native";
import type { TransactionView } from "../data/types";

export function TransactionRow({
  transaction,
  onPress,
}: {
  transaction: TransactionView;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const amountColor =
    transaction.direction === "in"
      ? theme.colors.success
      : transaction.direction === "out"
        ? theme.colors.danger
        : theme.colors.text;
  const accountLabel =
    transaction.status === "posted"
      ? transaction.type === "transfer" && transaction.destinationAccount
        ? `${transaction.account} → ${transaction.destinationAccount}`
        : transaction.account
      : "Awaiting posting";
  const directionLabel =
    transaction.direction === "in"
      ? "Received"
      : transaction.direction === "out"
        ? "Spent"
        : "Neutral";
  const signedAmount = `${transaction.direction === "out" ? "−" : transaction.direction === "in" ? "+" : ""}${transaction.amountLabel}`;
  return (
    <LedgerRow
      accessibilityLabel={`${transaction.merchant}, ${directionLabel}, ${signedAmount}, ${transaction.category}, ${accountLabel}. Open details`}
      accessibilityHint="Opens transaction details"
      onPress={onPress}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "flex-start",
          columnGap: theme.spacing.md,
          rowGap: theme.spacing.xs,
        }}
      >
        <View style={{ flexGrow: 1, flexBasis: 150, minWidth: 0 }}>
          <AppText>{transaction.merchant}</AppText>
          <AppText variant="caption" color={theme.colors.muted}>
            {transaction.category}
          </AppText>
        </View>
        <View
          style={{
            flexGrow: 1,
            flexBasis: 130,
            minWidth: 0,
            alignItems: "flex-end",
          }}
        >
          <AppText color={amountColor}>{signedAmount}</AppText>
          <AppText
            variant="caption"
            color={theme.colors.muted}
          >
            {directionLabel} · {accountLabel}
          </AppText>
        </View>
      </View>
    </LedgerRow>
  );
}
