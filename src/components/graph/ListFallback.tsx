import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getRiskBadgeVariant } from "../../constants/risk";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";
import { AppNode, CorrelationGraph, SdkNode } from "../../types/graph";
import { AppIcon } from "../common/AppIcon";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { CardGroup } from "../ui/CardGroup";
import { ListRow } from "../ui/ListRow";
import { SegmentedControl } from "../ui/SegmentedControl";

export type ListTabMode = "apps" | "trackers";

export interface ListFallbackProps {
  graph: CorrelationGraph;
  searchQuery: string;
  onSelectApp: (app: AppNode) => void;
  onSelectSdk: (sdk: SdkNode) => void;
  bottomPadding?: number;
  initialTab?: ListTabMode;
}

const APP_ROW_HEIGHT = 76;
const APP_ROW_SEPARATOR = spacing.sm;

interface AppRowProps {
  item: AppNode;
  trackerCount: number;
  onSelect: (app: AppNode) => void;
}

const AppListRow = React.memo<AppRowProps>(({ item, trackerCount, onSelect }) => {
  const { colors } = useTheme();
  const handlePress = useCallback(() => onSelect(item), [onSelect, item]);
  const badgeVariant = getRiskBadgeVariant(item.riskScore);

  return (
    <Card style={styles.appCard} contentStyle={styles.appCardContent} isStatic>
      <TouchableOpacity
        style={styles.appRowTouchable}
        onPress={handlePress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.label}, risk ${item.riskScore}, ${trackerCount} trackers`}
      >
        <AppIcon
          packageName={item.id}
          displayName={item.label}
          iconUri={item.iconUri}
          size={36}
        />

        <View style={styles.appMeta}>
          <View style={styles.appTitleRow}>
            <Text
              style={[styles.appName, { color: colors.foreground }]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
            {item.isSystemApp && (
              <Badge label="SYSTEM" variant="neutral" useMono />
            )}
          </View>
          <Text
            style={[styles.appSub, { color: colors.foregroundSubtle }]}
            numberOfLines={1}
          >
            {trackerCount === 0
              ? `No tracker data • ${item.id}`
              : `${trackerCount} tracker${trackerCount === 1 ? "" : "s"} • ${item.id}`}
          </Text>
        </View>

        <Badge label={`RISK ${item.riskScore}`} variant={badgeVariant} useMono />
      </TouchableOpacity>
    </Card>
  );
});

interface SdkRowItemProps {
  item: SdkNode;
  appLabelMap: Map<string, string>;
  onSelect: (sdk: SdkNode) => void;
}

const SdkRowItem = React.memo<SdkRowItemProps>(({ item, appLabelMap, onSelect }) => {
  const { colors } = useTheme();
  const isShared = item.appIds.length > 1;
  const handlePress = useCallback(() => onSelect(item), [onSelect, item]);

  return (
    <CardGroup style={styles.cardGroup}>
      <ListRow
        title={item.label}
        subtitle={`${item.category} • ${item.vendor}`}
        useMonoSubtitle={false}
        rightElement={
          <Badge
            label={`${item.appIds.length} APP${item.appIds.length > 1 ? "S" : ""}`}
            variant={isShared ? "high" : "neutral"}
            useMono
          />
        }
        onPress={handlePress}
      />

      <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.embeddingLabel, { color: colors.foregroundSubtle }]}>
          Embedding packages:
        </Text>
        <View style={styles.appPillsContainer}>
          {item.appIds.slice(0, 12).map((id) => (
            <TouchableOpacity
              key={id}
              style={[
                styles.appPill,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                },
              ]}
              onPress={handlePress}
            >
              <Text style={[styles.appPillText, { color: colors.foregroundMuted }]}>
                {appLabelMap.get(id) || id}
              </Text>
            </TouchableOpacity>
          ))}
          {item.appIds.length > 12 && (
            <View
              style={[
                styles.appPill,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.appPillText, { color: colors.foregroundSubtle }]}>
                +{item.appIds.length - 12} more
              </Text>
            </View>
          )}
        </View>
      </View>
    </CardGroup>
  );
});

export const ListFallback: React.FC<ListFallbackProps> = ({
  graph,
  searchQuery,
  onSelectApp,
  onSelectSdk,
  bottomPadding = spacing.xxxl,
  initialTab = "apps",
}) => {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<ListTabMode>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const { appLabelMap, appTrackerCountMap } = useMemo(() => {
    const labels = new Map<string, string>();
    for (const app of graph.appNodes) {
      labels.set(app.id, app.label);
    }
    const counts = new Map<string, number>();
    for (const edge of graph.edges) {
      counts.set(edge.source, (counts.get(edge.source) ?? 0) + 1);
    }
    return { appLabelMap: labels, appTrackerCountMap: counts };
  }, [graph.appNodes, graph.edges]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return graph.appNodes;
    return graph.appNodes.filter(
      (app) =>
        app.label.toLowerCase().includes(q) || app.id.toLowerCase().includes(q)
    );
  }, [graph.appNodes, searchQuery]);

  const filteredSdks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return graph.sdkNodes;
    return graph.sdkNodes.filter((sdk) => {
      const matchSdk =
        sdk.label.toLowerCase().includes(q) ||
        sdk.vendor.toLowerCase().includes(q) ||
        sdk.category.toLowerCase().includes(q);
      if (matchSdk) return true;
      return sdk.appIds.some((id) => {
        const label = appLabelMap.get(id) || id;
        return label.toLowerCase().includes(q);
      });
    });
  }, [graph.sdkNodes, searchQuery, appLabelMap]);

  const appKeyExtractor = useCallback((item: AppNode) => item.id, []);
  const sdkKeyExtractor = useCallback((item: SdkNode) => item.id, []);

  const getAppItemLayout = useCallback(
    (_data: ArrayLike<AppNode> | null | undefined, index: number) => ({
      length: APP_ROW_HEIGHT,
      offset: (APP_ROW_HEIGHT + APP_ROW_SEPARATOR) * index,
      index,
    }),
    []
  );

  const renderAppItem = useCallback(
    ({ item }: { item: AppNode }) => (
      <AppListRow
        item={item}
        trackerCount={appTrackerCountMap.get(item.id) ?? 0}
        onSelect={onSelectApp}
      />
    ),
    [appTrackerCountMap, onSelectApp]
  );

  const renderSdkItem = useCallback(
    ({ item }: { item: SdkNode }) => (
      <SdkRowItem item={item} appLabelMap={appLabelMap} onSelect={onSelectSdk} />
    ),
    [appLabelMap, onSelectSdk]
  );

  return (
    <View style={styles.container}>
      <View style={styles.controlsSection}>
        <SegmentedControl
          options={[
            { label: `All Apps (${graph.appNodes.length})`, value: "apps" },
            { label: `Trackers (${graph.sdkNodes.length})`, value: "trackers" },
          ]}
          selectedValue={activeTab}
          onValueChange={(val) => setActiveTab(val as ListTabMode)}
        />
      </View>

      {activeTab === "apps" ? (
        <FlatList
          data={filteredApps}
          keyExtractor={appKeyExtractor}
          getItemLayout={getAppItemLayout}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
                No installed apps match search.
              </Text>
            </View>
          }
          renderItem={renderAppItem}
        />
      ) : (
        <FlatList
          data={filteredSdks}
          keyExtractor={sdkKeyExtractor}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
                No tracking SDKs match search.
              </Text>
            </View>
          }
          renderItem={renderSdkItem}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controlsSection: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    gap: APP_ROW_SEPARATOR,
  },
  appCard: {
    height: APP_ROW_HEIGHT,
    borderRadius: radii.card,
  },
  appCardContent: {
    height: APP_ROW_HEIGHT,
    justifyContent: "center",
  },
  appRowTouchable: {
    height: APP_ROW_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.cardPadding,
    gap: spacing.md,
  },
  appMeta: {
    flex: 1,
    gap: 2,
  },
  appTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  appName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.md,
    flexShrink: 1,
  },
  appSub: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
  },
  cardGroup: {
    marginBottom: spacing.xs,
  },
  cardFooter: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
  },
  embeddingLabel: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.micro,
    textTransform: "uppercase",
  },
  appPillsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  appPill: {
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.control,
  },
  appPillText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
});
