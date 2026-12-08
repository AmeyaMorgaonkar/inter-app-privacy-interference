import React, { useMemo } from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  percentage: number;
  color: string;
}

export interface DonutChartProps {
  data: DonutSlice[];
  totalValue: number;
  totalLabel?: string;
  size?: number;
  strokeWidth?: number;
  emptyText?: string;
  style?: ViewStyle;
}

interface ArcItem {
  id: string;
  path: string;
  color: string;
  strokeLinecap: "round" | "butt";
  isFullCircle: boolean;
}

const GAP_PX_ROUND = 4;
const GAP_PX_BUTT = 3;

const DonutChartComponent: React.FC<DonutChartProps> = ({
  data,
  totalValue,
  totalLabel = "apps",
  size = 168,
  strokeWidth = 14,
  emptyText = "No data exposure vectors found.",
  style,
}) => {
  const { colors } = useTheme();
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;

  const arcs = useMemo<ArcItem[]>(() => {
    if (data.length === 0) return [];

    const sumValues = data.reduce((acc, d) => acc + d.value, 0);
    if (sumValues === 0) return [];

    if (data.length === 1) {
      return [
        {
          id: data[0].id,
          path: "",
          color: data[0].color,
          strokeLinecap: "round",
          isFullCircle: true,
        },
      ];
    }

    const radToDeg = 180 / Math.PI;
    const degToRad = Math.PI / 180;
    const roundGapDeg = ((strokeWidth + GAP_PX_ROUND) / radius) * radToDeg;
    const buttGapDeg = (GAP_PX_BUTT / radius) * radToDeg;

    let currentDeg = -90;
    const result: ArcItem[] = [];

    for (const slice of data) {
      const sliceFraction = slice.value / sumValues;
      const sweepDeg = sliceFraction * 360;

      if (sweepDeg <= 0) continue;

      const useButtCap = sweepDeg < roundGapDeg + 2;
      const gapDeg = useButtCap ? Math.min(buttGapDeg, sweepDeg * 0.4) : roundGapDeg;

      const startDeg = currentDeg + gapDeg / 2;
      const endDeg = currentDeg + sweepDeg - gapDeg / 2;

      if (endDeg > startDeg) {
        const startRad = startDeg * degToRad;
        const endRad = endDeg * degToRad;

        const x0 = center + radius * Math.cos(startRad);
        const y0 = center + radius * Math.sin(startRad);
        const x1 = center + radius * Math.cos(endRad);
        const y1 = center + radius * Math.sin(endRad);

        const largeArc = endDeg - startDeg > 180 ? 1 : 0;
        const path = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;

        result.push({
          id: slice.id,
          path,
          color: slice.color,
          strokeLinecap: useButtCap ? "butt" : "round",
          isFullCircle: false,
        });
      }

      currentDeg += sweepDeg;
    }

    return result;
  }, [data, center, radius, strokeWidth]);

  if (totalValue === 0 || data.length === 0) {
    return (
      <View style={[styles.emptyContainer, style]}>
        <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
          {emptyText}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.chartWrapper, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          {arcs.map((arc) =>
            arc.isFullCircle ? (
              <Circle
                key={arc.id}
                cx={center}
                cy={center}
                r={radius}
                stroke={arc.color}
                strokeWidth={strokeWidth}
                fill="none"
              />
            ) : (
              <Path
                key={arc.id}
                d={arc.path}
                stroke={arc.color}
                strokeWidth={strokeWidth}
                strokeLinecap={arc.strokeLinecap}
                fill="none"
              />
            )
          )}
        </Svg>

        <View style={styles.centerReadout}>
          <Text
            style={[styles.centerValue, { color: colors.foreground }]}
            maxFontSizeMultiplier={1.2}
          >
            {totalValue}
          </Text>
          <Text
            style={[styles.centerLabel, { color: colors.foregroundSubtle }]}
            maxFontSizeMultiplier={1.2}
          >
            {totalLabel}
          </Text>
        </View>
      </View>

      <View style={styles.legend}>
        {data.map((item) => (
          <View key={item.id} style={styles.legendRow}>
            <View style={styles.legendLeft}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text
                style={[styles.legendName, { color: colors.foreground }]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </View>
            <View style={styles.legendRight}>
              <Text style={[styles.legendCount, { color: colors.foregroundMuted }]}>
                {item.value} {item.value === 1 ? "app" : "apps"}
              </Text>
              <Text style={[styles.legendPct, { color: colors.foregroundSubtle }]}>
                {item.percentage}%
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

export const DonutChart = React.memo(DonutChartComponent);

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
    alignItems: "center",
  },
  chartWrapper: {
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  centerReadout: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
  centerValue: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xl,
    lineHeight: 32,
  },
  centerLabel: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    textTransform: "lowercase",
    marginTop: 1,
  },
  legend: {
    width: "100%",
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 28,
  },
  legendLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
    marginRight: spacing.sm,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
  },
  legendName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
    flex: 1,
  },
  legendRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendCount: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  legendPct: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    width: 36,
    textAlign: "right",
  },
  emptyContainer: {
    paddingVertical: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
});
