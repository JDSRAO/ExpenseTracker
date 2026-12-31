import type { PropsWithChildren, ReactNode } from "react";
import { Fragment, forwardRef, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  dropdownFieldAccessibilityProps,
  dropdownOptionAccessibilityProps,
  isDropdownDisabled,
  transitionDropdown,
} from "./dropdown";
import {
  getPressFeedback,
  getMotionDuration,
  MOTION_DURATIONS,
  MOTION_EASING,
  useReduceMotion,
  useTheme,
} from "./theme";
import type { VisualRole } from "./visualRoles";
import {
  ledgerRowAccessibilityProps,
  metricItemAccessibilityLabel,
  type MetricItem,
} from "./primitives";

export type {
  LedgerRowAccessibilityProps,
  MetricItem,
} from "./primitives";

export type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  delay?: number;
  role?: VisualRole;
}>;

export type HeroSurfaceProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  delay?: number;
}>;

export type SectionHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export type MotionCrossFadeProps = PropsWithChildren<{
  stateKey: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLiveRegion?: "none" | "polite" | "assertive";
}>;

export type AnimatedProgressBarProps = {
  ratio: number;
  backgroundColor: string;
  fillColor: string;
  height?: number;
  borderRadius?: number;
  accessibilityLabel?: string;
  testID?: string;
};

export type MetricStripProps = {
  items: readonly MetricItem[];
  style?: StyleProp<ViewStyle>;
  itemStyle?: StyleProp<ViewStyle>;
};

export type LedgerRowProps = PropsWithChildren<
  | {
      onPress: () => void;
      accessibilityLabel: string;
      accessibilityHint?: string;
      disabled?: boolean;
      style?: StyleProp<ViewStyle>;
      separator?: boolean;
    }
  | {
      onPress?: undefined;
      accessibilityLabel?: string;
      accessibilityHint?: string;
      disabled?: boolean;
      style?: StyleProp<ViewStyle>;
      separator?: boolean;
    }
>;

export type LedgerGroupProps = PropsWithChildren<{
  title?: string;
  description?: string;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}>;

export function AppText({
  children,
  variant = "body",
  color,
  accessibilityRole,
  role,
  accessibilityLiveRegion,
}: PropsWithChildren<{
  variant?: "title" | "heading" | "body" | "caption" | "amount";
  color?: string;
  accessibilityRole?: AccessibilityRole;
  role?: VisualRole;
  accessibilityLiveRegion?: "none" | "polite" | "assertive";
}>): React.JSX.Element {
  const { theme } = useTheme();
  const semanticSizes = {
    hero: 28,
    section: 18,
    ledger: 16,
    utility: 16,
  } as const;
  const sizes = { title: 28, heading: 18, body: 16, caption: 13, amount: 22 };
  const fontSize = role ? semanticSizes[theme.roles[role].typography] : sizes[variant];
  const lineHeights = {
    title: 35,
    heading: 23,
    body: 21,
    caption: 17,
    amount: 29,
  } as const;
  const semanticLineHeights = {
    hero: 35,
    section: 23,
    ledger: 21,
    utility: 21,
  } as const;
  const lineHeight = role
    ? semanticLineHeights[theme.roles[role].typography]
    : lineHeights[variant];
  const fontWeight =
    role === "hero" || role === "supporting" || role === "groupedSection"
      ? "700"
      : variant === "body" || variant === "caption"
        ? "500"
        : "700";
  const interFamily =
    fontWeight === "500"
      ? "Inter-Medium"
      : fontWeight === "700"
        ? "Inter-Bold"
        : "Inter-Regular";
  return (
    <Text
      allowFontScaling
      accessibilityRole={accessibilityRole}
      accessibilityLiveRegion={accessibilityLiveRegion}
      style={{
        color: color ?? theme.colors.text,
        fontSize,
        fontWeight,
        lineHeight,
        ...(theme.fonts.interLoaded ? { fontFamily: interFamily } : {}),
        ...(variant === "amount" ? { fontVariant: ["tabular-nums"] } : {}),
        letterSpacing:
          role === "hero" || variant === "title"
            ? -0.8
            : variant === "caption"
              ? 0.3
              : -0.2,
      }}
    >
      {children}
    </Text>
  );
}

