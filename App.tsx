import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BlurTargetView, BlurView } from "expo-blur";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClientProvider } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  useFonts,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from "@expo-google-fonts/geist";
import {
  GeistMono_400Regular,
  GeistMono_500Medium,
  GeistMono_600SemiBold,
  GeistMono_700Bold,
} from "@expo-google-fonts/geist-mono";

import { ping } from "./modules/package-manager";
import { ComponentGallery } from "./src/screens/ComponentGallery";
import { AppEnumerationDebugScreen } from "./src/screens/AppEnumerationDebugScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { VisualizationScreen } from "./src/screens/VisualizationScreen";
import { SearchScreen } from "./src/screens/SearchScreen";
import { InsightsScreen } from "./src/screens/InsightsScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { SimulationBanner } from "./src/components/SimulationBanner";
import { extractGraphParamFromLocation } from "./src/engine/share";
import { ShareView } from "./web";
import {
  ThemeProvider,
  fontSizes,
  fonts,
  layout,
  useTheme,
} from "./src/theme/tokens";
import { supabase } from "./src/lib/supabase";
import { queryClient } from "./src/lib/queryClient";
import { useInitializeAppData } from "./src/hooks/useAppData";
import { useSafeAreaInsets } from "./src/hooks/useSafeAreaInsets";
import { useSettingsStore } from "./src/store/useSettingsStore";

export type ActiveScreenType =
  | "home"
  | "visualization"
  | "search"
  | "insights"
  | "settings"
  | "cache"
  | "gallery";

