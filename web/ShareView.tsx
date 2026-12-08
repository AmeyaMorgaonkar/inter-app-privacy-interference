import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppDetailModal } from "../src/components/AppDetailModal";
import { GraphCanvas } from "../src/components/graph/GraphCanvas";
import { SdkDetailPanel } from "../src/components/graph/SdkDetailPanel";
import { deserializeGraphFromUrlParam } from "../src/engine/share";
import { colors, fontSizes, fonts, radii, spacing } from "../src/theme/tokens";
import { AppNode, CorrelationGraph, SdkNode } from "../src/types/graph";

export const ShareView: React.FC = () => {
  const [graph, setGraph] = useState<CorrelationGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeAppModal, setActiveAppModal] = useState<AppNode | null>(null);
  const [activeSdkModal, setActiveSdkModal] = useState<SdkNode | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      setLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const graphData = params.get("graph") || params.get("data");

      if (!graphData) {
        setError("No graph payload found in URL parameter (?graph=...)");
        setLoading(false);
        return;
      }

      const decoded = deserializeGraphFromUrlParam(graphData);
      if (!decoded) {
        setError("Failed to decode graph payload. Link may be truncated or invalid.");
      } else {
        setGraph(decoded);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error parsing share URL";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.messageText}>Loading shared privacy graph...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !graph) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorTitle}>Share Link Notice</Text>
          <Text style={styles.messageText}>
            {error || "No correlation graph data found."}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const dateStr = new Date(graph.timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shared Privacy Exposure Graph</Text>
          <Text style={styles.subtitle}>
            Generated snapshot • <Text style={styles.monoValue}>{dateStr}</Text>
          </Text>
        </View>

        <View style={styles.badgeRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{graph.appNodes.length} Apps</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{graph.sdkNodes.length} Trackers</Text>
          </View>
        </View>
      </View>

      <View style={styles.graphContainer}>
        <GraphCanvas
          graph={graph}
          selectedNodeId={selectedNodeId}
          onSelectApp={(app) => {
            setSelectedNodeId(app.id);
            setActiveAppModal(app);
          }}
          onSelectSdk={(sdk) => {
            setSelectedNodeId(sdk.id);
            setActiveSdkModal(sdk);
          }}
          onClearSelection={() => setSelectedNodeId(null)}
        />
      </View>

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
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
    color: colors.foreground,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
  monoValue: {
    fontFamily: fonts.mono,
    color: colors.accent,
  },
  badgeRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  pill: {
    backgroundColor: colors.surface2,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.control,
  },
  pillText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.foregroundMuted,
  },
  graphContainer: {
    flex: 1,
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
    color: colors.warning,
  },
  messageText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    color: colors.foregroundMuted,
    textAlign: "center",
  },
});

