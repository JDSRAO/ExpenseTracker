import { AppText, Button, Card, Field, Row, useTheme } from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useFinance } from "../state/FinanceProvider";

export function WorkspaceHeader({
  title,
}: {
  title: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const { workspace, workspaces, selectWorkspace, createWorkspace } =
    useFinance();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const addWorkspace = async (): Promise<void> => {
    try {
      await createWorkspace(name);
      setName("");
      setAdding(false);
      setError("");
      setOpen(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create workspace.",
      );
    }
  };

  return (
    <>
      <Row style={{ marginBottom: theme.spacing.md, alignItems: "center" }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch workspace. Current workspace: ${workspace.name}`}
          onPress={() => setOpen(true)}
          style={{
            minHeight: 44,
            justifyContent: "center",
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.surfaceStrong,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
          }}
        >
          <Row style={{ gap: 6 }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.dark
                  ? theme.colors.primary
                  : theme.colors.surface,
                borderWidth: theme.dark ? 0 : 1,
                borderColor: theme.colors.border,
              }}
            >
              <AppText
                variant="caption"
                color={theme.dark ? theme.colors.onPrimary : theme.colors.text}
              >
                {workspace.name
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </AppText>
            </View>
            <AppText variant="caption">{workspace.name}</AppText>
            <MaterialCommunityIcons
              name="chevron-down"
              size={16}
              color={theme.colors.muted}
            />
          </Row>
        </Pressable>
      </Row>
      <Modal
        animationType="slide"
        presentationStyle="pageSheet"
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: theme.colors.background,
            padding: theme.spacing.lg,
          }}
        >
          <Row>
            <AppText variant="heading">Choose workspace</AppText>
            <Button
              label="Close"
              variant="secondary"
              onPress={() => setOpen(false)}
            />
          </Row>
          <ScrollView
            contentContainerStyle={{
              gap: theme.spacing.sm,
              paddingTop: theme.spacing.lg,
            }}
          >
            {workspaces.map((item) => (
              <Card key={item.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.id === workspace.id }}
                  accessibilityLabel={`Select ${item.name} workspace`}
                  onPress={() => {
                    void selectWorkspace(item.id);
                    setOpen(false);
                  }}
                >
                  <Row>
                    <AppText>{item.name}</AppText>
                    <AppText variant="caption">
                      {item.id === workspace.id ? "Selected" : item.currency}
                    </AppText>
                  </Row>
                </Pressable>
              </Card>
            ))}
            {!adding ? (
              <Button
                label="Create workspace"
                variant="secondary"
                onPress={() => setAdding(true)}
              />
            ) : (
              <View>
                <Field
                  label="Workspace name"
                  value={name}
                  onChangeText={setName}
                  error={error}
                />
                <Button
                  label="Save workspace"
                  onPress={() => void addWorkspace()}
                />
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
