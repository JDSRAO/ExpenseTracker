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

export function WorkspaceHeader({
  title,
}: {
  title: string;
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
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [reduceMotion, setReduceMotion] = useState(false);
  const pillRef = useRef<NativeViewRef>(null);
  const panelHeadingRef = useRef<NativeViewRef>(null);
  const wasOpen = useRef(false);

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
    if (open) {
      wasOpen.current = true;
      focusNode(panelHeadingRef.current);
    } else if (wasOpen.current) {
      wasOpen.current = false;
      focusNode(pillRef.current);
    }
  }, [open]);

  const closePanel = (): void => {
    setOpen(false);
  };

  const addWorkspace = async (): Promise<void> => {
    setSaving(true);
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
        <View
          style={{ minHeight: 44, justifyContent: "center", flexShrink: 1 }}
        >
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
        </View>
        <Pressable
          ref={pillRef}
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
        animationType={reduceMotion ? "none" : "slide"}
        transparent
        visible={open}
        onRequestClose={closePanel}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss workspace panel"
            onPress={closePanel}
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
                  onPress={closePanel}
                />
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
                    setOpen(false);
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
    </>
  );
}
