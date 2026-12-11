import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import { useSettingsStore, ThemeMode } from "../store/useSettingsStore";

export const darkColors = {
  background: "#000000",
  surface1: "#121212",
  surface2: "#1a1a1a",
  surface3: "#242424",
  surfaceHover: "#262626",
  surfaceBackdrop: "rgba(18, 18, 18, 0.85)",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  foreground: "#ffffff",
  foregroundMuted: "#a1a1a1",
  foregroundSubtle: "#858585",
  accent: "#00e599",
  accentDim: "rgba(0, 229, 153, 0.12)",
  accentBorder: "rgba(0, 229, 153, 0.35)",
  accentStrong: "#00ffa3",
  danger: "#ff4d4f",
  dangerDim: "rgba(255, 77, 79, 0.12)",
  dangerBorder: "rgba(255, 77, 79, 0.35)",
  warning: "#f5a623",
  warningDim: "rgba(245, 166, 35, 0.12)",
  warningBorder: "rgba(245, 166, 35, 0.35)",
  riskLow: "#00e599",
  riskLowDim: "rgba(0, 229, 153, 0.12)",
  riskModerate: "#f5a623",
  riskModerateDim: "rgba(245, 166, 35, 0.12)",
  riskHigh: "#ff4d4f",
  riskHighDim: "rgba(255, 77, 79, 0.12)",
  gaugeTrack: "rgba(255, 255, 255, 0.08)",
  heroForeground: "#ffffff",
  heroMuted: "rgba(255, 255, 255, 0.70)",
  heroSubtle: "rgba(255, 255, 255, 0.45)",
  heroBackground: "#111111",
  heroBorder: "rgba(255, 255, 255, 0.10)",
  cardGlassFill: "rgba(255, 255, 255, 0.045)",
  cardGlassBorder: "rgba(255, 255, 255, 0.08)",
  cardGlassBorderTop: "rgba(255, 255, 255, 0.20)",
  cardGlassBorderLeft: "rgba(255, 255, 255, 0.12)",
  tabBarBackground: "#121212",
  tabBarFallbackBg: "rgba(18, 18, 18, 0.88)",
  tabBarGlassTint: "rgba(18, 18, 18, 0.65)",
  tabBarBorder: "rgba(255, 255, 255, 0.08)",
  tabBarBorderTop: "rgba(255, 255, 255, 0.20)",
  tabBarActive: "#ffffff",
  tabBarInactive: "rgba(255, 255, 255, 0.50)",
  tabActiveCircle: "#ffffff",
  tabActiveIcon: "#000000",
  tabInactiveIcon: "rgba(255, 255, 255, 0.50)",
  primaryButton: "#ffffff",
  primaryButtonBg: "#ffffff",
  primaryButtonText: "#000000",
  segmentActiveBg: "#ffffff",
  segmentActiveText: "#000000",
  edgeNeutral: "#858585",
  chart1: "#7A93B5",
  chart2: "#9A8BB5",
  chart3: "#B58A9A",
  chart4: "#A39382",
  chartOther: "#3A3A3A",
  overlayBackdrop: "rgba(0, 0, 0, 0.80)",
} as const;

export const lightColors = {
  background: "#E9E9EB",
  surface1: "#FFFFFF",
  surface2: "#EAEAEF",
  surface3: "#DCDCE2",
  surfaceHover: "#EAEAEC",
  surfaceBackdrop: "rgba(255, 255, 255, 0.85)",
  border: "#E2E2E8",
  borderStrong: "rgba(0, 0, 0, 0.14)",
  foreground: "#0A0A0A",
  foregroundMuted: "#5A5A62",
  foregroundSubtle: "#6E6E78",
  accent: "#00A870",
  accentDim: "rgba(0, 168, 112, 0.12)",
  accentBorder: "rgba(0, 168, 112, 0.35)",
  accentStrong: "#009160",
  danger: "#D92D30",
  dangerDim: "rgba(217, 45, 48, 0.12)",
  dangerBorder: "rgba(217, 45, 48, 0.35)",
  warning: "#B86E00",
  warningDim: "rgba(184, 110, 0, 0.12)",
  warningBorder: "rgba(184, 110, 0, 0.35)",
  riskLow: "#00A870",
  riskLowDim: "rgba(0, 168, 112, 0.12)",
  riskModerate: "#B86E00",
  riskModerateDim: "rgba(184, 110, 0, 0.12)",
  riskHigh: "#D92D30",
  riskHighDim: "rgba(217, 45, 48, 0.12)",
  gaugeTrack: "rgba(0, 0, 0, 0.08)",
  heroForeground: "#ffffff",
  heroMuted: "rgba(255, 255, 255, 0.70)",
  heroSubtle: "rgba(255, 255, 255, 0.45)",
  heroBackground: "#111111",
  heroBorder: "rgba(255, 255, 255, 0.10)",
  cardGlassFill: "rgba(255, 255, 255, 0.56)",
  cardGlassBorder: "rgba(0, 0, 0, 0.07)",
  cardGlassBorderTop: "rgba(255, 255, 255, 0.92)",
  cardGlassBorderLeft: "rgba(255, 255, 255, 0.70)",
  tabBarBackground: "#111111",
  tabBarFallbackBg: "rgba(17, 17, 17, 0.92)",
  tabBarGlassTint: "rgba(17, 17, 17, 0.58)",
  tabBarBorder: "rgba(255, 255, 255, 0.14)",
  tabBarBorderTop: "rgba(255, 255, 255, 0.28)",
  tabBarActive: "#ffffff",
  tabBarInactive: "rgba(255, 255, 255, 0.65)",
  tabActiveCircle: "#FFFFFF",
  tabActiveIcon: "#111111",
  tabInactiveIcon: "rgba(255, 255, 255, 0.55)",
  primaryButton: "#0A0A0A",
  primaryButtonBg: "#0A0A0A",
  primaryButtonText: "#FFFFFF",
  segmentActiveBg: "#0A0A0A",
  segmentActiveText: "#FFFFFF",
  edgeNeutral: "#6E6E78",
  chart1: "#5F7A9E",
  chart2: "#7F6FA0",
  chart3: "#9E6F82",
  chart4: "#8A7A68",
  chartOther: "#C9C9C9",
  overlayBackdrop: "rgba(0, 0, 0, 0.50)",
} as const;

