import {
  AppText,
  Button,
  MOTION_EASING,
  Row,
  getMotionDuration,
  useReduceMotion,
  useTheme,
} from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import { Animated, Modal, PixelRatio, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import { CreateWorkspaceForm, type CreateWorkspaceFormHandle } from "./CreateWorkspaceForm";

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
  const reduceMotion = useReduceMotion();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const createFormRef = useRef<CreateWorkspaceFormHandle>(null);
  const workspaceOpacity = useRef(new Animated.Value(1)).current;
  // An action (navigation or workspace selection) waiting for the draft to be discarded.
  const pendingActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (reduceMotion) {
      workspaceOpacity.setValue(1);
      return;
    }
    workspaceOpacity.setValue(0.72);
    Animated.timing(workspaceOpacity, {
      toValue: 1,
      duration: getMotionDuration("state", false),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, workspace.id, workspaceOpacity]);

  // Every close path resets the create form and its error so stale input never reappears.
  const closePicker = (): void => {
    setAdding(false);
    setError("");
    setOpen(false);
  };

  // The form calls onDone after a clean dismiss or after Discard; run any action waiting on that.
  const handleFormDone = (): void => {
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    closePicker();
    pending?.();
  };

  // Android back and the Close control go through the form's dirty-draft guard.
  const requestClose = (): void => {
    if (createFormRef.current) {
      createFormRef.current.requestDismiss();
    } else {
      closePicker();
    }
  };

  // Leaving the picker (settings links, workspace selection) must not silently drop a dirty draft.
  // Keep editing clears the pending action via onKeepEditing, so it cannot run on a later Discard.
  // While saving, the form ignores dismissal, so the action is not queued at all.
  const requestLeave = (action: () => void): void => {
    if (saving) {
      return;
    }
    if (createFormRef.current) {
      pendingActionRef.current = action;
      createFormRef.current.requestDismiss();
    } else {
      closePicker();
      action();
    }
  };

  // The form swallows rejections, so failures are surfaced through `error`.
  const addWorkspace = async (name: string, currency: string): Promise<void> => {
    setError("");
    setSaving(true);
    try {
      await createWorkspace(name, currency);
      closePicker();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create workspace.",
      );
    } finally {
      setSaving(false);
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
          onPress={() => {
            pendingActionRef.current = null;
            setOpen(true);
          }}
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
            <Animated.View style={{ opacity: workspaceOpacity }}>
              <AppText variant="caption">{workspace.name}</AppText>
            </Animated.View>
            <MaterialCommunityIcons
              name="chevron-down"
              size={16}
              color={theme.colors.muted}
            />
          </Row>
        </Pressable>
      </Row>
      <Modal
        animationType={reduceMotion ? "none" : "slide"}
        presentationStyle="pageSheet"
        visible={open}
        onRequestClose={requestClose}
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
                  requestLeave(() => navigation.navigate("Settings"));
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
                onPress={requestClose}
              />
            </Row>
          </Row>
          <Button
            label="Workspace settings"
            accessibilityLabel="Open Workspace settings"
            variant="secondary"
            onPress={() => {
              requestLeave(() => navigation.navigate("WorkspaceSettings"));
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
                        requestLeave(() => void selectWorkspace(item.id));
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
              <CreateWorkspaceForm
                ref={createFormRef}
                onCreate={addWorkspace}
                onDone={handleFormDone}
                onKeepEditing={() => {
                  pendingActionRef.current = null;
                }}
                error={error}
                saving={saving}
              />
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
