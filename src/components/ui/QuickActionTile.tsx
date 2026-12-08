import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface QuickActionTileProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  selected?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

const QuickActionTileComponent: React.FC<QuickActionTileProps> = ({
  title,
  subtitle,
  icon,
  selected = false,
  onPress,
  style,
}) => {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        styles.tile,
        {
          backgroundColor: selected ? colors.accentDim : colors.surface1,
          borderColor: selected ? colors.accent : colors.border,
        },
        style,
      ]}
    >
      {icon && <View style={styles.iconContainer}>{icon}</View>}
      <Text style={[styles.title, { color: colors.foreground }]}>
        {title}
      </Text>
      {subtitle && (
        <Text style={[styles.subtitle, { color: colors.foregroundSubtle }]}>
          {subtitle}
        </Text>
      )}
    </TouchableOpacity>
  );
};

export const QuickActionTile = React.memo(QuickActionTileComponent);

const styles = StyleSheet.create({
  tile: {
    padding: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
    minWidth: 110,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  iconContainer: {
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
  },
  subtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    marginTop: spacing.xs / 2,
  },
});
