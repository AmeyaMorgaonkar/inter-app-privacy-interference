import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppDetailModal } from "../components/AppDetailModal";
import {
  GraphCanvas,
  GraphCanvasHandle,
  GraphFocusCard,
  ListFallback,
  ListTabMode,
  SdkDetailPanel,
} from "../components/graph";
import {
  Badge,
  ScreenContainer,
  ScreenHeader,
  SearchInput,
  SegmentedControl,
  useTabBarBottomPadding,
} from "../components/ui";
import { filterCorrelationGraph } from "../engine/graph";
import { computeGraphLayout, GraphLayoutResult } from "../engine/layout";
import { generateShareUrl } from "../engine/share";
import { useInitializeAppData } from "../hooks/useAppData";
import { useSafeAreaInsets } from "../hooks/useSafeAreaInsets";
import {
  loadPersistedGraphLayout,
  savePersistedGraphLayout,
} from "../services/layoutCache";
import { useAppStore } from "../store/useAppStore";
import {
  fontSizes,
  fonts,
  layout as themeLayout,
  radii,
  spacing,
  useTheme,
} from "../theme/tokens";
import { AppNode, SdkNode, SimulationState } from "../types/graph";

export interface VisualizationScreenProps {
  isVisible?: boolean;
  simulationState?: SimulationState;
  onResetSimulation?: () => void;
}

interface GraphSearchItem {
  id: string;
  label: string;
  kind: "app" | "sdk";
  subtitle: string;
  inFilteredGraph: boolean;
  reasonIfMissing?: string;
}

const FOOTER_BASE_HEIGHT = 64;
const FOCUS_CARD_CLEARANCE = 148;

const VIEW_MODE_OPTIONS = [
  { label: "Graph View", value: "graph" },
  { label: "List View", value: "list" },
];

