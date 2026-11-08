import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AppDetailModal } from "../components/AppDetailModal";
import { GraphCanvas } from "../components/graph/GraphCanvas";
import { ListFallback } from "../components/graph/ListFallback";
import { SdkDetailPanel } from "../components/graph/SdkDetailPanel";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { generateShareUrl } from "../engine/share";
import { useInitializeAppData } from "../hooks/useAppData";
import { useAppStore } from "../store/useAppStore";
import { colors, fontSizes, fonts, radii, spacing } from "../theme/tokens";
import { AppNode, SdkNode, SimulationState } from "../types/graph";

export interface VisualizationScreenProps {
  simulationState?: SimulationState;
  onResetSimulation?: () => void;
}

export const VisualizationScreen: React.FC<VisualizationScreenProps> = ({
  simulationState,
  onResetSimulation,
}) => {
  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeAppModal, setActiveAppModal] = useState<AppNode | null>(null);
  const [activeSdkModal, setActiveSdkModal] = useState<SdkNode | null>(null);
  const [shareSuccessBanner, setShareSuccessBanner] = useState<string | null>(null);

  const graph = useAppStore((s) => s.graph);
  const summary = useAppStore((s) => s.riskSummary);
  const storeSimState = useAppStore((s) => s.simulationState);
  const storeResetSim = useAppStore((s) => s.resetSimulation);
  const { isLoading } = useInitializeAppData();

  const effectiveSimState = simulationState ?? storeSimState;
  const effectiveResetSim = onResetSimulation ?? storeResetSim;

  const hasActiveSimulation = Boolean(
    effectiveSimState?.simulatedInstalled?.length ||
    effectiveSimState?.simulatedUninstalledPackageNames?.length
  );

  const onSelectAppNode = (app: AppNode) => {
    setSelectedNodeId(app.id);
    setActiveAppModal(app);
  };

  const onSelectSdkNode = (sdk: SdkNode) => {
    setSelectedNodeId(sdk.id);
    setActiveSdkModal(sdk);
  };

  const onShareGraph = async () => {
    if (!graph) return;
    const shareUrl = generateShareUrl(graph);

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareSuccessBanner("Shareable link copied to clipboard");
        setTimeout(() => setShareSuccessBanner(null), 3500);
      } else {
        await Share.share({
          message: `Explore my on-device privacy exposure graph: ${shareUrl}`,
          url: shareUrl,
          title: "Inter-App Privacy Interference Graph",
        });
      }
    } catch {
      Alert.alert("Share Link", shareUrl);
    }
  };

  if (isLoading && !graph) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Building bipartite correlation graph...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!graph) return null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.screenTitle}>Correlation Graph</Text>
            <Text style={styles.screenSubtitle}>Bipartite App ↔ Tracker Network</Text>
          </View>

          <TouchableOpacity style={styles.shareButton} onPress={onShareGraph}>
            <Text style={styles.shareButtonText}>Share</Text>
          </TouchableOpacity>
        </View>

        {hasActiveSimulation && (
          <View style={styles.simulationBanner}>
            <Text style={styles.simulationText}>
              Simulation Active: Hypothetical app changes applied
            </Text>
            {effectiveResetSim && (
              <TouchableOpacity onPress={effectiveResetSim}>
                <Text style={styles.resetButtonText}>Reset</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {shareSuccessBanner && (
          <View style={styles.shareNoticeBanner}>
            <Text style={styles.shareNoticeText}>{shareSuccessBanner}</Text>
          </View>
        )}

        <View style={styles.segmentedRow}>
          <SegmentedControl
            options={[
              { label: "Graph View", value: "graph" },
              { label: "List View", value: "list" },
            ]}
            selectedValue={viewMode}
            onValueChange={(val) => setViewMode(val as "graph" | "list")}
            style={styles.segmentedControl}
          />
        </View>
      </View>

      {viewMode === "graph" ? (
        <View style={styles.graphContainer}>
          <GraphCanvas
            graph={graph}
            selectedNodeId={selectedNodeId}
            onSelectApp={onSelectAppNode}
            onSelectSdk={onSelectSdkNode}
            onClearSelection={() => setSelectedNodeId(null)}
          />

          <View style={styles.floatingStatsBar}>
            <View style={styles.statPill}>
              <Text style={styles.statLabel}>Apps:</Text>
              <Text style={styles.statVal}>{graph.appNodes.length}</Text>
            </View>
            <View style={styles.statPill}>
              <Text style={styles.statLabel}>Trackers:</Text>
              <Text style={styles.statVal}>{graph.sdkNodes.length}</Text>
            </View>
            <View style={styles.statPill}>
              <Text style={styles.statLabel}>Cross-App Hubs:</Text>
              <Text style={[styles.statVal, { color: colors.warning }]}>
                {summary?.sharedSdkCount ?? 0}
              </Text>
            </View>
          </View>

          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.accent }]} />
              <Text style={styles.legendText}>Low Risk</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.warning }]} />
              <Text style={styles.legendText}>Moderate</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.danger }]} />
              <Text style={styles.legendText}>High Risk</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { borderColor: colors.borderStrong, backgroundColor: colors.surface2 }]} />
              <Text style={styles.legendText}>SDK</Text>
            </View>
          </View>
        </View>
      ) : (
        <ListFallback
          graph={graph}
          onSelectSdk={onSelectSdkNode}
        />
      )}

      {activeAppModal && (
        <AppDetailModal
          visible={!!activeAppModal}
          app={activeAppModal}
          graph={graph}
          onClose={() => setActiveAppModal(null)}
        />
      )}

      {activeSdkModal && (
        <SdkDetailPanel
          visible={!!activeSdkModal}
          sdk={activeSdkModal}
          graph={graph}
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
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  screenTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
    color: colors.foreground,
  },
  screenSubtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
  shareButton: {
    backgroundColor: colors.surface2,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
  },
  shareButtonText: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.xs,
    color: colors.accent,
  },
  simulationBanner: {
    backgroundColor: colors.accentDim,
    borderColor: colors.accentBorder,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  simulationText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.accent,
    flex: 1,
  },
  resetButtonText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
    color: colors.accent,
    marginLeft: spacing.sm,
  },
  shareNoticeBanner: {
    backgroundColor: colors.surface2,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  shareNoticeText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.foreground,
  },
  segmentedRow: {
    marginTop: 2,
  },
  segmentedControl: {
    width: "100%",
  },
  graphContainer: {
    flex: 1,
    position: "relative",
  },
  floatingStatsBar: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(10, 10, 10, 0.85)",
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: 10,
    color: colors.foregroundSubtle,
  },
  statVal: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
    color: colors.foreground,
  },
  legendContainer: {
    position: "absolute",
    bottom: spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: "rgba(10, 10, 10, 0.85)",
    borderColor: colors.border,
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
    fontSize: 10,
    color: colors.foregroundMuted,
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
    color: colors.foregroundMuted,
  },
});