export type ColorTokens = Record<keyof typeof darkColors, string>;

export const darkChartPalette = [
  darkColors.chart1,
  darkColors.chart2,
  darkColors.chart3,
  darkColors.chart4,
] as const;

export const lightChartPalette = [
  lightColors.chart1,
  lightColors.chart2,
  lightColors.chart3,
  lightColors.chart4,
] as const;

export const chartColors = {
  primary: darkColors.chart1,
  secondary: darkColors.chart2,
  tertiary: darkColors.chart3,
  quaternary: darkColors.chart4,
  other: darkColors.chartOther,
} as const;

export const chartPalette = darkChartPalette;
export const colors = darkColors;

export const glassSheenTokens = {
  dark: {
    color: "#ffffff",
    startOpacity: 0.08,
    endOpacity: 0.01,
  },
  light: {
    color: "#ffffff",
    startOpacity: 0.36,
    endOpacity: 0.06,
  },
} as const;

export type GradientIntensityPreset = "subtle" | "balanced" | "vivid" | "intense";

/**
 * Multipliers for background & header gradient opacity across both themes.
 * Tweak these values directly (or use Settings > Appearance > Gradient intensity in-app).
 */
export const gradientIntensityMultipliers: Record<
  GradientIntensityPreset,
  { darkHeader: number; lightHeader: number; darkAmbient: number; lightAmbient: number }
> = {
  subtle: { darkHeader: 0.75, lightHeader: 0.85, darkAmbient: 0.75, lightAmbient: 0.85 },
  balanced: { darkHeader: 1.15, lightHeader: 1.25, darkAmbient: 1.25, lightAmbient: 1.3 },
  vivid: { darkHeader: 1.55, lightHeader: 1.65, darkAmbient: 1.75, lightAmbient: 1.7 },
  intense: { darkHeader: 2.0, lightHeader: 2.1, darkAmbient: 2.25, lightAmbient: 2.15 },
};

export function scaleGradientOpacity(alpha: number, multiplier: number): number {
  return Math.min(1, Math.max(0, Number((alpha * multiplier).toFixed(3))));
}

export const ambientBackgroundTokens = {
  dark: {
    primary: {
      rgb: "16, 150, 105",
      cx: "85%",
      cy: "55%",
      r: "70%",
      stops: [
        { offset: "0%", alpha: 0.10 },
        { offset: "35%", alpha: 0.06 },
        { offset: "70%", alpha: 0.02 },
        { offset: "100%", alpha: 0.0 },
      ],
    },
    secondary: {
      rgb: "122, 147, 181",
      cx: "10%",
      cy: "85%",
      r: "70%",
      stops: [
        { offset: "0%", alpha: 0.08 },
        { offset: "35%", alpha: 0.05 },
        { offset: "70%", alpha: 0.015 },
        { offset: "100%", alpha: 0.0 },
      ],
    },
  },
  light: {
    primary: {
      rgb: "16, 150, 105",
      cx: "85%",
      cy: "55%",
      r: "70%",
      stops: [
        { offset: "0%", alpha: 0.16 },
        { offset: "35%", alpha: 0.10 },
        { offset: "70%", alpha: 0.04 },
        { offset: "100%", alpha: 0.0 },
      ],
    },
    secondary: {
      rgb: "122, 147, 181",
      cx: "10%",
      cy: "85%",
      r: "70%",
      stops: [
        { offset: "0%", alpha: 0.18 },
        { offset: "35%", alpha: 0.11 },
        { offset: "70%", alpha: 0.04 },
        { offset: "100%", alpha: 0.0 },
      ],
    },
  },
} as const;

