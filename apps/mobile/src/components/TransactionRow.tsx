import { AppText, Card, Row, useTheme } from "@expense/ui";
import { Pressable, View } from "react-native";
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
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${transaction.merchant}, ${transaction.amountLabel}, ${transaction.category}. Open details`}
        onPress={onPress}
      >
        <Row>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.surfaceStrong,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <AppText variant="caption">
              {transaction.merchant
                .trim()
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </AppText>
          </View>
          <View style={{ flex: 1 }}>
            <AppText>{transaction.merchant}</AppText>
            <AppText variant="caption">
              {transaction.category} · {transaction.date}
            </AppText>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <AppText color={amountColor}>
              {transaction.direction === "out"
                ? "−"
                : transaction.direction === "in"
                  ? "+"
                  : ""}
              {transaction.amountLabel}
            </AppText>
            <AppText variant="caption">
              {transaction.status === "posted"
                ? transaction.type === "transfer" && transaction.destinationAccount
                  ? `${transaction.account} → ${transaction.destinationAccount}`
                  : transaction.account
                : "Awaiting posting"}
            </AppText>
          </View>
        </Row>
      </Pressable>
    </Card>
  );
}
