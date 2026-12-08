import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Badge } from "../ui/Badge";
import { CardGroup } from "../ui/CardGroup";
import { AppIcon } from "../common/AppIcon";
import { getRiskBadgeVariant } from "../../constants/risk";
import { fontSizes, fonts, spacing, useTheme } from "../../theme/tokens";
import { AppNode } from "../../types/graph";
import { MergedAppRecord } from "../../types/merge";

export interface TopOffenderItem {
  app: AppNode;
  mergedApp?: MergedAppRecord;
  trackerCount: number;
}

interface TopOffendersCardProps {
  offenders: TopOffenderItem[];
  onSelectApp: (app: AppNode | MergedAppRecord) => void;
  onViewAll?: () => void;
  isLoading?: boolean;
}

const TopOffendersCardComponent: React.FC<TopOffendersCardProps> = ({
  offenders,
  onSelectApp,
  onViewAll,
  isLoading = false,
}) => {
  const { colors } = useTheme();

  return (
    <CardGroup
      title="Top Offenders"
      subtitle="Applications contributing highest exposure"
      actionLabel={onViewAll ? "View all" : undefined}
      onActionPress={onViewAll}
    >
      {isLoading ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            Auditing application exposure...
          </Text>
        </View>
      ) : offenders.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
            No applications audited yet.
          </Text>
        </View>
      ) : (
        offenders.map(({ app, mergedApp, trackerCount }) => {
          const badgeVariant = getRiskBadgeVariant(app.riskScore);

          return (
            <TouchableOpacity
              key={app.id}
              onPress={() => onSelectApp(mergedApp || app)}
              activeOpacity={0.7}
              style={styles.appRow}
              accessibilityRole="button"
              accessibilityLabel={`${app.label}, Risk ${app.riskScore}, ${trackerCount} trackers`}
            >
              <AppIcon
                packageName={app.id}
                displayName={app.label}
                iconUri={app.iconUri || mergedApp?.icon}
                size={36}
              />

              <View style={styles.appInfo}>
                <Text
                  style={[styles.appName, { color: colors.foreground }]}
                  numberOfLines={1}
                >
                  {app.label}
                </Text>
                <Text
                  style={[styles.appSub, { color: colors.foregroundSubtle }]}
                  numberOfLines={1}
                >
                  {app.id} • {trackerCount} {trackerCount === 1 ? "tracker" : "trackers"}
                </Text>
              </View>

              <Badge
                label={`RISK ${app.riskScore}`}
                variant={badgeVariant}
                useMono
              />
            </TouchableOpacity>
          );
        })
      )}
    </CardGroup>
  );
};

export const TopOffendersCard = React.memo(TopOffendersCardComponent);

const styles = StyleSheet.create({
  appRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.cardPadding,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  appInfo: {
    flex: 1,
    gap: 2,
  },
  appName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
  },
  appSub: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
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