export function MotionCrossFade({
  children,
  stateKey,
  testID,
  style,
  accessibilityLiveRegion = "polite",
}: MotionCrossFadeProps): React.JSX.Element {
  const opacity = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();
  const previousKey = useRef(stateKey);

  useEffect(() => {
    if (previousKey.current === stateKey) return;
    previousKey.current = stateKey;
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    opacity.stopAnimation();
    opacity.setValue(0.72);
    Animated.timing(opacity, {
      toValue: 1,
      duration: getMotionDuration("state", reduceMotion),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: true,
    }).start();
  }, [stateKey, reduceMotion, opacity]);

  return (
    <Animated.View
      testID={testID}
      accessibilityLiveRegion={accessibilityLiveRegion}
      style={[style, reduceMotion ? undefined : { opacity }]}
    >
      {children}
    </Animated.View>
  );
}

export function AnimatedProgressBar({
  ratio,
  backgroundColor,
  fillColor,
  height = 12,
  borderRadius = 999,
  accessibilityLabel,
  testID,
}: AnimatedProgressBarProps): React.JSX.Element {
  const exactRatio = Math.max(0, Math.min(1, ratio));
  const progress = useRef(new Animated.Value(exactRatio)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    progress.stopAnimation();
    if (reduceMotion) {
      progress.setValue(exactRatio);
      return;
    }
    Animated.timing(progress, {
      toValue: exactRatio,
      duration: getMotionDuration("state", reduceMotion),
      easing: MOTION_EASING.decelerate,
      useNativeDriver: false,
    }).start();
  }, [exactRatio, progress, reduceMotion]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(exactRatio * 100),
      }}
      testID={testID}
      style={{
        height,
        borderRadius,
        overflow: "hidden",
        backgroundColor,
      }}
    >
      <Animated.View
        style={{
          width,
          height: "100%",
          borderRadius,
          backgroundColor: fillColor,
        }}
      />
    </View>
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
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.colors.background,
          paddingTop: padded
            ? Math.max(insets.top, theme.spacing.lg)
            : insets.top,
          paddingRight: padded ? theme.spacing.lg : insets.right,
          paddingBottom: padded
            ? Math.max(insets.bottom, theme.spacing.lg)
            : insets.bottom,
          paddingLeft: padded ? theme.spacing.lg : insets.left,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Card({
  children,
  style,
  accessibilityLabel,
  delay = 0,
  role = "supporting",
}: CardProps): React.JSX.Element {
  const { theme } = useTheme();
  const tokens = theme.roles[role];
  const paddingHorizontal = theme.spacing[tokens.paddingHorizontal];
  const paddingVertical = theme.spacing[tokens.paddingVertical];
  const elevation = tokens.elevation;
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: MOTION_DURATIONS.reveal,
        delay,
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: MOTION_DURATIONS.reveal,
        delay,
        easing: MOTION_EASING.decelerate,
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
          borderRadius: theme.radius[tokens.radius],
          paddingHorizontal,
          paddingVertical,
          shadowColor: theme.dark ? theme.colors.background : theme.colors.text,
          shadowOpacity: elevation === 0 ? 0 : theme.dark ? 0.12 : 0.05,
          shadowRadius: elevation === 2 ? 12 : elevation === 1 ? 8 : 0,
          shadowOffset: { width: 0, height: elevation === 2 ? 4 : elevation === 1 ? 3 : 0 },
          elevation,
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

export function HeroSurface({
  children,
  style,
  accessibilityLabel,
  delay = 0,
}: HeroSurfaceProps): React.JSX.Element {
  return (
    <Card
      role="hero"
      {...(style ? { style } : {})}
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      delay={delay}
    >
      {children}
    </Card>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  style,
}: SectionHeaderProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <Row
      style={[
        {
          alignItems: "flex-start",
          marginBottom: theme.spacing.sm,
        },
        style,
      ]}
    >
      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        <AppText
          variant="heading"
          accessibilityRole="header"
        >
          {title}
        </AppText>
        {description ? (
          <AppText variant="caption" color={theme.colors.muted}>
            {description}
          </AppText>
        ) : null}
      </View>
      {action}
    </Row>
  );
}

