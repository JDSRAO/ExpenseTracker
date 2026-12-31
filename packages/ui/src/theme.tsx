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
    disabled: string;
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
  fonts: {
    interLoaded: boolean;
  };
};
export type { VisualRole, VisualRoleTokens } from "./visualRoles";

const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
const radius = { sm: 10, md: 18, lg: 24, pill: 999 } as const;
const lightColors: Theme["colors"] = {
  background: "#F7F5EF",
  surface: "#FFFFFF",
  surfaceStrong: "#EEE9DE",
  text: "#17130A",
  muted: "#625F57",
  border: "#918879",
  disabled: "#777269",
  primary: "#D6B36A",
  onPrimary: "#17130A",
  highlight: "#80601F",
  onHighlight: "#17130A",
  highlightSurface: "#F4EBCF",
  success: "#2F7659",
  warning: "#A15C00",
  danger: "#A94438",
  onDanger: "#FFFFFF",
};
const darkColors: Theme["colors"] = {
  background: "#050505",
  surface: "#101010",
  surfaceStrong: "#1A1A1A",
  text: "#F5F1E8",
  muted: "#A7A39B",
  border: "#777269",
  disabled: "#777269",
  primary: "#D6B36A",
  onPrimary: "#17130A",
  highlight: "#D6B36A",
  onHighlight: "#17130A",
  highlightSurface: "#2A2415",
  success: "#83C59B",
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
  interFontsLoaded = false,
}: PropsWithChildren<{
  initialMode?: ThemeMode;
  interFontsLoaded?: boolean;
}>): React.JSX.Element {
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
      fonts: { interLoaded: interFontsLoaded },
    }),
    [dark, interFontsLoaded, mode],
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
