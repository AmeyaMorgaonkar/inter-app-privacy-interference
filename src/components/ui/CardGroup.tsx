import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";
import { Card } from "./Card";

export interface CardGroupProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  count?: number | string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: ViewStyle;
}

const CardGroupComponent: React.FC<CardGroupProps> = ({
  children,
  title,
  subtitle,
  count,
  actionLabel,
  onActionPress,
  style,
}) => {
  const { colors } = useTheme();
  const contentChildren = React.Children.toArray(children).filter(Boolean);

  const headerElement = title ? (
    <View key="__cardgroup_header__" style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.titleLeft}>
          <Text
            style={[styles.title, { color: colors.foreground }]}
            maxFontSizeMultiplier={1.2}
          >
            {title}
          </Text>
          {count !== undefined && (
            <Text
              style={[styles.count, { color: colors.foregroundSubtle }]}
              maxFontSizeMultiplier={1.2}
            >
              {count}
            </Text>
          )}
        </View>

        {actionLabel && onActionPress && (
          <TouchableOpacity
            onPress={onActionPress}
            activeOpacity={0.7}
            hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
            style={styles.actionRow}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Text
              style={[styles.actionText, { color: colors.foregroundMuted }]}
              maxFontSizeMultiplier={1.2}
            >
              {actionLabel}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={colors.foregroundMuted}
            />
          </TouchableOpacity>
        )}
      </View>

      {subtitle ? (
        <Text
          style={[styles.subtitle, { color: colors.foregroundSubtle }]}
          maxFontSizeMultiplier={1.2}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  ) : null;

  const allChildren = headerElement
    ? [headerElement, ...contentChildren]
    : contentChildren;

  return (
    <Card isStatic style={style}>
      {allChildren.map((child, index) => {
        const isLast = index === allChildren.length - 1;
        return (
          <View
            key={index}
            style={
              !isLast
                ? [styles.divider, { borderBottomColor: colors.border }]
                : undefined
            }
          >
            {child}
          </View>
        );
      })}
    </Card>
  );
};

export const CardGroup = React.memo(CardGroupComponent);

const styles = StyleSheet.create({
  header: {
    paddingTop: spacing.cardPadding,
    paddingHorizontal: spacing.cardPadding,
    paddingBottom: spacing.md,
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  titleLeft: {
    flex: 1,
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
    fontSize: fontSizes.sm,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  actionText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
