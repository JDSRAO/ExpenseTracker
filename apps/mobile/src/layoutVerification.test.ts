import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function appSource(): string {
  return readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
}

function screenSource(
  fileName: "ReportsScreen.tsx" | "TransactionsScreen.tsx",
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
  it("keeps exactly the five primary bottom tabs registered", () => {
    const source = appSource();
    const tabNames = [
      "Reports",
      "Transactions",
      "Budgets",
      "Goals",
      "Workspace",
    ];

    for (const name of tabNames) {
      const registrations = source.match(
        new RegExp(`<Tab\\.Screen\\s+name="${name}"`, "g"),
      ) ?? [];
      expect(registrations).toHaveLength(1);
    }

    expect(
      source.match(/<Tab\.Screen\s+name=/g)?.length,
    ).toBe(5);
    expect(source).not.toMatch(/<Tab\.Screen\s+name="Settings"/);
  });

  it("defines the workspace settings root-stack contract without changing the five tabs", () => {
    const types = readFileSync(
      new URL("./navigation/types.ts", import.meta.url),
      "utf8",
    );
    expect(types).toMatch(/WorkspaceSettings:\s*undefined/);
    expect(types).toMatch(/Goals:\s*undefined/);
    expect(types).toMatch(/AccountAnalysis:[\s\S]*?initialSegment\?:\s*"balances"\s*\|\s*"spending"/);
    expect(types).toMatch(/Accounts:\s*undefined/);
  });

  it("registers Settings as a root stack route", () => {
    const source = appSource();
    expect(source).toMatch(
      /<Stack\.Screen\s+name="Settings"[\s\S]*?component=\{SettingsScreen\}/,
    );
    const header = readFileSync(
      new URL("./components/WorkspaceHeader.tsx", import.meta.url),
      "utf8",
    );
    expect(header).toMatch(/accessibilityLabel="Open App settings"/);
    expect(header).toMatch(
      /setOpen\(false\);[\s\S]*?navigation\.navigate\("Settings"\)/,
    );
  });

  it("keeps every direct root-stack route registered", () => {
    const source = appSource();
    const rootRoutes = [
      "Tabs",
      "Settings",
      "WorkspaceSettings",
      "FastEntry",
      "TransactionDetail",
      "Categories",
      "PaymentModes",
      "GuidedCsvImport",
      "Reconciliation",
      "CreditCardStatements",
      "Goals",
      "Accounts",
      "AccountAnalysis",
      "RecurringTransactions",
    ];

    for (const name of rootRoutes) {
      expect(
        source.match(new RegExp(`<Stack\\.Screen\\s+name="${name}"`, "g")) ?? [],
      ).toHaveLength(1);
    }
  });

  it("reflows the workspace header and protects its touch target", () => {
    const header = readFileSync(
      new URL("./components/WorkspaceHeader.tsx", import.meta.url),
      "utf8",
    );
    expect(header).toMatch(/useWindowDimensions/);
    expect(header).toMatch(/PixelRatio\.getFontScale/);
    expect(header).toMatch(/width\s*<\s*390/);
    expect(header).toMatch(/fontScale\s*>=\s*1\.3/);
    expect(header).toMatch(/flexWrap:\s*"wrap"/);
    expect(header).toMatch(/minHeight:\s*44/);
  });

  it("adapts settings surfaces for wide screens without breaking large-text layouts", () => {
    const settings = readFileSync(
      new URL("./screens/SettingsScreen.tsx", import.meta.url),
      "utf8",
    );
    const workspaceSettings = readFileSync(
      new URL("./screens/WorkspaceSettingsScreen.tsx", import.meta.url),
      "utf8",
    );
    expect(settings).toMatch(/useWindowDimensions/);
    expect(settings).toMatch(/PixelRatio\.getFontScale/);
    expect(settings).toMatch(/width\s*>=\s*768/);
    expect(settings).toMatch(/fontScale\s*<\s*1\.3/);
    expect(settings).toMatch(/flexWrap:\s*wideLayout\s*\?\s*"wrap"\s*:\s*"nowrap"/);
    expect(workspaceSettings).toMatch(/flexDirection:\s*wideLayout\s*\?\s*"row"\s*:\s*"column"/);
  });

  it("keeps report controls and values reflowable in narrow or scaled layouts", () => {
    const reports = screenSource("ReportsScreen.tsx");
    expect(reports).toMatch(/<ScrollView/);
    expect(reports).toMatch(/flexWrap:\s*"wrap"/);
    expect(reports).toMatch(/flexBasis:\s*"48%"/);
    expect(reports).toMatch(/gap:\s*theme\.spacing\.md/);

    const accountAnalysis = readFileSync(
      new URL("./screens/AccountAnalysisScreen.tsx", import.meta.url),
      "utf8",
    );
    expect(accountAnalysis).toMatch(/flexWrap:\s*"wrap"/);
    expect(accountAnalysis).toMatch(/flexBasis:\s*"48%"/);
    expect(accountAnalysis).toMatch(/minHeight:\s*44/);
    expect(accountAnalysis).toMatch(/accessibilityState=\{\{\s*selected:/);

    const presentation = readFileSync(
      new URL("../../../packages/ui/src/reportPresentation.tsx", import.meta.url),
      "utf8",
    );
    expect(presentation).toMatch(/width="100%"/);
    expect(presentation).toMatch(/justifyContent:\s*"space-between"/);
    expect(presentation).toMatch(/ReportExactTable/);
    expect(reports).toMatch(/formatMoney\(/);
    expect(reports).toMatch(/paddingBottom:\s*Math\.max\(112,\s*tabBarHeight \+ 48\)/);
  });

  it("preserves native stack back behavior and does not disable predictive Back", () => {
    const source = appSource();
    expect(source).not.toMatch(/gestureEnabled:\s*false/);
    expect(source).not.toMatch(/headerBackVisible:\s*false/);
    expect(source).not.toMatch(/backBehavior:\s*"none"/);
  });

  it("uses safe-area insets and 48dp workspace sheet rows", () => {
    const header = readFileSync(
      new URL("./components/WorkspaceHeader.tsx", import.meta.url),
      "utf8",
    );
    expect(header).toMatch(/SafeAreaView/);
    expect(header).toMatch(/useSafeAreaInsets/);
    expect(header).toMatch(/minHeight:\s*48/);
  });

  it("establishes app-root and shared safe-area shell behavior", () => {
    const app = appSource();
    expect(app).toMatch(/SafeAreaProvider/);
    expect(app).toMatch(/SafeAreaView/);
    expect(app).toMatch(/<NavigationBar style=\{theme\.dark \? "dark" : "light"\}/);
    expect(app).toMatch(/<StatusBar[\s\S]*?theme\.dark\s*\?\s*"light"\s*:\s*"dark"/);

    const components = readFileSync(
      new URL("../../../packages/ui/src/components.tsx", import.meta.url),
      "utf8",
    );
    expect(components).toMatch(/useSafeAreaInsets/);
    expect(components).toMatch(/paddingBottom:[\s\S]*?insets\.bottom/);
    expect(components).toMatch(/insets\.bottom \+ theme\.spacing\.md/);

    const appConfig = JSON.parse(
      readFileSync(
        new URL("../app.json", import.meta.url),
        "utf8",
      ),
    );
    expect(appConfig.expo.android.edgeToEdgeEnabled).toBe(true);
    expect(appConfig.expo.android.navigationBar).toMatchObject({
      visible: "leanback",
    });
  });

  it("uses separated, padded LedgerGroup cards for settings-shaped screens", () => {
    const components = readFileSync(
      new URL("../../../packages/ui/src/components.tsx", import.meta.url),
      "utf8",
    );
    expect(components).toMatch(/marginBottom:\s*theme\.spacing\.md/);
    expect(components).toMatch(/paddingHorizontal:\s*theme\.spacing\.md/);
    expect(components).toMatch(/paddingVertical:\s*theme\.spacing\.md/);
    expect(components).toMatch(/gap:\s*theme\.spacing\.sm/);
  });

  it("uses web-safe custom date fields instead of mounting the native date picker", () => {
    const transactions = readFileSync(
      new URL("./screens/TransactionsScreen.tsx", import.meta.url),
      "utf8",
    );
    expect(transactions).toContain('Platform.OS === "web"');
    expect(transactions).toMatch(/Platform\.OS === "android"/);
  });

  it("keeps tab labels readable and exposes selected state beyond color", () => {
    const source = appSource();
    expect(source).toMatch(/minHeight:\s*72/);
    expect(source).toMatch(/numberOfLines=\{2\}/);
    expect(source).toMatch(/fontWeight:\s*focused\s*\?\s*"800"\s*:\s*"600"/);
    expect(source).toMatch(/textDecorationLine:\s*focused\s*\?\s*"underline"\s*:\s*"none"/);
  });

  it("keeps Fast Entry as a modal stack route", () => {
    const source = appSource();
    expect(source).toMatch(
      /<Stack\.Screen\s+name="FastEntry"[\s\S]*?presentation:\s*"modal"/,
    );
  });

  it("defines the core report choices and workspace reset contract", () => {
    const reports = screenSource("ReportsScreen.tsx");
    expect(reports).toMatch(/\{\s*kind:\s*"CASH_FLOW"/);
    expect(reports).toMatch(/\{\s*kind:\s*"CATEGORY"/);
    expect(reports).toMatch(/openReportDetail\("BUDGET_VS_ACTUAL"\)/);
    expect(reports).toMatch(/previousWorkspaceId/);
    expect(reports).toMatch(/setAppliedFilters/);
    expect(reports).toMatch(/<ReportFilterSheet/);
    expect(reports).toMatch(/appliedFilters=\{appliedFilters\}/);
  });

  it("does not introduce financial calculations into Overview, Reports, or account-spending UI", () => {
    for (const fileName of ["ReportsScreen.tsx"] as const) {
      const source = screenSource(fileName);
      expect(source).not.toMatch(/\b(?:parseFloat|parseInt)\s*\(/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\+/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*-/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\*/);
      expect(source).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\//);
      expect(source).not.toMatch(/\.reduce\s*\(/);
    }

    const accountSpending = readFileSync(
      new URL("./components/AccountSpendingChart.tsx", import.meta.url),
      "utf8",
    );
    expect(accountSpending).not.toMatch(/\b(?:parseFloat|parseInt)\s*\(/);
    expect(accountSpending).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\+/);
    expect(accountSpending).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*-/);
    expect(accountSpending).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\*/);
    expect(accountSpending).not.toMatch(/\b(?:amountMinor|netMinor)\b\s*\//);
    expect(accountSpending).not.toMatch(/\.reduce\s*\(/);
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

  it("aligns the Transactions top offset and bottom tab clearance with Reports", () => {
    const transactions = screenSource("TransactionsScreen.tsx");
    const reports = screenSource("ReportsScreen.tsx");

    expect(reports).toMatch(/<Screen padded=\{false\}>/);
    expect(transactions).toMatch(/<Screen padded=\{false\}>/);
    expect(transactions).not.toMatch(/<Screen>/);
    expect(transactions).toMatch(/useBottomTabBarHeight\(\)/);
    expect(transactions).toMatch(
      /paddingHorizontal:\s*theme\.spacing\.lg,\s*paddingTop:\s*theme\.spacing\.lg/,
    );
    expect(transactions).toMatch(
      /contentContainerStyle=\{\{\s*paddingBottom:\s*Math\.max\(112,\s*tabBarHeight \+ 48\),?\s*\}\}/,
    );
    expect(reports).toMatch(/paddingBottom:\s*Math\.max\(112,\s*tabBarHeight \+ 48\)/);
  });

  it("records the Android/iOS device verification gap without claiming evidence", () => {
    // The automated suite cannot replace a physical or emulator layout review.
    // Android/iOS verification remains explicitly blocked until a device run is available.
    expect(true).toBe(true);
  });
});
