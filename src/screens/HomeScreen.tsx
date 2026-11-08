import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppDetailModal } from "../components/AppDetailModal";
import {
  Badge,
  CardGroup,
  ListRow,
  QuickActionTile,
  ScoreCard,
  SectionHeader,
} from "../components/ui";
import { useInitializeAppData } from "../hooks/useAppData";
import { useAppStore } from "../store/useAppStore";
import { colors, fontSizes, fonts, radii, spacing } from "../theme/tokens";
import { AppNode } from "../types/graph";
import { MergedAppRecord } from "../types/merge";

export interface HomeScreenProps {
  onNavigateTab?: (tab: "home" | "visualization" | "cache" | "gallery") => void;
}

const DEFAULT_SUMMARY = {
  exposureScore: 0,
  averageRiskScore: 0,
  maxRiskScore: 0,
  totalApps: 0,
  totalSdkNodes: 0,
  sharedSdkCount: 0,
  highestRiskApps: [] as AppNode[],
};

export const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigateTab }) => {
  const apps = useAppStore((s) => s.apps);
  const metadata = useAppStore((s) => s.metadata);
  const activities = useAppStore((s) => s.activities);
  const graph = useAppStore((s) => s.graph);
  const storeSummary = useAppStore((s) => s.riskSummary);
  const summary = storeSummary ?? DEFAULT_SUMMARY;

  const { isLoading, isRefetching, refresh } = useInitializeAppData();
  const [selectedApp, setSelectedApp] = useState<AppNode | MergedAppRecord | null>(null);

  const onPullRefresh = useCallback(() => {
    refresh();
  }, [refresh]);

  const formatLastScanText = (timestamp: number | null) => {
    if (!timestamp) return "Never scanned";
    const diffMs = Date.now() - timestamp;
    const diffMinutes = Math.floor(diffMs / 60000);

    if (diffMinutes < 1) return "Last scanned just now";
    if (diffMinutes === 1) return "Last scanned 1m ago";
    if (diffMinutes < 60) return `Last scanned ${diffMinutes}m ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours === 1) return "Last scanned 1h ago";
    if (diffHours < 24) return `Last scanned ${diffHours}h ago`;

    return `Last scanned ${new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })}`;
  };

  const formatActivityTime = (timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffMinutes = Math.floor(diffMs / 60000);
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const getActivityVariant = (type: string): "safe" | "moderate" | "high" | "neutral" => {
    if (type === "warning") return "high";
    if (type === "simulation") return "moderate";
    if (type === "scan") return "safe";
    return "neutral";
  };

  if (isLoading && apps.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Analyzing device privacy exposure...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onPullRefresh}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Device Exposure</Text>
          <Text style={styles.screenSubtitle}>Inter-App Privacy Interference</Text>
        </View>

        <ScoreCard
          score={summary.exposureScore}
          title="Overall Exposure Score"
          subtitle="Cross-app tracker overlap & correlation exposure"
          lastScanText={formatLastScanText(metadata?.lastScannedAt ?? null)}
          actionLabel={isRefetching ? "Scanning packages..." : "Scan Now"}
          onActionPress={onPullRefresh}
          invertGaugeColor
          style={styles.scoreCard}
        />

        <View style={styles.section}>
          <SectionHeader title="Quick Actions" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickActionsContainer}
          >
            <QuickActionTile
              title="Quick Scan"
              subtitle="Re-audit device"
              onPress={onPullRefresh}
              style={styles.quickActionTile}
            />
            <QuickActionTile
              title="Graph View"
              subtitle={`${summary.sharedSdkCount} shared SDKs`}
              onPress={() => onNavigateTab?.("visualization")}
              style={styles.quickActionTile}
            />
            <QuickActionTile
              title="App Audit"
              subtitle={`${summary.totalApps} packages`}
              onPress={() => onNavigateTab?.("cache")}
              style={styles.quickActionTile}
            />
            <QuickActionTile
              title="UI Gallery"
              subtitle="Design tokens"
              onPress={() => onNavigateTab?.("gallery")}
              style={styles.quickActionTile}
            />
          </ScrollView>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Top Offenders"
            count={summary.highestRiskApps.length}
            actionLabel="View All"
            onActionPress={() => onNavigateTab?.("cache")}
          />

          <CardGroup>
            {summary.highestRiskApps.length === 0 ? (
              <View style={styles.emptyCardContent}>
                <Text style={styles.emptyText}>No applications audited yet.</Text>
              </View>
            ) : (
              summary.highestRiskApps.map((app) => {
                const badgeVariant =
                  app.riskScore >= 65
                    ? "high"
                    : app.riskScore >= 35
                    ? "moderate"
                    : "safe";

                const appRecord = apps.find((a) => a.packageName === app.id);

                return (
                  <ListRow
                    key={app.id}
                    title={app.label}
                    subtitle={app.id}
                    useMonoSubtitle
                    leftIcon={
                      app.iconUri ? (
                        <Image source={{ uri: app.iconUri }} style={styles.appIcon} />
                      ) : (
                        <View style={styles.appIconPlaceholder}>
                          <Text style={styles.appIconLetter}>
                            {app.label.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )
                    }
                    rightElement={
                      <Badge
                        label={`RISK ${app.riskScore}`}
                        variant={badgeVariant}
                        useMono
                      />
                    }
                    onPress={() => setSelectedApp(appRecord || app)}
                  />
                );
              })
            )}
          </CardGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Recent Activity"
            count={activities.length}
          />

          <CardGroup>
            {activities.length === 0 ? (
              <View style={styles.emptyCardContent}>
                <Text style={styles.emptyText}>No recent scan or simulation events.</Text>
              </View>
            ) : (
              activities.map((item) => (
                <ListRow
                  key={item.id}
                  title={item.title}
                  subtitle={item.description}
                  useMonoSubtitle={false}
                  rightElement={
                    <View style={styles.activityMeta}>
                      <Badge
                        label={item.type.toUpperCase()}
                        variant={getActivityVariant(item.type)}
                        useMono
                      />
                      <Text style={styles.activityTime}>
                        {formatActivityTime(item.timestamp)}
                      </Text>
                    </View>
                  }
                />
              ))
            )}
          </CardGroup>
        </View>
      </ScrollView>

      {selectedApp && (
        <AppDetailModal
          visible={!!selectedApp}
          app={selectedApp}
          onClose={() => setSelectedApp(null)}
          graph={graph}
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
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  header: {
    paddingTop: spacing.xs,
  },
  screenTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.xl,
    color: colors.foreground,
  },
  screenSubtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
    marginTop: spacing.xs / 2,
  },
  scoreCard: {
    marginTop: spacing.xs,
  },
  section: {
    gap: spacing.xs,
  },
  quickActionsContainer: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  quickActionTile: {
    width: 130,
  },
  appIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.avatar,
  },
  appIconPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: radii.avatar,
    backgroundColor: colors.surface2,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  appIconLetter: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.md,
    color: colors.accent,
  },
  emptyCardContent: {
    padding: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    color: colors.foregroundSubtle,
  },
  activityMeta: {
    alignItems: "flex-end",
    gap: spacing.xs / 2,
  },
  activityTime: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.foregroundSubtle,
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
