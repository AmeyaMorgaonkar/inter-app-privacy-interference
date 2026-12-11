import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  LayoutChangeEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { AppDetailModal } from "../components/AppDetailModal";
import {
  ActivityFeedCard,
  ActivityHistoryModal,
  DashboardHeader,
  DashboardScoreCard,
  DataTypeExposureCard,
  DataTypeExposureItem,
  RecommendationItem,
  RecommendationsCard,
  StatChipData,
  StatChips,
  TopOffenderItem,
  TopOffendersCard,
  WidespreadTrackerItem,
  WidespreadTrackersCard,
} from "../components/dashboard";
import {
  HeaderBackground,
  ScreenContainer,
  useTabBarBottomPadding,
} from "../components/ui";
import { evaluateAppRules } from "../engine/inference";
import { useInitializeAppData } from "../hooks/useAppData";
import { useSafeAreaInsets } from "../hooks/useSafeAreaInsets";
import { getScoreDelta, recordScanScore } from "../services/scoreHistory";
import { useSimulationStore } from "../store/simulation";
import { useAppStore } from "../store/useAppStore";
import { useSettingsStore } from "../store/useSettingsStore";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";
import { AppNode } from "../types/graph";
import { MergedAppRecord } from "../types/merge";

export interface HomeScreenProps {
  isVisible?: boolean;
  onNavigateTab?: (
    tab: "home" | "visualization" | "search" | "insights" | "settings" | "cache" | "gallery"
  ) => void;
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

// The greeting → score → badge → Scan Now block fills ~40% of the screen.
// Extra space is pushed between the greeting and the score card, so the
// greeting stays pinned exactly where it was.
const HEADER_SCREEN_RATIO = 0.4;
// Lift the score/badge/meta group while keeping Scan Now pinned in place.
const HERO_CONTENT_LIFT_RATIO = 0.05;
// Tiny upward nudge for Scan Now so it sits a bit closer to the meta text.
const HERO_BUTTON_LIFT = 6;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  isVisible = true,
  onNavigateTab,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = useTabBarBottomPadding();
  const { height: windowHeight } = useWindowDimensions();

  const apps = useAppStore((s) => s.apps);
  const metadata = useAppStore((s) => s.metadata);
  const activities = useAppStore((s) => s.activities);
  const graph = useAppStore((s) => s.graph);
  const storeSummary = useAppStore((s) => s.riskSummary);
  const summary = storeSummary ?? DEFAULT_SUMMARY;

  const headerStyle = useSettingsStore((s) => s.headerStyle);
  const animatedWaves = useSettingsStore((s) => s.animatedWaves);

  const toggleSimulateUninstall = useSimulationStore(
    (s) => s.toggleSimulateUninstall
  );

  const { isLoading, isRefetching, refresh } = useInitializeAppData();
  const [selectedApp, setSelectedApp] = useState<AppNode | MergedAppRecord | null>(null);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(270);

  const [scoreDeltaInfo, setScoreDeltaInfo] = useState<{
    previousScore: number | null;
    delta: number;
  }>({ previousScore: null, delta: 0 });

  const renderCountRef = useRef(0);
  renderCountRef.current++;

