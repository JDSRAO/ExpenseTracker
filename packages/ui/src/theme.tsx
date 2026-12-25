import type { PropsWithChildren } from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { visualRoles } from "./visualRoles";

export type ThemeMode = "system" | "light" | "dark";
export type Theme = {
  mode: ThemeMode;
  dark: boolean;
  colors: {
    background: string;
    surface: string;
    surfaceStrong: string;
    text: string;
    muted: string;
    border: string;
    primary: string;
    onPrimary: string;
    highlight: string;
    onHighlight: string;
    highlightSurface: string;
    success: string;
    warning: string;
    danger: string;
    onDanger: string;
  };
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { sm: number; md: number; lg: number; pill: number };
  roles: typeof visualRoles;
};
export type { VisualRole, VisualRoleTokens } from "./visualRoles";

const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
const radius = { sm: 10, md: 18, lg: 24, pill: 999 } as const;
// Contrast floors: text 4.5:1 (WCAG AA), non-text state and border indicators 3:1.
// Dark mode uses champagne gold as its primary; light mode keeps green. Gold never replaces success, warning, or danger.
// Light highlight text is a deepened gold because #D6B36A fails contrast on light surfaces.
const lightColors: Theme["colors"] = {
  background: "#F5F7F4",
  surface: "#FFFFFF",
  surfaceStrong: "#E9EEE7",
  text: "#15231A",
  muted: "#56665B",
  border: "#DCE4DC",
  primary: "#176B3A",
  onPrimary: "#FFFFFF",
  highlight: "#7A5A1E",
  onHighlight: "#FFFFFF",
  highlightSurface: "#F6EEDC",
  success: "#237A48",
  warning: "#A15C00",
  danger: "#B3261E",
  onDanger: "#FFFFFF",
};
const darkColors: Theme["colors"] = {
  background: "#050505",
  surface: "#101010",
  surfaceStrong: "#1A1A1A",
  text: "#F5F1E8",
  muted: "#A7A39B",
  border: "#2A2926",
  primary: "#D6B36A",
  onPrimary: "#17130A",
  highlight: "#D6B36A",
  onHighlight: "#17130A",
  highlightSurface: "#2A2415",
  success: "#C9CCD3",
  warning: "#E6B96A",
  danger: "#E68A80",
  onDanger: "#17130A",
};

type ThemeContextValue = {
  theme: Theme;
  setMode: (mode: ThemeMode) => void;
};
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  initialMode = "system",
}: PropsWithChildren<{ initialMode?: ThemeMode }>): React.JSX.Element {
  const system = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const dark = mode === "dark" || (mode === "system" && system === "dark");
  const theme = useMemo<Theme>(
    () => ({
      mode,
      dark,
      colors: dark ? darkColors : lightColors,
      spacing,
      radius,
      roles: visualRoles,
    }),
    [dark, mode],
  );
  return (
    <ThemeContext.Provider value={{ theme, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