interface TabItemConfig {
  key: ActiveScreenType;
  label: string;
  accessibilityLabel: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TAB_ITEMS: TabItemConfig[] = [
  {
    key: "home",
    label: "Home",
    accessibilityLabel: "Home Tab",
    activeIcon: "home",
    inactiveIcon: "home-outline",
  },
  {
    key: "visualization",
    label: "Graph",
    accessibilityLabel: "Graph Tab",
    activeIcon: "git-network",
    inactiveIcon: "git-network-outline",
  },
  {
    key: "search",
    label: "Search",
    accessibilityLabel: "Search and Simulate Tab",
    activeIcon: "search",
    inactiveIcon: "search-outline",
  },
  {
    key: "insights",
    label: "Insights",
    accessibilityLabel: "Insights Tab",
    activeIcon: "bar-chart",
    inactiveIcon: "bar-chart-outline",
  },
  {
    key: "settings",
    label: "Settings",
    accessibilityLabel: "Settings Tab",
    activeIcon: "settings",
    inactiveIcon: "settings-outline",
  },
];

interface FloatingTabBarProps {
  activeScreen: ActiveScreenType;
  isHomeGroupActive: boolean;
  onSelect: (screen: ActiveScreenType) => void;
  blurTargetRef: React.RefObject<View | null>;
}

const FloatingTabBar = React.memo<FloatingTabBarProps>(
  ({ activeScreen, isHomeGroupActive, onSelect, blurTargetRef }) => {
    const { colors, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const glassEffects = useSettingsStore((s) => s.glassEffects);
    const useRealBlur = glassEffects === "full";

    const pillBorderStyle = {
      borderColor: useRealBlur ? colors.tabBarBorder : colors.border,
      borderTopColor: useRealBlur ? colors.tabBarBorderTop : colors.border,
      backgroundColor: useRealBlur
        ? colors.tabBarGlassTint
        : colors.tabBarBackground,
    };

    const tabItems = TAB_ITEMS.map((item) => {
      const isSelected =
        item.key === "home" ? isHomeGroupActive : activeScreen === item.key;
      const color = isSelected ? colors.tabBarActive : colors.tabBarInactive;

      return (
        <TouchableOpacity
          key={item.key}
          style={styles.tabButton}
          onPress={() => onSelect(item.key)}
          accessibilityRole="tab"
          accessibilityLabel={item.accessibilityLabel}
          accessibilityState={{ selected: isSelected }}
        >
          <Ionicons
            name={isSelected ? item.activeIcon : item.inactiveIcon}
            size={20}
            color={color}
          />
          <Text
            style={[
              styles.tabText,
              {
                color,
                fontFamily: isSelected ? fonts.sansSemiBold : fonts.sansMedium,
              },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
          >
            {item.label}
          </Text>
        </TouchableOpacity>
      );
    });

    return (
      <View
        style={[
          styles.tabContainerOuter,
          {
            bottom: insets.bottom,
            left: layout.tabBarMarginHorizontal,
            right: layout.tabBarMarginHorizontal,
            height: layout.tabBarHeight,
            borderRadius: layout.tabBarRadius,
          },
          pillBorderStyle,
        ]}
      >
        {useRealBlur && (
          <BlurView
            intensity={40}
            tint="dark"
            blurMethod={Platform.OS === "android" ? "dimezisBlurView" : undefined}
            blurTarget={blurTargetRef}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        {useRealBlur && !isDark && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.tabBarGlassTint }]}
          />
        )}
        <View style={styles.tabRow}>{tabItems}</View>
      </View>
    );
  }
);

function AppContent() {
  const { colors, isDark } = useTheme();
  const [activeScreen, setActiveScreen] = useState<ActiveScreenType>("home");
  const blurTargetRef = useRef<View | null>(null);
  const isHomeGroupActive =
    activeScreen === "home" || activeScreen === "cache" || activeScreen === "gallery";

  useInitializeAppData();

  useEffect(() => {
    try {
      const result = ping();
      if (__DEV__) {
        console.log("Native Kotlin ping:", result);
      }
    } catch (err: unknown) {
      if (__DEV__) {
        console.warn("Native Kotlin ping error:", err);
      }
    }

    (async () => {
      try {
        const { error } = await supabase.rpc("", {});
        if (__DEV__) {
          if (error && !error.message.includes("function")) {
            console.warn("Supabase ping error:", error.message);
          } else {
            console.log("Supabase ping: Connected");
          }
        }
      } catch (err: unknown) {
        if (__DEV__) {
          console.warn("Supabase ping exception:", err);
        }
      }
    })();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <RNStatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        translucent
        backgroundColor="transparent"
      />

      <BlurTargetView ref={blurTargetRef} style={styles.screenWrapper}>
        <View
          style={[
            styles.screenContainer,
            activeScreen !== "home" && styles.hiddenScreen,
          ]}
          pointerEvents={activeScreen === "home" ? "auto" : "none"}
        >
          <HomeScreen
            isVisible={activeScreen === "home"}
            onNavigateTab={(tab) => {
              setActiveScreen(tab);
            }}
          />
        </View>

        <View
          style={[
            styles.screenContainer,
            activeScreen !== "visualization" && styles.hiddenScreen,
          ]}
          pointerEvents={activeScreen === "visualization" ? "auto" : "none"}
        >
          <VisualizationScreen isVisible={activeScreen === "visualization"} />
        </View>

        <View
          style={[
            styles.screenContainer,
            activeScreen !== "search" && styles.hiddenScreen,
          ]}
          pointerEvents={activeScreen === "search" ? "auto" : "none"}
        >
          <SearchScreen
            isVisible={activeScreen === "search"}
            onNavigateTab={(tab) => {
              setActiveScreen(tab);
            }}
          />
        </View>

        <View
          style={[
            styles.screenContainer,
            activeScreen !== "insights" && styles.hiddenScreen,
          ]}
          pointerEvents={activeScreen === "insights" ? "auto" : "none"}
        >
          <InsightsScreen
            isVisible={activeScreen === "insights"}
            onNavigateTab={(tab) => {
              setActiveScreen(tab);
            }}
          />
        </View>

        <View
          style={[
            styles.screenContainer,
            activeScreen !== "settings" && styles.hiddenScreen,
          ]}
          pointerEvents={activeScreen === "settings" ? "auto" : "none"}
        >
          <SettingsScreen
            isVisible={activeScreen === "settings"}
            onNavigateTab={(tab) => {
              setActiveScreen(tab);
            }}
          />
        </View>

        {activeScreen === "cache" && (
          <View style={styles.screenContainer}>
            <AppEnumerationDebugScreen
              isVisible
              onNavigateBack={() => setActiveScreen("home")}
            />
          </View>
        )}

        {activeScreen === "gallery" && (
          <View style={styles.screenContainer}>
            <ComponentGallery
              isVisible
              onNavigateBack={() => setActiveScreen("home")}
            />
          </View>
        )}
      </BlurTargetView>

      <SimulationBanner />

      <FloatingTabBar
        activeScreen={activeScreen}
        isHomeGroupActive={isHomeGroupActive}
        onSelect={setActiveScreen}
        blurTargetRef={blurTargetRef}
      />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
    GeistMono_700Bold,
  });

  const isWebShareRoute =
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    (window.location.pathname.startsWith("/share") ||
      extractGraphParamFromLocation(window.location.search, window.location.hash) !== null);

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00e599" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          {isWebShareRoute ? <ShareView /> : <AppContent />}
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    flex: 1,
    position: "relative",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  screenWrapper: {
    flex: 1,
  },
  screenContainer: {
    flex: 1,
  },
  hiddenScreen: {
    display: "none",
  },
  tabContainerOuter: {
    position: "absolute",
    borderWidth: 1,
    overflow: "hidden",
  },
  tabRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  tabButton: {
    flex: 1,
    height: layout.tabBarHeight,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabText: {
    fontSize: fontSizes.caption,
  },
});