export const layout = {
  tabBarHeight: 64,
  tabBarRadius: 32,
  tabBarMarginHorizontal: 16,
  screenHeaderTopOffset: 8,
  badgeHeight: 24,
  badgePaddingHorizontal: 10,
  segmentedHeight: 44,
  segmentedPadding: 4,
  chipHeight: 36,
  chipGap: 8,
  chipPaddingHorizontal: 14,
  iconButtonSize: 40,
  iconButtonGap: 12,
  searchHeroHeight: 52,
  searchHeroIconSize: 18,
} as const;

export const lightRadialGradientStops = {
  green: {
    rgb: "16, 150, 105",
    stops: [
      { offset: "0%", alpha: 0.28 },
      { offset: "25%", alpha: 0.18 },
      { offset: "50%", alpha: 0.09 },
      { offset: "75%", alpha: 0.03 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
  moderate: {
    rgb: "245, 166, 35",
    stops: [
      { offset: "0%", alpha: 0.28 },
      { offset: "25%", alpha: 0.18 },
      { offset: "50%", alpha: 0.09 },
      { offset: "75%", alpha: 0.03 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
  high: {
    rgb: "255, 77, 79",
    stops: [
      { offset: "0%", alpha: 0.26 },
      { offset: "25%", alpha: 0.17 },
      { offset: "50%", alpha: 0.08 },
      { offset: "75%", alpha: 0.03 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
} as const;

export const radialGradientStops = {
  green: {
    rgb: "16, 150, 105",
    stops: [
      { offset: "0%", alpha: 0.22 },
      { offset: "25%", alpha: 0.14 },
      { offset: "50%", alpha: 0.07 },
      { offset: "75%", alpha: 0.02 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
  moderate: {
    rgb: "245, 166, 35",
    stops: [
      { offset: "0%", alpha: 0.22 },
      { offset: "25%", alpha: 0.14 },
      { offset: "50%", alpha: 0.07 },
      { offset: "75%", alpha: 0.02 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
  high: {
    rgb: "255, 77, 79",
    stops: [
      { offset: "0%", alpha: 0.22 },
      { offset: "25%", alpha: 0.14 },
      { offset: "50%", alpha: 0.07 },
      { offset: "75%", alpha: 0.02 },
      { offset: "100%", alpha: 0.0 },
    ],
  },
} as const;

export const fonts = {
  sans: "Geist_400Regular",
  sansMedium: "Geist_500Medium",
  sansSemiBold: "Geist_600SemiBold",
  sansBold: "Geist_700Bold",
  mono: "GeistMono_400Regular",
  monoMedium: "GeistMono_500Medium",
  monoSemiBold: "GeistMono_600SemiBold",
  monoBold: "GeistMono_700Bold",
} as const;

export const fontSizes = {
  nano: 9,
  micro: 10,
  caption: 11,
  xs: 12,
  sm: 13,
  md: 14,
  eyebrow: 15,
  base: 16,
  sectionTitle: 17,
  lg: 20,
  displaySub: 20,
  statNumber: 26,
  xl: 28,
  xxl: 36,
  display: 52,
  displayLarge: 72,
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export const radii = {
  control: 8,
  avatar: 10,
  button: 14,
  iconContainer: 14,
  card: 20,
  heroPanel: 28,
  pill: 32,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  cardPadding: 16,
  lg: 16,
  screenHorizontal: 20,
  xl: 24,
  sectionGap: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export interface ShadowTokens {
  card: {
    shadowColor: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
    elevation: number;
  };
}

export const darkShadows: ShadowTokens = {
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
};

export const lightShadows: ShadowTokens = {
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
};

export const shadows = darkShadows;

export interface ThemeContextValue {
  colors: ColorTokens;
  isDark: boolean;
  themeMode: ThemeMode;
  resolvedScheme: "dark" | "light";
  chartPalette: readonly string[];
  shadows: ShadowTokens;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: darkColors,
  isDark: true,
  themeMode: "system",
  resolvedScheme: "dark",
  chartPalette: darkChartPalette,
  shadows: darkShadows,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const themeMode = useSettingsStore((s) => s.themeMode);
  const systemScheme = useColorScheme();

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedScheme: "dark" | "light" =
      themeMode === "system"
        ? systemScheme === "light"
          ? "light"
          : "dark"
        : themeMode === "light"
          ? "light"
          : "dark";

    const isDark = resolvedScheme === "dark";
    const colors = isDark ? darkColors : lightColors;
    const chartPalette = isDark ? darkChartPalette : lightChartPalette;
    const shadows = isDark ? darkShadows : lightShadows;

    return {
      colors,
      isDark,
      themeMode,
      resolvedScheme,
      chartPalette,
      shadows,
    };
  }, [themeMode, systemScheme]);

  return React.createElement(ThemeContext.Provider, { value }, children);
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
