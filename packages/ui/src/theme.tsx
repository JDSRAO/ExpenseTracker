import type { PropsWithChildren } from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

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
    success: string;
    warning: string;
    danger: string;
  };
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { sm: number; md: number; lg: number; pill: number };
};

const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;
const lightColors: Theme["colors"] = {
  background: "#F5F7F4",
  surface: "#FFFFFF",
  surfaceStrong: "#E9EEE7",
  text: "#15231A",
  muted: "#607064",
  border: "#DCE4DC",
  primary: "#176B3A",
  onPrimary: "#FFFFFF",
  success: "#237A48",
  warning: "#A15C00",
  danger: "#B3261E",
};
const darkColors: Theme["colors"] = {
  background: "#0D1510",
  surface: "#152018",
  surfaceStrong: "#223027",
  text: "#F1F6F2",
  muted: "#A8B8AC",
  border: "#304036",
  primary: "#78D39A",
  onPrimary: "#092413",
  success: "#79D69D",
  warning: "#F1B85B",
  danger: "#FF8A80",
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
