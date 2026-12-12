import type { PaymentMode } from "@expense/domain";
export const PAYMENT_MODE_ACTIVE_OPTIONS = [
  { id: "active", name: "Active" },
  { id: "inactive", name: "Inactive" },
];
export const PAYMENT_MODE_SORT_OPTIONS = [
  { id: "name-asc", name: "Name (A-Z)" },
  { id: "name-desc", name: "Name (Z-A)" },
];

export type PaymentModeView = Pick<PaymentMode, "id" | "name" | "active"> & {
  archived: boolean;
};

export type PaymentModeDraft = {
  name: string;
  active: boolean;
};

export type UpdatePaymentModeInput = {
  id: string;
  name?: string;
  active?: boolean;
};
