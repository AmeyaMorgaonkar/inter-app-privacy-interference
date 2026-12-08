import React from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { ActivityItem } from "../../db/repositories/activityRepository";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

interface ActivityHistoryModalProps {
  visible: boolean;
  onClose: () => void;
  activities: ActivityItem[];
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

export const ActivityHistoryModal: React.FC<ActivityHistoryModalProps> = ({
  visible,
  onClose,
  activities,
}) => {
  const { colors } = useTheme();

  const getDynamicActivityColor = (type: string): string => {
    if (type === "warning") return colors.danger;
    if (type === "simulation") return colors.warning;
    if (type === "scan") return colors.accent;
    return colors.foregroundMuted;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.modalOverlay, { backgroundColor: colors.overlayBackdrop }]}>
        <SafeAreaView
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.surface1,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View style={[styles.headerRow, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Back to Home"
            >
              <Feather name="arrow-left" size={22} color={colors.foreground} />
            </TouchableOpacity>

            <View style={styles.titleWrap}>
              <Text style={[styles.title, { color: colors.foreground }]}>Recent Activity</Text>
              <Text style={[styles.subtitle, { color: colors.foregroundSubtle }]}>
                Audit and event timeline ({activities.length})
              </Text>
            </View>
          </View>

          {activities.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
                No recent audit or simulation events.
              </Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollList}
              showsVerticalScrollIndicator={false}
            >
              {activities.map((item) => {
                const iconName = getActivityIcon(item.type, item.title);
                const iconColor = getDynamicActivityColor(item.type);

                return (
                  <View key={item.id} style={styles.activityRow}>
                    <View
                      style={[
                        styles.iconCircle,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.surface2,
                        },
                      ]}
                    >
                      <Feather name={iconName} size={15} color={iconColor} />
                    </View>

                    <View style={styles.contentWrap}>
                      <Text
                        style={[styles.eventTitle, { color: colors.foreground }]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text style={[styles.eventSub, { color: colors.foregroundSubtle }]}>
                        {item.description}
                      </Text>
                    </View>

                    <Text style={[styles.timeText, { color: colors.foregroundSubtle }]}>
                      {formatRelativeTime(item.timestamp)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    maxHeight: "90%",
    padding: spacing.lg,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    marginBottom: spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.xs,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    marginTop: 2,
  },
  scrollList: {
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  contentWrap: {
    flex: 1,
    justifyContent: "center",
  },
  eventTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  eventSub: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.caption,
    marginTop: 2,
  },
  timeText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
    marginTop: 4,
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

