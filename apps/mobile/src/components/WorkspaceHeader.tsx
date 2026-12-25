import { AppText, Row, useTheme } from "@expense/ui";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  findNodeHandle,
  PixelRatio,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { useFinance } from "../state/FinanceProvider";
import { WorkspaceSwitcherSheet } from "./WorkspaceSwitcherSheet";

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
  const compactHeader = width < 390 || fontScale >= 1.3;
  const { workspace } = useFinance();
  const [open, setOpen] = useState(false);
  const pillRef = useRef<NativeViewRef>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      focusNode(pillRef.current);
    }
  }, [open]);

  const closePanel = (): void => {
    setOpen(false);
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
      <WorkspaceSwitcherSheet visible={open} onClose={closePanel} />
    </>
  );
}
