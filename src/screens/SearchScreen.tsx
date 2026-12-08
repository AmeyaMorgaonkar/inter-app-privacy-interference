import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AppDetailModal } from "../components/AppDetailModal";
import { AppIcon } from "../components/common/AppIcon";
import {
  Badge,
  Card,
  ScreenContainer,
  ScreenHeader,
  SegmentedControl,
  useTabBarBottomPadding,
} from "../components/ui";
import { getDatabase } from "../db/client";
import {
  ExodusAppWithTrackers,
  searchExodusAppsLocal,
  searchExodusAppsRemote,
} from "../db/repositories/exodusAppRepository";
import { useAppStore } from "../store/useAppStore";
import { SimulatedAppRecord, useSimulationStore } from "../store/simulation";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";
import { MergedAppRecord, MergedTrackerRecord } from "../types/merge";

export interface SearchScreenProps {
  isVisible?: boolean;
  onNavigateTab?: (
    tab: "home" | "visualization" | "search" | "insights" | "settings" | "cache" | "gallery"
  ) => void;
}

interface SearchAppItem {
  packageName: string;
  displayName: string;
  creator: string | null;
  trackers: MergedTrackerRecord[];
  trackerCount: number;
  isInstalled: boolean;
  isSimulatedInstalled: boolean;
  isSimulatedUninstalled: boolean;
  icon?: string | null;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({ isVisible = true }) => {
  const { colors } = useTheme();
  const bottomPadding = useTabBarBottomPadding();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "uninstalled" | "installed">("all");
  const [searchResults, setSearchResults] = useState<ExodusAppWithTrackers[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedApp, setSelectedApp] = useState<MergedAppRecord | null>(null);

  const realApps = useAppStore((s) => s.apps);
  const graph = useAppStore((s) => s.graph);

  const simulatedInstalled = useSimulationStore((s) => s.simulatedInstalled);
  const simulatedUninstalled = useSimulationStore((s) => s.simulatedUninstalledPackageNames);
  const toggleSimulateInstall = useSimulationStore((s) => s.toggleSimulateInstall);
  const toggleSimulateUninstall = useSimulationStore((s) => s.toggleSimulateUninstall);

  const realAppMap = useMemo(() => {
    const map = new Map<string, MergedAppRecord>();
    for (const app of realApps) {
      map.set(app.packageName, app);
    }
    return map;
  }, [realApps]);

  const simInstalledMap = useMemo(() => {
    const map = new Map<string, SimulatedAppRecord>();
    for (const app of simulatedInstalled) {
      map.set(app.packageName, app);
    }
    return map;
  }, [simulatedInstalled]);

  const simUninstalledSet = useMemo(() => {
    return new Set(simulatedUninstalled);
  }, [simulatedUninstalled]);

  const executeSearch = useCallback(async (query: string) => {
    setIsSearching(true);
    try {
      const db = await getDatabase();
      const localMatches = await searchExodusAppsLocal(db, query, 30);

      if (localMatches.length > 0 || query.trim().length < 3) {
        setSearchResults(localMatches);
      } else {
        const remoteMatches = await searchExodusAppsRemote(db, query, 20);
        setSearchResults(remoteMatches.length > 0 ? remoteMatches : localMatches);
      }
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      executeSearch(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, executeSearch]);

  const combinedItems: SearchAppItem[] = useMemo(() => {
    const items: SearchAppItem[] = [];
    const seenPackages = new Set<string>();

    for (const ex of searchResults) {
      seenPackages.add(ex.handle);
      const realApp = realAppMap.get(ex.handle);
      const isInstalled = Boolean(realApp);
      const isSimInstalled = simInstalledMap.has(ex.handle);
      const isSimUninstalled = simUninstalledSet.has(ex.handle);

      items.push({
        packageName: ex.handle,
        displayName: realApp?.displayName || ex.name || ex.handle,
        creator: ex.creator,
        trackers: realApp?.trackers || ex.trackers,
        trackerCount: (realApp?.trackers || ex.trackers).length,
        isInstalled,
        isSimulatedInstalled: isSimInstalled,
        isSimulatedUninstalled: isSimUninstalled,
        icon: realApp?.icon || null,
      });
    }

    const queryLower = searchQuery.trim().toLowerCase();
    if (queryLower) {
      for (const app of realApps) {
        if (!seenPackages.has(app.packageName)) {
          const matchName = app.displayName.toLowerCase().includes(queryLower);
          const matchPkg = app.packageName.toLowerCase().includes(queryLower);
          if (matchName || matchPkg) {
            items.push({
              packageName: app.packageName,
              displayName: app.displayName,
              creator: null,
              trackers: app.trackers,
              trackerCount: app.trackers.length,
              isInstalled: true,
              isSimulatedInstalled: false,
              isSimulatedUninstalled: simUninstalledSet.has(app.packageName),
              icon: app.icon,
            });
          }
        }
      }
    }

    return items;
  }, [searchResults, realAppMap, simInstalledMap, simUninstalledSet, searchQuery, realApps]);

  const filteredItems = useMemo(() => {
    if (filterMode === "uninstalled") {
      return combinedItems.filter((i) => !i.isInstalled);
    }
    if (filterMode === "installed") {
      return combinedItems.filter((i) => i.isInstalled);
    }
    return combinedItems;
  }, [combinedItems, filterMode]);

  const handleOpenDetail = (item: SearchAppItem) => {
    const realApp = realAppMap.get(item.packageName);
    if (realApp) {
      setSelectedApp(realApp);
      return;
    }

    const syntheticApp: MergedAppRecord = {
      packageName: item.packageName,
      displayName: item.displayName,
      installSource: "simulation",
      firstInstallTime: Date.now(),
      lastUpdateTime: Date.now(),
      isSystemApp: false,
      icon: item.icon ?? null,
      source: "exodus",
      trackerCount: item.trackers.length,
      trackers: item.trackers,
      permissions: [],
      scannedAt: Date.now(),
    };
    setSelectedApp(syntheticApp);
  };

  const handleToggleSimulation = (item: SearchAppItem) => {
    if (item.isInstalled) {
      toggleSimulateUninstall(item.packageName);
      return;
    }

    const simRecord: SimulatedAppRecord = {
      packageName: item.packageName,
      displayName: item.displayName,
      icon: item.icon ?? null,
      trackers: item.trackers,
      permissions: [],
    };
    toggleSimulateInstall(simRecord);
  };

  const renderItem = ({ item }: { item: SearchAppItem }) => {
    let statusBadgeLabel = `${item.trackerCount} TRACKERS`;
    let statusBadgeVariant: "safe" | "moderate" | "high" | "neutral" =
      item.trackerCount > 2 ? "high" : item.trackerCount > 0 ? "moderate" : "safe";

    if (item.isSimulatedInstalled) {
      statusBadgeLabel = "SIMULATED +";
      statusBadgeVariant = "safe";
    } else if (item.isSimulatedUninstalled) {
      statusBadgeLabel = "SIMULATED -";
      statusBadgeVariant = "high";
    } else if (item.isInstalled) {
      statusBadgeLabel = "INSTALLED";
      statusBadgeVariant = "neutral";
    }

    let actionLabel = "+ Simulate";
    let isActionHighlighted = true;

    if (item.isInstalled) {
      if (item.isSimulatedUninstalled) {
        actionLabel = "Restore";
        isActionHighlighted = true;
      } else {
        actionLabel = "- Uninstall";
        isActionHighlighted = false;
      }
    } else {
      if (item.isSimulatedInstalled) {
        actionLabel = "Remove";
        isActionHighlighted = false;
      } else {
        actionLabel = "+ Install";
        isActionHighlighted = true;
      }
    }

    return (
      <Card contentStyle={styles.resultCardContent}>
        <TouchableOpacity
          style={styles.cardHeader}
          onPress={() => handleOpenDetail(item)}
          activeOpacity={0.7}
        >
          <View style={styles.appIconContainer}>
            <AppIcon
              packageName={item.packageName}
              displayName={item.displayName}
              iconUri={item.icon}
              size={44}
            />
          </View>

          <View style={styles.appDetails}>
            <View style={styles.titleRow}>
              <Text
                style={[styles.appName, { color: colors.foreground }]}
                numberOfLines={1}
              >
                {item.displayName}
              </Text>
              <Badge
                label={statusBadgeLabel}
                variant={statusBadgeVariant}
                useMono
                style={styles.statusBadge}
              />
            </View>
            <Text
              style={[styles.appPackage, { color: colors.foregroundMuted }]}
              numberOfLines={1}
            >
              {item.packageName}
            </Text>
            {item.creator && (
              <Text
                style={[styles.appCreator, { color: colors.foregroundSubtle }]}
                numberOfLines={1}
              >
                {item.creator}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.detailButton, { borderColor: colors.border }]}
            onPress={() => handleOpenDetail(item)}
          >
            <Text style={[styles.detailButtonText, { color: colors.foregroundMuted }]}>
              Details
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionButton,
              isActionHighlighted
                ? {
                    backgroundColor: colors.accentDim,
                    borderColor: colors.accentBorder,
                  }
                : {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.borderStrong,
                  },
            ]}
            onPress={() => handleToggleSimulation(item)}
          >
            <Text
              style={[
                styles.actionButtonText,
                { color: isActionHighlighted ? colors.accent : colors.foreground },
              ]}
            >
              {actionLabel}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <ScreenContainer isActive={isVisible}>
      <View style={styles.header}>
        <ScreenHeader
          title="Search & Simulate"
          subtitle="Test exposure impacts of adding or removing apps before touching device"
        />

        <View style={styles.searchBarContainer}>
          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.surface2,
                borderColor: colors.borderStrong,
                color: colors.foreground,
              },
            ]}
            placeholder="Search Exodus catalog or package name..."
            placeholderTextColor={colors.foregroundSubtle}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {isSearching && (
            <ActivityIndicator
              size="small"
              color={colors.accent}
              style={styles.searchSpinner}
            />
          )}
          {searchQuery.length > 0 && !isSearching && (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              style={styles.clearButton}
            >
              <Text style={[styles.clearButtonText, { color: colors.foregroundMuted }]}>
                ✕
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.segmentedRow}>
          <SegmentedControl
            options={[
              { label: "All", value: "all" },
              { label: "Available", value: "uninstalled" },
              { label: "Installed", value: "installed" },
            ]}
            selectedValue={filterMode}
            onValueChange={(val) =>
              setFilterMode(val as "all" | "uninstalled" | "installed")
            }
          />
        </View>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.packageName}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: bottomPadding },
        ]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          isSearching ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={[styles.emptyText, { color: colors.foregroundMuted }]}>
                Querying Exodus database...
              </Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyTitle, { color: colors.foregroundMuted }]}>
                No applications found
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.foregroundSubtle }]}>
                Try searching for common apps like "Tinder", "TikTok", "Uber", or
                "Facebook"
              </Text>
            </View>
          )
        }
      />

      {selectedApp && (
        <AppDetailModal
          visible={Boolean(selectedApp)}
          app={selectedApp}
          onClose={() => setSelectedApp(null)}
          graph={graph}
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  searchBarContainer: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.xs,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
  },
  searchSpinner: {
    position: "absolute",
    right: spacing.md,
  },
  clearButton: {
    position: "absolute",
    right: spacing.md,
    padding: spacing.xs,
  },
  clearButtonText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
  },
  segmentedRow: {
    marginTop: spacing.xs,
  },
  listContent: {
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  resultCardContent: {
    padding: spacing.cardPadding,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  appIconContainer: {
    marginRight: spacing.md,
  },
  appDetails: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  appName: {
    flex: 1,
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
  },
  statusBadge: {
    marginLeft: spacing.xs,
  },
  appPackage: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    marginTop: 2,
  },
  appCreator: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  detailButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  detailButtonText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
  },
  actionButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  actionButtonText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
  emptyContainer: {
    paddingTop: spacing.xxxl,
    alignItems: "center",
    gap: spacing.xs,
  },
  emptyTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
  },
  emptySubtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    textAlign: "center",
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    marginTop: spacing.sm,
  },
});
