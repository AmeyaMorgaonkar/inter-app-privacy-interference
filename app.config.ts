import { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "SDK Map",
  slug: "sdk-map",
  version: "1.0.0",
  runtimeVersion: {
    policy: "appVersion",
  },
  updates: {
    url: "https://u.expo.dev/3172ba95-7f18-4878-8bfa-83f2cb0f9538",
  },
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: true,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#0A0A0A",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    package: "com.privacyinterference.app",
    permissions: [
      "android.permission.QUERY_ALL_PACKAGES",
      "android.permission.INTERNET",
    ],
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: ["expo-sqlite"],
  extra: {
    supabaseUrl:
      process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL,
    supabaseAnonKey:
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY,
    eas: {
      projectId: "3172ba95-7f18-4878-8bfa-83f2cb0f9538",
    },
  },
});
