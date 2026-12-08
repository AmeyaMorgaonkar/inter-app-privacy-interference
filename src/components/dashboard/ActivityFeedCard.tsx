import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActivityItem } from "../../db/repositories/activityRepository";
import { CardGroup } from "../ui/CardGroup";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";

interface ActivityFeedCardProps {
  activities: ActivityItem[];
  onViewAll?: () => void;
  isLoading?: boolean;
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes === 1) return "1m ago";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours === 1) return "1h ago";
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getActivityIcon(type: string, title: string): keyof typeof Feather.glyphMap {
  const lower = title.toLowerCase();
  if (lower.includes("uninstalled") || lower.includes("removed")) return "trash-2";
  if (lower.includes("installed") || lower.includes("added")) return "download";
  if (lower.includes("score")) return "activity";
  if (type === "scan") return "check-circle";
  if (type === "simulation") return "sliders";
  if (type === "warning") return "alert-triangle";
  return "info";
}

const ActivityFeedCardComponent: React.FC<ActivityFeedCardProps> = ({
  activities,
  onViewAll,
  isLoading = false,
}) => {
  const { colors } = useTheme();
  const items = activities.slice(0, 3);

  const getActivityColor = (type: string): string => {
    if (type === "warning") return colors.danger;
    if (type === "simulation") return colors.warning;
    if (type === "scan") return colors.accent;
    return colors.foregroundMuted;
  };

  return (
    <CardGroup
      title="Recent Activity"
      subtitle="Audit and event timeline"
      actionLabel={onViewAll ? "View all" : undefined}
      onActionPress={onViewAll}
    >
      {isLoading ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            Loading event timeline...
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            No recent audit or simulation events.
          </Text>
        </View>
      ) : (
        items.map((item) => {
          const iconName = getActivityIcon(item.type, item.title);
          const iconColor = getActivityColor(item.type);

          return (
            <View key={item.id} style={styles.activityRow}>
              <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
                <Feather name={iconName} size={15} color={iconColor} />
              </View>

              <View style={styles.contentWrap}>
                <Text
                  style={[styles.eventTitle, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Text
                  style={[styles.eventSub, { color: colors.foregroundSubtle }]}
                  numberOfLines={1}
                >
                  {item.description}
                </Text>
              </View>

              <Text style={[styles.timeText, { color: colors.foregroundSubtle }]}>
                {formatRelativeTime(item.timestamp)}
              </Text>
            </View>
          );
        })
      )}
    </CardGroup>
  );
};

export const ActivityFeedCard = React.memo(ActivityFeedCardComponent);

const styles = StyleSheet.create({
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  contentWrap: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
  },
  eventSub: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  timeText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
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
