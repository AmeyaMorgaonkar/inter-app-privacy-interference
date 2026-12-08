import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import {
  ScreenContainer,
  ScreenHeader,
  SegmentedControl,
  useTabBarBottomPadding,
} from "../components/ui";
import { generateShareUrl } from "../engine/share";
import { useInitializeAppData } from "../hooks/useAppData";
import { useSafeAreaInsets } from "../hooks/useSafeAreaInsets";
import { useAppStore } from "../store/useAppStore";
import { fontSizes, fonts, layout, radii, spacing, useTheme } from "../theme/tokens";
import { AppNode, SdkNode, SimulationState } from "../types/graph";

export interface VisualizationScreenProps {
  isVisible?: boolean;
  simulationState?: SimulationState;
  onResetSimulation?: () => void;
}

export const VisualizationScreen: React.FC<VisualizationScreenProps> = ({
  isVisible = true,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = useTabBarBottomPadding();

  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeAppModal, setActiveAppModal] = useState<AppNode | null>(null);
  const [activeSdkModal, setActiveSdkModal] = useState<SdkNode | null>(null);
  const [shareSuccessBanner, setShareSuccessBanner] = useState<string | null>(null);

  const graph = useAppStore((s) => s.graph);
  const summary = useAppStore((s) => s.riskSummary);
  const { isLoading } = useInitializeAppData();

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

  if (!graph) return null;

  const legendBottom = layout.tabBarHeight + insets.bottom + spacing.sm;

  return (
    <ScreenContainer isActive={isVisible} noHorizontalPadding>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <ScreenHeader
          title="Correlation Graph"
          subtitle="Bipartite App ↔ Tracker Network"
          rightElement={
            <TouchableOpacity
              style={[
                styles.shareButton,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.borderStrong,
                },
              ]}
              onPress={onShareGraph}
            >
              <Text style={[styles.shareButtonText, { color: colors.accent }]}>
                Share
              </Text>
            </TouchableOpacity>
          }
        />

        {shareSuccessBanner && (
          <View
            style={[
              styles.shareNoticeBanner,
              {
                backgroundColor: colors.surface2,
                borderColor: colors.accent,
              },
            ]}
          >
            <Text style={[styles.shareNoticeText, { color: colors.foreground }]}>
              {shareSuccessBanner}
            </Text>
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

          <View
            style={[
              styles.floatingStatsBar,
              {
                backgroundColor: colors.surfaceBackdrop,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.statPill}>
              <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                Apps:
              </Text>
              <Text style={[styles.statVal, { color: colors.foreground }]}>
                {graph.appNodes.length}
              </Text>
            </View>
            <View style={styles.statPill}>
              <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                Trackers:
              </Text>
              <Text style={[styles.statVal, { color: colors.foreground }]}>
                {graph.sdkNodes.length}
              </Text>
            </View>
            <View style={styles.statPill}>
              <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
                Cross-App Hubs:
              </Text>
              <Text style={[styles.statVal, { color: colors.warning }]}>
                {summary?.sharedSdkCount ?? 0}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.legendContainer,
              {
                bottom: legendBottom,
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
      ) : (
        <ListFallback
          graph={graph}
          onSelectSdk={onSelectSdkNode}
          bottomPadding={bottomPadding}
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
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.screenHorizontal,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  shareButton: {
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.control,
  },
  shareButtonText: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.xs,
  },
  shareNoticeBanner: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  shareNoticeText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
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
    left: spacing.screenHorizontal,
    right: spacing.screenHorizontal,
    flexDirection: "row",
    justifyContent: "space-between",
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
    fontSize: fontSizes.micro,
  },
  statVal: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
  },
  legendContainer: {
    position: "absolute",
    left: spacing.screenHorizontal,
    right: spacing.screenHorizontal,
    flexDirection: "row",
    justifyContent: "center",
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
});
