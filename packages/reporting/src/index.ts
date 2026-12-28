import type {
  Account,
  Budget,
  CreditCard,
  DebtGoal,
  Money,
  RefundRelation,
  SavingsGoal,
  Transaction,
} from "@expense/domain";
import { categorySubtreeIds, rootCategoryId } from "@expense/domain";
import {
  calculateAccountBalance,
  calculateBudget,
  calculateCashFlow,
  calculateNetWorth,
  type DateRange,
  type DebtGoalProgress,
  type JournalEntry,
  type ReportParameters,
  type SavingsAllocationCoverage,
} from "@expense/ledger";
import { assertFinancialDate, currencyScale } from "@expense/validation";

export type { ReportKind, ReportParameters, DateRange } from "@expense/ledger";

export type CoreReportChartKind =
  | "CASH_FLOW"
  | "CATEGORY"
  | "BUDGET_VS_ACTUAL";

export const CORE_REPORT_CHART_KINDS = [
  "CASH_FLOW",
  "CATEGORY",
  "BUDGET_VS_ACTUAL",
] as const satisfies readonly CoreReportChartKind[];

export type ReportChartInput<TSummary = Record<string, Money>> =
  ExecutableReportEnvelope<TSummary> & {
    readonly kind: CoreReportChartKind;
  };

export interface SerializableReportAmount {
  readonly originals: readonly Money[];
  readonly converted: Money;
}

export interface ExecutableReportRow {
  readonly key: string;
  readonly label: string;
  readonly amount: SerializableReportAmount;
  readonly sourceEntryIds: readonly string[];
  readonly childRows?: readonly ExecutableReportRow[];
  readonly chartRatioBasisPoints?: number;
  readonly status?: "ON_TRACK" | "WARNING" | "EXCEEDED";
  readonly classification?: "ASSET" | "LIABILITY";
}

export interface MixedCurrencyPresentationContext {
  readonly reportingCurrency: string;
  readonly mixed: boolean;
  readonly originalCurrencies: readonly string[];
}

export interface CategoryCompositionRow {
  readonly key: string;
  readonly label: string;
  readonly amount: SerializableReportAmount;
  readonly sourceEntryIds: readonly string[];
  readonly sourceKeys?: readonly string[];
  readonly chartRatioBasisPoints: number;
}

export interface CategoryCompositionPresentation {
  readonly context: MixedCurrencyPresentationContext;
  readonly rows: readonly CategoryCompositionRow[];
  readonly positiveRowCount: number;
  readonly positiveTotal: Money;
}

export interface AccountPresentationRow {
  readonly key: string;
  readonly label: string;
  readonly exact: Money;
  readonly outstandingMinor: number;
  readonly classification: "ASSET" | "LIABILITY";
  readonly chartRatioBasisPoints: number;
  readonly sourceEntryIds: readonly string[];
}

export interface AccountPresentation {
  readonly context: MixedCurrencyPresentationContext;
  readonly assets: readonly AccountPresentationRow[];
  readonly liabilities: readonly AccountPresentationRow[];
}

export interface BudgetBarPresentationRow {
  readonly key: string;
  readonly label: string;
  readonly actual: Money;
  readonly allocated: Money;
  readonly remaining: Money;
  readonly exactRemainingMinor: number;
  readonly visualRatioBasisPoints: number;
  readonly exceeded: boolean;
  readonly status: "ON_TRACK" | "WARNING" | "EXCEEDED";
  readonly context: MixedCurrencyPresentationContext;
}

export interface BudgetPresentation {
  readonly context: MixedCurrencyPresentationContext;
  readonly bars: readonly BudgetBarPresentationRow[];
}

export interface ExecutableReportEnvelope<TSummary = Record<string, Money>> {
  readonly parameters: ReportParameters;
  readonly generatedAt: string;
  readonly filterSummary: string;
  readonly summary: TSummary;
  readonly rows: readonly ExecutableReportRow[];
  readonly empty: boolean;
  readonly schemaVersion: 1;
  readonly categoryComposition?: CategoryCompositionPresentation;
  readonly accountPresentation?: AccountPresentation;
  readonly budgetPresentation?: BudgetPresentation;
  readonly presentation?: {
    readonly categoryComposition?: CategoryCompositionPresentation;
    readonly accountPresentation?: AccountPresentation;
    readonly budgetPresentation?: BudgetPresentation;
  };
}

export interface ReportingInput {
  readonly entries: readonly JournalEntry[];
  readonly accounts: readonly Account[];
  readonly transactions?: readonly Transaction[];
  readonly budgets?: readonly Budget[];
  readonly creditCards?: readonly CreditCard[];
  readonly savingsGoals?: readonly SavingsGoal[];
  readonly debtGoals?: readonly DebtGoal[];
  readonly paymentModes?: ReadonlyMap<string, string>;
  readonly refundOriginalDates?: ReadonlyMap<string, string>;
  readonly refundRelations?: readonly RefundRelation[];
  readonly asOf: string;
  readonly generatedAt: string;
}

interface Movement {
  readonly key: string;
  readonly label: string;
  readonly original: Money;
  readonly converted: Money;
  readonly side: 1 | -1;
  readonly entryId: string;
}

type Summary = Record<string, Money>;

const EMPTY_IDS: readonly string[] = Object.freeze([]);

function money(amountMinor: number, currency: string): Money {
  if (!Number.isSafeInteger(amountMinor)) throw new Error("Report amount exceeds the safe integer range");
  return { amountMinor, currency, scale: currencyScale(currency) };
}

function dateBounds(range: DateRange): { from?: string; through?: string } {
  if (range.preset === "ALL_TIME") return {};
  assertFinancialDate(range.from, "dateRange.from");
  assertFinancialDate(range.through, "dateRange.through");
  if (range.from > range.through) throw new Error("dateRange.from must not be after dateRange.through");
  return { from: range.from, through: range.through };
}