  useEffect(() => {
    if (__DEV__) {
      console.log(`[PERF] HomeScreen render #${renderCountRef.current} (mount)`);
      const timer = setTimeout(() => {
        console.log(`[PERF] HomeScreen 10s idle checkpoint: render #${renderCountRef.current}`);
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getScoreDelta(summary.exposureScore)
      .then((res) => {
        if (active) {
          setScoreDeltaInfo(res);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [summary.exposureScore]);

  const onPullRefresh = useCallback(async () => {
    await refresh();
    await recordScanScore(summary.exposureScore);
    const updatedDelta = await getScoreDelta(summary.exposureScore);
    setScoreDeltaInfo(updatedDelta);
  }, [refresh, summary.exposureScore]);

  const handleViewAllTrackers = useCallback(() => {
    onNavigateTab?.("visualization");
  }, [onNavigateTab]);

  const handleViewAllOffenders = useCallback(() => {
    onNavigateTab?.("cache");
  }, [onNavigateTab]);

  const handleViewAllActivity = useCallback(() => {
    setShowActivityModal(true);
  }, []);

  const handleSelectApp = useCallback((app: AppNode | MergedAppRecord) => {
    setSelectedApp(app);
  }, []);

  const handleCloseAppModal = useCallback(() => {
    setSelectedApp(null);
  }, []);

  const handleCloseActivityModal = useCallback(() => {
    setShowActivityModal(false);
  }, []);

  const handleHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    const measured = Math.round(e.nativeEvent.layout.height);
    if (measured > 0) {
      setHeaderHeight((prev) => (Math.abs(prev - measured) > 2 ? measured : prev));
    }
  }, []);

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

  const statChips = useMemo<StatChipData[]>(() => {
    let sideChannelCount = 0;
    if (apps.length > 0) {
      for (const app of apps) {
        const evals = evaluateAppRules(app, graph);
        const hasSideChannel = evals.some(
          (e) =>
            e.fired &&
            (e.rule.requiresCrossAppSharing ||
              e.rule.triggerPermissions.length === 0 ||
              e.isEstimated ||
              e.isPermissionOnly)
        );
        if (hasSideChannel) {
          sideChannelCount++;
        }
      }
    }

    const totalTrackersFound = graph?.sdkNodes?.length ?? 0;

    return [
      {
        id: "apps_scanned",
        label: "Apps scanned",
        value: summary.totalApps || apps.length,
        icon: "grid",
        onPress: () => onNavigateTab?.("cache"),
      },
      {
        id: "trackers_found",
        label: "Trackers found",
        value: totalTrackersFound,
        icon: "shield",
        onPress: () => onNavigateTab?.("visualization"),
      },
      {
        id: "shared_sdks",
        label: "Shared SDKs",
        value: summary.sharedSdkCount,
        icon: "share-2",
        onPress: () => onNavigateTab?.("visualization"),
      },
      {
        id: "side_channel",
        label: "Side-channel apps",
        value: sideChannelCount,
        icon: "alert-triangle",
        onPress: () => onNavigateTab?.("insights"),
      },
    ];
  }, [apps, graph, summary.totalApps, summary.sharedSdkCount, onNavigateTab]);

  const widespreadTrackers = useMemo<WidespreadTrackerItem[]>(() => {
    if (!graph || !graph.sdkNodes || graph.sdkNodes.length === 0) return [];

    const seenNames = new Set<string>();
    const uniqueTrackers: WidespreadTrackerItem[] = [];

    for (const sdk of graph.sdkNodes) {
      const cleanName = sdk.label.trim();
      if (!seenNames.has(cleanName)) {
        seenNames.add(cleanName);
        uniqueTrackers.push({
          id: sdk.id,
          name: cleanName,
          appCount: sdk.appIds.length,
          category: sdk.category,
        });
      }
      if (uniqueTrackers.length >= 3) break;
    }

    return uniqueTrackers;
  }, [graph]);

  const dataTypeExposures = useMemo<DataTypeExposureItem[]>(() => {
    if (!apps.length) return [];

    const categoryMap = new Map<string, Set<string>>();

    for (const app of apps) {
      const evals = evaluateAppRules(app, graph);
      for (const res of evals) {
        if (res.fired) {
          let categoryName = "Other";
          const cat = res.rule.inferredCategory.toLowerCase();
          if (cat.includes("location") || cat.includes("geolocation")) categoryName = "Location";
          else if (cat.includes("identity") || cat.includes("profiling") || cat.includes("universal")) categoryName = "Identity & Profiling";
          else if (cat.includes("social") || cat.includes("contact")) categoryName = "Contacts & Social";
          else if (cat.includes("sensory") || cat.includes("audio") || cat.includes("sensor")) categoryName = "Sensors & Audio";
          else if (cat.includes("behavior") || cat.includes("engagement") || cat.includes("telemetry") || cat.includes("interaction")) categoryName = "Behavioral Analytics";
          else if (cat.includes("storage") || cat.includes("media") || cat.includes("document")) categoryName = "Storage & Documents";
          else if (cat.includes("ad") || cat.includes("advertising") || cat.includes("bidding")) categoryName = "Ad Networks & RTB";
          else if (cat.includes("notification") || cat.includes("attention")) categoryName = "Background & Usage";

          if (categoryName !== "Other") {
            const set = categoryMap.get(categoryName) || new Set<string>();
            set.add(app.packageName);
            categoryMap.set(categoryName, set);
          }
        }
      }
    }

    const items: DataTypeExposureItem[] = [];
    for (const [category, appSet] of categoryMap.entries()) {
      const appCount = appSet.size;
      const percentage = Math.round((appCount / Math.max(1, apps.length)) * 100);
      items.push({
        id: category.toLowerCase().replace(/\s+/g, "_"),
        category,
        appCount,
        percentage,
      });
    }

    return items.sort((a, b) => b.appCount - a.appCount);
  }, [apps, graph]);

  const recommendations = useMemo<RecommendationItem[]>(() => {
    if (!apps.length || summary.exposureScore === 0) return [];

    const candidates = summary.highestRiskApps.slice(0, 5);
    const results: RecommendationItem[] = [];

    for (const cand of candidates) {
      const realApp = apps.find((a) => a.packageName === cand.id);
      const trackerCount =
        realApp?.trackers.length ??
        graph?.edges.filter((e) => e.source === cand.id).length ??
        0;
      if (trackerCount === 0) continue;

      const estimatedReduction = Math.max(
        1,
        Math.min(18, Math.round((cand.riskScore * trackerCount) / 45))
      );

      results.push({
        packageName: cand.id,
        appName: realApp?.displayName || cand.label,
        scoreReduction: estimatedReduction,
        isSimulated: false,
      });
    }

    return results.slice(0, 3);
  }, [apps, summary.exposureScore, summary.highestRiskApps, graph]);

  const topOffenders = useMemo<TopOffenderItem[]>(() => {
    if (!summary.highestRiskApps.length) return [];
    return summary.highestRiskApps.slice(0, 3).map((app) => {
      const mergedApp = apps.find((a) => a.packageName === app.id);
      const trackerCount =
        mergedApp?.trackers.length ??
        graph?.edges.filter((e) => e.source === app.id).length ??
        0;
      return {
        app,
        mergedApp,
        trackerCount,
      };
    });
  }, [summary.highestRiskApps, apps, graph]);

  const handleSimulateRecommendation = useCallback(
    (packageName: string) => {
      toggleSimulateUninstall(packageName);
      onNavigateTab?.("search");
    },
    [toggleSimulateUninstall, onNavigateTab]
  );

  const topPadding = insets.top + spacing.xs;
  const headerBlockMinHeight = Math.max(
    0,
    windowHeight * HEADER_SCREEN_RATIO - topPadding
  );
  const heroContentOffsetY = windowHeight * HERO_CONTENT_LIFT_RATIO;

  if (isLoading && apps.length === 0) {
    return (
      <ScreenContainer noTopPadding noHorizontalPadding isActive={isVisible}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.loadingText, { color: colors.foregroundMuted }]}>
            Analyzing device privacy exposure...
          </Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer noTopPadding noHorizontalPadding isActive={isVisible}>
      <HeaderBackground
        headerStyle={headerStyle}
        riskScore={summary.exposureScore}
        height={isDark ? topPadding + headerHeight + 36 : topPadding + headerHeight + 84}
        wavesHeight={topPadding + headerHeight - 8}
        enableWaves={animatedWaves}
        isFocused={isVisible}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: topPadding,
            paddingBottom: bottomPadding,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onPullRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <View
          style={[styles.headerBlock, { minHeight: headerBlockMinHeight }]}
          onLayout={handleHeaderLayout}
        >
          <DashboardHeader />
          <DashboardScoreCard
            score={summary.exposureScore}
            lastScanText={formatLastScanText(metadata?.lastScannedAt ?? null)}
            previousScore={scoreDeltaInfo.previousScore}
            delta={scoreDeltaInfo.delta}
            isScanning={isRefetching}
            onScanPress={onPullRefresh}
            isLoading={isLoading}
            heroContentOffsetY={heroContentOffsetY}
            heroButtonOffsetY={HERO_BUTTON_LIFT}
          />
        </View>

        <StatChips chips={statChips} />

        <DataTypeExposureCard
          categories={dataTypeExposures}
          totalApps={apps.length}
          isLoading={isLoading}
        />

        <WidespreadTrackersCard
          trackers={widespreadTrackers}
          onViewAll={handleViewAllTrackers}
          isLoading={isLoading}
        />

        <RecommendationsCard
          recommendations={recommendations}
          onSimulateApp={handleSimulateRecommendation}
          isLoading={isLoading}
        />

        <TopOffendersCard
          offenders={topOffenders}
          onSelectApp={handleSelectApp}
          onViewAll={handleViewAllOffenders}
          isLoading={isLoading}
        />

        <ActivityFeedCard
          activities={activities}
          onViewAll={handleViewAllActivity}
          isLoading={isLoading}
        />
      </ScrollView>

      {selectedApp && (
        <AppDetailModal
          visible={Boolean(selectedApp)}
          app={selectedApp}
          onClose={handleCloseAppModal}
          graph={graph}
        />
      )}

      <ActivityHistoryModal
        visible={showActivityModal}
        onClose={handleCloseActivityModal}
        activities={activities}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenHorizontal,
    gap: spacing.sectionGap,
  },
  headerBlock: {
    gap: spacing.sm,
    justifyContent: "space-between",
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
