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

export const CURRENCY_SCALES: Readonly<Record<string, number>> = Object.freeze({
  AED: 2, AFN: 2, ALL: 2, AMD: 2, ANG: 2, AOA: 2, ARS: 2, AUD: 2, AWG: 2,
  AZN: 2, BAM: 2, BBD: 2, BDT: 2, BGN: 2, BHD: 3, BIF: 0, BMD: 2, BND: 2,
  BOB: 2, BRL: 2, BSD: 2, BTN: 2, BWP: 2, BYN: 2, BZD: 2, CAD: 2, CDF: 2,
  CHF: 2, CLF: 4, CLP: 0, CNY: 2, COP: 2, CRC: 2, CUP: 2, CVE: 2, CZK: 2,
  DJF: 0, DKK: 2, DOP: 2, DZD: 2, EGP: 2, ERN: 2, ETB: 2, EUR: 2, FJD: 2,
  FKP: 2, GBP: 2, GEL: 2, GHS: 2, GIP: 2, GMD: 2, GNF: 0, GTQ: 2, GYD: 2,
  HKD: 2, HNL: 2, HTG: 2, HUF: 2, IDR: 2, ILS: 2, INR: 2, IQD: 3, IRR: 2,
  ISK: 0, JMD: 2, JOD: 3, JPY: 0, KES: 2, KGS: 2, KHR: 2, KMF: 0, KPW: 2,
  KRW: 0, KWD: 3, KYD: 2, KZT: 2, LAK: 2, LBP: 2, LKR: 2, LRD: 2, LSL: 2,
  LYD: 3, MAD: 2, MDL: 2, MGA: 2, MKD: 2, MMK: 2, MNT: 2, MOP: 2, MRU: 2,
  MVR: 2, MWK: 2, MXN: 2, MYR: 2, MZN: 2, NAD: 2, NGN: 2, NIO: 2, NOK: 2,
  NPR: 2, NZD: 2, OMR: 3, PAB: 2, PEN: 2, PGK: 2, PHP: 2, PKR: 2, PLN: 2,
  PYG: 0, QAR: 2, RON: 2, RSD: 2, RUB: 2, RWF: 0, SAR: 2, SBD: 2, SCR: 2,
  SDG: 2, SEK: 2, SGD: 2, SHP: 2, SLE: 2, SLL: 2, SOS: 2, SRD: 2, SSP: 2,
  STN: 2, SVC: 2, SYP: 2, SZL: 2, THB: 2, TJS: 2, TMT: 2, TND: 3, TOP: 2,
  TRY: 2, TTD: 2, TWD: 2, TZS: 2, UAH: 2, UGX: 0, USD: 2, UYU: 2, UZS: 2,
  VES: 2, VND: 0, VUV: 0, WST: 2, XAF: 0, XCD: 2, XOF: 0, XPF: 0, YER: 2,
  ZAR: 2, ZMW: 2, ZWL: 2,
});

export function isSupportedCurrencyCode(value: unknown): value is string {
  return typeof value === "string" && Object.hasOwn(CURRENCY_SCALES, value);
}

export function currencyScale(currency: string): number {
  if (!isSupportedCurrencyCode(currency)) throw new RangeError("unsupported ISO 4217 currency");
  return CURRENCY_SCALES[currency]!;
}

export function assertExactMoney(value: Money, field = "money", positive = false): void {
  if (!Number.isSafeInteger(value.amountMinor)) {
    throw new RangeError(`${field}.amountMinor must be a safe integer`);
  }
  if (positive ? value.amountMinor <= 0 : value.amountMinor < 0) {
    throw new RangeError(`${field}.amountMinor must be ${positive ? "positive" : "non-negative"}`);
  }
  if (!isSupportedCurrencyCode(value.currency)) {
    throw new RangeError(`${field}.currency must be an allowed ISO 4217 currency`);
  }
  if (!Number.isInteger(value.scale) || value.scale !== currencyScale(value.currency)) {
    throw new RangeError(`${field}.scale must match the ISO 4217 currency scale`);
  }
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