function effectiveRefundDate(
  entry: JournalEntry,
  input: ReportingInput,
  refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE",
): string {
  const relations = input.refundRelations?.filter((relation) =>
    relation.refundTransactionId === entry.transactionId,
  ) ?? [];
  if (refundPolicy === "ORIGINAL_DATE" && relations.length > 0) {
    const originalId = relations[0]?.originalTransactionId;
    const originalDate = input.transactions?.find((transaction) => transaction.id === originalId)?.financialDate;
    if (originalDate !== undefined) return originalDate;
  }
  if (refundPolicy === "ORIGINAL_DATE") {
    return input.refundOriginalDates?.get(entry.transactionId) ?? entry.financialDate;
  }
  return entry.financialDate;
}

function originalRefundDates(
  input: ReportingInput,
  refundPolicy: "ORIGINAL_DATE" | "REFUND_DATE",
): ReadonlyMap<string, string> {
  const dates = new Map(input.refundOriginalDates ?? []);
  if (refundPolicy === "REFUND_DATE") return dates;
  const transactions = new Map(input.transactions?.map((transaction) => [transaction.id, transaction]) ?? []);
  for (const relation of input.refundRelations ?? []) {
    const original = transactions.get(relation.originalTransactionId);
    if (original !== undefined) dates.set(relation.refundTransactionId, original.financialDate);
  }
  return dates;
}

function expandedCategoryIds(
  parameters: ReportParameters,
  accounts: readonly Account[],
): ReadonlySet<string> | undefined {
  if (parameters.categoryIds === undefined) return undefined;
  // A parent category filter selects the parent and every descendant leaf.
  const expanded = new Set<string>();
  for (const categoryId of parameters.categoryIds) {
    for (const id of categorySubtreeIds(categoryId, accounts)) expanded.add(id);
  }
  return expanded;
}

function applicableEntries(
  parameters: ReportParameters,
  input: ReportingInput,
  attributeRefundDates = false,
): readonly JournalEntry[] {
  const bounds = dateBounds(parameters.dateRange);
  const transactionTypes = parameters.transactionTypes === undefined
    ? undefined
    : new Set(parameters.transactionTypes);
  const accountIds = parameters.accountIds === undefined ? undefined : new Set(parameters.accountIds);
  const categoryIds = expandedCategoryIds(parameters, input.accounts);
  const paymentModeIds = parameters.paymentModeIds === undefined
    ? undefined
    : new Set(parameters.paymentModeIds);
  const transactionById = new Map(input.transactions?.map((item) => [item.id, item]) ?? []);
  return input.entries.filter((entry) => {
    if (entry.workspaceId !== parameters.workspaceId) return false;
    if (entry.reportingCurrency !== parameters.reportingCurrency) return false;
    const effectiveDate = attributeRefundDates && entry.kind === "REFUND"
      ? effectiveRefundDate(entry, input, parameters.refundPolicy)
      : entry.financialDate;
    if (bounds.from !== undefined && effectiveDate < bounds.from) return false;
    if (bounds.through !== undefined && effectiveDate > bounds.through) return false;
    if (transactionTypes !== undefined && !transactionTypes.has(entry.kind)) return false;
    if (accountIds !== undefined && !entry.postings.some((posting) => accountIds.has(posting.accountId))) return false;
    const hasCategoryPosting = entry.postings.some((posting) => {
      const account = input.accounts.find((candidate) => candidate.id === posting.accountId);
      return account?.classification === "INCOME" || account?.classification === "EXPENSE";
    });
    if (categoryIds !== undefined &&
      (!hasCategoryPosting ||
        !entry.postings.some((posting) => categoryIds.has(posting.accountId)))) {
      return false;
    }
    if (paymentModeIds !== undefined) {
      const transaction = transactionById.get(entry.transactionId);
      if (transaction?.paymentModeId === undefined || !paymentModeIds.has(transaction.paymentModeId)) return false;
    }
    return true;
  });
}

function filteredAccounts(parameters: ReportParameters, input: ReportingInput): readonly Account[] {
  const ids = parameters.accountIds === undefined ? undefined : new Set(parameters.accountIds);
  return input.accounts.filter((account) =>
    account.workspaceId === parameters.workspaceId &&
    (ids === undefined || ids.has(account.id)));
}

function workspaceAccounts(parameters: ReportParameters, input: ReportingInput): readonly Account[] {
  return input.accounts.filter((account) => account.workspaceId === parameters.workspaceId);
}

function signedMinor(value: bigint, field: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error(`${field} exceeds the safe integer range`);
  }
  return Number(value);
}

function aggregate(
  movements: readonly Movement[],
  reportingCurrency: string,
  keyPrefix = "",
): readonly ExecutableReportRow[] {
  const groups = new Map<string, {
    label: string;
    converted: bigint;
    originals: Map<string, { currency: string; scale: number; amount: bigint }>;
    entries: Set<string>;
  }>();
  for (const movement of movements) {
    const group = groups.get(movement.key) ?? {
      label: movement.label,
      converted: 0n,
      originals: new Map<string, { currency: string; scale: number; amount: bigint }>(),
      entries: new Set<string>(),
    };
    group.converted += BigInt(movement.converted.amountMinor) * BigInt(movement.side);
    const originalKey = `${movement.original.currency}:${movement.original.scale}`;
    const original = group.originals.get(originalKey) ?? {
      currency: movement.original.currency,
      scale: movement.original.scale,
      amount: 0n,
    };
    original.amount += BigInt(movement.original.amountMinor) * BigInt(movement.side);
    group.originals.set(originalKey, original);
    group.entries.add(movement.entryId);
    groups.set(movement.key, group);
  }
  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, group]) => ({
      key: `${keyPrefix}${key}`,
      label: group.label,
      amount: {
        originals: [...group.originals.values()].map((item) =>
          money(signedMinor(item.amount, "original report amount"), item.currency)),
        converted: money(signedMinor(group.converted, "converted report amount"), reportingCurrency),
      },
      sourceEntryIds: [...group.entries].sort(),
    }));
}

