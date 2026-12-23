import type { PropsWithChildren, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type AccessibilityRole,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  dropdownFieldAccessibilityProps,
  dropdownOptionAccessibilityProps,
  isDropdownDisabled,
  transitionDropdown,
} from "./dropdown";
import { useTheme } from "./theme";

export function AppText({
  children,
  variant = "body",
  color,
  accessibilityRole,
}: PropsWithChildren<{
  variant?: "title" | "heading" | "body" | "caption" | "amount";
  color?: string;
  accessibilityRole?: AccessibilityRole;
}>): React.JSX.Element {
  const { theme } = useTheme();
  const sizes = { title: 28, heading: 18, body: 16, caption: 13, amount: 22 };
  return (
    <Text
      accessibilityRole={accessibilityRole}
      style={{
        color: color ?? theme.colors.text,
        fontSize: sizes[variant],
        fontWeight: variant === "body" || variant === "caption" ? "500" : "700",
        lineHeight: sizes[variant] * 1.3,
        letterSpacing: variant === "caption" ? 0.3 : variant === "title" ? -0.8 : -0.2,
      }}
    >
      {children}
    </Text>
  );
}

export function Screen({
  children,
  padded = true,
  style,
}: PropsWithChildren<{
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}>): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <SafeAreaView
      style={[
        styles.screen,
        {
          backgroundColor: theme.colors.background,
          padding: padded ? theme.spacing.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  accessibilityLabel,
  delay = 0,
}: PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  delay?: number;
}>): React.JSX.Element {
  const { theme } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 360,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 360,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, reduceMotion, translateY]);

  return (
    <Animated.View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          padding: theme.spacing.lg,
          shadowColor: theme.dark ? "#000000" : "#1B211D",
          shadowOpacity: theme.dark ? 0.12 : 0.05,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 1,
        },
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function FloatingActionButton({
  onPress,
  bottom,
  right,
  accessibilityLabel = "Add transaction",
}: {
  onPress: () => void;
  bottom: number;
  right?: number;
  accessibilityLabel?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens the fast transaction entry form"
      onPress={onPress}
      style={({ pressed }) => ({
        position: "absolute",
        right: right ?? theme.spacing.lg,
        bottom,
        width: 56,
        height: 56,
        minWidth: 56,
        minHeight: 56,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.primary,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.84 : 1,
        transform: pressed && !reduceMotion ? [{ scale: 0.96 }] : undefined,
        elevation: 5,
        shadowColor: "#000000",
        shadowOpacity: 0.18,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      })}
    >
      <Text
        accessible={false}
        allowFontScaling
        style={{
          color: theme.colors.onPrimary,
          fontSize: 30,
          lineHeight: 34,
          fontWeight: "700",
          textAlign: "center",
          includeFontPadding: false,
        }}
      >
        +
      </Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  busy = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  busy?: boolean;
  accessibilityLabel?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const background =
    variant === "primary"
      ? theme.colors.primary
      : variant === "danger"
        ? theme.colors.danger
        : theme.colors.surfaceStrong;
  const foreground =
    variant === "secondary"
      ? theme.colors.text
      : variant === "danger"
        ? "#FFFFFF"
        : theme.colors.onPrimary;
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
          transform: [{ scale: pressed ? 0.975 : 1 }],
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string }): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="caption" color={theme.colors.muted}>
        {label}
      </AppText>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        accessibilityState={{ disabled: inputProps.editable === false }}
        placeholderTextColor={theme.colors.muted}
        style={[
          styles.input,
          {
            color: theme.colors.text,
            backgroundColor: theme.colors.surface,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            borderRadius: theme.radius.md,
            minHeight: 56,
          },
        ]}
      />
      {error ? (
        <Text style={{ color: theme.colors.danger }}>{error}</Text>
      ) : null}
    </View>
  );
}

