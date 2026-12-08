import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  count?: number | string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: ViewStyle;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  count,
  actionLabel,
  onActionPress,
  style,
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={styles.titleColumn}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          {count !== undefined && (
            <Text style={[styles.count, { color: colors.foregroundMuted }]}>
              ({count})
            </Text>
          )}
        </View>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.foregroundSubtle }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {actionLabel && onActionPress && (
        <TouchableOpacity
          onPress={onActionPress}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.actionRow}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={[styles.actionText, { color: colors.foregroundMuted }]}>
            {actionLabel}
          </Text>
          <Feather name="chevron-right" size={14} color={colors.foregroundMuted} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: spacing.sm + 2,
  },
  titleColumn: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing.xs + 2,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sectionTitle,
    letterSpacing: -0.3,
  },
  count: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.md,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingBottom: 2,
  },
  actionText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
  },
});
