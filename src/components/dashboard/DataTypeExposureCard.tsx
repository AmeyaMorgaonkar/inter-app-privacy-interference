import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DonutChart, DonutSlice } from "../ui/DonutChart";
import { CardGroup } from "../ui/CardGroup";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";

export interface DataTypeExposureItem {
  id: string;
  category: string;
  appCount: number;
  percentage: number;
}

interface DataTypeExposureCardProps {
  categories: DataTypeExposureItem[];
  totalApps: number;
  isLoading?: boolean;
}

const DataTypeExposureCardComponent: React.FC<DataTypeExposureCardProps> = ({
  categories,
  totalApps,
  isLoading = false,
}) => {
  const { colors, chartPalette } = useTheme();

  const slices = useMemo<DonutSlice[]>(() => {
    if (!categories || categories.length === 0) return [];

    const top4 = categories.slice(0, 4);
    const result: DonutSlice[] = top4.map((cat, index) => ({
      id: cat.id,
      label: cat.category,
      value: cat.appCount,
      percentage: cat.percentage,
      color: chartPalette[index % chartPalette.length],
    }));

    if (categories.length > 4) {
      const rest = categories.slice(4);
      const otherCount = rest.reduce((sum, c) => sum + c.appCount, 0);
      const otherPercentage = Math.round((otherCount / Math.max(1, totalApps)) * 100);

      result.push({
        id: "others",
        label: "Others",
        value: otherCount,
        percentage: otherPercentage,
        color: colors.chartOther,
      });
    }

    return result;
  }, [categories, totalApps, chartPalette, colors.chartOther]);

  return (
    <CardGroup
      title="Exposure by Data Type"
      subtitle="Inferred capabilities across app fleet"
    >
      <View style={styles.body}>
        {isLoading ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
              Evaluating data access categories...
            </Text>
          </View>
        ) : slices.length === 0 || totalApps === 0 ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
              No data exposure vectors found.
            </Text>
          </View>
        ) : (
          <DonutChart
            data={slices}
            totalValue={totalApps}
            totalLabel="apps"
          />
        )}
      </View>
    </CardGroup>
  );
};

export const DataTypeExposureCard = React.memo(DataTypeExposureCardComponent);

const styles = StyleSheet.create({
  body: {
    padding: spacing.cardPadding,
  },
  emptyState: {
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
});
