import type { TransactionQuery, TransactionView } from "./types";

export function queryTransactions(
  source: readonly TransactionView[],
  workspaceId: string,
  query: TransactionQuery,
): readonly TransactionView[] {
  const search = query.search.trim().toLocaleLowerCase();
  const filtered = source.filter((transaction) => {
    if (transaction.workspaceId !== workspaceId) return false;
    if (query.type !== "all" && transaction.type !== query.type) return false;
    if (query.direction !== "all" && transaction.direction !== query.direction)
      return false;
    if (query.category !== "all" && transaction.category !== query.category)
      return false;
    if (query.account !== "all" && transaction.account !== query.account)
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