export const VisualizationScreen: React.FC<VisualizationScreenProps> = ({
  isVisible = true,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = useTabBarBottomPadding();

  const graph = useAppStore((s) => s.graph);
  const { isLoading } = useInitializeAppData();

  const canvasRef = useRef<GraphCanvasHandle | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const [listTab, setListTab] = useState<ListTabMode>("apps");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeAppModal, setActiveAppModal] = useState<AppNode | null>(null);
  const [activeSdkModal, setActiveSdkModal] = useState<SdkNode | null>(null);
  const [showInfoSheet, setShowInfoSheet] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [excludedPrompt, setExcludedPrompt] = useState<{
    label: string;
    reason: string;
  } | null>(null);

  const [isSharing, setIsSharing] = useState(false);
  const [shareBanner, setShareBanner] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const [cachedLayout, setCachedLayout] = useState<GraphLayoutResult | null>(null);
  const [isLayoutComputing, setIsLayoutComputing] = useState(false);

  const filteredData = useMemo(() => {
    if (!graph) return null;
    return filterCorrelationGraph(graph, "all_with_trackers");
  }, [graph]);

  useEffect(() => {
    if (!filteredData) {
      setCachedLayout(null);
      return;
    }

    let cancelled = false;
    setIsLayoutComputing(true);

    (async () => {
      const targetGraph = filteredData.graph;
      const persisted = await loadPersistedGraphLayout(targetGraph, 800, 800);
      if (cancelled) return;

      if (persisted) {
        setCachedLayout(persisted);
        setIsLayoutComputing(false);
        return;
      }

      const computed = computeGraphLayout(targetGraph, 800, 800);
      if (cancelled) return;
      setCachedLayout(computed);
      setIsLayoutComputing(false);
      void savePersistedGraphLayout(computed);
    })();

    return () => {
      cancelled = true;
    };
  }, [filteredData]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const showNotice = useCallback((text: string, isError = false) => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
    }
    setShareBanner({ text, isError });
    bannerTimerRef.current = setTimeout(() => {
      setShareBanner(null);
    }, 3500);
  }, []);

  const onShareGraph = useCallback(async () => {
    if (!filteredData || isSharing) return;
    setIsSharing(true);

    try {
      const shareUrl = generateShareUrl(filteredData.graph, undefined, {
        minimal: true,
      });

      if (
        Platform.OS === "web" &&
        typeof navigator !== "undefined" &&
        navigator.clipboard
      ) {
        await navigator.clipboard.writeText(shareUrl);
        showNotice("Shareable link copied to clipboard");
      } else {
        await Share.share({
          message: `Explore my SDK Map correlation graph: ${shareUrl}`,
          title: "SDK Map Correlation Graph",
        });
      }
    } catch {
      showNotice("Could not share graph link. Please try again.", true);
    } finally {
      setIsSharing(false);
    }
  }, [filteredData, isSharing, showNotice]);

  const searchResults = useMemo<GraphSearchItem[]>(() => {
    if (viewMode !== "graph" || !graph || !filteredData) return [];
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];

    const visibleIds = new Set<string>([
      ...filteredData.graph.appNodes.map((a) => a.id),
      ...filteredData.graph.sdkNodes.map((s) => s.id),
    ]);
    const appEdgeCounts = new Map<string, number>();
    for (const edge of graph.edges) {
      appEdgeCounts.set(edge.source, (appEdgeCounts.get(edge.source) ?? 0) + 1);
    }

    const results: GraphSearchItem[] = [];
    for (const sdk of graph.sdkNodes) {
      if (
        sdk.label.toLowerCase().includes(q) ||
        sdk.vendor.toLowerCase().includes(q) ||
        sdk.category.toLowerCase().includes(q)
      ) {
        const inFiltered = visibleIds.has(sdk.id);
        results.push({
          id: sdk.id,
          label: sdk.label,
          kind: "sdk",
          subtitle: `${sdk.category} • ${sdk.appIds.length} apps`,
          inFilteredGraph: inFiltered,
          reasonIfMissing: inFiltered
            ? undefined
            : "Not shown in current graph",
        });
      }
      if (results.length >= 4) break;
    }

    for (const app of graph.appNodes) {
      if (results.length >= 8) break;
      if (app.label.toLowerCase().includes(q) || app.id.toLowerCase().includes(q)) {
        const inFiltered = visibleIds.has(app.id);
        const edgeCount = appEdgeCounts.get(app.id) ?? 0;
        let reasonIfMissing: string | undefined;
        if (!inFiltered) {
          reasonIfMissing =
            edgeCount === 0 ? "No tracker data" : "Not shown in current graph";
        }
        results.push({
          id: app.id,
          label: app.label,
          kind: "app",
          subtitle:
            edgeCount === 0
              ? `Risk ${app.riskScore} • No trackers`
              : `Risk ${app.riskScore} • ${edgeCount} trackers`,
          inFilteredGraph: inFiltered,
          reasonIfMissing,
        });
      }
    }

    return results;
  }, [viewMode, graph, filteredData, searchQuery]);

  const handleSelectSearchResult = useCallback((item: GraphSearchItem) => {
    Keyboard.dismiss();
    setSearchDropdownOpen(false);
    setSearchQuery("");

    if (item.inFilteredGraph) {
      setExcludedPrompt(null);
      setSelectedNodeId(item.id);
      canvasRef.current?.focusOnNode(item.id);
    } else {
      setExcludedPrompt({
        label: item.label,
        reason: item.reasonIfMissing || "Not shown in graph",
      });
    }
  }, []);

  const handleOpenInListView = useCallback((query = "", tab: ListTabMode = "apps") => {
    setExcludedPrompt(null);
    setSearchDropdownOpen(false);
    setListTab(tab);
    setSearchQuery(query);
    setViewMode("list");
  }, []);

  const handleSearchChange = useCallback(
    (text: string) => {
      setSearchQuery(text);
      if (viewMode === "graph") {
        setSearchDropdownOpen(true);
      }
    },
    [viewMode]
  );

  const handleSearchFocus = useCallback(() => {
    if (viewMode === "graph") {
      setSearchDropdownOpen(true);
    }
  }, [viewMode]);

  const handleViewModeChange = useCallback((val: string) => {
    setSearchDropdownOpen(false);
    setExcludedPrompt(null);
    setViewMode(val as "graph" | "list");
  }, []);

  const handleSelectAppNode = useCallback((app: AppNode) => {
    setSelectedNodeId(app.id);
    setSearchDropdownOpen(false);
    setExcludedPrompt(null);
  }, []);

  const handleSelectSdkNode = useCallback((sdk: SdkNode) => {
    setSelectedNodeId(sdk.id);
    setSearchDropdownOpen(false);
    setExcludedPrompt(null);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedNodeId(null);
    setSearchDropdownOpen(false);
  }, []);

  const handleOpenInfoSheet = useCallback(() => {
    setShowInfoSheet(true);
  }, []);

  const handleCloseInfoSheet = useCallback(() => {
    setShowInfoSheet(false);
  }, []);

  if (isLoading && !graph) {
    return (
      <ScreenContainer isActive={isVisible}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.loadingText, { color: colors.foregroundMuted }]}>
            Building bipartite correlation graph...
          </Text>
        </View>
      </ScreenContainer>
    );
  }

  if (!graph || !filteredData) return null;

  const tabBarClearance = themeLayout.tabBarHeight + insets.bottom + spacing.xs;
  const canvasBottomPadding = selectedNodeId
    ? tabBarClearance + FOCUS_CARD_CLEARANCE
    : tabBarClearance + FOOTER_BASE_HEIGHT;

  const appsStatText =
    filteredData.shownAppCount !== filteredData.totalAppCount
      ? `${filteredData.totalAppCount} (${filteredData.shownAppCount} shown)`
      : String(filteredData.totalAppCount);
  const trackersStatText =
    filteredData.shownSdkCount !== filteredData.totalSdkCount
      ? `${filteredData.totalSdkCount} (${filteredData.shownSdkCount} shown)`
      : String(filteredData.totalSdkCount);
  const hubsStatText =
    filteredData.shownCrossAppHubCount !== filteredData.totalCrossAppHubCount
      ? `${filteredData.totalCrossAppHubCount} (${filteredData.shownCrossAppHubCount} shown)`
      : String(filteredData.totalCrossAppHubCount);

  return (
    <ScreenContainer isActive={isVisible} noHorizontalPadding>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <ScreenHeader
          title="Correlation Graph"
          subtitle="Bipartite App ↔ Tracker Network"
          rightElement={
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    backgroundColor: colors.surface2,
                    borderColor: colors.border,
                    opacity: isSharing ? 0.55 : 1,
                  },
                ]}
                disabled={isSharing}
                onPress={onShareGraph}
                accessibilityRole="button"
                accessibilityLabel="Share correlation graph"
              >
                <Ionicons
                  name="share-outline"
                  size={20}
                  color={colors.foreground}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    backgroundColor: colors.surface2,
                    borderColor: colors.border,
                  },
                ]}
                onPress={handleOpenInfoSheet}
                accessibilityRole="button"
                accessibilityLabel="How to read this graph"
              >
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color={colors.foreground}
                />
              </TouchableOpacity>
            </View>
          }
        />

        {shareBanner && (
          <View
            style={[
              styles.noticeBanner,
              {
                backgroundColor: colors.surface2,
                borderColor: shareBanner.isError ? colors.danger : colors.accent,
              },
            ]}
          >
            <Text style={[styles.noticeText, { color: colors.foreground }]}>
              {shareBanner.text}
            </Text>
          </View>
        )}

        <View style={styles.searchBoxWrap}>
          <SearchInput
            value={searchQuery}
            onChangeText={handleSearchChange}
            onFocus={handleSearchFocus}
            placeholder="Search apps or trackers..."
            accessibilityLabel="Search apps or trackers"
          />

          {viewMode === "graph" && searchDropdownOpen && searchResults.length > 0 && (
            <View
              style={[
                styles.searchDropdown,
                {
                  backgroundColor: colors.surface1,
                  borderColor: colors.borderStrong,
                },
              ]}
            >
              {searchResults.map((item) => (
                <TouchableOpacity
                  key={`${item.kind}-${item.id}`}
                  style={[
                    styles.searchResultRow,
                    { borderBottomColor: colors.border },
                  ]}
                  onPress={() => handleSelectSearchResult(item)}
                >
                  <View style={styles.searchResultTextCol}>
                    <Text
                      style={[styles.searchResultTitle, { color: colors.foreground }]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    <Text
                      style={[
                        styles.searchResultSub,
                        { color: colors.foregroundSubtle },
                      ]}
                      numberOfLines={1}
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                  <Badge
                    label={item.inFilteredGraph ? item.kind.toUpperCase() : "LIST"}
                    variant={item.inFilteredGraph ? "safe" : "neutral"}
                    useMono
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <SegmentedControl
          options={VIEW_MODE_OPTIONS}
          selectedValue={viewMode}
          onValueChange={handleViewModeChange}
        />

        {viewMode === "graph" && (
          <View style={styles.graphToolbar}>
            {excludedPrompt && (
              <View
                style={[
                  styles.excludedNotice,
                  {
                    backgroundColor: colors.surface2,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Text
                  style={[styles.excludedText, { color: colors.foregroundMuted }]}
                  numberOfLines={2}
                >
                  {excludedPrompt.label}: {excludedPrompt.reason}
                </Text>
                <TouchableOpacity
                  onPress={() => handleOpenInListView(excludedPrompt.label, "apps")}
                  accessibilityRole="button"
                >
                  <Text style={[styles.excludedAction, { color: colors.accent }]}>
                    Open in List View
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View
              style={[
                styles.statsBar,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.statPill}>
                <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                  Apps:
                </Text>
                <Text style={[styles.statVal, { color: colors.foreground }]}>
                  {appsStatText}
                </Text>
              </View>
              <View style={styles.statPill}>
                <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                  Trackers:
                </Text>
                <Text style={[styles.statVal, { color: colors.foreground }]}>
                  {trackersStatText}
                </Text>
              </View>
              <View style={styles.statPill}>
                <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                  Hubs:
                </Text>
                <Text style={[styles.statVal, { color: colors.warning }]}>
                  {hubsStatText}
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {viewMode === "graph" ? (
        <View style={styles.graphContainer}>
          {isLayoutComputing && !cachedLayout ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={[styles.loadingText, { color: colors.foregroundMuted }]}>
                Arranging hub clusters...
              </Text>
            </View>
          ) : cachedLayout ? (
            <GraphCanvas
              ref={canvasRef}
              graph={filteredData.graph}
              layout={cachedLayout}
              pinnedIds={filteredData.pinnedIds}
              selectedNodeId={selectedNodeId}
              viewportPaddingTop={spacing.sm}
              viewportPaddingBottom={canvasBottomPadding}
              onSelectApp={handleSelectAppNode}
              onSelectSdk={handleSelectSdkNode}
              onClearSelection={handleClearSelection}
            />
          ) : null}

          {selectedNodeId ? (
            <View style={[styles.footerOverlay, { bottom: tabBarClearance }]}>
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
          ) : (
            <View style={[styles.footerOverlay, { bottom: tabBarClearance }]}>
              <View
                style={[
                  styles.legendContainer,
                  {
                    backgroundColor: colors.surfaceBackdrop,
                    borderColor: colors.border,
                  },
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
                      {
                        borderColor: colors.borderStrong,
                        backgroundColor: colors.surface2,
                      },
                    ]}
                  />
                  <Text style={[styles.legendText, { color: colors.foregroundMuted }]}>
                    SDK
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      ) : (
        <ListFallback
          graph={graph}
          searchQuery={searchQuery}
          onSelectApp={(app) => setActiveAppModal(app)}
          onSelectSdk={(sdk) => setActiveSdkModal(sdk)}
          bottomPadding={bottomPadding}
          initialTab={listTab}
        />
      )}

      {activeAppModal && (
        <AppDetailModal
          visible={Boolean(activeAppModal)}
          app={activeAppModal}
          graph={graph}
          onClose={() => setActiveAppModal(null)}
        />
      )}

      {activeSdkModal && (
        <SdkDetailPanel
          visible={Boolean(activeSdkModal)}
          sdk={activeSdkModal}
          graph={graph}
          onClose={() => setActiveSdkModal(null)}
          onSelectApp={(app) => {
            setActiveSdkModal(null);
            setActiveAppModal(app);
          }}
        />
      )}

      <Modal
        animationType="slide"
        transparent
        visible={showInfoSheet}
        onRequestClose={handleCloseInfoSheet}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlayBackdrop }]}>
          <View
            style={[
              styles.infoSheet,
              {
                backgroundColor: colors.surface1,
                borderColor: colors.borderStrong,
                paddingBottom: Math.max(spacing.xl, insets.bottom + spacing.md),
              },
            ]}
          >
            <View style={[styles.infoSheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.infoSheetTitle, { color: colors.foreground }]}>
                How to read this graph
              </Text>
              <TouchableOpacity
                onPress={handleCloseInfoSheet}
                style={styles.infoCloseButton}
                accessibilityRole="button"
                accessibilityLabel="Close graph guide"
              >
                <Ionicons name="close" size={20} color={colors.foregroundMuted} />
              </TouchableOpacity>
            </View>

            {/* TODO: Replace placeholder copy with final graph reading guide */}
            <Text style={[styles.infoPlaceholder, { color: colors.foregroundMuted }]}>
              Nodes represent installed apps and embedded tracking SDKs; lines show
              shared tracker connections across your device.
            </Text>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    zIndex: 10,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: themeLayout.iconButtonGap,
  },
  iconButton: {
    width: themeLayout.iconButtonSize,
    height: themeLayout.iconButtonSize,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  noticeBanner: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  graphToolbar: {
    gap: spacing.xs + 2,
  },
  searchBoxWrap: {
    position: "relative",
    zIndex: 20,
  },
  searchDropdown: {
    position: "absolute",
    top: 44,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderRadius: radii.control,
    overflow: "hidden",
    zIndex: 30,
  },
  searchResultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  searchResultTextCol: {
    flex: 1,
    gap: 2,
  },
  searchResultTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  searchResultSub: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
  },
  excludedNotice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    gap: spacing.sm,
  },
  excludedText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  excludedAction: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
  statsBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    gap: spacing.xs,
  },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.micro,
  },
  statVal: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.caption,
  },
  graphContainer: {
    flex: 1,
    position: "relative",
  },
  footerOverlay: {
    position: "absolute",
    left: spacing.screenHorizontal,
    right: spacing.screenHorizontal,
    gap: spacing.xs,
  },
  legendContainer: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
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
    gap: spacing.md,
  },
  loadingText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.sm,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  infoSheet: {
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    borderWidth: 1,
    paddingHorizontal: spacing.screenHorizontal,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  infoSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoSheetTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
  },
  infoCloseButton: {
    padding: spacing.xs,
  },
  infoPlaceholder: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
});