function withChartRatios(
  rows: readonly ExecutableReportRow[],
): readonly ExecutableReportRow[] {
  const maximum = rows.reduce((max, row) => {
    const amount = BigInt(row.amount.converted.amountMinor);
    const absolute = amount < 0n ? -amount : amount;
    return absolute > max ? absolute : max;
  }, 0n);
  if (maximum === 0n) return rows.map((row) => ({ ...row, chartRatioBasisPoints: 0 }));
  return rows.map((row) => ({
    ...row,
    chartRatioBasisPoints: signedMinor(
      (BigInt(Math.abs(row.amount.converted.amountMinor)) * 10_000n + maximum / 2n) / maximum,
      "chart ratio basis points",
    ),
  }));
}

function classificationMovements(
  parameters: ReportParameters,
  input: ReportingInput,
  classifications: ReadonlySet<Account["classification"]>,
  key: "account" | "month" | "year",
  expenseAsNegative = false,
  attributeRefundDates = false,
): readonly Movement[] {
  const accountById = new Map(input.accounts.map((account) => [account.id, account]));
  const categoryScope = expandedCategoryIds(parameters, input.accounts);
  const entries = applicableEntries(parameters, input, attributeRefundDates);
  const movements: Movement[] = [];
  for (const entry of entries) {
    for (const posting of entry.postings) {
      const account = accountById.get(posting.accountId);
      if (account === undefined || !classifications.has(account.classification)) continue;
      if (parameters.accountIds !== undefined &&
        (account.classification === "ASSET" || account.classification === "LIABILITY") &&
        !parameters.accountIds.includes(account.id)) {
        continue;
      }
      if (categoryScope !== undefined &&
        (account.classification === "INCOME" || account.classification === "EXPENSE") &&
        !categoryScope.has(account.id)) {
        continue;
      }
      const normalDebit =
        account.classification === "ASSET" || account.classification === "EXPENSE";
      const normalSide: 1 | -1 =
        posting.side === (normalDebit ? "DEBIT" : "CREDIT") ? 1 : -1;
      const side: 1 | -1 = expenseAsNegative && account.classification === "EXPENSE"
        ? (normalSide === 1 ? -1 : 1)
        : normalSide;
      const financialDate = attributeRefundDates && entry.kind === "REFUND"
        ? effectiveRefundDate(entry, input, parameters.refundPolicy)
        : entry.financialDate;
      const movementKey = key === "month"
        ? financialDate.slice(0, 7)
        : key === "year"
          ? financialDate.slice(0, 4)
          : account.id;
      movements.push({
        key: movementKey,
        label: key === "account" ? account.name : movementKey,
        original: posting.accountAmount,
        converted: posting.reportingAmount,
        side,
        entryId: entry.id,
      });
    }
  }
  return movements;
}

function summaryFromRows(
  rows: readonly ExecutableReportRow[],
  currency: string,
  label: string,
): Summary {
  const total = rows.reduce((sum, row) => sum + BigInt(row.amount.converted.amountMinor), 0n);
  return { [label]: money(signedMinor(total, `${label} total`), currency) };
}

function envelope(
  parameters: ReportParameters,
  input: ReportingInput,
  summary: Summary,
  rows: readonly ExecutableReportRow[],
): ExecutableReportEnvelope<Summary> {
  const filters = [
    parameters.dateRange.preset === "ALL_TIME"
      ? "all dates"
      : `${parameters.dateRange.from} through ${parameters.dateRange.through}`,
    parameters.reportingCurrency,
    ...(parameters.accountIds?.length ? [`accounts:${parameters.accountIds.join(",")}`] : []),
    ...(parameters.categoryIds?.length ? [`categories:${parameters.categoryIds.join(",")}`] : []),
    ...(parameters.paymentModeIds?.length ? [`payment modes:${parameters.paymentModeIds.join(",")}`] : []),
  ];
  return {
    parameters,
    generatedAt: input.generatedAt,
    filterSummary: filters.join(" · "),
    summary,
    rows,
    empty: rows.length === 0,
    schemaVersion: 1,
  };
}

function presentationContext(
  report: ExecutableReportEnvelope,
): MixedCurrencyPresentationContext {
  const currencies = new Set(report.rows.flatMap((row) =>
    row.amount.originals.map((amount) => amount.currency)));
  currencies.delete(report.parameters.reportingCurrency);
  const originalCurrencies = [...currencies].sort();
  return {
    reportingCurrency: report.parameters.reportingCurrency,
    mixed: originalCurrencies.length > 0,
    originalCurrencies,
  };
}

function aggregateOriginals(
  rows: readonly (ExecutableReportRow | CategoryCompositionRow)[],
): readonly Money[] {
  const totals = new Map<string, { currency: string; scale: number; amount: bigint }>();
  for (const row of rows) {
    for (const original of row.amount.originals) {
      const key = `${original.currency}:${original.scale}`;
      const total = totals.get(key) ?? { currency: original.currency, scale: original.scale, amount: 0n };
      total.amount += BigInt(original.amountMinor);
      totals.set(key, total);
    }
  }
  return [...totals.values()]
    .sort((left, right) => left.currency.localeCompare(right.currency))
    .map((item) => money(signedMinor(item.amount, "presentation original total"), item.currency));
}

/**
 * Reporting-owned positive category composition. Negative and zero rows are intentionally
 * excluded. For more than five positive rows, exactly one exact `Other` row contains
 * the smallest rows after the four largest rows are retained.
 */
