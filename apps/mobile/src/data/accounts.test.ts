import { describe, expect, it } from "vitest";
import {
  classificationForAccountType,
  validateAccountDetails,
  validateOpeningBalance,
} from "./accounts";

describe("account details validation", () => {
  it("normalizes names and currency codes for a supported account", () => {
    expect(
      validateAccountDetails({
        name: "  Travel savings ",
        type: "SAVINGS",
        classification: "ASSET",
        currency: " inr ",
      }),
    ).toEqual({
      valid: true,
      value: {
        name: "Travel savings",
        type: "SAVINGS",
        classification: "ASSET",
        currency: "INR",
        scale: 2,
      },
    });
  });

  it("rejects empty names, unsupported types, and unknown currencies", () => {
    const result = validateAccountDetails({
      name: " ",
      type: "SOME_ACCOUNT",
      classification: "ASSET",
      currency: "XXX",
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toMatchObject({
        name: "Enter an account name.",
        type: "Choose a supported account type.",
        currency:
          "Enter a supported ISO 4217 currency code, such as INR or USD.",
      });
    }
  });

  it("rejects a type and classification mismatch", () => {
    const result = validateAccountDetails({
      name: "Card",
      type: "CREDIT_CARD",
      classification: "ASSET",
      currency: "INR",
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors.classification).toBe(
        "Choose a classification that matches the account type.",
      );
    }
  });

  it("allows explicit asset or liability classification for custom accounts", () => {
    expect(
      validateAccountDetails({
        name: "Other liability",
        type: "CUSTOM",
        classification: "LIABILITY",
        currency: "USD",
      }),
    ).toMatchObject({
      valid: true,
      value: {
        type: "CUSTOM",
        classification: "LIABILITY",
        currency: "USD",
        scale: 2,
      },
    });
    expect(classificationForAccountType("CREDIT_CARD")).toBe("LIABILITY");
    expect(classificationForAccountType("CUSTOM")).toBeNull();
  });

  it("parses signed opening balances into exact minor units", () => {
    expect(validateOpeningBalance("123.45", "2026-03-01", "INR")).toEqual({
      valid: true,
      value: { amountMinor: 12345, financialDate: "2026-03-01" },
    });
    expect(validateOpeningBalance("-12.30", "2026-03-01", "INR")).toEqual({
      valid: true,
      value: { amountMinor: -1230, financialDate: "2026-03-01" },
    });
    expect(validateOpeningBalance("12.345", "2026-03-01", "INR")).toMatchObject({
      valid: false,
      error: "Enter no more than 2 decimal places for INR.",
    });
    expect(validateOpeningBalance("0", "2026-03-01", "INR")).toMatchObject({
      valid: false,
      error: "Opening balance must not be zero.",
    });
    expect(validateOpeningBalance("12.00", "2026-02-30", "INR").valid).toBe(false);
  });
});
