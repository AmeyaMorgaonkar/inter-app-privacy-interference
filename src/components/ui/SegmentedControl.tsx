import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface SegmentedControlOption {
  label: string;
  value: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  selectedValue: string;
  onValueChange: (value: string) => void;
  style?: ViewStyle;
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  options,
  selectedValue,
  onValueChange,
  style,
}) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface2,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {options.map((option) => {
        const isSelected = option.value === selectedValue;
        return (
          <TouchableOpacity
            key={option.value}
            onPress={() => onValueChange(option.value)}
            activeOpacity={0.75}
            style={[
              styles.segment,
              isSelected && [
                styles.segmentSelected,
                {
                  backgroundColor: colors.surfaceHover,
                  borderColor: colors.borderStrong,
                },
              ],
            ]}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
              style={[
                styles.label,
                isSelected ? styles.labelSelected : styles.labelUnselected,
                {
                  color: isSelected ? colors.foreground : colors.foregroundMuted,
                },
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    borderRadius: radii.control,
    padding: spacing.xs / 2,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.xs + 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.control - 2,
  },
  segmentSelected: {
    borderWidth: 1,
  },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
  },
  labelSelected: {
    fontFamily: fonts.sansSemiBold,
  },
  labelUnselected: {},
});