export function buildCategoryComposition(
  report: ExecutableReportEnvelope,
): CategoryCompositionPresentation {
  const context = presentationContext(report);
  const positive = report.rows
    .filter((row) => row.amount.converted.amountMinor > 0)
    .sort((left, right) => {
      const difference = BigInt(right.amount.converted.amountMinor) -
        BigInt(left.amount.converted.amountMinor);
      if (difference !== 0n) return difference > 0n ? 1 : -1;
      return left.key.localeCompare(right.key);
    });
  const positiveTotalMinor = positive.reduce(
    (total, row) => total + BigInt(row.amount.converted.amountMinor),
    0n,
  );

  if (positive.length < 2) {
    return {
      context,
      rows: [],
      positiveRowCount: positive.length,
      positiveTotal: money(
        signedMinor(positiveTotalMinor, "category positive composition total"),
        report.parameters.reportingCurrency,
      ),
    };
  }

  let compositionRows: readonly CategoryCompositionRow[];
  if (positive.length <= 5) {
    compositionRows = positive.map((row) => ({
      key: row.key,
      label: row.label,
      amount: row.amount,
      sourceEntryIds: row.sourceEntryIds,
      chartRatioBasisPoints: 0,
    }));
  } else {
    const retained = positive.slice(0, 4);
    const small = positive.slice(4);
    const otherConverted = small.reduce(
      (total, row) => total + BigInt(row.amount.converted.amountMinor),
      0n,
    );
    const sourceIds = [...new Set(small.flatMap((row) => row.sourceEntryIds))].sort();
    compositionRows = [
      ...retained.map((row): CategoryCompositionRow => ({
        key: row.key,
        label: row.label,
        amount: row.amount,
        sourceEntryIds: row.sourceEntryIds,
        chartRatioBasisPoints: 0,
      })),
      {
        key: "other",
        label: "Other",
        amount: {
          originals: aggregateOriginals(small),
          converted: money(
            signedMinor(otherConverted, "category Other converted total"),
            report.parameters.reportingCurrency,
          ),
        },
        sourceEntryIds: sourceIds,
        sourceKeys: small.map((row) => row.key),
        chartRatioBasisPoints: 0,
      },
    ];
  }

  compositionRows = compositionRows.map((row) => {
    const amountMinor = BigInt(row.amount.converted.amountMinor);
    const ratio = positiveTotalMinor === 0n
      ? 0n
      : (amountMinor * 10_000n + positiveTotalMinor / 2n) / positiveTotalMinor;
    return {
      ...row,
      chartRatioBasisPoints: signedMinor(
        ratio > 10_000n ? 10_000n : ratio,
        "category composition ratio",
      ),
    };
  });

  return {
    context,
    rows: compositionRows,
    positiveRowCount: positive.length,
    positiveTotal: money(
      signedMinor(positiveTotalMinor, "category positive composition total"),
      report.parameters.reportingCurrency,
    ),
  };
}

export const generateCategoryComposition = buildCategoryComposition;
export const createCategoryComposition = buildCategoryComposition;

function barRatio(value: number, maximum: bigint): number {
  if (maximum === 0n) return 0;
  const absolute = BigInt(Math.abs(value));
  if (absolute === 0n) return 0;
  return signedMinor(
    (absolute * 10_000n + maximum / 2n) / maximum,
    "account presentation ratio",
  );
}

/**
 * Builds asset/liability presentation sections without changing or recomputing report totals.
 * Liability rows expose a non-negative outstandingMinor value for visual labels.
 */
export function buildAccountPresentation(
  report: ExecutableReportEnvelope,
  accounts?: readonly Account[],
): AccountPresentation {
  const accountById = new Map((accounts ?? []).map((account) => [account.id, account]));
  const assets: AccountPresentationRow[] = [];
  const liabilities: AccountPresentationRow[] = [];
  for (const row of report.rows) {
    const classification = row.classification ??
      accountById.get(row.key)?.classification;
    if (classification !== "ASSET" && classification !== "LIABILITY") continue;
    const exact = row.amount.converted;
    const outstanding = exact.amountMinor < 0 ? -exact.amountMinor : exact.amountMinor;
    const presentationRow: AccountPresentationRow = {
      key: row.key,
      label: row.label,
      exact,
      outstandingMinor: signedMinor(BigInt(outstanding), "outstanding minor units"),
      classification,
      chartRatioBasisPoints: 0,
      sourceEntryIds: row.sourceEntryIds,
    };
    if (classification === "ASSET") assets.push(presentationRow);
    else liabilities.push(presentationRow);
  }

  const setRatios = (rows: AccountPresentationRow[]): AccountPresentationRow[] => {
    const maximum = rows.reduce((max, row) =>
      BigInt(row.outstandingMinor) > max ? BigInt(row.outstandingMinor) : max, 0n);
    return rows.map((row) => ({
      ...row,
      chartRatioBasisPoints: barRatio(row.outstandingMinor, maximum),
    }));
  };
  return {
    context: presentationContext(report),
    assets: setRatios(assets),
    liabilities: setRatios(liabilities),
  };
}

export const generateAccountPresentation = buildAccountPresentation;
export const buildAccountGroups = buildAccountPresentation;

/**
 * Builds budget bars from existing exact report values. The visual ratio is always capped
 * at 10,000 basis points; actual, allocated, and remaining values remain exact minor units.
 */
export function buildBudgetPresentation(
  report: ExecutableReportEnvelope,
): BudgetPresentation {
  const context = presentationContext(report);
  const bars = report.rows.map((row): BudgetBarPresentationRow => {
    const actual = row.amount.converted;
    const allocated = row.childRows?.find((child) => child.key.endsWith(":allocated"))
      ?.amount.converted ?? money(0, actual.currency);
    const remaining = row.childRows?.find((child) => child.key.endsWith(":remaining"))
      ?.amount.converted ?? money(0, actual.currency);
    const actualMinor = BigInt(actual.amountMinor);
    const allocatedMinor = BigInt(allocated.amountMinor);
    let visual = 0n;
    if (allocatedMinor > 0n) {
      const cappedActual = actualMinor > allocatedMinor ? allocatedMinor : (actualMinor > 0n ? actualMinor : 0n);
      visual = (cappedActual * 10_000n + allocatedMinor / 2n) / allocatedMinor;
    }
    return {
      key: row.key,
      label: row.label,
      actual,
      allocated,
      remaining,
      exactRemainingMinor: remaining.amountMinor,
      visualRatioBasisPoints: signedMinor(visual > 10_000n ? 10_000n : visual, "budget visual ratio"),
      exceeded: actualMinor > allocatedMinor,
      status: row.status ?? "ON_TRACK",
      context,
    };
  });
  return { context, bars };
}

export const generateBudgetPresentation = buildBudgetPresentation;
export const buildBudgetBars = buildBudgetPresentation;

