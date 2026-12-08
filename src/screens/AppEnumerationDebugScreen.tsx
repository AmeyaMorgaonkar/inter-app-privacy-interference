import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AppIcon } from "../components/common/AppIcon";
import {
  Badge,
  Card,
  CardGroup,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SegmentedControl,
  useTabBarBottomPadding,
} from "../components/ui";
import { useInitializeAppData } from "../hooks/useAppData";
import { useAppStore } from "../store/useAppStore";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";
import { MergedAppRecord } from "../types/merge";

interface AppItemRowProps {
  item: MergedAppRecord;
  onSelect: (item: MergedAppRecord) => void;
}

const AppItemRow = React.memo<AppItemRowProps>(({ item, onSelect }) => {
  const { colors } = useTheme();
  const isExodus = item.source === "exodus";
  const grantedCount = useMemo(
    () => item.permissions.filter((p) => p.granted).length,
    [item.permissions]
  );

  return (
    <CardGroup style={styles.appCardGroup}>
      <ListRow
        title={item.displayName}
        subtitle={item.packageName}
        useMonoSubtitle
        leftIcon={
          <AppIcon
            packageName={item.packageName}
            displayName={item.displayName}
            iconUri={item.icon}
            size={36}
          />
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
        onPress={() => onSelect(item)}
      />

      <View
        style={[
          styles.appCardDetails,
          { borderTopColor: colors.border },
        ]}
      >
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.foregroundSubtle }]}>
            Trackers:
          </Text>
          <TouchableOpacity
            onPress={() => onSelect(item)}
            style={styles.clickableValue}
          >
            <Text
              style={[
                styles.trackerBadgeText,
                { color: item.trackerCount > 0 ? colors.warning : colors.foregroundMuted },
              ]}
            >
              {item.trackerCount} detected ›
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.foregroundSubtle }]}>
            Permissions:
          </Text>
          <TouchableOpacity
            onPress={() => onSelect(item)}
            style={styles.clickableValue}
          >
            <Text style={[styles.detailValue, { color: colors.foregroundMuted }]}>
              {grantedCount} granted / {item.permissions.length} total ›
            </Text>
          </TouchableOpacity>
        </View>

        {!isExodus && (
          <Text style={[styles.fallbackNotice, { color: colors.warning }]}>
            No Exodus catalog entry. Flagged for fallback inference.
          </Text>
        )}
      </View>
    </CardGroup>
  );
});

export interface AppEnumerationDebugScreenProps {
  isVisible?: boolean;
  onNavigateBack?: () => void;
}

