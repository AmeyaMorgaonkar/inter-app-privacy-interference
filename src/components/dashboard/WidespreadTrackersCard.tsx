import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CardGroup } from "../ui/CardGroup";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";

export interface WidespreadTrackerItem {
  id: string;
  name: string;
  appCount: number;
  category?: string;
}

interface WidespreadTrackersCardProps {
  trackers: WidespreadTrackerItem[];
  onViewAll?: () => void;
  isLoading?: boolean;
}

const WidespreadTrackersCardComponent: React.FC<WidespreadTrackersCardProps> = ({
  trackers,
  onViewAll,
  isLoading = false,
}) => {
  const { colors } = useTheme();
  const topTrackers = trackers.slice(0, 3);
  const maxCount = Math.max(1, ...topTrackers.map((t) => t.appCount));

  return (
    <CardGroup
      title="Most Widespread Trackers"
      subtitle="Ranked by cross-app presence"
      actionLabel={onViewAll ? "View all" : undefined}
      onActionPress={onViewAll}
    >
      {isLoading ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            Analyzing tracker distributions...
          </Text>
        </View>
      ) : topTrackers.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            No cross-app trackers identified.
          </Text>
        </View>
      ) : (
        topTrackers.map((item) => {
          const ratio = Math.min(1, item.appCount / maxCount);
          const percentage = Math.round(ratio * 100);

          return (
            <View key={item.id} style={styles.trackerRow}>
              <View style={styles.trackerMeta}>
                <Text
                  style={[styles.trackerName, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text
                  style={[styles.trackerCount, { color: colors.foregroundMuted }]}
                >
                  {item.appCount} {item.appCount === 1 ? "app" : "apps"}
                </Text>
              </View>

              <View
                style={[styles.barBackground, { backgroundColor: colors.surface2 }]}
              >
                <View
                  style={[
                    styles.barFill,
                    { width: `${percentage}%`, backgroundColor: colors.accent },
                  ]}
                />
              </View>
            </View>
          );
        })
      )}
    </CardGroup>
  );
};

export const WidespreadTrackersCard = React.memo(WidespreadTrackersCardComponent);

const styles = StyleSheet.create({
  trackerRow: {
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: spacing.md,
    gap: spacing.xs + 2,
  },
  trackerMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  trackerName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
    flex: 1,
    marginRight: spacing.sm,
  },
  trackerCount: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  barBackground: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    width: "100%",
  },
  barFill: {
    height: "100%",
    borderRadius: 2,
  },
  emptyState: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.cardPadding,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
});
