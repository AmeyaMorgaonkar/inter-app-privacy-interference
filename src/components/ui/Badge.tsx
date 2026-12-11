import React, { useMemo } from "react";
import { Platform, StyleSheet, Text, View, ViewStyle } from "react-native";
import { fontSizes, fonts, layout, radii, useTheme } from "../../theme/tokens";

export type BadgeVariant = "safe" | "moderate" | "high" | "neutral";

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  useMono?: boolean;
  style?: ViewStyle;
}

const BadgeComponent: React.FC<BadgeProps> = ({
  label,
  variant = "safe",
  useMono = false,
  style,
}) => {
  const { colors } = useTheme();

  const currentVariant = useMemo(() => {
    switch (variant) {
      case "safe":
        return {
          bg: colors.accentDim,
          text: colors.accent,
          border: colors.accentBorder,
        };
      case "moderate":
        return {
          bg: colors.warningDim,
          text: colors.warning,
          border: colors.warningBorder,
        };
      case "high":
        return {
          bg: colors.dangerDim,
          text: colors.danger,
          border: colors.dangerBorder,
        };
      case "neutral":
      default:
        return {
          bg: colors.surface2,
          text: colors.foregroundMuted,
          border: colors.border,
        };
    }
  }, [variant, colors]);

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: currentVariant.bg,
          borderColor: currentVariant.border,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: currentVariant.text,
            fontFamily: useMono ? fonts.monoMedium : fonts.sansSemiBold,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

export const Badge = React.memo(BadgeComponent);

const styles = StyleSheet.create({
  badge: {
    height: layout.badgeHeight,
    paddingHorizontal: layout.badgePaddingHorizontal,
    borderRadius: radii.full,
    borderWidth: 1,
    alignSelf: "flex-start",
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    fontSize: fontSizes.xs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    ...(Platform.OS === "android" ? { includeFontPadding: false } : null),
  },
});
