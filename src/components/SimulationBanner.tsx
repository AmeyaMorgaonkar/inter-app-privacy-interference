import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSimulationStore } from "../store/simulation";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";

export interface SimulationBannerProps {
  onReset?: () => void;
}

export const SimulationBanner: React.FC<SimulationBannerProps> = ({ onReset }) => {
  const { colors } = useTheme();
  const simulatedInstalled = useSimulationStore((s) => s.simulatedInstalled);
  const simulatedUninstalled = useSimulationStore(
    (s) => s.simulatedUninstalledPackageNames
  );
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);

  const hasActiveSimulation =
    simulatedInstalled.length > 0 || simulatedUninstalled.length > 0;

  if (!hasActiveSimulation) {
    return null;
  }

  const handleReset = () => {
    resetSimulation();
    if (onReset) {
      onReset();
    }
  };

  const installedCount = simulatedInstalled.length;
  const uninstalledCount = simulatedUninstalled.length;

  const parts: string[] = [];
  if (installedCount > 0) {
    parts.push(`+${installedCount} simulated install${installedCount > 1 ? "s" : ""}`);
  }
  if (uninstalledCount > 0) {
    parts.push(`-${uninstalledCount} simulated removal${uninstalledCount > 1 ? "s" : ""}`);
  }
  const detailText = parts.join(" | ");

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface2,
          borderColor: colors.warningBorder,
        },
      ]}
    >
      <View style={styles.content}>
        <View style={styles.indicatorContainer}>
          <View
            style={[styles.indicatorPulse, { backgroundColor: colors.warningDim }]}
          />
          <View style={[styles.indicatorDot, { backgroundColor: colors.warning }]} />
        </View>

        <View style={styles.textContainer}>
          <Text style={[styles.title, { color: colors.foreground }]}>
            Simulated changes active
          </Text>
          <Text style={[styles.subtitle, { color: colors.foregroundMuted }]}>
            {detailText}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.resetButton,
            {
              backgroundColor: colors.surfaceHover,
              borderColor: colors.borderStrong,
            },
          ]}
          onPress={handleReset}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Reset all simulations"
        >
          <Text style={[styles.resetText, { color: colors.foreground }]}>Reset</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  indicatorContainer: {
    width: 14,
    height: 14,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  indicatorPulse: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: radii.full,
  },
  indicatorDot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
  },
  textContainer: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
  },
  subtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    marginTop: 1,
  },
  resetButton: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  resetText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
});
