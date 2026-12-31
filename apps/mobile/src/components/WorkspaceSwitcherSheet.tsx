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
import {
  AccessibilityInfo,
  Animated,
  findNodeHandle,
  Modal,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStackParamList } from "../navigation/types";
import { useFinance } from "../state/FinanceProvider";
import {
  CreateWorkspaceForm,
  type CreateWorkspaceFormHandle,
} from "./CreateWorkspaceForm";

type NativeViewRef = React.ComponentRef<typeof View>;

function focusNode(view: NativeViewRef | null): void {
  if (view === null) return;
  try {
    const handle = findNodeHandle(view);
    if (handle) {
      AccessibilityInfo.setAccessibilityFocus(handle);
    }
  } catch {
    return;
  }
}

export function WorkspaceSwitcherSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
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
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const reduceMotion = useReduceMotion();
  const panelHeadingRef = useRef<NativeViewRef>(null);
  const createTileRef = useRef<NativeViewRef>(null);
  const createFormRef = useRef<CreateWorkspaceFormHandle>(null);
  const sheetOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const sheetTranslateY = useRef(new Animated.Value(visible ? 0 : 24)).current;
  const workspaceOpacity = useRef(new Animated.Value(1)).current;
  const exitingRef = useRef(false);
  // An action (navigation or workspace selection) waiting for the draft to be discarded.
  const pendingActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (visible) {
      focusNode(panelHeadingRef.current);
      if (reduceMotion) {
        sheetOpacity.setValue(1);
        sheetTranslateY.setValue(0);
      } else {
        sheetOpacity.setValue(0);
        sheetTranslateY.setValue(24);
        Animated.timing(sheetOpacity, {
          toValue: 1,
          duration: getMotionDuration("sheet", false),
          easing: MOTION_EASING.decelerate,
          useNativeDriver: true,
        }).start();
        Animated.timing(sheetTranslateY, {
          toValue: 0,
          duration: getMotionDuration("sheet", false),
          easing: MOTION_EASING.decelerate,
          useNativeDriver: true,
        }).start();
      }
    } else if (!reduceMotion) {
      Animated.timing(sheetOpacity, {
        toValue: 0,
        duration: getMotionDuration("exit", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }).start();
      Animated.timing(sheetTranslateY, {
        toValue: 24,
        duration: getMotionDuration("exit", false),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }).start();
    } else {
      sheetOpacity.setValue(0);
      sheetTranslateY.setValue(24);
    }
  }, [reduceMotion, sheetOpacity, sheetTranslateY, visible]);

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
  const closeSheet = (): void => {
    setAdding(false);
    setError("");
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (reduceMotion) {
      exitingRef.current = false;
      onClose();
      return;
    }
    Animated.timing(sheetOpacity, {
      toValue: 0,
      duration: getMotionDuration("exit", false),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start(() => {
      exitingRef.current = false;
      onClose();
    });
  };

  // The form calls onDone after a clean dismiss or after Discard. Close, then run any action
  // waiting on that; otherwise return focus to the Create workspace tile.
  const handleFormDone = (): void => {
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    closeSheet();
    if (pending) {
      pending();
    } else {
      focusNode(createTileRef.current);
    }
  };

  // Android back, the backdrop and the Close control go through the form's dirty-draft guard.
  const requestClose = (): void => {
    if (createFormRef.current) {
      createFormRef.current.requestDismiss();
    } else {
      closeSheet();
    }
  };

  // Leaving the sheet (settings links, workspace selection) must not silently drop a dirty draft.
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
      closeSheet();
      action();
    }
  };

  // The form swallows rejections, so failures are surfaced through `error`.
  const addWorkspace = async (name: string, currency: string): Promise<void> => {
    setError("");
    setSaving(true);
    try {
      await createWorkspace(name, currency);
      closeSheet();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create workspace.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      animationType="none"
      transparent
      visible={visible}
      presentationStyle="overFullScreen"
      onRequestClose={requestClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss workspace panel"
          onPress={requestClose}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.4)" },
          ]}
        />
        <Animated.View
          style={{
            maxHeight: "85%",
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: theme.radius.lg,
            borderTopRightRadius: theme.radius.lg,
            paddingTop: theme.spacing.lg,
            paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
            paddingHorizontal: theme.spacing.lg,
            opacity: sheetOpacity,
            transform: [{ translateY: sheetTranslateY }],
          }}
        >
          <Row>
            <View
              ref={panelHeadingRef}
              accessible
              accessibilityRole="header"
              style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
            >
              <AppText variant="heading">Choose workspace</AppText>
            </View>
            <Row style={{ gap: theme.spacing.sm }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open App settings"
                onPress={() =>
                  requestLeave(() => navigation.navigate("Settings"))
                }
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
              <Button label="Close" variant="secondary" onPress={requestClose} />
            </Row>
          </Row>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              gap: theme.spacing.md,
              paddingTop: theme.spacing.lg,
            }}
          >
            <Animated.View
              key={workspace.id}
              accessible
              accessibilityLabel={`Current workspace: ${workspace.name}, ${workspace.currency}`}
              style={{
                padding: theme.spacing.md,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surfaceStrong,
                opacity: workspaceOpacity,
              }}
            >
              <AppText variant="caption">Current workspace</AppText>
              <AppText>{workspace.name}</AppText>
            </Animated.View>
            <View
              style={{
                flexDirection: compactHeader ? "column" : "row",
                gap: theme.spacing.sm,
              }}
            >
              <Pressable
                ref={createTileRef}
                accessibilityRole="button"
                accessibilityLabel="Create workspace"
                onPress={() => setAdding(true)}
                style={{
                  minHeight: 56,
                  flex: compactHeader ? undefined : 1,
                  justifyContent: "center",
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                }}
              >
                <AppText>New workspace</AppText>
                <AppText variant="caption">Add another workspace</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Workspace settings"
                onPress={() =>
                  requestLeave(() => navigation.navigate("WorkspaceSettings"))
                }
                style={{
                  minHeight: 56,
                  flex: compactHeader ? undefined : 1,
                  justifyContent: "center",
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                }}
              >
                <AppText>Workspace settings</AppText>
                <AppText variant="caption">Name and currency</AppText>
              </Pressable>
            </View>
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
                        borderTopWidth:
                          index === 0 ? 0 : StyleSheet.hairlineWidth,
                        borderTopColor: theme.colors.border,
                      }}
                      onPress={() =>
                        requestLeave(() => void selectWorkspace(item.id))
                      }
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
            {adding ? (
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
            ) : null}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
