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
import { colors, fontSizes, fonts, radii, spacing } from "../../theme/tokens";

export interface ListFallbackProps {
  graph: CorrelationGraph;
  onSelectSdk: (sdk: SdkNode) => void;
}

interface SdkRowItemProps {
  item: SdkNode;
  appLabelMap: Map<string, string>;
  onSelect: (sdk: SdkNode) => void;
}

const SdkRowItem = React.memo<SdkRowItemProps>(({ item, appLabelMap, onSelect }) => {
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

      <View style={styles.cardFooter}>
        <Text style={styles.embeddingLabel}>Embedding packages:</Text>
        <View style={styles.appPillsContainer}>
          {item.appIds.map((id) => (
            <TouchableOpacity
              key={id}
              style={styles.appPill}
              onPress={() => onSelect(item)}
            >
              <Text style={styles.appPillText}>{appLabelMap.get(id) || id}</Text>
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
}) => {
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
          style={styles.searchInput}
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
        contentContainerStyle={styles.listContent}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No tracking SDKs match search.</Text>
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
    backgroundColor: colors.background,
  },
  searchSection: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  searchInput: {
    backgroundColor: colors.surface1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.foreground,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
  },
  cardGroup: {
    marginBottom: spacing.xs,
  },
  cardFooter: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface1,
    gap: spacing.xs,
  },
  embeddingLabel: {
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.foregroundSubtle,
    textTransform: "uppercase",
  },
  appPillsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  appPill: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.control,
  },
  appPillText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.foregroundMuted,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    color: colors.foregroundSubtle,
  },
});
