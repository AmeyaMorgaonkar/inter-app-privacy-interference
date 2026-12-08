import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { colors, fontSizes, fonts, radii, spacing } from "../../theme/tokens";

interface DashboardQuickActionsProps {
  onQuickScan: () => void;
  onOpenGraph: () => void;
  onOpenSimulate: () => void;
  sharedSdkCount: number;
}

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = ({
  onQuickScan,
  onOpenGraph,
  onOpenSimulate,
  sharedSdkCount,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={onQuickScan}
        activeOpacity={0.75}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel="Quick Scan: Re-audit device"
      >
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Feather name="refresh-cw" size={16} color={colors.accent} />
          </View>
          <Feather name="arrow-up-right" size={14} color={colors.foregroundSubtle} />
        </View>
        <Text style={styles.cardTitle} numberOfLines={1}>
          Quick Scan
        </Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          Re-audit device
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onOpenGraph}
        activeOpacity={0.75}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`Graph View: ${sharedSdkCount} shared SDKs`}
      >
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Feather name="share-2" size={16} color={colors.accent} />
          </View>
          <Feather name="arrow-up-right" size={14} color={colors.foregroundSubtle} />
        </View>
        <Text style={styles.cardTitle} numberOfLines={1}>
          Graph View
        </Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {sharedSdkCount} shared SDKs
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onOpenSimulate}
        activeOpacity={0.75}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel="Simulate App: Test impact"
      >
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Feather name="sliders" size={16} color={colors.accent} />
          </View>
          <Feather name="arrow-up-right" size={14} color={colors.foregroundSubtle} />
        </View>
        <Text style={styles.cardTitle} numberOfLines={1}>
          Simulate App
        </Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          Test impact
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  card: {
    flex: 1,
    backgroundColor: colors.surface1,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 104,
    justifyContent: "space-between",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: radii.control,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
    color: colors.foreground,
  },
  cardSubtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.caption,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
});

