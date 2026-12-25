import { AppText, Button, Field, Row, useTheme } from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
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

type NativeViewRef = React.ComponentRef<typeof View>;

function focusNode(view: NativeViewRef | null): void {
  const handle = view ? findNodeHandle(view) : null;
  if (handle) {
    AccessibilityInfo.setAccessibilityFocus(handle);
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
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [reduceMotion, setReduceMotion] = useState(false);
  const panelHeadingRef = useRef<NativeViewRef>(null);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) {
        setReduceMotion(enabled);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (visible) {
      focusNode(panelHeadingRef.current);
    }
  }, [visible]);

  const addWorkspace = async (): Promise<void> => {
    setSaving(true);
    try {
      await createWorkspace(name);
      setName("");
      setAdding(false);
      setError("");
      onClose();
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
      animationType={reduceMotion ? "none" : "slide"}
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss workspace panel"
          onPress={onClose}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.4)" },
          ]}
        />
        <View
          style={{
            maxHeight: "85%",
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: theme.radius.lg,
            borderTopRightRadius: theme.radius.lg,
            paddingTop: theme.spacing.lg,
            paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
            paddingHorizontal: theme.spacing.lg,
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
                onPress={() => {
                  onClose();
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
              <Button label="Close" variant="secondary" onPress={onClose} />
            </Row>
          </Row>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              gap: theme.spacing.md,
              paddingTop: theme.spacing.lg,
            }}
          >
            <View
              accessible
              accessibilityLabel={`Current workspace: ${workspace.name}, ${workspace.currency}`}
              style={{
                padding: theme.spacing.md,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.surfaceStrong,
              }}
            >
              <AppText variant="caption">Current workspace</AppText>
              <AppText>{workspace.name}</AppText>
            </View>
            <View
              style={{
                flexDirection: compactHeader ? "column" : "row",
                gap: theme.spacing.sm,
              }}
            >
              <Pressable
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
                onPress={() => {
                  onClose();
                  navigation.navigate("WorkspaceSettings");
                }}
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
                      onPress={() => {
                        void selectWorkspace(item.id);
                        onClose();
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
            {adding ? (
              <View style={{ gap: theme.spacing.sm }}>
                <Field
                  label="Workspace name"
                  value={name}
                  onChangeText={setName}
                  editable={!saving}
                  error={error}
                />
                <Button
                  label="Save workspace"
                  busy={saving}
                  onPress={() => void addWorkspace()}
                />
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