export const AppEnumerationDebugScreen: React.FC<AppEnumerationDebugScreenProps> = ({
  isVisible = true,
  onNavigateBack,
}) => {
  const { colors } = useTheme();
  const bottomPadding = useTabBarBottomPadding();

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

  const handleSelectApp = useCallback((app: MergedAppRecord) => {
    setSelectedApp(app);
  }, []);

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
    <ScreenContainer isActive={isVisible}>
      <View style={[styles.headerWrap, { borderBottomColor: colors.border }]}>
        <ScreenHeader
          title="All Applications"
          subtitle={
            <Text style={[styles.subtitle, { color: colors.foregroundSubtle }]}>
              Last Scanned:{" "}
              <Text style={{ color: colors.accent }}>
                {formatTimestamp(metadata?.lastScannedAt ?? null)}
              </Text>
            </Text>
          }
          onBack={onNavigateBack}
          backAccessibilityLabel="Back to Home"
          rightElement={
            <TouchableOpacity
              style={[
                styles.refreshButton,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.borderStrong,
                },
              ]}
              onPress={onRefresh}
              disabled={refreshing || loading}
              accessibilityRole="button"
              accessibilityLabel="Refresh application list"
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Text style={[styles.refreshButtonText, { color: colors.accent }]}>
                  Refresh
                </Text>
              )}
            </TouchableOpacity>
          }
        />
      </View>

      {errorMsg && (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.warningDim,
              borderColor: colors.warningBorder,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.warning }]}>{errorMsg}</Text>
        </View>
      )}

      <View style={styles.statsRow}>
        <Card
          style={styles.statCardItem}
          contentStyle={styles.statCardContent}
          borderRadius={radii.iconContainer}
        >
          <Text style={[styles.statNumber, { color: colors.foreground }]}>
            {stats.total}
          </Text>
          <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
            Total Apps
          </Text>
        </Card>

        <Card
          style={styles.statCardItem}
          contentStyle={styles.statCardContent}
          borderRadius={radii.iconContainer}
        >
          <Text style={[styles.statNumber, { color: colors.accent }]}>
            {stats.exodusCovered}
          </Text>
          <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
            Exodus Match
          </Text>
        </Card>

        <Card
          style={styles.statCardItem}
          contentStyle={styles.statCardContent}
          borderRadius={radii.iconContainer}
        >
          <Text style={[styles.statNumber, { color: colors.warning }]}>
            {stats.deviceOnly}
          </Text>
          <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
            Device Only
          </Text>
        </Card>

        <Card
          style={styles.statCardItem}
          contentStyle={styles.statCardContent}
          borderRadius={radii.iconContainer}
        >
          <Text style={[styles.statNumber, { color: colors.accent }]}>
            {stats.totalTrackers}
          </Text>
          <Text style={[styles.statLabel, { color: colors.foregroundSubtle }]}>
            Trackers
          </Text>
        </Card>
      </View>

      <View style={styles.controlsSection}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surface1,
              borderColor: colors.border,
              color: colors.foreground,
            },
          ]}
          placeholder="Filter by app or package name..."
          placeholderTextColor={colors.foregroundSubtle}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
        />

        <SegmentedControl
          options={[
            { label: "All", value: "all" },
            { label: "User Apps", value: "user" },
            { label: "Exodus", value: "exodus" },
            { label: "Device Only", value: "device" },
          ]}
          selectedValue={filterTab}
          onValueChange={setFilterTab}
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.loadingText, { color: colors.foregroundMuted }]}>
            Syncing Exodus and reading local cache...
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredApps}
          keyExtractor={(item) => item.packageName}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.foregroundMuted }]}>
                No packages match filter criteria.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <AppItemRow item={item} onSelect={handleSelectApp} />
          )}
        />
      )}

      {selectedApp && (
        <Modal
          animationType="slide"
          transparent
          visible={Boolean(selectedApp)}
          onRequestClose={() => setSelectedApp(null)}
        >
          <View style={[styles.modalOverlay, { backgroundColor: colors.overlayBackdrop }]}>
            <View
              style={[
                styles.modalContent,
                {
                  backgroundColor: colors.surface1,
                  borderColor: colors.borderStrong,
                },
              ]}
            >
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <View style={styles.modalHeaderTitleRow}>
                  <AppIcon
                    packageName={selectedApp.packageName}
                    displayName={selectedApp.displayName}
                    iconUri={selectedApp.icon}
                    size={48}
                  />
                  <View style={styles.modalHeaderMeta}>
                    <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                      {selectedApp.displayName}
                    </Text>
                    <Text style={[styles.modalSubtitle, { color: colors.foregroundSubtle }]}>
                      {selectedApp.packageName}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setSelectedApp(null)}
                  style={styles.closeButton}
                >
                  <Text style={[styles.closeButtonText, { color: colors.foregroundMuted }]}>
                    ✕
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScrollView}>
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionTitle, { color: colors.foregroundMuted }]}>
                    Detected Trackers ({selectedApp.trackers.length})
                  </Text>
                  {selectedApp.trackers.length === 0 ? (
                    <Text style={[styles.emptySectionText, { color: colors.foregroundSubtle }]}>
                      {selectedApp.source === "exodus"
                        ? "No third-party trackers detected in Exodus report."
                        : "App not indexed in Exodus database (flagged for fallback inference)."}
                    </Text>
                  ) : (
                    selectedApp.trackers.map((t) => (
                      <View
                        key={t.id}
                        style={[styles.trackerRow, { borderBottomColor: colors.border }]}
                      >
                        <View style={styles.trackerInfo}>
                          <Text style={[styles.trackerName, { color: colors.foreground }]}>
                            {t.name}
                          </Text>
                          {t.category && (
                            <Text style={[styles.trackerCategory, { color: colors.foregroundSubtle }]}>
                              {t.category}
                            </Text>
                          )}
                        </View>
                        <Badge label={`ID: ${t.id}`} variant="neutral" useMono />
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionTitle, { color: colors.foregroundMuted }]}>
                    Declared Permissions ({selectedApp.permissions.length})
                  </Text>
                  {selectedApp.permissions.length === 0 ? (
                    <Text style={[styles.emptySectionText, { color: colors.foregroundSubtle }]}>
                      No permissions requested.
                    </Text>
                  ) : (
                    selectedApp.permissions.map((perm, index) => {
                      const shortName = perm.name.replace("android.permission.", "");
                      return (
                        <View
                          key={index}
                          style={[styles.permRow, { borderBottomColor: colors.border }]}
                        >
                          <View style={styles.permInfo}>
                            <Text style={[styles.permName, { color: colors.foreground }]}>
                              {shortName}
                            </Text>
                            <Text style={[styles.permFullName, { color: colors.foregroundSubtle }]}>
                              {perm.name}
                            </Text>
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
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  headerWrap: {
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  subtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    marginTop: 2,
  },
  refreshButton: {
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.control,
    justifyContent: "center",
    alignItems: "center",
  },
  refreshButtonText: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.xs,
  },
  errorBanner: {
    borderWidth: 1,
    padding: spacing.sm,
    marginTop: spacing.sm,
    borderRadius: radii.control,
  },
  errorText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  statsRow: {
    flexDirection: "row",
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  statCardItem: {
    flex: 1,
  },
  statCardContent: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: "center",
  },
  statNumber: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.base,
  },
  statLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.micro,
    marginTop: 2,
  },
  controlsSection: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  listContent: {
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
    marginTop: spacing.md,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  appCardGroup: {
    marginBottom: spacing.xs,
  },
  badgeRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  appCardDetails: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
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
  },
  clickableValue: {
    paddingVertical: 2,
  },
  detailValue: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  trackerBadgeText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
  },
  fallbackNotice: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.caption,
    marginTop: spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    maxHeight: "85%",
    padding: spacing.lg,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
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
  },
  modalSubtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  closeButton: {
    padding: spacing.xs,
  },
  closeButtonText: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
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
    marginBottom: spacing.sm,
  },
  emptySectionText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    paddingVertical: spacing.xs,
  },
  trackerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
  },
  trackerInfo: {
    flex: 1,
    paddingRight: spacing.md,
  },
  trackerName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  trackerCategory: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
    marginTop: 2,
  },
  permRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
  },
  permInfo: {
    flex: 1,
    paddingRight: spacing.md,
  },
  permName: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.sm,
  },
  permFullName: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
    marginTop: 2,
  },
});