function flowReport(
  parameters: ReportParameters,
  input: ReportingInput,
  classification: "INCOME" | "EXPENSE",
): ExecutableReportEnvelope<Summary> {
  const rows = aggregate(
    classificationMovements(
      parameters,
      input,
      new Set([classification]),
      "account",
      false,
      classification === "EXPENSE",
    ),
    parameters.reportingCurrency,
  );
  return envelope(parameters, input, summaryFromRows(
    rows,
    parameters.reportingCurrency,
    classification === "INCOME" ? "income" : "expenses",
  ), rows);
}

export function generateIncomeReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  return flowReport({ ...parameters, kind: "INCOME" }, input, "INCOME");
}

export function generateExpenseReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  return flowReport({ ...parameters, kind: "EXPENSES" }, input, "EXPENSE");
}

export function generateCashFlowReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const bounds = dateBounds(parameters.dateRange);
  const flow = calculateCashFlow(
    parameters.workspaceId,
    parameters.reportingCurrency,
    workspaceAccounts(parameters, input),
    applicableEntries(parameters, input),
    bounds.from,
    bounds.through,
  );
  const incomeRows = aggregate(
    classificationMovements(parameters, input, new Set(["INCOME"]), "account"),
    parameters.reportingCurrency,
  );
  const expenseRows = aggregate(
    classificationMovements(parameters, input, new Set(["EXPENSE"]), "account"),
    parameters.reportingCurrency,
  );
  const rows = [
    ...withChartRatios(incomeRows),
    ...withChartRatios(expenseRows).map((row) => ({
      ...row,
      key: `expense:${row.key}`,
    })),
  ];
  return envelope({ ...parameters, kind: "CASH_FLOW" }, input, {
    income: money(flow.incomeMinor, flow.currency),
    expenses: money(flow.expenseMinor, flow.currency),
    netCashFlow: money(flow.netCashFlowMinor, flow.currency),
  }, rows);
}

export function generateAccountReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const bounds = dateBounds(parameters.dateRange);
  const through = bounds.through ?? input.asOf;
  const accounts = filteredAccounts(parameters, input);
  const entries = applicableEntries(parameters, input);
  const rows = accounts.map((account): ExecutableReportRow => {
    const balance = calculateAccountBalance(account, entries, through, bounds.from);
    const sourceIds = entries
      .filter((entry) => entry.postings.some((posting) => posting.accountId === account.id))
      .map((entry) => entry.id);
    const converted = entries.reduce((total, entry) => {
      let value = 0n;
      for (const posting of entry.postings) {
        if (posting.accountId !== account.id) continue;
        const normalDebit = account.classification === "ASSET" || account.classification === "EXPENSE";
        const side = posting.side === (normalDebit ? "DEBIT" : "CREDIT") ? 1n : -1n;
        value += BigInt(posting.reportingAmount.amountMinor) * side;
      }
      return total + value;
    }, 0n);
    return {
      key: account.id,
      label: account.name,
      amount: {
        originals: [money(balance.amountMinor, balance.currency)],
        converted: money(signedMinor(converted, "account report balance"), parameters.reportingCurrency),
      },
      sourceEntryIds: [...new Set(sourceIds)].sort(),
      ...(account.classification === "ASSET" || account.classification === "LIABILITY"
        ? { classification: account.classification }
        : {}),
    };
  });
  const total = rows.reduce((sum, row) => sum + BigInt(row.amount.converted.amountMinor), 0n);
  const report = envelope({ ...parameters, kind: "ACCOUNT_BALANCE" }, input, {
    total: money(signedMinor(total, "account total"), parameters.reportingCurrency),
  }, rows);
  const accountPresentation = buildAccountPresentation(report, accounts);
  return {
    ...report,
    accountPresentation,
    presentation: { accountPresentation },
  };
}

function accountActivityRows(
  parameters: ReportParameters,
  input: ReportingInput,
): readonly ExecutableReportRow[] {
  const accounts = new Map(filteredAccounts(parameters, input).map((account) => [account.id, account]));
  const rows: ExecutableReportRow[] = [];
  for (const entry of applicableEntries(parameters, input)) {
    const affected = entry.postings.filter((posting) => accounts.has(posting.accountId));
    for (const posting of affected) {
      const account = accounts.get(posting.accountId);
      if (account === undefined) continue;
      const debitNormal =
        account.classification === "ASSET" || account.classification === "EXPENSE";
      const side: 1 | -1 =
        posting.side === (debitNormal ? "DEBIT" : "CREDIT") ? 1 : -1;
      rows.push({
        key: `${entry.id}:${posting.id}`,
        label: `${entry.financialDate} · ${account.name}`,
        amount: {
          originals: [money(posting.accountAmount.amountMinor * side, posting.accountAmount.currency)],
          converted: money(posting.reportingAmount.amountMinor * side, posting.reportingAmount.currency),
        },
        sourceEntryIds: [entry.id],
      });
    }
  }
  return rows.sort((left, right) => left.label.localeCompare(right.label));
}

export function generateAccountActivityReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const rows = accountActivityRows(parameters, input);
  return envelope(
    { ...parameters, kind: "ACCOUNT_ACTIVITY" },
    input,
    summaryFromRows(rows, parameters.reportingCurrency, "netActivity"),
    rows,
  );
}

/**
 * Expense outflow grouped by source account (paying asset or card liability).
 *
 * Only journal entries that contain at least one EXPENSE-classified posting are considered, so
 * income, same-currency transfers, card repayments, and openings never contribute. Within those
 * entries, each ASSET/LIABILITY posting is signed as an outflow: a paying asset credit or a card
 * liability credit is positive, and a refund debit to the original cash/liability is negative.
 * Amounts use reporting-currency minor units and BigInt aggregation; no floating point is used.
 * Refund attribution follows `parameters.refundPolicy` exactly as the expense report does.
 * The row key and label are the source account ID and name; the summary is `expenses`.
 */
export function generateSourceAccountExpenseReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const expenseEntryIds = new Set(classificationMovements(
    parameters,
    input,
    new Set<Account["classification"]>(["EXPENSE"]),
    "account",
    false,
    true,
  ).map((movement) => movement.entryId));
  const classificationById = new Map(input.accounts.map((account) => [account.id, account.classification]));
  const outflows = classificationMovements(
    parameters,
    input,
    new Set<Account["classification"]>(["ASSET", "LIABILITY"]),
    "account",
    false,
    true,
  )
    .filter((movement) => expenseEntryIds.has(movement.entryId))
    .map((movement): Movement => ({
      ...movement,
      // `side` is normalised (+1 increases the account). An asset decrease is an outflow; a
      // liability increase (card purchase) is an outflow.
      side: classificationById.get(movement.key) === "ASSET"
        ? (movement.side === 1 ? -1 : 1)
        : movement.side,
    }));
  const rows = withChartRatios(aggregate(outflows, parameters.reportingCurrency));
  return envelope(
    { ...parameters, kind: "EXPENSES" },
    input,
    summaryFromRows(rows, parameters.reportingCurrency, "expenses"),
    rows,
  );
}

/**
 * Groups exact leaf rows under their top-level category. A parent row is the exact sum of its
 * descendant leaves and keeps each leaf in `childRows`. A standalone leaf is its own root row.
 * Summing in minor units keeps the roll-up exact, and only top-level rows feed composition.
 */
function rollUpCategoryRows(
  leafRows: readonly ExecutableReportRow[],
  accounts: readonly Account[],
  reportingCurrency: string,
): readonly ExecutableReportRow[] {
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const groups = new Map<string, ExecutableReportRow[]>();
  for (const row of leafRows) {
    const rootId = rootCategoryId(row.key, accounts);
    groups.set(rootId, [...(groups.get(rootId) ?? []), row]);
  }
  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([rootId, children]): ExecutableReportRow => {
      if (children.length === 1 && children[0]?.key === rootId) return children[0];
      const total = children.reduce((sum, row) => sum + BigInt(row.amount.converted.amountMinor), 0n);
      return {
        key: rootId,
        label: accountById.get(rootId)?.name ?? rootId,
        amount: {
          originals: aggregateOriginals(children),
          converted: money(signedMinor(total, "category roll-up"), reportingCurrency),
        },
        sourceEntryIds: [...new Set(children.flatMap((row) => row.sourceEntryIds))].sort(),
        childRows: children,
      };
    });
}

export function generateCategoryReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const rows = rollUpCategoryRows(
    aggregate(
      classificationMovements(
        parameters,
        input,
        new Set<Account["classification"]>(["INCOME", "EXPENSE"]),
        "account",
        false,
        true,
      ),
      parameters.reportingCurrency,
    ),
    input.accounts,
    parameters.reportingCurrency,
  );
  const classificationTotals = rows.reduce((totals, row) => {
    const account = input.accounts.find((item) => item.id === row.key);
    if (account?.classification === "INCOME") {
      totals.income += BigInt(row.amount.converted.amountMinor);
    } else if (account?.classification === "EXPENSE") {
      totals.expenses += BigInt(row.amount.converted.amountMinor);
    }
    return totals;
  }, { income: 0n, expenses: 0n });
  const report = envelope(
    { ...parameters, kind: "CATEGORY" },
    input,
    {
      income: money(signedMinor(classificationTotals.income, "category income"), parameters.reportingCurrency),
      expenses: money(signedMinor(classificationTotals.expenses, "category expenses"), parameters.reportingCurrency),
      net: money(
        signedMinor(classificationTotals.income - classificationTotals.expenses, "category net"),
        parameters.reportingCurrency,
      ),
    },
    withChartRatios(rows),
  );
  const categoryComposition = buildCategoryComposition(report);
  return {
    ...report,
    categoryComposition,
    presentation: { categoryComposition },
  };
}

export function generatePaymentModeReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  if (input.transactions === undefined) {
    return envelope({ ...parameters, kind: "PAYMENT_MODE" }, input, {
      net: money(0, parameters.reportingCurrency),
    }, []);
  }
  const transactionById = new Map(input.transactions.map((item) => [item.id, item]));
  const accountById = new Map(input.accounts.map((item) => [item.id, item]));
  const movements: Movement[] = [];
  for (const entry of applicableEntries(parameters, input)) {
    const transaction = transactionById.get(entry.transactionId);
    if (transaction?.paymentModeId === undefined) continue;
    for (const posting of entry.postings) {
      const account = accountById.get(posting.accountId);
      if (account?.classification !== "INCOME" && account?.classification !== "EXPENSE") continue;
      const normalDebit = account.classification === "EXPENSE";
      movements.push({
        key: transaction.paymentModeId,
        label: input.paymentModes?.get(transaction.paymentModeId) ?? transaction.paymentModeId,
        original: posting.accountAmount,
        converted: posting.reportingAmount,
        side: posting.side === (normalDebit ? "DEBIT" : "CREDIT") ? 1 : -1,
        entryId: entry.id,
      });
    }
  }
  const rows = aggregate(movements, parameters.reportingCurrency);
  return envelope(
    { ...parameters, kind: "PAYMENT_MODE" },
    input,
    summaryFromRows(rows, parameters.reportingCurrency, "net"),
    rows,
  );
}

