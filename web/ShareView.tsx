import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppDetailModal } from "../src/components/AppDetailModal";
import {
  GraphCanvas,
  GraphCanvasHandle,
  GraphFocusCard,
  SdkDetailPanel,
} from "../src/components/graph";
import { SearchInput, SegmentedControl } from "../src/components/ui";
import { filterCorrelationGraph } from "../src/engine/graph";
import { computeGraphLayout } from "../src/engine/layout";
import {
  deserializeGraphFromUrlParam,
  extractGraphParamFromLocation,
} from "../src/engine/share";
import { useSettingsStore } from "../src/store/useSettingsStore";
import { fontSizes, fonts, radii, spacing, useTheme } from "../src/theme/tokens";
import { AppNode, CorrelationGraph, GraphFilterMode, SdkNode } from "../src/types/graph";

interface WebSearchItem {
  id: string;
  label: string;
  kind: "app" | "sdk";
  subtitle: string;
  inGraph: boolean;
}

export const ShareView: React.FC = () => {
  const { colors, isDark } = useTheme();
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);

  const canvasRef = useRef<GraphCanvasHandle | null>(null);
  const [rawGraph, setRawGraph] = useState<CorrelationGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<GraphFilterMode>("all_with_trackers");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeAppModal, setActiveAppModal] = useState<AppNode | null>(null);
  const [activeSdkModal, setActiveSdkModal] = useState<SdkNode | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      setLoading(false);
      return;
    }

    const loadFromLocation = () => {
      try {
        const graphData = extractGraphParamFromLocation(
          window.location.search,
          window.location.hash
        );

        if (!graphData) {
          setError("No graph payload found in URL (?graph=... or #graph=...).");
          setLoading(false);
          return;
        }

        const decoded = deserializeGraphFromUrlParam(graphData);
        if (!decoded) {
          setError("Failed to decode graph payload. Link may be truncated or invalid.");
        } else {
          setRawGraph(decoded);
          setError(null);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error parsing share URL";
        setError(msg);
      } finally {
        setLoading(false);
      }
    };

    loadFromLocation();
    window.addEventListener("hashchange", loadFromLocation);
    return () => window.removeEventListener("hashchange", loadFromLocation);
  }, []);

  const filteredData = useMemo(() => {
    if (!rawGraph) return null;
    return filterCorrelationGraph(rawGraph, filterMode);
  }, [rawGraph, filterMode]);

  const layout = useMemo(() => {
    if (!filteredData) return null;
    return computeGraphLayout(filteredData.graph, 960, 720);
  }, [filteredData]);

  const searchResults = useMemo<WebSearchItem[]>(() => {
    if (!rawGraph || !filteredData) return [];
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];

    const visibleIds = new Set<string>([
      ...filteredData.graph.appNodes.map((a) => a.id),
      ...filteredData.graph.sdkNodes.map((s) => s.id),
    ]);

    const items: WebSearchItem[] = [];
    for (const sdk of rawGraph.sdkNodes) {
      if (
        sdk.label.toLowerCase().includes(q) ||
        sdk.vendor.toLowerCase().includes(q) ||
        sdk.category.toLowerCase().includes(q)
      ) {
        items.push({
          id: sdk.id,
          label: sdk.label,
          kind: "sdk",
          subtitle: `${sdk.category} • ${sdk.appIds.length} apps`,
          inGraph: visibleIds.has(sdk.id),
        });
      }
      if (items.length >= 8) break;
    }

    for (const app of rawGraph.appNodes) {
      if (items.length >= 10) break;
      if (app.label.toLowerCase().includes(q) || app.id.toLowerCase().includes(q)) {
        items.push({
          id: app.id,
          label: app.label,
          kind: "app",
          subtitle: `Risk ${app.riskScore}`,
          inGraph: visibleIds.has(app.id),
        });
      }
    }

    return items;
  }, [rawGraph, filteredData, searchQuery]);

  const handleSelectAppNode = useCallback((app: AppNode) => {
    setSelectedNodeId(app.id);
  }, []);

  const handleSelectSdkNode = useCallback((sdk: SdkNode) => {
    setSelectedNodeId(sdk.id);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const handleSelectSearchItem = useCallback((item: WebSearchItem) => {
    setIsSearchOpen(false);
    setSearchQuery("");
    if (item.inGraph) {
      setSelectedNodeId(item.id);
      canvasRef.current?.focusOnNode(item.id);
    }
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.messageText, { color: colors.foregroundMuted }]}>
            Loading shared privacy graph...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !rawGraph || !filteredData || !layout) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centerContainer}>
          <Text style={[styles.errorTitle, { color: colors.warning }]}>
            Share Link Notice
          </Text>
          <Text style={[styles.messageText, { color: colors.foregroundMuted }]}>
            {error || "No correlation graph data found."}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const dateStr = new Date(rawGraph.timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <View style={styles.titleBlock}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Shared Privacy Exposure Graph
            </Text>
            <Text style={[styles.subtitle, { color: colors.foregroundSubtle }]}>
              Generated snapshot •{" "}
              <Text style={[styles.monoValue, { color: colors.accent }]}>{dateStr}</Text>
            </Text>
          </View>

          <View style={styles.headerActions}>
            <View
              style={[
                styles.pill,
                { backgroundColor: colors.surface2, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.foregroundMuted }]}>
                {filteredData.shownAppCount} Apps
              </Text>
            </View>
            <View
              style={[
                styles.pill,
                { backgroundColor: colors.surface2, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.pillText, { color: colors.foregroundMuted }]}>
                {filteredData.shownSdkCount} Trackers
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.themeButton,
                { backgroundColor: colors.surface2, borderColor: colors.borderStrong },
              ]}
              onPress={() => setThemeMode(isDark ? "light" : "dark")}
              accessibilityRole="button"
              accessibilityLabel="Toggle color theme"
            >
              <Feather
                name={isDark ? "sun" : "moon"}
                size={15}
                color={colors.foreground}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.toolbarRow}>
          <SegmentedControl
            options={[
              { label: "All with trackers", value: "all_with_trackers" },
              { label: "User apps", value: "user_apps" },
            ]}
            selectedValue={filterMode}
            onValueChange={(val) => {
              setSelectedNodeId(null);
              setFilterMode(val as GraphFilterMode);
            }}
            style={styles.filterControl}
          />
          <View style={styles.searchWrap}>
            <SearchInput
              value={searchQuery}
              onChangeText={(t) => {
                setSearchQuery(t);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              placeholder="Find app or tracker..."
            />
          </View>
        </View>

        {isSearchOpen && searchResults.length > 0 && (
          <View
            style={[
              styles.searchDropdown,
              { backgroundColor: colors.surface1, borderColor: colors.borderStrong },
            ]}
          >
            {searchResults.map((item) => (
              <TouchableOpacity
                key={`${item.kind}-${item.id}`}
                style={[styles.searchRow, { borderBottomColor: colors.border }]}
                onPress={() => handleSelectSearchItem(item)}
              >
                <Text style={[styles.searchTitle, { color: colors.foreground }]}>
                  {item.label}
                </Text>
                <Text style={[styles.searchMeta, { color: colors.foregroundSubtle }]}>
                  {item.subtitle}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={styles.graphContainer}>
        <GraphCanvas
          ref={canvasRef}
          graph={filteredData.graph}
          layout={layout}
          pinnedIds={filteredData.pinnedIds}
          selectedNodeId={selectedNodeId}
          viewportPaddingTop={spacing.md}
          viewportPaddingBottom={selectedNodeId ? 150 : 60}
          onSelectApp={handleSelectAppNode}
          onSelectSdk={handleSelectSdkNode}
          onClearSelection={handleClearSelection}
        />

        {selectedNodeId && (
          <View style={styles.focusOverlay}>
            <GraphFocusCard
              selectedNodeId={selectedNodeId}
              graph={filteredData.graph}
              onViewAppDetails={(app) => setActiveAppModal(app)}
              onViewSdkDetails={(sdk) => setActiveSdkModal(sdk)}
              onFocusApp={(app) => {
                setSelectedNodeId(app.id);
                canvasRef.current?.focusOnNode(app.id);
              }}
              onClose={handleClearSelection}
            />
          </View>
        )}

        {!selectedNodeId && (
          <View
            style={[
              styles.legendContainer,
              { backgroundColor: colors.surfaceBackdrop, borderColor: colors.border },
            ]}
          >
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.accent }]} />
              <Text style={[styles.legendText, { color: colors.foregroundMuted }]}>
                Low Risk
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.warning }]} />
              <Text style={[styles.legendText, { color: colors.foregroundMuted }]}>
                Moderate
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.danger }]} />
              <Text style={[styles.legendText, { color: colors.foregroundMuted }]}>
                High Risk
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { borderColor: colors.borderStrong, backgroundColor: colors.surface2 },
                ]}
              />
              <Text style={[styles.legendText, { color: colors.foregroundMuted }]}>
                SDK Hub
              </Text>
            </View>
          </View>
        )}
      </View>

      {activeAppModal && (
        <AppDetailModal
          visible={Boolean(activeAppModal)}
          app={activeAppModal}
          graph={rawGraph}
          onClose={() => setActiveAppModal(null)}
        />
      )}

      {activeSdkModal && (
        <SdkDetailPanel
          visible={Boolean(activeSdkModal)}
          sdk={activeSdkModal}
          graph={rawGraph}
          onClose={() => setActiveSdkModal(null)}
          onSelectApp={(app) => {
            setActiveSdkModal(null);
            setActiveAppModal(app);
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    zIndex: 10,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  titleBlock: {
    flex: 1,
    minWidth: 200,
  },
  title: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    marginTop: 2,
  },
  monoValue: {
    fontFamily: fonts.mono,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  pill: {
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
  },
  pillText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
  },
  themeButton: {
    width: 34,
    height: 34,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  toolbarRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "center",
  },
  filterControl: {
    flex: 1,
    minWidth: 220,
    maxWidth: 340,
  },
  searchWrap: {
    flex: 1,
    minWidth: 200,
  },
  searchDropdown: {
    borderWidth: 1,
    borderRadius: radii.control,
    overflow: "hidden",
  },
  searchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  searchMeta: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.caption,
  },
  graphContainer: {
    flex: 1,
    position: "relative",
  },
  focusOverlay: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
  },
  legendContainer: {
    position: "absolute",
    left: spacing.lg,
    bottom: spacing.md,
    flexDirection: "row",
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
    borderWidth: 2,
  },
  legendText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.micro,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
    gap: spacing.sm,
  },
  errorTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
  },
  messageText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    textAlign: "center",
  },
});
