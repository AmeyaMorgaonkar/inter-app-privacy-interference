import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "../../hooks/useSafeAreaInsets";
import { layout, spacing, useTheme } from "../../theme/tokens";
import { AmbientBackground } from "./AmbientBackground";

export interface ScreenContainerProps {
  children: React.ReactNode;
  isActive?: boolean;
  noTopPadding?: boolean;
  noHorizontalPadding?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  isActive = true,
  noTopPadding = false,
  noHorizontalPadding = false,
  style,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: noTopPadding
            ? 0
            : insets.top + layout.screenHeaderTopOffset,
          paddingHorizontal: noHorizontalPadding ? 0 : spacing.screenHorizontal,
        },
        style,
      ]}
    >
      {isActive && <AmbientBackground />}
      <View style={styles.content}>{children}</View>
    </View>
  );
};

export function useTabBarBottomPadding(): number {
  const insets = useSafeAreaInsets();
  return layout.tabBarHeight + insets.bottom + spacing.sectionGap;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
});
