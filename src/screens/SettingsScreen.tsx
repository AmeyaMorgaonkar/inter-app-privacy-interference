import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Card,
  Badge,
  CardGroup,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  BrandMark,
} from "../components/ui";
import { useInitializeAppData } from "../hooks/useAppData";
import { useAppStore } from "../store/useAppStore";
import { useSimulationStore } from "../store/simulation";
import {
  GlassEffectsMode,
  GradientIntensityPreset,
  HeaderStyle,
  ThemeMode,
  useSettingsStore,
} from "../store/useSettingsStore";
import {
  INFERENCE_RULES,
  KNOWLEDGE_BASE_LAST_UPDATED,
  KNOWLEDGE_BASE_VERSION,
} from "../engine/inference";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";
import { useTabBarBottomPadding } from "../components/ui/ScreenContainer";

export interface SettingsScreenProps {
  isVisible?: boolean;
  onNavigateTab?: (
    tab: "home" | "visualization" | "search" | "insights" | "settings" | "cache" | "gallery"
  ) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  isVisible = true,
  onNavigateTab,
}) => {
  const { colors } = useTheme();
  const bottomPadding = useTabBarBottomPadding();

  const metadata = useAppStore((s) => s.metadata);
  const { isRefetching, refresh } = useInitializeAppData();

  const simulatedInstalled = useSimulationStore((s) => s.simulatedInstalled);
  const simulatedUninstalled = useSimulationStore((s) => s.simulatedUninstalledPackageNames);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);

  const headerStyle = useSettingsStore((s) => s.headerStyle);
  const animatedWaves = useSettingsStore((s) => s.animatedWaves);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const glassEffects = useSettingsStore((s) => s.glassEffects);
  const gradientIntensity = useSettingsStore((s) => s.gradientIntensity);
  const setHeaderStyle = useSettingsStore((s) => s.setHeaderStyle);
  const setAnimatedWaves = useSettingsStore((s) => s.setAnimatedWaves);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const setGlassEffects = useSettingsStore((s) => s.setGlassEffects);
  const setGradientIntensity = useSettingsStore((s) => s.setGradientIntensity);

  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const showNotice = (text: string) => {
    setActionNotice(text);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const handleManualRefresh = async () => {
    try {
      await refresh();
      showNotice("Device audit and Exodus cache refreshed successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      Alert.alert("Sync Error", msg);
    }
  };

  const handleResetSimulation = () => {
    const totalSim = simulatedInstalled.length + simulatedUninstalled.length;
    resetSimulation();
    showNotice(
      totalSim > 0
        ? `Reset ${totalSim} active simulation(s)`
        : "Simulation store is already empty"
    );
  };

  const formatTimestamp = (ts: number | null) => {
    if (!ts) return "Never synced";
    return new Date(ts).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const activeSimCount = simulatedInstalled.length + simulatedUninstalled.length;

  return (
    <ScreenContainer isActive={isVisible}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Settings & Privacy"
          subtitle="Data provenance, sync observability, and system architecture"
        />

        {actionNotice && (
          <View
            style={[
              styles.noticeBanner,
              {
                backgroundColor: colors.surface2,
                borderColor: colors.accentBorder,
              },
            ]}
          >
            <Text style={[styles.noticeText, { color: colors.accent }]}>
              {actionNotice}
            </Text>
          </View>
        )}

        <View style={styles.section}>
          <SectionHeader title="Appearance" />
          <CardGroup>
            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Theme</Text>
              <SegmentedControl
                options={[
                  { label: "Dark", value: "dark" },
                  { label: "Light", value: "light" },
                  { label: "System", value: "system" },
                ]}
                selectedValue={themeMode}
                onValueChange={(val) => setThemeMode(val as ThemeMode)}
              />
            </View>

            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Glass effects</Text>
              <SegmentedControl
                options={[
                  { label: "Full", value: "full" },
                  { label: "Lite", value: "lite" },
                ]}
                selectedValue={glassEffects}
                onValueChange={(val) => setGlassEffects(val as GlassEffectsMode)}
              />
            </View>

            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Header style</Text>
              <SegmentedControl
                options={[
                  { label: "Green", value: "green" },
                  { label: "Dynamic", value: "dynamic" },
                  { label: "None", value: "none" },
                ]}
                selectedValue={headerStyle}
                onValueChange={(val) => setHeaderStyle(val as HeaderStyle)}
              />
            </View>

            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>
                Gradient intensity
              </Text>
              <SegmentedControl
                options={[
                  { label: "Subtle", value: "subtle" },
                  { label: "Balanced", value: "balanced" },
                  { label: "Vivid", value: "vivid" },
                  { label: "Intense", value: "intense" },
                ]}
                selectedValue={gradientIntensity}
                onValueChange={(val) =>
                  setGradientIntensity(val as GradientIntensityPreset)
                }
              />
            </View>

            <ListRow
              title="Animated waves"
              subtitle={
                headerStyle === "none"
                  ? "Disabled when Header style is None"
                  : "Subtle ambient wave motion"
              }
              rightElement={
                <Switch
                  value={headerStyle !== "none" && animatedWaves}
                  onValueChange={setAnimatedWaves}
                  disabled={headerStyle === "none"}
                  trackColor={{ false: colors.surfaceHover, true: colors.accentDim }}
                  thumbColor={
                    headerStyle === "none"
                      ? colors.foregroundSubtle
                      : animatedWaves
                      ? colors.accent
                      : colors.foregroundMuted
                  }
                />
              }
            />
          </CardGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Knowledge Base & Provenance" />
          <CardGroup>
            <ListRow
              title="Inference Engine Version"
              subtitle={KNOWLEDGE_BASE_VERSION}
              useMonoSubtitle
              rightElement={<Badge label="ACTIVE" variant="safe" useMono />}
            />
            <ListRow
              title="KB Ruleset Revision"
              subtitle={`Rules updated: ${KNOWLEDGE_BASE_LAST_UPDATED}`}
              useMonoSubtitle
              rightElement={
                <Badge
                  label={`${INFERENCE_RULES.length} RULES`}
                  variant="neutral"
                  useMono
                />
              }
            />
            <ListRow
              title="Exodus Signatures Version"
              subtitle="290 recognized SDK trackers"
              useMonoSubtitle
              rightElement={<Badge label="BUNDLED" variant="neutral" useMono />}
            />
            <ListRow
              title="Last Device Scan"
              subtitle={formatTimestamp(metadata?.lastScannedAt ?? null)}
              useMonoSubtitle
            />
            <ListRow
              title="Last Knowledge Base Sync"
              subtitle={formatTimestamp(metadata?.lastExodusSyncAt ?? null)}
              useMonoSubtitle
            />
          </CardGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Simulation Engine" />
          <CardGroup>
            <ListRow
              title="Active Simulations"
              subtitle={
                activeSimCount > 0
                  ? `${simulatedInstalled.length} injected, ${simulatedUninstalled.length} uninstalled`
                  : "No simulated package states"
              }
              useMonoSubtitle
              rightElement={
                <TouchableOpacity
                  onPress={handleResetSimulation}
                  disabled={activeSimCount === 0}
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.borderStrong,
                    },
                    activeSimCount > 0 && {
                      backgroundColor: colors.warningDim,
                      borderColor: colors.warningBorder,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Reset all active simulations"
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      { color: colors.foreground },
                      activeSimCount > 0 && { color: colors.warning },
                    ]}
                  >
                    Reset
                  </Text>
                </TouchableOpacity>
              }
            />
          </CardGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title="System & Data Maintenance" />
          <CardGroup>
            <ListRow
              title="Re-audit Device & Refresh Cache"
              subtitle="Triggers PackageManager enumeration and Exodus sync"
              rightElement={
                <TouchableOpacity
                  onPress={handleManualRefresh}
                  disabled={isRefetching}
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.borderStrong,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh device audit and cache"
                >
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>
                    {isRefetching ? "Syncing..." : "Sync Now"}
                  </Text>
                </TouchableOpacity>
              }
            />
            <ListRow
              title="Cache Storage Inspector"
              subtitle="Browse raw SQLite entities and tables"
              onPress={() => onNavigateTab?.("cache")}
            />
            <ListRow
              title="Design System Gallery"
              subtitle="Inspect tokens and UI components"
              onPress={() => onNavigateTab?.("gallery")}
            />
          </CardGroup>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Privacy Architecture & Methodology" />
          <Card contentStyle={styles.disclosureCard}>
            <View style={styles.disclosureItem}>
              <Text style={[styles.disclosureTitle, { color: colors.foreground }]}>
                No Sensitive Data Exfiltration
              </Text>
              <Text style={[styles.disclosureBody, { color: colors.foregroundMuted }]}>
                All package enumeration, DEX/manifest binary scanning, and graph correlation
                occur strictly on-device using a high-performance native Kotlin module. No
                personal data leaves your phone.
              </Text>
            </View>

            <View style={[styles.disclosureDivider, { backgroundColor: colors.border }]} />

            <View style={styles.disclosureItem}>
              <Text style={[styles.disclosureTitle, { color: colors.foreground }]}>
                Cross-App Tracking Inference
              </Text>
              <Text style={[styles.disclosureBody, { color: colors.foregroundMuted }]}>
                Scores are determined by evaluating overlapping third-party SDK dependencies
                across installed packages. When multiple apps embed identical tracking SDKs,
                those trackers can correlate behavioral profiles across service boundaries.
              </Text>
            </View>

            <View style={[styles.disclosureDivider, { backgroundColor: colors.border }]} />

            <View style={styles.disclosureItem}>
              <Text style={[styles.disclosureTitle, { color: colors.foreground }]}>
                Exodus Privacy Ground Truth
              </Text>
              <Text style={[styles.disclosureBody, { color: colors.foregroundMuted }]}>
                Tracker definitions and signature rules are compiled from the open-source
                Exodus Privacy database, verified with academic research on mobile ad networks
                and runtime surveillance architectures.
              </Text>
            </View>
          </Card>
        </View>

        <View style={styles.brandFooter}>
          <BrandMark variant="wordmark" size={68} />
          <Text style={[styles.brandName, { color: colors.foreground }]}>
            SDK Map
          </Text>
          <Text style={[styles.brandMeta, { color: colors.foregroundSubtle }]}>
            On-device cross-app tracker correlation
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    gap: spacing.sectionGap,
  },
  noticeBanner: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  noticeText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
  },
  section: {
    gap: spacing.xs,
  },
  settingRow: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  settingLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
  },
  actionButton: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  actionButtonText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
  brandFooter: {
    alignItems: "center",
    paddingTop: spacing.xs,
    gap: 2,
  },
  brandName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
  },
  brandMeta: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  disclosureCard: {
    padding: spacing.cardPadding,
    gap: spacing.md,
  },
  disclosureItem: {
    gap: 4,
  },
  disclosureTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
  },
  disclosureBody: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    lineHeight: 18,
  },
  disclosureDivider: {
    height: 1,
  },
});
