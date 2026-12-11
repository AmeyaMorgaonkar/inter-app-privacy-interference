import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fontSizes, fonts, layout, radii, useTheme } from "../../theme/tokens";

export interface SegmentedControlOption {
  label: string;
  value: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  selectedValue: string;
  onValueChange: (value: string) => void;
  style?: StyleProp<ViewStyle>;
}

interface SlotMeasure {
  x: number;
  width: number;
}

const SLIDE_DURATION_MS = 200;
const CHAR_WIDTH_FACTOR = 0.62;
const SLOT_HORIZONTAL_BREATHING_ROOM = 18;
const MAX_FONT_SCALE = 1.3;

const SegmentedControlComponent: React.FC<SegmentedControlProps> = ({
  options,
  selectedValue,
  onValueChange,
  style,
}) => {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();

  const [containerWidth, setContainerWidth] = useState(0);
  const [indicatorReady, setIndicatorReady] = useState(false);
  const containerWidthRef = useRef(0);
  const slotMeasuresRef = useRef<Record<number, SlotMeasure>>({});
  const hasInitializedIndicatorRef = useRef(false);

  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);

  const selectedIndex = useMemo(() => {
    const idx = options.findIndex((opt) => opt.value === selectedValue);
    return idx >= 0 ? idx : 0;
  }, [options, selectedValue]);
  const prevSelectedIndexRef = useRef(selectedIndex);

  const useScrollableChips = useMemo(() => {
    if (options.length <= 1 || containerWidth <= 0) return false;
    const innerWidth = Math.max(0, containerWidth - layout.segmentedPadding * 2);
    const slotWidth = innerWidth / options.length;
    const effectiveScale = Math.min(Math.max(1, fontScale), MAX_FONT_SCALE);

    for (const option of options) {
      const estimatedWidth =
        option.label.length * fontSizes.xs * effectiveScale * CHAR_WIDTH_FACTOR +
        SLOT_HORIZONTAL_BREATHING_ROOM;
      if (estimatedWidth > slotWidth) {
        return true;
      }
    }
    return false;
  }, [options, containerWidth, fontScale]);

  const syncIndicatorToIndex = useCallback(
    (index: number, animate: boolean) => {
      const width = containerWidthRef.current || containerWidth;
      if (width <= 0 || options.length === 0) return;

      const measured = slotMeasuresRef.current[index];
      const innerWidth = Math.max(0, width - layout.segmentedPadding * 2);
      const fallbackWidth = innerWidth / options.length;
      const targetX = measured
        ? measured.x
        : layout.segmentedPadding + index * fallbackWidth;
      const targetW = measured ? measured.width : fallbackWidth;

      if (targetW <= 0) return;

      if (!animate || !hasInitializedIndicatorRef.current) {
        indicatorX.value = targetX;
        indicatorW.value = targetW;
        hasInitializedIndicatorRef.current = true;
        setIndicatorReady(true);
        return;
      }

      indicatorX.value = withTiming(targetX, { duration: SLIDE_DURATION_MS });
      indicatorW.value = withTiming(targetW, { duration: SLIDE_DURATION_MS });
    },
    [containerWidth, options.length, indicatorX, indicatorW]
  );

  useEffect(() => {
    if (useScrollableChips) {
      hasInitializedIndicatorRef.current = false;
      setIndicatorReady(false);
      return;
    }
    const selectionChanged = prevSelectedIndexRef.current !== selectedIndex;
    prevSelectedIndexRef.current = selectedIndex;
    syncIndicatorToIndex(
      selectedIndex,
      hasInitializedIndicatorRef.current && selectionChanged
    );
  }, [selectedIndex, useScrollableChips, syncIndicatorToIndex]);

  const handleWrapperLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const nextWidth = Math.round(e.nativeEvent.layout.width);
      if (nextWidth > 0) {
        containerWidthRef.current = nextWidth;
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 1 ? nextWidth : prev));
        syncIndicatorToIndex(selectedIndex, false);
      }
    },
    [selectedIndex, syncIndicatorToIndex]
  );

  const handleSlotLayout = useCallback(
    (index: number, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      slotMeasuresRef.current[index] = { x, width };
      if (index === selectedIndex) {
        syncIndicatorToIndex(index, false);
      }
    },
    [selectedIndex, syncIndicatorToIndex]
  );

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorW.value,
  }));

  if (useScrollableChips) {
    return (
      <View style={style} onLayout={handleWrapperLayout}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
        >
          {options.map((option) => {
            const isSelected = option.value === selectedValue;
            return (
              <Pressable
                key={option.value}
                onPress={() => onValueChange(option.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={option.label}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected
                      ? colors.segmentActiveBg
                      : colors.surface2,
                    borderColor: isSelected ? colors.segmentActiveBg : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[
                    styles.label,
                    isSelected ? styles.labelSelected : styles.labelUnselected,
                    {
                      color: isSelected
                        ? colors.segmentActiveText
                        : colors.foregroundMuted,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      onLayout={handleWrapperLayout}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface2,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {indicatorReady && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeIndicator,
            { backgroundColor: colors.segmentActiveBg },
            indicatorStyle,
          ]}
        />
      )}

      {options.map((option, index) => {
        const isSelected = option.value === selectedValue;
        return (
          <Pressable
            key={option.value}
            onPress={() => onValueChange(option.value)}
            onLayout={(e) => handleSlotLayout(index, e)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={option.label}
            style={[
              styles.segment,
              !indicatorReady &&
                isSelected && { backgroundColor: colors.segmentActiveBg },
            ]}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[
                styles.label,
                isSelected ? styles.labelSelected : styles.labelUnselected,
                {
                  color: isSelected
                    ? colors.segmentActiveText
                    : colors.foregroundMuted,
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export const SegmentedControl = React.memo(SegmentedControlComponent);

const styles = StyleSheet.create({
  container: {
    height: layout.segmentedHeight,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.full,
    padding: layout.segmentedPadding,
    borderWidth: StyleSheet.hairlineWidth,
    position: "relative",
    overflow: "hidden",
  },
  activeIndicator: {
    position: "absolute",
    top: layout.segmentedPadding,
    bottom: layout.segmentedPadding,
    left: 0,
    borderRadius: radii.full,
  },
  segment: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: layout.chipGap,
    borderRadius: radii.full,
  },
  chipsContent: {
    gap: layout.chipGap,
    alignItems: "center",
  },
  chip: {
    height: layout.chipHeight,
    paddingHorizontal: layout.chipPaddingHorizontal,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: fontSizes.xs,
    ...(Platform.OS === "android" ? { includeFontPadding: false } : null),
  },
  labelSelected: {
    fontFamily: fonts.sansSemiBold,
  },
  labelUnselected: {
    fontFamily: fonts.sansMedium,
  },
});
