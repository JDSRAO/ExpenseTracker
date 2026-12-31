import { AppText, LedgerGroup, Screen, useTheme } from "@expense/ui";
import Constants from "expo-constants";
import { ScrollView } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import {
  bundledFontLicenseText,
  directDependencyInventory,
} from "../data/licenseInventory";

export function appBuildMetadata(
  constants: {
    nativeAppVersion?: string | null;
    nativeBuildVersion?: string | null;
    expoConfig?: {
      version?: string;
      ios?: { buildNumber?: string };
      android?: { versionCode?: number };
    } | null;
  },
): { marketingVersion: string; buildNumber: string } {
  const configuredVersion =
    constants.nativeAppVersion ?? constants.expoConfig?.version ?? "";
  const configuredBuild =
    constants.nativeBuildVersion ??
    constants.expoConfig?.ios?.buildNumber ??
    constants.expoConfig?.android?.versionCode ??
    "";

  return {
    marketingVersion: String(configuredVersion).trim() || "Unavailable",
    buildNumber: String(configuredBuild).trim() || "Unavailable",
  };
}

export function AboutScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const metadata = appBuildMetadata(Constants);

  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
        }}
      >
        <WorkspaceHeader />
        <LedgerGroup title="Finora">
          <AppText>Personal Finance OS</AppText>
          <AppText>Your financial life, in focus.</AppText>
        </LedgerGroup>
        <LedgerGroup title="App version">
          <AppText>Marketing version: {metadata.marketingVersion}</AppText>
          <AppText>Build number: {metadata.buildNumber}</AppText>
        </LedgerGroup>
        <LedgerGroup title="Local data">
          <AppText>
            Transactions, workspaces, accounts, categories, budgets, and journal
            postings are stored in a local SQLite database on this device.
          </AppText>
          <AppText>
            Core workflows operate offline. Backups and exports contain sensitive
            local data and remain under your control.
          </AppText>
        </LedgerGroup>
        <LedgerGroup title="Licensing">
          <AppText>
            This license inventory is bundled with the app and can be reviewed
            offline. It covers direct runtime dependencies and the bundled
            Unicode font; package versions are maintained by the app build.
          </AppText>
          {directDependencyInventory.map((entry) => (
            <AppText key={entry.name}>
              {entry.name} — {entry.license} — {entry.use}
            </AppText>
          ))}
        </LedgerGroup>
        <LedgerGroup title="Noto Sans Regular license">
          <AppText>{bundledFontLicenseText}</AppText>
        </LedgerGroup>
      </ScrollView>
    </Screen>
  );
}
