import type { TransactionQuery, TransactionView } from "./types";

export function queryTransactions(
  source: readonly TransactionView[],
  workspaceId: string,
  query: TransactionQuery,
): readonly TransactionView[] {
  const search = query.search.trim().toLocaleLowerCase();
  const filtered = source.filter((transaction) => {
    if (transaction.workspaceId !== workspaceId) return false;
    const selectedTypes = query.types ?? [];
    if (
      selectedTypes.length > 0 &&
      !selectedTypes.includes(transaction.type)
    ) return false;
    if (
      query.type !== undefined &&
      query.type !== "all" &&
      transaction.type !== query.type
    ) return false;
    if (query.direction !== "all" && transaction.direction !== query.direction)
      return false;
    const selectedCategoryIds = query.categoryIds ?? [];
    if (
      selectedCategoryIds.length > 0 &&
      !selectedCategoryIds.some((id) => transaction.categoryIds.includes(id))
    )
      return false;
    if (
      query.category !== undefined &&
      query.category !== "all" &&
      transaction.category !== query.category
    )
      return false;
    if (
      query.accountId !== undefined &&
      !transaction.accountIds.includes(query.accountId)
    )
      return false;
    if (
      query.account !== undefined &&
      query.account !== "all" &&
      transaction.account !== query.account
    )
      return false;
    if (query.startDate !== undefined && transaction.date < query.startDate)
      return false;
    if (query.endDate !== undefined && transaction.date > query.endDate)
      return false;
    if (!search) return true;
    return [
      transaction.merchant,
      transaction.note,
      transaction.category,
      transaction.account,
    ]
      .join(" ")
      .toLocaleLowerCase()
      .includes(search);
  });
  return [...filtered].sort((a, b) => {
    if (query.sort === "merchant") return a.merchant.localeCompare(b.merchant);
    return query.sort === "oldest"
      ? a.date.localeCompare(b.date)
      : b.date.localeCompare(a.date);
  });
}
