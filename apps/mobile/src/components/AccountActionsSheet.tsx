import { AppText, Button, Row, useTheme } from "@expense/ui";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

export function AccountActionsSheet({
  visible,
  accountName,
  showReconcile,
  onClose,
  onViewSummary,
  onReconcile,
}: {
  visible: boolean;
  accountName: string;
  showReconcile: boolean;
  onClose: () => void;
  onViewSummary: () => void;
  onReconcile: () => void;
}): React.JSX.Element {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  const headingRef = useRef<NativeViewRef>(null);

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
      focusNode(headingRef.current);
    }
  }, [visible]);

  const actionStyle = {
    minHeight: 48,
    justifyContent: "center" as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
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
          accessibilityLabel="Dismiss account actions"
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
            gap: theme.spacing.md,
          }}
        >
          <View
            ref={headingRef}
            accessible
            accessibilityRole="header"
            accessibilityLabel={`Actions for ${accountName}`}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <AppText variant="heading">{accountName}</AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View account summary"
            onPress={() => {
              onClose();
              onViewSummary();
            }}
            style={actionStyle}
          >
            <AppText>View account summary</AppText>
            <AppText variant="caption">Read-only balance and recent activity</AppText>
          </Pressable>
          {showReconcile ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reconcile account"
              onPress={() => {
                onClose();
                onReconcile();
              }}
              style={actionStyle}
            >
              <AppText>Reconcile account</AppText>
              <AppText variant="caption">Compare with the statement balance</AppText>
            </Pressable>
          ) : null}
          <Row style={{ justifyContent: "flex-end" }}>
            <Button label="Cancel" variant="secondary" onPress={onClose} />
          </Row>
        </View>
      </View>
    </Modal>
  );
}
