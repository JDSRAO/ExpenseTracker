import { AppText, Button, Card, Row, Screen, useTheme } from "@expense/ui";
import type { ThemeMode } from "@expense/ui";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Alert, ScrollView, Share } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { localOnlySyncAdapter } from "../data/sqliteRepository";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";

export function SettingsScreen(): React.JSX.Element {
  const { theme, setMode } = useTheme();
  const { repository, workspaceId } = useFinance();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [exporting, setExporting] = useState(false);
  const modes: readonly ThemeMode[] = ["system", "light", "dark"];
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Settings" />
        <Card>
          <AppText variant="heading">Appearance</AppText>
          <AppText variant="caption">
            Choose a high-contrast light or dark presentation, or follow the
            device.
          </AppText>
          <Row style={{ justifyContent: "flex-start", marginTop: 12 }}>
            {modes.map((mode) => (
              <Button
                key={mode}
                label={mode[0]!.toUpperCase() + mode.slice(1)}
                variant={theme.mode === mode ? "primary" : "secondary"}
                onPress={() => setMode(mode)}
              />
            ))}
          </Row>
        </Card>
        <Card>
          <AppText variant="heading">Offline data</AppText>
          <AppText>
            Transactions, workspaces, and journal postings are persisted in the
            local Expense Tracker SQLite database. Core workflows do not require
            network access.
          </AppText>
          <Button
            label="Manage categories"
            variant="secondary"
            onPress={() => navigation.navigate("Categories")}
          />
          <Button
            label="Manage payment modes"
            variant="secondary"
            onPress={() => navigation.navigate("PaymentModes")}
          />
        </Card>
        <Card>
          <AppText variant="heading">Export</AppText>
          <AppText>
            Share a CSV of this workspace's persisted transaction records.
          </AppText>
          <Button
            label="Import transactions from CSV"
            variant="secondary"
            onPress={() => navigation.navigate("GuidedCsvImport")}
          />
          <Button
            label="Export transactions as CSV"
            busy={exporting}
            variant="secondary"
            onPress={() => {
              setExporting(true);
              void repository
                .exportTransactionsCsv(workspaceId)
                .then((csv) =>
                  Share.share({
                    title: "Expense Tracker transactions",
                    message: csv,
                  }),
                )
                .catch((cause) => {
                  Alert.alert(
                    "Export failed",
                    cause instanceof Error
                      ? cause.message
                      : "Could not export transactions.",
                  );
                })
                .finally(() => setExporting(false));
            }}
          />
          <AppText variant="caption">
            CSV import and validated backup restore are not exposed until a
            reviewable import workflow is connected.
          </AppText>
        </Card>
        <Card>
          <AppText variant="heading">Synchronization</AppText>
          <AppText>
            The MVP is local-only. Cloud sync, sign-in, and shared workspaces
            are intentionally not presented as available controls.
          </AppText>
          <AppText variant="caption">
            Sync contract adapter: {localOnlySyncAdapter.id} ·{" "}
            {localOnlySyncAdapter.available ? "available" : "not configured"}
          </AppText>
        </Card>
        <Card>
          <AppText variant="heading">Version</AppText>
          <AppText>Expense Tracker 1.0.0 · Local SQLite repository</AppText>
        </Card>
      </ScrollView>
    </Screen>
  );
}