export function generateBudgetActualReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const budgets = (input.budgets ?? []).filter((budget) =>
    budget.workspaceId === parameters.workspaceId &&
    budget.amount.currency === parameters.reportingCurrency &&
    budget.active);
  const rows = budgets.map((budget): ExecutableReportRow => {
    const result = calculateBudget(
      budget,
      workspaceAccounts(parameters, input),
      applicableEntries(parameters, input),
      { refundOriginalDates: originalRefundDates(input, parameters.refundPolicy) },
    );
    return {
      key: budget.id,
      label: budget.name,
      status: result.exceeded
        ? "EXCEEDED"
        : result.warning
          ? "WARNING"
          : "ON_TRACK",
      chartRatioBasisPoints: result.allocatedMinor === 0
        ? 0
        : Math.min(10_000, result.utilizationBasisPoints),
      amount: {
        originals: [money(result.actualMinor, result.currency)],
        converted: money(result.actualMinor, result.currency),
      },
      sourceEntryIds: applicableEntries(parameters, input)
        .filter((entry) => entry.financialDate >= budget.startsOn && entry.financialDate <= budget.endsOn)
        .map((entry) => entry.id),
      childRows: [
        {
          key: `${budget.id}:allocated`,
          label: "Allocated",
          amount: {
            originals: [money(result.allocatedMinor, result.currency)],
            converted: money(result.allocatedMinor, result.currency),
          },
          sourceEntryIds: EMPTY_IDS,
        },
        {
          key: `${budget.id}:remaining`,
          label: "Remaining",
          amount: {
            originals: [money(result.remainingMinor, result.currency)],
            converted: money(result.remainingMinor, result.currency),
          },
          sourceEntryIds: EMPTY_IDS,
        },
      ],
    };
  });
  const report = envelope({ ...parameters, kind: "BUDGET_VS_ACTUAL" }, input, {
    allocated: money(
      signedMinor(rows.reduce((sum, row) =>
        sum + BigInt(row.childRows?.[0]?.amount.converted.amountMinor ?? 0), 0n), "budget allocated"),
      parameters.reportingCurrency,
    ),
    actual: money(
      signedMinor(rows.reduce((sum, row) => sum + BigInt(row.amount.converted.amountMinor), 0n), "budget actual"),
      parameters.reportingCurrency,
    ),
    remaining: money(
      signedMinor(rows.reduce((sum, row) =>
        sum + BigInt(row.childRows?.[1]?.amount.converted.amountMinor ?? 0), 0n), "budget remaining"),
      parameters.reportingCurrency,
    ),
  }, rows);
  const budgetPresentation = buildBudgetPresentation(report);
  return {
    ...report,
    budgetPresentation,
    presentation: { budgetPresentation },
  };
}

export function generateCreditCardOutstandingReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const cards = (input.creditCards ?? []).filter((card) =>
    card.workspaceId === parameters.workspaceId);
  const accountById = new Map(filteredAccounts(parameters, input).map((item) => [item.id, item]));
  const entries = applicableEntries(parameters, input);
  const rows = cards.flatMap((card): readonly ExecutableReportRow[] => {
    const account = accountById.get(card.linkedLiabilityAccountId);
    if (account === undefined) return [];
    const balance = calculateAccountBalance(account, entries, input.asOf);
    return [{
      key: card.id,
      label: card.name,
      amount: {
        originals: [money(balance.amountMinor, balance.currency)],
        converted: money(
          signedMinor(entries.reduce((sum, entry) => {
            let accountTotal = 0n;
            for (const posting of entry.postings) {
              if (posting.accountId !== account.id) continue;
              accountTotal += BigInt(posting.reportingAmount.amountMinor) *
                (posting.side === "CREDIT" ? 1n : -1n);
            }
            return sum + accountTotal;
          }, 0n), "card converted balance"),
          parameters.reportingCurrency,
        ),
      },
      sourceEntryIds: entries
        .filter((entry) => entry.postings.some((posting) => posting.accountId === account.id))
        .map((entry) => entry.id),
      ...(card.creditLimit.currency === parameters.reportingCurrency
        ? {
            childRows: [{
              key: `${card.id}:available`,
              label: "Available credit",
              amount: {
                originals: [money(card.creditLimit.amountMinor - balance.amountMinor, card.creditLimit.currency)],
                converted: money(
                  card.creditLimit.amountMinor - balance.amountMinor,
                  parameters.reportingCurrency,
                ),
              },
              sourceEntryIds: EMPTY_IDS,
            }],
          }
        : {}),
    }];
  });
  return envelope({ ...parameters, kind: "CREDIT_CARD_OUTSTANDING" }, input, {
    outstanding: money(
      signedMinor(rows.reduce((sum, row) =>
        sum + BigInt(row.amount.converted.amountMinor), 0n), "card outstanding"),
      parameters.reportingCurrency,
    ),
  }, rows);
}

export function generateNetWorthReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const totals = calculateNetWorth(
    parameters.workspaceId,
    parameters.reportingCurrency,
    filteredAccounts(parameters, input),
    applicableEntries(parameters, input),
    dateBounds(parameters.dateRange).through ?? input.asOf,
  );
  const rows = aggregate(
    classificationMovements(
      parameters,
      input,
      new Set<Account["classification"]>(["ASSET", "LIABILITY"]),
      "account",
    ),
    parameters.reportingCurrency,
  );
  return envelope({ ...parameters, kind: "NET_WORTH" }, input, {
    assets: money(totals.assetMinor, totals.currency),
    liabilities: money(totals.liabilityMinor, totals.currency),
    netWorth: money(totals.netWorthMinor, totals.currency),
  }, rows);
}

export function generateCurrencyExposureReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const accounts = new Map(filteredAccounts(parameters, input).map((account) => [account.id, account]));
  const entries = applicableEntries(parameters, input);
  const movements: Movement[] = [];
  for (const entry of entries) {
    for (const posting of entry.postings) {
      const account = accounts.get(posting.accountId);
      if (account === undefined || (account.classification !== "ASSET" &&
        account.classification !== "LIABILITY")) {
        continue;
      }
      const normalDebit = account.classification === "ASSET";
      movements.push({
        key: posting.accountAmount.currency,
        label: posting.accountAmount.currency,
        original: posting.accountAmount,
        converted: posting.reportingAmount,
        side: posting.side === (normalDebit ? "DEBIT" : "CREDIT")
          ? (account.classification === "LIABILITY" ? -1 : 1)
          : (account.classification === "LIABILITY" ? 1 : -1),
        entryId: entry.id,
      });
    }
  }
  const rows = aggregate(movements, parameters.reportingCurrency);
  return envelope(
    { ...parameters, kind: "CURRENCY_EXPOSURE" },
    input,
    summaryFromRows(rows, parameters.reportingCurrency, "convertedExposure"),
    rows,
  );
}

export function generateMonthlyComparison(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const rows = aggregate(
    classificationMovements(
      parameters,
      input,
      new Set<Account["classification"]>(["INCOME", "EXPENSE"]),
      "month",
      true,
      true,
    ),
    parameters.reportingCurrency,
  );
  return envelope({ ...parameters, kind: "MONTHLY_COMPARISON" }, input,
    summaryFromRows(rows, parameters.reportingCurrency, "net"), rows);
}

