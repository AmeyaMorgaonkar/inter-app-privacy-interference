import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Badge, CardGroup, ListRow, SegmentedControl } from "../components/ui";
import { useInitializeAppData } from "../hooks/useAppData";
import { useAppStore } from "../store/useAppStore";
import { colors, fontSizes, fonts, radii, spacing } from "../theme/tokens";
import { MergedAppRecord } from "../types/merge";

export const AppEnumerationDebugScreen: React.FC = () => {
  const apps = useAppStore((s) => s.apps);
  const metadata = useAppStore((s) => s.metadata);
  const { isLoading: loading, isRefetching: refreshing, refresh } = useInitializeAppData();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterTab, setFilterTab] = useState<string>("all");
  const [selectedApp, setSelectedApp] = useState<MergedAppRecord | null>(null);

  const onRefresh = useCallback(async () => {
    try {
      setErrorMsg(null);
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to refresh app cache";
      setErrorMsg(msg);
    }
  }, [refresh]);

  const filteredApps = useMemo(() => {
    return apps.filter((app) => {
      const matchesSearch =
        app.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.packageName.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (filterTab === "exodus") return app.source === "exodus";
      if (filterTab === "device") return app.source === "device";
      if (filterTab === "user") return !app.isSystemApp;
      return true;
    });
  }, [apps, searchQuery, filterTab]);

  const stats = useMemo(() => {
    const total = apps.length;
    const exodusCovered = apps.filter((a) => a.source === "exodus").length;
    const deviceOnly = apps.filter((a) => a.source === "device").length;
    const totalTrackers = apps.reduce((acc, app) => acc + app.trackerCount, 0);
    return { total, exodusCovered, deviceOnly, totalTrackers };
  }, [apps]);

  const formatTimestamp = (timestamp: number | null) => {
    if (!timestamp) return "Never";
    const date = new Date(timestamp);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View>
            <Text style={styles.title}>Local Data Merge & Cache</Text>
            <Text style={styles.subtitle}>
              Last Scanned:{" "}
              <Text style={styles.monoAccent}>
                {formatTimestamp(metadata?.lastScannedAt ?? null)}
              </Text>
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={() => onRefresh()}
            disabled={refreshing || loading}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Text style={styles.refreshButtonText}>Refresh</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {errorMsg && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total Apps</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statNumber, { color: colors.accent }]}>
            {stats.exodusCovered}
          </Text>
          <Text style={styles.statLabel}>Exodus Match</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statNumber, { color: colors.warning }]}>
            {stats.deviceOnly}
          </Text>
          <Text style={styles.statLabel}>Device Only</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statNumber, { color: colors.accent }]}>
            {stats.totalTrackers}
          </Text>
          <Text style={styles.statLabel}>Trackers</Text>
        </View>
      </View>

      <View style={styles.controlsSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Filter by app or package name..."
          placeholderTextColor={colors.foregroundSubtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
        />

        <SegmentedControl
          options={[
            { label: "All", value: "all" },
            { label: "Exodus", value: "exodus" },
            { label: "Device Only", value: "device" },
            { label: "User Apps", value: "user" },
          ]}
          selectedValue={filterTab}
          onValueChange={setFilterTab}
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Syncing Exodus and reading local cache...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredApps}
          keyExtractor={(item) => item.packageName}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No packages match filter criteria.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const grantedCount = item.permissions.filter((p) => p.granted).length;
            const isExodus = item.source === "exodus";

            return (
              <CardGroup style={styles.appCardGroup}>
                <ListRow
                  title={item.displayName}
                  subtitle={item.packageName}
                  useMonoSubtitle
                  leftIcon={
                    item.icon ? (
                      <Image source={{ uri: item.icon }} style={styles.appIcon} />
                    ) : (
                      <View style={styles.appIconPlaceholder}>
                        <Text style={styles.appIconText}>
                          {item.displayName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )
                  }
                  rightElement={
                    <View style={styles.badgeRow}>
                      <Badge
                        label={isExodus ? "EXODUS" : "DEVICE ONLY"}
                        variant={isExodus ? "safe" : "moderate"}
                        useMono
                      />
                    </View>
                  }
                  onPress={() => setSelectedApp(item)}
                />

                <View style={styles.appCardDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Trackers:</Text>
                    <TouchableOpacity
                      onPress={() => setSelectedApp(item)}
                      style={styles.clickableValue}
                    >
                      <Text
                        style={[
                          styles.trackerBadgeText,
                          item.trackerCount > 0 && { color: colors.warning },
                        ]}
                      >
                        {item.trackerCount} detected ›
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Permissions:</Text>
                    <TouchableOpacity
                      onPress={() => setSelectedApp(item)}
                      style={styles.clickableValue}
                    >
                      <Text style={styles.detailValue}>
                        {grantedCount} granted / {item.permissions.length} total ›
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {!isExodus && (
                    <Text style={styles.fallbackNotice}>
                      No Exodus catalog entry. Flagged for Milestone 12 fallback inference.
                    </Text>
                  )}
                </View>
              </CardGroup>
            );
          }}
        />
      )}

      {selectedApp && (
        <Modal
          animationType="slide"
          transparent
          visible={!!selectedApp}
          onRequestClose={() => setSelectedApp(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderTitleRow}>
                  {selectedApp.icon ? (
                    <Image source={{ uri: selectedApp.icon }} style={styles.appIconModal} />
                  ) : (
                    <View style={styles.appIconPlaceholder}>
                      <Text style={styles.appIconText}>
                        {selectedApp.displayName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.modalHeaderMeta}>
                    <Text style={styles.modalTitle}>{selectedApp.displayName}</Text>
                    <Text style={styles.modalSubtitle}>{selectedApp.packageName}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setSelectedApp(null)}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScrollView}>
                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionTitle}>
                    Detected Trackers ({selectedApp.trackers.length})
                  </Text>
                  {selectedApp.trackers.length === 0 ? (
                    <Text style={styles.emptySectionText}>
                      {selectedApp.source === "exodus"
                        ? "No third-party trackers detected in Exodus report."
                        : "App not indexed in Exodus database (flagged for fallback inference)."}
                    </Text>
                  ) : (
                    selectedApp.trackers.map((t) => (
                      <View key={t.id} style={styles.trackerRow}>
                        <View style={styles.trackerInfo}>
                          <Text style={styles.trackerName}>{t.name}</Text>
                          {t.category && (
                            <Text style={styles.trackerCategory}>{t.category}</Text>
                          )}
                        </View>
                        <Badge label={`ID: ${t.id}`} variant="neutral" useMono />
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionTitle}>
                    Declared Permissions ({selectedApp.permissions.length})
                  </Text>
                  {selectedApp.permissions.length === 0 ? (
                    <Text style={styles.emptySectionText}>No permissions requested.</Text>
                  ) : (
                    selectedApp.permissions.map((perm, index) => {
                      const shortName = perm.name.replace("android.permission.", "");
                      return (
                        <View key={index} style={styles.permRow}>
                          <View style={styles.permInfo}>
                            <Text style={styles.permName}>{shortName}</Text>
                            <Text style={styles.permFullName}>{perm.name}</Text>
                          </View>
                          <Badge
                            label={perm.granted ? "GRANTED" : "DENIED"}
                            variant={perm.granted ? "safe" : "high"}
                            useMono
                          />
                        </View>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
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
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
    color: colors.foreground,
  },
  subtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
    marginTop: spacing.xs,
  },
  monoAccent: {
    color: colors.accent,
  },
  refreshButton: {
    backgroundColor: colors.surface2,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
    justifyContent: "center",
    alignItems: "center",
  },
  refreshButtonText: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.xs,
    color: colors.accent,
  },
  errorBanner: {
    backgroundColor: colors.warningDim,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    padding: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderRadius: radii.control,
  },
  errorText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.warning,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  statNumber: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.base,
    color: colors.foreground,
  },
  statLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
  controlsSection: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    gap: spacing.sm,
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
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.sm,
    color: colors.foregroundMuted,
    marginTop: spacing.md,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    color: colors.foregroundMuted,
  },
  appCardGroup: {
    marginBottom: spacing.xs,
  },
  appIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.avatar,
  },
  appIconModal: {
    width: 44,
    height: 44,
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
  appIconText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.md,
    color: colors.accent,
  },
  badgeRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  appCardDetails: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface1,
    gap: spacing.xs,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
  },
  clickableValue: {
    paddingVertical: 2,
  },
  detailValue: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    color: colors.foregroundMuted,
  },
  trackerBadgeText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
    color: colors.foregroundMuted,
  },
  fallbackNotice: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.warning,
    marginTop: spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.surface1,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    maxHeight: "85%",
    padding: spacing.lg,
    borderColor: colors.borderStrong,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalHeaderTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    flex: 1,
  },
  modalHeaderMeta: {
    flex: 1,
  },
  modalTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
    color: colors.foreground,
  },
  modalSubtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
  },
  closeButton: {
    padding: spacing.xs,
  },
  closeButtonText: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
    color: colors.foregroundMuted,
  },
  modalScrollView: {
    maxHeight: 460,
  },
  modalSection: {
    marginTop: spacing.md,
  },
  modalSectionTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
    color: colors.foregroundMuted,
    marginBottom: spacing.sm,
  },
  emptySectionText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    color: colors.foregroundSubtle,
    paddingVertical: spacing.xs,
  },
  trackerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  trackerInfo: {
    flex: 1,
    paddingRight: spacing.md,
  },
  trackerName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
    color: colors.foreground,
  },
  trackerCategory: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
  permRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  permInfo: {
    flex: 1,
    paddingRight: spacing.md,
  },
  permName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
    color: colors.foreground,
  },
  permFullName: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.foregroundSubtle,
    marginTop: 2,
  },
});
