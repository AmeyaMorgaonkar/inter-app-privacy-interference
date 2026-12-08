import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { colors, fontSizes, fonts, radii, spacing } from "../../theme/tokens";

interface InsightStripProps {
  insightText: string | null;
  categoryText?: string;
  onPress?: () => void;
  isLoading?: boolean;
}

export const InsightStrip: React.FC<InsightStripProps> = ({
  insightText,
  categoryText = "Rule-Based Insight",
  onPress,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Feather name="shield" size={16} color={colors.foregroundSubtle} />
        </View>
        <View style={styles.textColumn}>
          <Text style={styles.categoryTitle}>{categoryText}</Text>
          <Text style={styles.bodyText}>Evaluating inference rules...</Text>
        </View>
      </View>
    );
  }

  if (!insightText) {
    return (
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Feather name="check-circle" size={16} color={colors.accent} />
        </View>
        <View style={styles.textColumn}>
          <Text style={styles.categoryTitle}>Privacy Hygiene</Text>
          <Text style={styles.bodyText}>No severe cross-app tracking patterns detected.</Text>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Exposure Insight: ${insightText}. Tap to open insights.`}
    >
      <View style={styles.iconContainer}>
        <Feather name="alert-circle" size={16} color={colors.warning} />
      </View>

      <View style={styles.textColumn}>
        <Text style={styles.categoryTitle}>{categoryText}</Text>
        <Text style={styles.bodyText} numberOfLines={2}>
          {insightText}
        </Text>
      </View>

      <Feather name="chevron-right" size={18} color={colors.foregroundSubtle} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface1,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 52,
    gap: spacing.sm,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: radii.control,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  textColumn: {
    flex: 1,
    justifyContent: "center",
  },
  categoryTitle: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.micro,
    color: colors.foregroundSubtle,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  bodyText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
    color: colors.foreground,
    lineHeight: 18,
  },
});

