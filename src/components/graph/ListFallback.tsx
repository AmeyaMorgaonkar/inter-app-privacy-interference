import React, { useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CorrelationGraph, SdkNode } from "../../types/graph";
import { Badge } from "../ui/Badge";
import { CardGroup } from "../ui/CardGroup";
import { ListRow } from "../ui/ListRow";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface ListFallbackProps {
  graph: CorrelationGraph;
  onSelectSdk: (sdk: SdkNode) => void;
  bottomPadding?: number;
}

interface SdkRowItemProps {
  item: SdkNode;
  appLabelMap: Map<string, string>;
  onSelect: (sdk: SdkNode) => void;
}

const SdkRowItem = React.memo<SdkRowItemProps>(({ item, appLabelMap, onSelect }) => {
  const { colors } = useTheme();
  const isShared = item.appIds.length > 1;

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
        onPress={() => onSelect(item)}
      />

      <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
        <Text style={[styles.embeddingLabel, { color: colors.foregroundSubtle }]}>
          Embedding packages:
        </Text>
        <View style={styles.appPillsContainer}>
          {item.appIds.map((id) => (
            <TouchableOpacity
              key={id}
              style={[
                styles.appPill,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => onSelect(item)}
            >
              <Text style={[styles.appPillText, { color: colors.foregroundMuted }]}>
                {appLabelMap.get(id) || id}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </CardGroup>
  );
});

export const ListFallback: React.FC<ListFallbackProps> = ({
  graph,
  onSelectSdk,
  bottomPadding = spacing.xxxl,
}) => {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");

  const appLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const app of graph.appNodes) {
      map.set(app.id, app.label);
    }
    return map;
  }, [graph.appNodes]);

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

  return (
    <View style={styles.container}>
      <View style={styles.searchSection}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surface1,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          placeholder="Filter trackers, categories, or apps..."
          placeholderTextColor={colors.foregroundSubtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
        />
      </View>

      <FlatList
        data={filteredSdks}
        keyExtractor={(item) => item.id}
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
        renderItem={({ item }) => (
          <SdkRowItem
            item={item}
            appLabelMap={appLabelMap}
            onSelect={onSelectSdk}
          />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  listContent: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.sm,
    gap: spacing.sm,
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
