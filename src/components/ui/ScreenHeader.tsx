import React from "react";
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { Feather } from "@expo/vector-icons";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  rightElement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  onBack,
  backAccessibilityLabel = "Back to Home",
  rightElement,
  style,
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View style={styles.topRow}>
        {onBack && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={backAccessibilityLabel}
          >
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
        )}

        <View style={styles.titleBlock}>
          <Text
            style={[styles.title, { color: colors.foreground }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {title}
          </Text>
          {typeof subtitle === "string" ? (
            <Text
              style={[styles.subtitle, { color: colors.foregroundSubtle }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.2}
            >
              {subtitle}
            </Text>
          ) : (
            subtitle
          )}
        </View>

        {rightElement ? <View style={styles.rightWrap}>{rightElement}</View> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs / 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: -10,
    marginRight: spacing.xs,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.xl,
  },
  subtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  rightWrap: {
    marginLeft: spacing.sm,
  },
});
