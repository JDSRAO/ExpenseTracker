import {
  AppText,
  Button,
  Card,
  EmptyState,
  Row,
  Screen,
  useTheme,
} from "@expense/ui";
import { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView } from "react-native";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useRepositoryData } from "../hooks/useRepositoryData";
import { useFinance } from "../state/FinanceProvider";

export function ReportsScreen(): React.JSX.Element {
  const { repository, workspaceId, refreshToken } = useFinance();
  const { theme } = useTheme();
  const [expanded, setExpanded] = useState<string | null>(null);
  const load = useCallback(
    () => repository.reports(workspaceId),
    [repository, workspaceId],
  );
  const { data, loading, error } = useRepositoryData(load, refreshToken);
  return (
    <Screen padded={false}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: 110,
        }}
      >
        <WorkspaceHeader title="Reports" />
        <Card>
          <AppText variant="heading">Local report filters</AppText>
          <AppText>
            Current workspace · All accounts · December 2026 · Workspace
            reporting currency
          </AppText>
        </Card>
        {loading ? <ActivityIndicator /> : null}
        {error ? (
          <EmptyState title="Reports unavailable" description={error} />
        ) : null}
        {data?.map((report) => (
          <Card key={report.id}>
            <Row>
              <AppText variant="heading">{report.name}</AppText>
              <AppText variant="caption">
                {report.status === "available" ? "Ready" : "No linked data"}
              </AppText>
            </Row>
            <AppText>{report.description}</AppText>
            {report.status === "available" ? (
              <Button
                label={
                  expanded === report.id
                    ? "Close summary"
                    : "View local summary"
                }
                variant="secondary"
                onPress={() =>
                  setExpanded(expanded === report.id ? null : report.id)
                }
              />
            ) : (
              <AppText variant="caption">
                No posted data is available for this report in the selected
                workspace.
              </AppText>
            )}
            {expanded === report.id ? (
              <Card
                style={{
                  backgroundColor: theme.colors.surfaceStrong,
                  marginTop: 12,
                  marginBottom: 0,
                }}
              >
                {report.highlights.map((highlight) => (
                  <AppText key={highlight}>{highlight}</AppText>
                ))}
                <AppText variant="caption">
                  Original and converted amounts, custom dates, and
                  account/category filters will be supplied by
                  @expense/reporting.
                </AppText>
              </Card>
            ) : null}
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
