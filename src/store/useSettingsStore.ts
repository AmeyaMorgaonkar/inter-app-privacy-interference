import { create } from "zustand";
import { getDatabase } from "../db/client";

export type HeaderStyle = "green" | "dynamic" | "none";
export type ThemeMode = "dark" | "light" | "system";
export type GlassEffectsMode = "full" | "lite";
export type GradientIntensityPreset = "subtle" | "balanced" | "vivid" | "intense";

interface SettingsState {
  headerStyle: HeaderStyle;
  animatedWaves: boolean;
  themeMode: ThemeMode;
  glassEffects: GlassEffectsMode;
  gradientIntensity: GradientIntensityPreset;
  isLoaded: boolean;
  setHeaderStyle: (style: HeaderStyle) => Promise<void>;
  setAnimatedWaves: (enabled: boolean) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setGlassEffects: (mode: GlassEffectsMode) => Promise<void>;
  setGradientIntensity: (preset: GradientIntensityPreset) => Promise<void>;
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  headerStyle: "green",
  animatedWaves: true,
  themeMode: "system",
  glassEffects: "full",
  gradientIntensity: "vivid",
  isLoaded: false,

  setHeaderStyle: async (style: HeaderStyle) => {
    set({ headerStyle: style });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('settings_header_style', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        style
      );
    } catch {
      // Non-blocking persistence
    }
  },

  setAnimatedWaves: async (enabled: boolean) => {
    set({ animatedWaves: enabled });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('settings_animated_waves', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        enabled ? "1" : "0"
      );
    } catch {
      // Non-blocking persistence
    }
  },

  setThemeMode: async (mode: ThemeMode) => {
    set({ themeMode: mode });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('settings_theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        mode
      );
    } catch {
      // Non-blocking persistence
    }
  },

  setGlassEffects: async (mode: GlassEffectsMode) => {
    set({ glassEffects: mode });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('settings_glass_effects', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        mode
      );
    } catch {
      // Non-blocking persistence
    }
  },

  setGradientIntensity: async (preset: GradientIntensityPreset) => {
    set({ gradientIntensity: preset });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('settings_gradient_intensity', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        preset
      );
    } catch {
      // Non-blocking persistence
    }
  },

  loadSettings: async () => {
    try {
      const db = await getDatabase();
      const rows = await db.getAllAsync<{ key: string; value: string }>(
        "SELECT key, value FROM scan_metadata WHERE key IN ('settings_header_style', 'settings_animated_waves', 'settings_theme', 'settings_glass_effects', 'settings_gradient_intensity')"
      );

      let headerStyle: HeaderStyle = "green";
      let animatedWaves = true;
      let themeMode: ThemeMode = "system";
      let glassEffects: GlassEffectsMode = "full";
      let gradientIntensity: GradientIntensityPreset = "vivid";

      for (const row of rows) {
        if (row.key === "settings_header_style") {
          if (row.value === "green" || row.value === "dynamic" || row.value === "none") {
            headerStyle = row.value;
          }
        } else if (row.key === "settings_animated_waves") {
          animatedWaves = row.value === "1";
        } else if (row.key === "settings_theme") {
          if (row.value === "dark" || row.value === "light" || row.value === "system") {
            themeMode = row.value;
          }
        } else if (row.key === "settings_glass_effects") {
          if (row.value === "full" || row.value === "lite") {
            glassEffects = row.value;
          }
        } else if (row.key === "settings_gradient_intensity") {
          if (
            row.value === "subtle" ||
            row.value === "balanced" ||
            row.value === "vivid" ||
            row.value === "intense"
          ) {
            gradientIntensity = row.value;
          }
        }
      }

      set({
        headerStyle,
        animatedWaves,
        themeMode,
        glassEffects,
        gradientIntensity,
        isLoaded: true,
      });
    } catch {
      set({ isLoaded: true });
    }
  },
}));
