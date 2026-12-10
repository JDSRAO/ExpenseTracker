import {
  AppText,
  Button,
  EmptyState,
  Field,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { TransactionRow } from "../components/TransactionRow";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import type { RootStackParamList } from "../navigation/types";
import type { TransactionQuery } from "../data/types";
import { useFinance } from "../state/FinanceProvider";

export function TransactionsScreen(): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TransactionQuery["type"]>("all");
  const [direction, setDirection] =
    useState<TransactionQuery["direction"]>("all");
  const [category, setCategory] = useState<TransactionQuery["category"]>("all");
  const [account, setAccount] = useState<TransactionQuery["account"]>("all");
  const [sort, setSort] = useState<TransactionQuery["sort"]>("newest");
  const query = useMemo(
    () => ({ search, type, direction, category, account, sort }),
    [account, category, direction, search, sort, type],
  );
  const load = useCallback(
    () => repository.transactions(workspaceId, query),
    [query, repository, workspaceId],
  );
  const { data, loading, error, retry } = useRepositoryData(load, refreshToken);
  return (
    <Screen>
      <WorkspaceHeader title="Transactions" />
      <Button
        label="+ Fast entry"
        onPress={() => navigation.navigate("FastEntry")}
      />
      <View style={{ marginTop: 12 }}>
        <Field
          label="Search descriptions, categories, or accounts"
          value={search}
          onChangeText={setSearch}
          placeholder="Search transactions"
        />
      </View>
      <Row style={{ flexWrap: "wrap", justifyContent: "flex-start" }}>
        <FilterChip
          label="All types"
          selected={type === "all"}
          onPress={() => setType("all")}
        />
        <FilterChip
          label="Expenses"
          selected={type === "expense"}
          onPress={() => setType("expense")}
        />
        <FilterChip
          label="Income"
          selected={type === "income"}
          onPress={() => setType("income")}
        />
        <FilterChip
          label="Money in"
          selected={direction === "in"}
          onPress={() => setDirection(direction === "in" ? "all" : "in")}
        />
        <FilterChip
          label="Groceries"
          selected={category === "Groceries"}
          onPress={() =>
            setCategory(category === "Groceries" ? "all" : "Groceries")
          }
        />
        <FilterChip
          label="Current account"
          selected={account === "Current account"}
          onPress={() =>
            setAccount(
              account === "Current account" ? "all" : "Current account",
            )
          }
        />
        <FilterChip
          label="Newest"
          selected={sort === "newest"}
          onPress={() => setSort("newest")}
        />
        <FilterChip
          label="Oldest"
          selected={sort === "oldest"}
          onPress={() => setSort("oldest")}
        />
        <FilterChip
          label="A–Z"
          selected={sort === "merchant"}
          onPress={() => setSort("merchant")}
        />
      </Row>
      {error ? (
        <EmptyState
          title="Could not load transactions"
          description={error}
          action={<Button label="Retry" onPress={retry} />}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          style={{ margin: 24 }}
          color={theme.colors.primary}
        />
      ) : null}
      {!loading && data?.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Try another search or filter, or add your first transaction."
        />
      ) : null}
      <FlatList
        style={{ marginTop: 12 }}
        data={data ?? []}
        contentContainerStyle={{ paddingBottom: 110 }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            onPress={() =>
              navigation.navigate("TransactionDetail", {
                transactionId: item.id,
              })
            }
          />
        )}
      />
    </Screen>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected
          ? theme.colors.surfaceStrong
          : theme.colors.surface,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <AppText variant="caption">{label}</AppText>
    </Pressable>
  );
}
