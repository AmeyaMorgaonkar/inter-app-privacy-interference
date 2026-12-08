import React, { useRef } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { fontSizes, fonts, useTheme } from "../../theme/tokens";
import { Card } from "./Card";

export interface StatCardProps {
  id: string;
  label: string;
  value: number | string;
  icon?: keyof typeof Feather.glyphMap;
  variant?: "default" | "compact";
  onPress?: () => void;
  style?: ViewStyle;
}

const StatCardComponent: React.FC<StatCardProps> = ({
  label,
  value,
  icon = "info",
  onPress,
  style,
}) => {
  const { colors } = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const isInteractive = Boolean(onPress);

  const handlePressIn = () => {
    if (!isInteractive) return;
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 20,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    if (!isInteractive) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 0,
    }).start();
  };

  const cardBody = (
    <Card isStatic={!isInteractive} style={style} contentStyle={styles.cardContent}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: colors.surface2,
              borderColor: colors.border,
            },
          ]}
        >
          <Feather name={icon} size={16} color={colors.foregroundMuted} />
        </View>
      </View>

      <View style={styles.textContainer}>
        <Text
          style={[styles.valueText, { color: colors.foreground }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          {value}
        </Text>
        <Text
          style={[styles.labelText, { color: colors.foregroundSubtle }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          {label}
        </Text>
      </View>
    </Card>
  );

  if (isInteractive) {
    return (
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        style={styles.pressableWrapper}
      >
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          {cardBody}
        </Animated.View>
      </Pressable>
    );
  }

  return <View style={styles.pressableWrapper}>{cardBody}</View>;
};

export const StatCard = React.memo(StatCardComponent);

const styles = StyleSheet.create({
  pressableWrapper: {
    width: "100%",
  },
  cardContent: {
    minHeight: 80,
    padding: 14,
    justifyContent: "space-between",
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    alignItems: "center",
  },
  textContainer: {
    gap: 2,
    alignItems: "flex-start",
  },
  valueText: {
    fontFamily: fonts.monoSemiBold,
    fontSize: fontSizes.statNumber,
    lineHeight: 30,
  },
  labelText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
});
