import { AppText, Button, Field, Row, useTheme } from "@expense/ui";
import { defaultWorkspaceDisplayFormats } from "@expense/domain";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useState } from "react";
import { Modal, PixelRatio, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { CurrencyPicker } from "./CurrencyPicker";

// Omit `title` on stack screens whose native header already shows the screen
// title; the workspace switcher stays in the body either way.
export function WorkspaceHeader({
  title,
}: {
  title?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const insets = useSafeAreaInsets();
  const compactHeader = width < 390 || fontScale >= 1.3;
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { workspace, workspaces, selectWorkspace, createWorkspace } =
    useFinance();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [error, setError] = useState("");

  const addWorkspace = async (): Promise<void> => {
    try {
      await createWorkspace(name, currency);
      setName("");
      setCurrency("INR");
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
      <Row
        style={{
          marginBottom: theme.spacing.md,
          minHeight: 44,
          alignItems: compactHeader ? "flex-start" : "center",
          flexDirection: compactHeader ? "column" : "row",
          flexWrap: "wrap",
          gap: compactHeader ? theme.spacing.sm : theme.spacing.md,
        }}
      >
        {title ? (
          <View style={{ minHeight: 44, justifyContent: "center", flexShrink: 1 }}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch workspace. Current workspace: ${workspace.name}`}
          onPress={() => setOpen(true)}
          style={{
            minHeight: 44,
            justifyContent: "center",
            maxWidth: "100%",
            flexShrink: 1,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.surfaceStrong,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
          }}
        >
          <Row style={{ gap: 6, flexWrap: "wrap" }}>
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
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: theme.colors.background,
            paddingTop: Math.max(insets.top, theme.spacing.lg),
            paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
            paddingHorizontal: theme.spacing.lg,
          }}
        >
          <Row>
            <AppText variant="heading">Choose workspace</AppText>
            <Row style={{ gap: theme.spacing.sm }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open App settings"
                onPress={() => {
                  setOpen(false);
                  navigation.navigate("Settings");
                }}
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons
                  name="cog"
                  size={24}
                  color={theme.colors.text}
                />
              </Pressable>
              <Button
                label="Close"
                variant="secondary"
                onPress={() => setOpen(false)}
              />
            </Row>
          </Row>
          <Button
            label="Workspace settings"
            accessibilityLabel="Open Workspace settings"
            variant="secondary"
            onPress={() => {
              setOpen(false);
              navigation.navigate("WorkspaceSettings");
            }}
          />
          <ScrollView
            contentContainerStyle={{
              gap: theme.spacing.sm,
              paddingTop: theme.spacing.lg,
            }}
          >
            {workspaces.length > 0 ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.md,
                  overflow: "hidden",
                }}
              >
                {workspaces.map((item, index) => {
                  const selected = item.id === workspace.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Select ${item.name} workspace`}
                      style={{
                        minHeight: 48,
                        width: "100%",
                        justifyContent: "center",
                        paddingHorizontal: theme.spacing.md,
                        paddingVertical: theme.spacing.sm,
                        backgroundColor: selected
                          ? theme.colors.surfaceStrong
                          : theme.colors.surface,
                        borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                        borderTopColor: theme.colors.border,
                      }}
                      onPress={() => {
                        void selectWorkspace(item.id);
                        setOpen(false);
                      }}
                    >
                      <Row>
                        <AppText>{item.name}</AppText>
                        <AppText variant="caption">
                          {selected ? "Selected" : item.currency}
                        </AppText>
                      </Row>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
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
                <AppText variant="caption" color={theme.colors.muted}>
                  Reporting currency
                </AppText>
                <CurrencyPicker
                  value={currency}
                  numberFormat={defaultWorkspaceDisplayFormats(currency).numberFormat}
                  onChange={setCurrency}
                />
                <Button
                  label="Save workspace"
                  onPress={() => void addWorkspace()}
                />
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
