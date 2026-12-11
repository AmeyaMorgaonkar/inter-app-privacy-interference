import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { getRiskBadgeVariant } from "../../constants/risk";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";
import { AppNode, CorrelationGraph, SdkNode } from "../../types/graph";
import { AppIcon } from "../common/AppIcon";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";

export interface GraphFocusCardProps {
  selectedNodeId: string;
  graph: CorrelationGraph;
  onViewAppDetails: (app: AppNode) => void;
  onViewSdkDetails: (sdk: SdkNode) => void;
  onFocusApp?: (app: AppNode) => void;
  onClose: () => void;
}

const GraphFocusCardComponent: React.FC<GraphFocusCardProps> = ({
  selectedNodeId,
  graph,
  onViewAppDetails,
  onViewSdkDetails,
  onFocusApp,
  onClose,
}) => {
  const { colors } = useTheme();

  const appNode = graph.appNodes.find((a) => a.id === selectedNodeId);
  if (appNode) {
    const trackerCount = graph.edges.filter((e) => e.source === appNode.id).length;
    const badgeVariant = getRiskBadgeVariant(appNode.riskScore);

    return (
      <Card style={styles.card} contentStyle={styles.cardContent} isStatic>
        <View style={styles.topRow}>
          <AppIcon
            packageName={appNode.id}
            displayName={appNode.label}
            iconUri={appNode.iconUri}
            size={38}
          />
          <View style={styles.metaCol}>
            <View style={styles.titleRow}>
              <Text
                style={[styles.title, { color: colors.foreground }]}
                numberOfLines={1}
              >
                {appNode.label}
              </Text>
              {appNode.isSystemApp && (
                <Badge label="SYSTEM" variant="moderate" useMono />
              )}
            </View>
            <View style={styles.badgeRow}>
              <Badge
                label={`RISK ${appNode.riskScore}`}
                variant={badgeVariant}
                useMono
              />
              <Text style={[styles.subText, { color: colors.foregroundMuted }]}>
                {trackerCount === 0
                  ? "No tracker connections"
                  : `${trackerCount} tracker${trackerCount === 1 ? "" : "s"}`}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
            style={styles.closeBtn}
          >
            <Feather name="x" size={18} color={colors.foregroundMuted} />
          </TouchableOpacity>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.primaryAction,
              { backgroundColor: colors.primaryButton },
            ]}
            onPress={() => onViewAppDetails(appNode)}
            accessibilityRole="button"
            accessibilityLabel={`View details for ${appNode.label}`}
          >
            <Text style={[styles.primaryActionText, { color: colors.primaryButtonText }]}>
              View details
            </Text>
            <Feather name="chevron-right" size={14} color={colors.primaryButtonText} />
          </TouchableOpacity>
        </View>
      </Card>
    );
  }

  const sdkNode = graph.sdkNodes.find((s) => s.id === selectedNodeId);
  if (!sdkNode) return null;

  const connectedApps = graph.appNodes.filter((a) => sdkNode.appIds.includes(a.id));
  const isCrossApp = sdkNode.appIds.length > 1;

  return (
    <Card style={styles.card} contentStyle={styles.cardContent} isStatic>
      <View style={styles.topRow}>
        <View style={styles.metaCol}>
          <View style={styles.titleRow}>
            <Text
              style={[styles.title, { color: colors.foreground }]}
              numberOfLines={1}
            >
              {sdkNode.label}
            </Text>
            <Badge
              label={`${sdkNode.appIds.length} APP${sdkNode.appIds.length === 1 ? "" : "S"}`}
              variant={isCrossApp ? "high" : "safe"}
              useMono
            />
          </View>
          <Text
            style={[styles.subText, { color: colors.foregroundSubtle }]}
            numberOfLines={1}
          >
            {sdkNode.category} • {sdkNode.vendor}
          </Text>
        </View>

        <TouchableOpacity
          onPress={onClose}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Clear selection"
          style={styles.closeBtn}
        >
          <Feather name="x" size={18} color={colors.foregroundMuted} />
        </TouchableOpacity>
      </View>

      {connectedApps.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {connectedApps.slice(0, 12).map((app) => (
            <TouchableOpacity
              key={app.id}
              style={[
                styles.appChip,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => (onFocusApp ? onFocusApp(app) : onViewAppDetails(app))}
            >
              <Text
                style={[styles.appChipText, { color: colors.foreground }]}
                numberOfLines={1}
              >
                {app.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[
            styles.secondaryAction,
            {
              backgroundColor: colors.surface2,
              borderColor: colors.borderStrong,
            },
          ]}
          onPress={() => onViewSdkDetails(sdkNode)}
          accessibilityRole="button"
          accessibilityLabel={`View all apps for ${sdkNode.label}`}
        >
          <Text style={[styles.secondaryActionText, { color: colors.foreground }]}>
            Inspect tracker ({connectedApps.length})
          </Text>
          <Feather name="chevron-right" size={14} color={colors.foregroundMuted} />
        </TouchableOpacity>
      </View>
    </Card>
  );
};

export const GraphFocusCard = React.memo(GraphFocusCardComponent);

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
  },
  cardContent: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  metaCol: {
    flex: 1,
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.md,
    flexShrink: 1,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  subText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  chipScroll: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  appChip: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    maxWidth: 140,
  },
  appChipText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.caption,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  primaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radii.button,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  primaryActionText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
  secondaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderRadius: radii.button,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  secondaryActionText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
});
