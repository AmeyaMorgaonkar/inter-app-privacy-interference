import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";
import { BrandMark } from "../ui";

export interface DashboardHeaderProps {
  isHeroMode?: boolean;
}

function getTimeBasedGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

const DashboardHeaderComponent: React.FC<DashboardHeaderProps> = ({
  isHeroMode = false,
}) => {
  const { colors } = useTheme();
  const greeting = getTimeBasedGreeting();

  const greetingColor = isHeroMode ? colors.heroMuted : colors.foregroundMuted;
  const markInkColor = isHeroMode ? colors.heroForeground : colors.foreground;
  const borderColor = isHeroMode ? colors.heroBorder : colors.border;
  const buttonFill = isHeroMode ? colors.heroBorder : colors.surface2;

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <View
          style={[
            styles.appMark,
            {
              backgroundColor: buttonFill,
              borderColor,
            },
          ]}
        >
          <BrandMark variant="route" size={20} inkColor={markInkColor} />
        </View>
        <Text
          style={[styles.greetingText, { color: greetingColor }]}
          maxFontSizeMultiplier={1.2}
        >
          {greeting}
        </Text>
      </View>
    </View>
  );
};

export const DashboardHeader = React.memo(DashboardHeaderComponent);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    flex: 1,
  },
  appMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    alignItems: "center",
  },
  greetingText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.eyebrow,
  },
});
