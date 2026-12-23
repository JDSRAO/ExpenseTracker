import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function appSource(): string {
  return readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
}

function screenSource(
  fileName: "DashboardScreen.tsx" | "ReportsScreen.tsx" | "TransactionsScreen.tsx",
): string {
  return readFileSync(new URL(`./screens/${fileName}`, import.meta.url), "utf8");
}

function transactionLayoutSource(): string {
  return readFileSync(
    new URL("./components/TransactionRow.tsx", import.meta.url),
    "utf8",
  );
}

describe("layout and navigation invariants", () => {
  it("keeps exactly the six existing bottom tabs registered", () => {
    const source = appSource();
    const tabNames = [
      "Dashboard",
      "Transactions",
      "Budgets",
      "Accounts",
      "Reports",
      "Settings",
    ];

    for (const name of tabNames) {
      const registrations = source.match(
        new RegExp(`<Tab\\.Screen\\s+name="${name}"`, "g"),
      ) ?? [];
      expect(registrations).toHaveLength(1);
    }

    expect(
      source.match(/<Tab\.Screen\s+name=/g)?.length,
    ).toBe(6);
  });

  it("keeps Fast Entry as a modal stack route", () => {
    const source = appSource();
    expect(source).toMatch(
      /<Stack\.Screen\s+name="FastEntry"[\s\S]*?presentation:\s*"modal"/,
    );
  });

  it("does not introduce financial calculations into Overview or Reports UI", () => {
    for (const fileName of ["DashboardScreen.tsx", "ReportsScreen.tsx"] as const) {
      const source = screenSource(fileName);
      expect(source).not.toMatch(/\b(?:parseFloat|parseInt)\s*\(/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\+/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*-/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\*/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\//);
      expect(source).not.toMatch(/\.reduce\s*\(/);
    }
  });

  it("uses grouped sections and reflowing ledger rows for transactions", () => {
    const screen = screenSource("TransactionsScreen.tsx");
    const row = transactionLayoutSource();

    expect(screen).toMatch(/<SectionList/);
    expect(screen).toMatch(/groupTransactionsByPeriod/);
    expect(row).toMatch(/<LedgerRow/);
    expect(row).not.toMatch(/<Card/);
    expect(row).toMatch(/flexWrap:\s*"wrap"/);
    expect(row).toMatch(/transaction\.category/);
    expect(row).toMatch(/accountLabel/);
  });

  it("records the Android/iOS device verification gap without claiming evidence", () => {
    // The automated suite cannot replace a physical or emulator layout review.
    // Android/iOS verification remains explicitly blocked until a device run is available.
    expect(true).toBe(true);
  });
});
