import React, { useId } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSettingsStore } from "../../store/useSettingsStore";
import { glassSheenTokens, radii, useTheme } from "../../theme/tokens";

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  isStatic?: boolean;
  borderRadius?: number;
}

const CardComponent: React.FC<CardProps> = ({
  children,
  style,
  contentStyle,
  isStatic = true,
  borderRadius = radii.card,
}) => {
  const { colors, isDark, shadows } = useTheme();
  const glassEffects = useSettingsStore((s) => s.glassEffects);
  const rawId = useId();
  const gradId = `cardSheen-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const isFullGlass = glassEffects === "full";
  const applyLightShadow = isFullGlass && !isDark && isStatic;
  const sheen = isDark ? glassSheenTokens.dark : glassSheenTokens.light;

  if (!isFullGlass) {
    return (
      <View
        style={[
          styles.base,
          {
            borderRadius,
            backgroundColor: colors.surface1,
            borderColor: colors.border,
          },
          style,
        ]}
      >
        <View style={contentStyle}>{children}</View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.shadowWrapper,
        { borderRadius },
        applyLightShadow ? shadows.card : undefined,
        style,
      ]}
    >
      <View
        style={[
          styles.glassContainer,
          {
            borderRadius,
            backgroundColor: colors.cardGlassFill,
            borderColor: colors.cardGlassBorder,
            borderTopColor: colors.cardGlassBorderTop,
            borderLeftColor: colors.cardGlassBorderLeft,
          },
        ]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop
                  offset="0%"
                  stopColor={sheen.color}
                  stopOpacity={sheen.startOpacity}
                />
                <Stop
                  offset="100%"
                  stopColor={sheen.color}
                  stopOpacity={sheen.endOpacity}
                />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${gradId})`} />
          </Svg>
        </View>

        <View style={[styles.contentLayer, contentStyle]}>{children}</View>
      </View>
    </View>
  );
};

export const Card = React.memo(CardComponent);

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: "hidden",
  },
  shadowWrapper: {
    position: "relative",
  },
  glassContainer: {
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
  },
  contentLayer: {
    zIndex: 1,
  },
});
