import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "./theme";
import { getMotionDuration, MOTION_EASING, useReduceMotion } from "./theme";

export const TOAST_AUTO_DISMISS_MS = 4000;

export type ToastContextValue = {
  showToast: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: PropsWithChildren): React.JSX.Element {
  const { theme } = useTheme();
  const [message, setMessage] = useState<string | null>(null);
  const [visibleKey, setVisibleKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const clearExitTimer = useCallback(() => {
    if (exitTimer.current !== null) {
      clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    clearExitTimer();
    if (reduceMotion) {
      setMessage(null);
      return;
    }
    opacity.stopAnimation();
    translateY.stopAnimation();
    const exitDuration = getMotionDuration("exit", reduceMotion);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: exitDuration,
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 8,
        duration: exitDuration,
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
    ]).start(() => setMessage(null));
  }, [clearExitTimer, clearTimer, opacity, reduceMotion, translateY]);

  const showToast = useCallback(
    (next: string) => {
      clearTimer();
      clearExitTimer();
      opacity.stopAnimation();
      translateY.stopAnimation();
      setMessage(next);
      setVisibleKey((key) => key + 1);
      timer.current = setTimeout(() => {
        timer.current = null;
        dismiss();
      }, TOAST_AUTO_DISMISS_MS);
    },
    [clearExitTimer, clearTimer, dismiss, opacity, translateY],
  );

  useEffect(() => {
    if (message === null) return;
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    opacity.setValue(0);
    translateY.setValue(12);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: getMotionDuration("reveal", reduceMotion),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: getMotionDuration("reveal", reduceMotion),
        easing: MOTION_EASING.decelerate,
        useNativeDriver: true,
      }),
    ]).start();
  }, [message, visibleKey, reduceMotion, opacity, translateY]);

  useEffect(() => () => {
    clearTimer();
    clearExitTimer();
  }, [clearTimer, clearExitTimer]);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {message !== null ? (
        <View
          key={visibleKey}
          pointerEvents="box-none"
          style={styles.host}
        >
          <Animated.View
            style={[
              styles.animatedHost,
              reduceMotion
                ? undefined
                : {
                    opacity,
                    transform: [{ translateY }],
                  },
            ]}
          >
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityLabel={message}
            onPress={dismiss}
            style={[
              styles.toast,
              {
                backgroundColor: theme.colors.text,
                borderRadius: theme.radius.md,
              },
            ]}
          >
            <Text style={[styles.text, { color: theme.colors.background }]}>
              {message}
            </Text>
          </Pressable>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (context === null) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 32,
    alignItems: "center",
  },
  animatedHost: {
    width: "100%",
    maxWidth: 560,
  },
  toast: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: 560,
    width: "100%",
  },
  text: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
});
