import { AppText, Button, Row, useTheme } from "@expense/ui";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CategoryView } from "../data/types";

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

export type CategoryAction = "archive" | "restore";

export type CategoryActionsSheetProps = {
  visible: boolean;
  category: CategoryView;
  /**
   * Why Archive is blocked, computed from the full category list by
   * `archiveBlockReason`. `null` means Archive is allowed.
   */
  archiveBlockReason: string | null;
  /** Closes the sheet without writing. */
  onClose: () => void;
  /** Parent-owned archive write. Reject to surface an inline error and Retry. */
  onArchive: (category: CategoryView) => Promise<void>;
  /** Parent-owned restore write. Reject to surface an inline error and Retry. */
  onRestore: (category: CategoryView) => Promise<void>;
  /**
   * Called once after a confirmed write succeeds, immediately before `onClose`.
   * The parent refreshes its list and shows the success toast here.
   */
  onActionSuccess: (action: CategoryAction, category: CategoryView) => void;
};

export function CategoryActionsSheet({
  visible,
  category,
  archiveBlockReason,
  onClose,
  onArchive,
  onRestore,
  onActionSuccess,
}: CategoryActionsSheetProps): React.JSX.Element {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryAction, setRetryAction] = useState<CategoryAction | null>(null);
  const headingRef = useRef<NativeViewRef>(null);
  const busyRef = useRef(false);
  const operationRef = useRef(0);
  const mountedRef = useRef(true);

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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      operationRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      operationRef.current += 1;
      busyRef.current = false;
      setBusy(false);
      setError("");
      setRetryAction(null);
      return;
    }
    busyRef.current = false;
    setBusy(false);
    setError("");
    setRetryAction(null);
    focusNode(headingRef.current);
  }, [visible, category.id]);

  const runAction = async (action: CategoryAction): Promise<void> => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setRetryAction(null);
    const operation = ++operationRef.current;

    try {
      if (action === "archive") {
        await onArchive(category);
      } else {
        await onRestore(category);
      }
    } catch (cause) {
      if (!mountedRef.current || operation !== operationRef.current) return;
      busyRef.current = false;
      setBusy(false);
      setRetryAction(action);
      setError(
        cause instanceof Error
          ? cause.message
          : action === "archive"
            ? "The category could not be archived."
            : "The category could not be restored.",
      );
      return;
    }

    if (!mountedRef.current || operation !== operationRef.current) return;
    onActionSuccess(action, category);
    onClose();
    busyRef.current = false;
    setBusy(false);
  };

  const requestClose = (): void => {
    if (busyRef.current) return;
    onClose();
  };

  const confirmArchive = (): void => {
    if (busyRef.current || archiveBlockReason !== null) return;
    Alert.alert(
      `Archive ${category.name}?`,
      "The category will be hidden from new activity. Existing transaction history and its category label will remain unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive category",
          style: "destructive",
          onPress: () => void runAction("archive"),
        },
      ],
    );
  };

  const confirmRestore = (): void => {
    if (busyRef.current) return;
    Alert.alert(
      `Restore ${category.name}?`,
      "The category will be available for new activity again. Historical transaction labels stay unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore category",
          onPress: () => void runAction("restore"),
        },
      ],
    );
  };

  const retry = (): void => {
    if (retryAction === null) return;
    void runAction(retryAction);
  };

  const archiveBlocked = archiveBlockReason !== null;

  return (
    <Modal
      animationType={reduceMotion ? "none" : "slide"}
      transparent
      visible={visible}
      onRequestClose={requestClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss category actions"
          onPress={requestClose}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.4)" },
          ]}
        />
        <View
          accessibilityViewIsModal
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
            accessibilityLabel={`Actions for ${category.name}`}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <AppText variant="heading">{category.name}</AppText>
          </View>
          {category.archived ? (
            <AppText variant="caption">
              Archived categories stay available for historical transaction
              labels.
            </AppText>
          ) : null}
          {!category.archived && archiveBlocked ? (
            <AppText variant="caption">{archiveBlockReason}</AppText>
          ) : null}
          {category.archived ? (
            <Button
              label="Restore category"
              variant="secondary"
              accessibilityLabel={`Restore ${category.name}`}
              disabled={busy}
              busy={busy}
              onPress={confirmRestore}
            />
          ) : (
            <Button
              label="Archive category"
              variant="danger"
              accessibilityLabel={`Archive ${category.name}`}
              disabled={archiveBlocked || busy}
              busy={busy}
              onPress={confirmArchive}
            />
          )}
          {error !== "" && retryAction !== null ? (
            <View style={{ gap: theme.spacing.sm }}>
              <AppText
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                color={theme.colors.danger}
              >
                {error}
              </AppText>
              <Button
                label="Retry"
                variant={retryAction === "archive" ? "danger" : "secondary"}
                disabled={busy}
                busy={busy}
                onPress={retry}
              />
            </View>
          ) : null}
          <Row style={{ justifyContent: "flex-end" }}>
            <Button
              label="Cancel"
              variant="secondary"
              disabled={busy}
              onPress={requestClose}
            />
          </Row>
        </View>
      </View>
    </Modal>
  );
}