export function DropdownField({
  label,
  options,
  selectedId,
  onSelect,
  disabled = false,
  emptyMessage = "No options available.",
}: {
  label: string;
  options: readonly { id: string; name: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  emptyMessage?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const isDisabled = isDropdownDisabled(options, disabled);
  const selectedName =
    options.find((option) => option.id === selectedId)?.name ?? "";

  return (
    <View style={styles.field}>
      <AppText variant="caption" color={theme.colors.muted}>
        {label}
      </AppText>
      <Pressable
        {...dropdownFieldAccessibilityProps(
          label,
          selectedName,
          isDisabled,
          open,
        )}
        disabled={isDisabled}
        onPress={() =>
          setOpen(
            transitionDropdown(
              { open, selectedId },
              { type: "open" },
              !isDisabled,
            ).open,
          )
        }
        style={({ pressed }) => ({
          minHeight: 64,
          borderWidth: 1,
          borderColor: pressed ? theme.colors.primary : theme.colors.border,
          borderRadius: theme.radius.md,
          paddingHorizontal: theme.spacing.md,
          backgroundColor: theme.colors.surface,
          opacity: isDisabled ? 0.55 : 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        })}
      >
        <View style={{ flex: 1 }}>
          <AppText>{selectedName || emptyMessage}</AppText>
          {selectedName ? (
            <AppText variant="caption" color={theme.colors.muted}>
              Tap to change
            </AppText>
          ) : null}
        </View>
        <View
          accessible={false}
          style={{
            width: 32,
            height: 32,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.surfaceStrong,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRightWidth: 1.5,
              borderBottomWidth: 1.5,
              borderColor: theme.colors.muted,
              transform: [{ rotate: "45deg" }],
              marginTop: -4,
            }}
          />
        </View>
      </Pressable>
      <Modal
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "rgba(0, 0, 0, 0.42)",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${label.toLowerCase()} selection`}
            onPress={() => setOpen(false)}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          />
          <View
            accessibilityViewIsModal
            style={{
              maxHeight: "85%",
              backgroundColor: theme.colors.surface,
              borderTopLeftRadius: theme.radius.lg,
              borderTopRightRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing.lg,
              paddingTop: theme.spacing.sm,
              paddingBottom: theme.spacing.xl,
            }}
          >
            <View
              accessible={false}
              style={{
                width: 38,
                height: 4,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.border,
                alignSelf: "center",
                marginBottom: theme.spacing.md,
              }}
            />
            <Row
              style={{
                alignItems: "flex-start",
                marginBottom: theme.spacing.md,
              }}
            >
              <View style={{ flex: 1 }}>
                <AppText variant="heading" accessibilityRole="header">
                  Choose {label.toLowerCase()}
                </AppText>
                <AppText variant="caption" color={theme.colors.muted}>
                  Select one option
                </AppText>
              </View>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={() =>
                  setOpen(
                    transitionDropdown(
                      { open, selectedId },
                      { type: "cancel" },
                    ).open,
                  )
                }
              />
            </Row>
            <ScrollView
              accessibilityLabel={`${label} options`}
              contentContainerStyle={{ gap: theme.spacing.sm }}
            >
              {options.map((option) => {
                const selected = option.id === selectedId;
                return (
                  <Pressable
                    key={option.id}
                    {...dropdownOptionAccessibilityProps(
                      option.name,
                      selected,
                    )}
                    onPress={() => {
                      const next = transitionDropdown(
                        { open, selectedId },
                        { type: "select", id: option.id },
                      );
                      onSelect(option.id);
                      setOpen(next.open);
                    }}
                    style={{
                      minHeight: 52,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingHorizontal: theme.spacing.md,
                      borderRadius: theme.radius.md,
                      backgroundColor: selected
                        ? theme.colors.surfaceStrong
                        : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: selected
                        ? theme.colors.primary
                        : theme.colors.border,
                    }}
                  >
                    <AppText>{option.name}</AppText>
                    {selected ? (
                      <View
                        accessible={false}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: theme.radius.pill,
                          backgroundColor: theme.colors.primary,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <AppText variant="caption" color={theme.colors.onPrimary}>
                          ✓
                        </AppText>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
              {options.length === 0 ? (
                <AppText variant="caption">{emptyMessage}</AppText>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.empty,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          borderWidth: 1,
          marginVertical: theme.spacing.sm,
        },
      ]}
    >
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption">{description}</AppText>
      {action}
    </View>
  );
}

export function Row({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>): React.JSX.Element {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Divider(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View
      style={{
        height: 1,
        backgroundColor: theme.colors.border,
        marginVertical: theme.spacing.md,
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderWidth: 1, marginBottom: 12 },
  button: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 16, fontWeight: "700" },
  field: { gap: 6, marginBottom: 12 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