export function generateYearlyComparison(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  const rows = aggregate(
    classificationMovements(
      parameters,
      input,
      new Set<Account["classification"]>(["INCOME", "EXPENSE"]),
      "year",
      true,
      true,
    ),
    parameters.reportingCurrency,
  );
  return envelope({ ...parameters, kind: "YEARLY_COMPARISON" }, input,
    summaryFromRows(rows, parameters.reportingCurrency, "net"), rows);
}

export function calculateSavingsGoalAllocationCoverage(
  account: Account,
  goals: readonly SavingsGoal[],
  entries: readonly JournalEntry[],
  asOf: string,
): SavingsAllocationCoverage {
  const balance = calculateAccountBalance(account, entries, asOf);
  if (account.classification !== "ASSET") throw new Error("Savings allocation account must be an asset");
  let allocated = 0n;
  for (const goal of goals) {
    if (goal.archivedAt !== undefined) continue;
    if (goal.workspaceId !== account.workspaceId) throw new Error("Savings goal belongs to another workspace");
    if (goal.accountId !== account.id) continue;
    if (goal.allocation.currency !== account.currency || goal.allocation.scale !== account.scale) {
      throw new Error("Savings goal allocation currency must match the asset account");
    }
    if (!Number.isSafeInteger(goal.allocation.amountMinor) || goal.allocation.amountMinor < 0) {
      throw new Error("Savings goal allocation must be a safe non-negative integer");
    }
    allocated += BigInt(goal.allocation.amountMinor);
  }
  const ledgerBalance = BigInt(balance.amountMinor);
  const shortfall = allocated > ledgerBalance ? allocated - ledgerBalance : 0n;
  const available = ledgerBalance > allocated ? ledgerBalance - allocated : 0n;
  return {
    accountId: account.id,
    workspaceId: account.workspaceId,
    currency: account.currency,
    scale: account.scale,
    ledgerBalanceMinor: balance.amountMinor,
    allocatedMinor: signedMinor(allocated, "savings allocations"),
    shortfallMinor: signedMinor(shortfall, "savings allocation shortfall"),
    availableForIncreaseMinor: signedMinor(available, "available savings allocation"),
  };
}

export function calculateSavingsGoalAllocationReadModel(
  account: Account,
  goals: readonly SavingsGoal[],
  entries: readonly JournalEntry[],
  asOf: string,
): SavingsAllocationCoverage {
  return calculateSavingsGoalAllocationCoverage(account, goals, entries, asOf);
}

export function calculateDebtGoalProgressReport(
  goal: DebtGoal,
  account: Account,
  entries: readonly JournalEntry[],
  asOf: string,
): DebtGoalProgress {
  if (account.classification !== "LIABILITY") throw new Error("Debt goal account must be a liability");
  if (goal.accountId !== account.id) throw new Error("Debt goal accountId must match the account");
  if (goal.workspaceId !== account.workspaceId) throw new Error("Debt goal must belong to the account workspace");
  if (goal.startingBalance.currency !== account.currency ||
      goal.targetBalance.currency !== account.currency ||
      goal.startingBalance.scale !== account.scale ||
      goal.targetBalance.scale !== account.scale) {
    throw new Error("Debt goal balances must match the liability account currency and scale");
  }
  const currentBalanceMinor = calculateAccountBalance(account, entries, asOf).amountMinor;
  const starting = BigInt(goal.startingBalance.amountMinor);
  const current = BigInt(currentBalanceMinor);
  const target = BigInt(goal.targetBalance.amountMinor);
  const netLiabilityChange = current - starting;
  const paydown = starting - current;
  const remaining = current > target ? current - target : 0n;
  const balanceState = current < 0n ? "CREDIT" : current === 0n ? "ZERO" : "DEBT";
  return {
    goalId: goal.id,
    accountId: account.id,
    workspaceId: account.workspaceId,
    currency: account.currency,
    scale: account.scale,
    startingBalanceMinor: Number(starting),
    currentBalanceMinor,
    targetBalanceMinor: Number(target),
    netLiabilityChangeMinor: signedMinor(netLiabilityChange, "net liability change"),
    paydownMinor: signedMinor(paydown, "liability paydown"),
    remainingMinor: signedMinor(remaining, "remaining debt"),
    targetReached: current <= target,
    balanceState,
  };
}

export function calculateDebtGoalProgressReadModel(
  goal: DebtGoal,
  account: Account,
  entries: readonly JournalEntry[],
  asOf: string,
): DebtGoalProgress {
  return calculateDebtGoalProgressReport(goal, account, entries, asOf);
}

export function generateReport(
  parameters: ReportParameters,
  input: ReportingInput,
): ExecutableReportEnvelope<Summary> {
  switch (parameters.kind) {
    case "INCOME":
      return generateIncomeReport(parameters, input);
    case "EXPENSES":
      return generateExpenseReport(parameters, input);
    case "CASH_FLOW":
      return generateCashFlowReport(parameters, input);
    case "ACCOUNT_BALANCE":
      return generateAccountReport(parameters, input);
    case "ACCOUNT_ACTIVITY":
      return generateAccountActivityReport(parameters, input);
    case "CATEGORY":
      return generateCategoryReport(parameters, input);
    case "PAYMENT_MODE":
      return generatePaymentModeReport(parameters, input);
    case "BUDGET_VS_ACTUAL":
      return generateBudgetActualReport(parameters, input);
    case "CREDIT_CARD_OUTSTANDING":
      return generateCreditCardOutstandingReport(parameters, input);
    case "NET_WORTH":
      return generateNetWorthReport(parameters, input);
    case "CURRENCY_EXPOSURE":
      return generateCurrencyExposureReport(parameters, input);
    case "MONTHLY_COMPARISON":
      return generateMonthlyComparison(parameters, input);
    case "YEARLY_COMPARISON":
      return generateYearlyComparison(parameters, input);
  }
}
