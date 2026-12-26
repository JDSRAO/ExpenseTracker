import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "./theme";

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

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const showToast = useCallback(
    (next: string) => {
      clearTimer();
      setMessage(next);
      setVisibleKey((key) => key + 1);
      timer.current = setTimeout(() => {
        timer.current = null;
        setMessage(null);
      }, TOAST_AUTO_DISMISS_MS);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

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
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityLabel={message}
            onPress={() => {
              clearTimer();
              setMessage(null);
            }}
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
