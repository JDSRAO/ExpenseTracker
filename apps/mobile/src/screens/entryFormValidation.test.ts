import { describe, expect, it } from "vitest";
import {
  classifyEntryRepositoryError,
  firstInvalidEntryField,
  validateEntryForm,
  validateCardEntryForm,
  validateTransferForm,
  validateSplitAllocations,
  type EntryFormValues,
} from "./entryFormValidation";

const validValues: EntryFormValues = {
  amount: "12.34",
  currency: "INR",
  scale: 2,
  merchant: "Groceries",
  date: "2025-03-08",
  categoryId: "food",
  accountId: "cash",
  paymentModeId: "cash",
  categories: [{ id: "food", name: "Food" }],
  accounts: [{ id: "cash", name: "Cash" }],
  paymentModes: [{ id: "cash", name: "Cash" }],
};

describe("fast entry validation and error targeting", () => {
  it("chooses the earliest visual target while preserving all field errors", () => {
    const result = validateEntryForm({
      ...validValues,
      amount: "",
      merchant: "",
      date: "not-a-date",
      categoryId: "missing",
      accountId: "missing",
      paymentModeId: "missing",
    });

    expect(Object.keys(result.errors)).toEqual([
      "amount",
      "date",
      "category",
      "account",
      "paymentMode",
    ]);
    expect(firstInvalidEntryField(result.errors)).toBe("amount");
  });

  it("targets a later-only field error", () => {
    const result = validateEntryForm({
      ...validValues,
      categoryId: "stale-category",
    });

    expect(result.errors).toEqual({
      category: "Choose an available category.",
    });
    expect(firstInvalidEntryField(result.errors)).toBe("category");
  });

  it("returns the first hidden or later validation target in visual order", () => {
    const allocationResult = validateSplitAllocations({
      amount: "12.34",
      currency: "INR",
      scale: 2,
      categoryType: "expense",
      categories: [{ id: "food", name: "Food" }],
      allocations: [
        { key: "one", categoryId: "food", amount: "12.33" },
      ],
    });
    expect(firstInvalidEntryField(allocationResult.errors)).toBe("allocations");

    const transferResult = validateTransferForm({
      amount: "12.34",
      merchant: "",
      date: "2025-03-08",
      sourceAccountId: "",
      destinationAccountId: "",
      transferRate: "",
      destinationAmount: "",
      feeAmount: "",
      feeExpenseCategoryId: "",
      accounts: [],
      expenseCategories: [],
    });
    expect(firstInvalidEntryField(transferResult.errors)).toBe("amount");
  });

  it("clears corrected errors when values are validated again", () => {
    const invalid = validateEntryForm({ ...validValues, amount: "" });
    const corrected = validateEntryForm(validValues);

    expect(invalid.errors.amount).toBeDefined();
    expect(corrected.errors).toEqual({});
    expect(corrected.amountMinor).toBe(1234);
    expect(firstInvalidEntryField(corrected.errors)).toBeUndefined();
  });

  it("returns the first income or card-purchase details error in visual order", () => {
    const income = validateEntryForm({
      ...validValues,
      merchant: "",
      categoryId: "missing",
      categories: [{ id: "salary", name: "Salary" }],
    });
    expect(firstInvalidEntryField(income.errors)).toBe("category");

    const cardPurchase = validateCardEntryForm({
      direction: "purchase",
      amount: "125.50",
      currency: "INR",
      scale: 2,
      merchant: "Train ticket",
      date: "2025-03-08",
      categoryId: "travel",
      cardAccountId: "",
      fundingAccountId: "",
      accounts: [],
      categories: [{ id: "travel", name: "Travel" }],
    });
    expect(firstInvalidEntryField(cardPurchase.errors)).toBe("cardAccount");
  });

  it("validates exact split allocations and reports the remaining minor amount", () => {
    const categories = [
      { id: "food", name: "Food" },
      { id: "travel", name: "Travel" },
    ];
    const result = validateSplitAllocations({
      amount: "12.34",
      currency: "INR",
      scale: 2,
      categoryType: "expense",
      categories,
      allocations: [
        { key: "one", categoryId: "food", amount: "8.00" },
        { key: "two", categoryId: "travel", amount: "4.34" },
      ],
    });

    expect(result.errors).toEqual({});
    expect(result.remainingMinor).toBe(0);
    expect(result.splits).toEqual([
      { categoryId: "food", amountMinor: 800 },
      { categoryId: "travel", amountMinor: 434 },
    ]);

    const partial = validateSplitAllocations({
      amount: "12.34",
      currency: "INR",
      scale: 2,
      categoryType: "expense",
      categories,
      allocations: [
        { key: "one", categoryId: "food", amount: "8.00" },
      ],
    });
    expect(partial.errors.allocations).toBe(
      "Category allocations must equal the transaction amount.",
    );
    expect(partial.remainingMinor).toBe(434);
  });

  it("rejects a parent category id that is not among the leaf options", () => {
    // Options are leaf-only (parents with active children are excluded upstream),
    // so a stale or parent id must fail validation with an explicit message.
    const leafOnly = [{ id: "dining", name: "Dining out", path: "Food -> Dining out" }];

    const single = validateEntryForm({
      ...validValues,
      categoryId: "food",
      categories: leafOnly,
    });
    expect(single.errors.category).toBe("Choose an available category.");

    const split = validateSplitAllocations({
      amount: "12.34",
      currency: "INR",
      scale: 2,
      categoryType: "expense",
      categories: leafOnly,
      allocations: [{ key: "row-1", categoryId: "food", amount: "12.34" }],
    });
    expect(split.errors.allocations).toBe("Choose an available expense category for every allocation.");
  });

  it("keeps an unclassified repository failure general", () => {
    expect(
      classifyEntryRepositoryError(new Error("Disk is unavailable.")),
    ).toEqual({ kind: "general", message: "Disk is unavailable." });
    expect(
      classifyEntryRepositoryError(
        new Error(
          "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
        ),
      ),
    ).toEqual({
      kind: "field",
      errors: {
        paymentMode:
          "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
      },
    });
  });

  it("rejects inactive payment modes while allowing active modes", () => {
    expect(
      validateEntryForm({
        ...validValues,
        paymentModes: [{ id: "cash", name: "Cash", active: false }],
      }).errors.paymentMode,
    ).toBe(
      "Payment mode is inactive or no longer available. Refresh entry choices and try again.",
    );
    expect(
      validateEntryForm({
        ...validValues,
        paymentModes: [{ id: "cash", name: "Cash", active: true }],
      }).errors.paymentMode,
    ).toBeUndefined();
  });

  it("validates card purchase and repayment directions", () => {
    const accounts = [
      { id: "card", name: "Card", currency: "INR", scale: 2, classification: "LIABILITY" as const, accountType: "CREDIT_CARD" as const },
      { id: "bank", name: "Bank", currency: "INR", scale: 2, classification: "ASSET" as const, accountType: "CURRENT" as const },
    ];
    const purchase = validateCardEntryForm({
      direction: "purchase",
      amount: "125.50",
      currency: "INR",
      scale: 2,
      merchant: "Train ticket",
      date: "2025-03-08",
      categoryId: "travel",
      cardAccountId: "card",
      fundingAccountId: "",
      accounts,
      categories: [{ id: "travel", name: "Travel" }],
    });
    expect(purchase.errors).toEqual({});
    expect(purchase.amountMinor).toBe(12550);

    const repayment = validateCardEntryForm({
      direction: "repayment",
      amount: "600.00",
      currency: "INR",
      scale: 2,
      merchant: "Card repayment",
      date: "2025-03-08",
      categoryId: "",
      cardAccountId: "card",
      fundingAccountId: "bank",
      accounts,
      categories: [],
    }, 50000);
    expect(repayment.errors.amount).toBe(
      "Repayment amount exceeds the ledger-derived outstanding balance.",
    );

    const missingCard = validateCardEntryForm({
      direction: "purchase",
      amount: "10.00",
      currency: "INR",
      scale: 2,
      merchant: "Purchase",
      date: "2025-03-08",
      categoryId: "travel",
      cardAccountId: "",
      fundingAccountId: "",
      accounts: [{ id: "bank", name: "Bank", classification: "ASSET" as const }],
      categories: [{ id: "travel", name: "Travel" }],
    });
    expect(missingCard.errors.cardAccount).toBe(
      "Choose an available credit-card liability.",
    );

    const missingFunding = validateCardEntryForm({
      direction: "repayment",
      amount: "100.00",
      currency: "INR",
      scale: 2,
      merchant: "Card repayment",
      date: "2025-03-08",
      categoryId: "",
      cardAccountId: "card",
      fundingAccountId: "",
      accounts,
      categories: [],
    }, 50000);
    expect(missingFunding.errors.fundingAccount).toBe(
      "Choose an available asset account to fund the repayment.",
    );
  });

  it("validates distinct transfer accounts and exact same-currency amounts", () => {
    const accounts = [
      { id: "cash", name: "Cash", currency: "INR", scale: 2, classification: "ASSET" as const },
      { id: "bank", name: "Bank", currency: "INR", scale: 2, classification: "ASSET" as const },
    ];
    const result = validateTransferForm({
      amount: "12.34",
      merchant: "Move",
      date: "2025-03-08",
      sourceAccountId: "cash",
      destinationAccountId: "cash",
      transferRate: "1",
      destinationAmount: "12.35",
      feeAmount: "",
      feeExpenseCategoryId: "",
      accounts,
      expenseCategories: [],
    });
    expect(result.errors.transferDestination).toBe(
      "Source and destination accounts must be different.",
    );

    const valid = validateTransferForm({
      amount: "12.34",
      merchant: "Move",
      date: "2025-03-08",
      sourceAccountId: "cash",
      destinationAccountId: "bank",
      transferRate: "1",
      destinationAmount: "",
      feeAmount: "",
      feeExpenseCategoryId: "",
      accounts,
      expenseCategories: [],
    });
    expect(valid.errors).toEqual({});
    expect(valid.amountMinor).toBe(1234);
    expect(valid.destinationAmountMinor).toBe(1234);
  });

  it("requires exact cross-currency destination amount and rate", () => {
    const accounts = [
      { id: "inr", name: "INR wallet", currency: "INR", scale: 2, classification: "ASSET" as const },
      { id: "usd", name: "USD wallet", currency: "USD", scale: 2, classification: "ASSET" as const },
    ];
    const missing = validateTransferForm({
      amount: "100.00",
      merchant: "FX move",
      date: "2025-03-08",
      sourceAccountId: "inr",
      destinationAccountId: "usd",
      transferRate: "",
      destinationAmount: "",
      feeAmount: "",
      feeExpenseCategoryId: "",
      accounts,
      expenseCategories: [{ id: "bank-fee", name: "Bank fee" }],
    });
    expect(missing.errors.transferRate).toBeDefined();
    expect(missing.errors.destinationAmount).toBeDefined();

    const valid = validateTransferForm({
      amount: "100.00",
      merchant: "FX move",
      date: "2025-03-08",
      sourceAccountId: "inr",
      destinationAccountId: "usd",
      transferRate: "83/100",
      destinationAmount: "83.00",
      feeAmount: "1.00",
      feeExpenseCategoryId: "bank-fee",
      accounts,
      expenseCategories: [{ id: "bank-fee", name: "Bank fee" }],
    });
    expect(valid.errors).toEqual({});
    expect(valid.destinationAmountMinor).toBe(8300);
    expect(valid.feeAmountMinor).toBe(100);
  });
});