export function MetricStrip({
  items,
  style,
  itemStyle,
}: MetricStripProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: "row",
          flexWrap: "wrap",
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.sm,
        },
        style,
      ]}
    >
      {items.map((item, index) => (
        <View
          key={`${item.label}-${index}`}
          accessible
          accessibilityLabel={metricItemAccessibilityLabel(item)}
          style={[
            {
              flexGrow: 1,
              flexBasis: 120,
              gap: theme.spacing.xs,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing.sm,
            },
            itemStyle,
          ]}
        >
          <AppText variant="caption" color={theme.colors.muted}>
            {item.label}
          </AppText>
          <AppText>{item.value}</AppText>
        </View>
      ))}
    </View>
  );
}

export function LedgerRow({
  children,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
  style,
  separator = true,
}: LedgerRowProps): React.JSX.Element {
  const { theme } = useTheme();
  const rowStyle = [
    {
      minHeight: 56,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: separator ? 1 : 0,
      borderBottomColor: theme.colors.border,
      justifyContent: "center",
    },
    style,
  ] as StyleProp<ViewStyle>;

  if (onPress) {
    return (
      <Pressable
        {...(accessibilityLabel
          ? ledgerRowAccessibilityProps(
              accessibilityLabel,
              accessibilityHint,
            )
          : {
              accessibilityRole: "button" as const,
              accessibilityHint,
            })}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          rowStyle,
          { opacity: pressed ? 0.72 : 1 },
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      accessible={accessibilityLabel ? true : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={rowStyle}
    >
      {children}
    </View>
  );
}

export function LedgerGroup({
  title,
  description,
  action,
  children,
  style,
}: LedgerGroupProps): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View
      style={[
        {
          gap: theme.spacing.sm,
          marginBottom: theme.spacing.md,
        },
        style,
      ]}
    >
      {title ? (
        <SectionHeader
          title={title}
          {...(description ? { description } : {})}
          {...(action ? { action } : {})}
        />
      ) : description || action ? (
        <Row
          style={{
            alignItems: "flex-start",
          }}
        >
          {description ? (
            <View style={{ flex: 1 }}>
              <AppText variant="caption" color={theme.colors.muted}>
                {description}
              </AppText>
            </View>
          ) : null}
          {action}
        </Row>
      ) : null}
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          overflow: "hidden",
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.md,
          gap: theme.spacing.sm,
        }}
      >
        {children}
      </View>
    </View>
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
  const reduceMotion = useReduceMotion();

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
        opacity: getPressFeedback(reduceMotion, pressed).opacity,
        transform: pressed && !reduceMotion
          ? [{ scale: getPressFeedback(reduceMotion, pressed).scale }]
          : undefined,
        elevation: 5,
        shadowColor: theme.dark ? theme.colors.background : theme.colors.text,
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
  accessibilityRole = "button",
  accessibilityState,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "highlight";
  disabled?: boolean;
  busy?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: { selected?: boolean; disabled?: boolean; busy?: boolean };
}): React.JSX.Element {
  const { theme } = useTheme();
  const reduceMotion = useReduceMotion();
  const background = disabled ? theme.colors.surfaceStrong : {
    primary: theme.colors.primary,
    danger: theme.colors.danger,
    highlight: theme.colors.highlight,
    secondary: theme.colors.surfaceStrong,
  }[variant];
  const foreground = disabled ? theme.colors.disabled : {
    primary: theme.colors.onPrimary,
    danger: theme.colors.onDanger,
    highlight: theme.colors.onHighlight,
    secondary: theme.colors.text,
  }[variant];
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole={accessibilityRole}
      accessibilityState={{
        ...accessibilityState,
        disabled: disabled || busy,
        busy,
      }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          opacity: disabled
            ? 1
            : getPressFeedback(reduceMotion, pressed).opacity,
          transform: disabled
            ? [{ scale: 1 }]
            : [{ scale: getPressFeedback(reduceMotion, pressed).scale }],
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <Text
          allowFontScaling
          style={[
            styles.buttonText,
            {
              color: foreground,
              ...(theme.fonts.interLoaded ? { fontFamily: "Inter-Bold" } : {}),
            },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  error?: string;
  /** Optional control rendered inside the input row, after the TextInput. */
  trailing?: ReactNode;
};

export const Field = forwardRef<TextInput, FieldProps>(function Field(
  { label, error, trailing, ...inputProps },
  ref,
): React.JSX.Element {
  const { theme } = useTheme();
  const hasTrailing = trailing !== undefined && trailing !== null && trailing !== false;
  const input = (
    <TextInput
      {...inputProps}
      ref={ref}
      allowFontScaling
      accessibilityLabel={label}
      accessibilityState={{ disabled: inputProps.editable === false }}
      placeholderTextColor={theme.colors.muted}
      style={[
        styles.input,
        hasTrailing ? styles.inputGrow : null,
        {
          color: theme.colors.text,
          backgroundColor: theme.colors.surface,
          borderColor: error ? theme.colors.danger : theme.colors.border,
          borderRadius: theme.radius.md,
          minHeight: 56,
          ...(theme.fonts.interLoaded ? { fontFamily: "Inter-Medium" } : {}),
        },
      ]}
    />
  );
  return (
    <View style={styles.field}>
      <AppText variant="caption" color={theme.colors.muted}>
        {label}
      </AppText>
      {hasTrailing ? (
        <View style={styles.inputRow}>
          {input}
          {trailing}
        </View>
      ) : (
        input
      )}
      {error ? (
        <Text style={{ color: theme.colors.danger }}>{error}</Text>
      ) : null}
    </View>
  );
});

export function DropdownField({
  label,
  options,
  selectedId,
  onSelect,
  disabled = false,
  emptyMessage = "No options available.",
}: {
  label: string;
  /**
   * `group` renders a non-interactive section heading above the first option of that
   * group. `path` is the full name used for the closed value and screen-reader labels
   * when a row name alone is ambiguous.
   */
  options: readonly {
    id: string;
    name: string;
    path?: string | undefined;
    group?: string | undefined;
  }[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  emptyMessage?: string;
}): React.JSX.Element {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const isDisabled = isDropdownDisabled(options, disabled);
  const selectedOption = options.find((option) => option.id === selectedId);
  const selectedName = selectedOption
    ? (selectedOption.path ?? selectedOption.name)
    : "";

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
              paddingBottom: Math.max(
                theme.spacing.xl,
                insets.bottom + theme.spacing.md,
              ),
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
              {options.map((option, index) => {
                const selected = option.id === selectedId;
                const showGroup =
                  option.group !== undefined &&
                  option.group !== options[index - 1]?.group;
                return (
                  <Fragment key={option.id}>
                    {showGroup ? (
                      <AppText
                        variant="caption"
                        color={theme.colors.muted}
                        accessibilityRole="header"
                      >
                        {option.group}
                      </AppText>
                    ) : null}
                  <Pressable
                    {...dropdownOptionAccessibilityProps(
                      option.path ?? option.name,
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
                  </Fragment>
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
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  inputGrow: { flex: 1 },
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
