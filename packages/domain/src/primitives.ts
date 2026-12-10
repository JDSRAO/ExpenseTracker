export type AccountClassification =
  | "ASSET"
  | "LIABILITY"
  | "INCOME"
  | "EQUITY"
  | "EXPENSE";

export type UserAccountType =
  | "CASH"
  | "SAVINGS"
  | "CURRENT"
  | "DIGITAL_WALLET"
  | "CREDIT_CARD"
  | "INCOME"
  | "EXPENSE"
  | "EQUITY"
  | "CUSTOM";

export const ACCOUNT_CLASSIFICATIONS: Readonly<Partial<Record<UserAccountType, AccountClassification>>> = {
  CASH: "ASSET",
  SAVINGS: "ASSET",
  CURRENT: "ASSET",
  DIGITAL_WALLET: "ASSET",
  CREDIT_CARD: "LIABILITY",
  INCOME: "INCOME",
  EXPENSE: "EXPENSE",
  EQUITY: "EQUITY",
};

export interface Money {
  readonly amountMinor: number;
  readonly currency: string;
  readonly scale: number;
}

export interface ExactRational {
  readonly numerator: string;
  readonly denominator: string;
}

export interface ExactDecimal {
  readonly value: string;
}

export type ExactExchangeRate = ExactRational | ExactDecimal;

export interface ConvertedMoney {
  readonly original: Money;
  readonly converted: Money;
  readonly exchangeRate: ExactExchangeRate;
}

export interface SyncMetadata {
  readonly revision: number;
  readonly originClientId: string;
  readonly updatedByClientId: string;
  readonly changeId: string;
  readonly status: "local-only" | "pending" | "synced" | "conflicted";
  readonly dependsOnChangeIds: readonly string[];
}

export interface DurableRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly schemaVersion: number;
  readonly source: string;
  readonly correlationId?: string;
  readonly sync: SyncMetadata;
  readonly archivedAt?: string;
  readonly deletedAt?: string;
}
