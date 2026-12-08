import React, { useMemo, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Badge,
  Card,
  ScreenContainer,
  ScreenHeader,
  SegmentedControl,
  useTabBarBottomPadding,
} from "../components/ui";
import { AppIcon } from "../components/common/AppIcon";
import {
  Citation,
  evaluateAppRules,
  evaluateDeviceRules,
  INFERENCE_RULES,
  InferenceRule,
  KNOWLEDGE_BASE_LAST_UPDATED,
  KNOWLEDGE_BASE_VERSION,
  RuleEvaluationResult,
} from "../engine/inference";
import { useAppStore } from "../store/useAppStore";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";

export interface InsightsScreenProps {
  isVisible?: boolean;
  onNavigateTab?: (
    tab: "home" | "visualization" | "search" | "insights" | "settings"
  ) => void;
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({ isVisible = true }) => {
  const { colors } = useTheme();
  const bottomPadding = useTabBarBottomPadding();

  const [viewMode, setViewMode] = useState<"global" | "per-app">("global");
  const [selectedAppPackage, setSelectedAppPackage] = useState<string | null>(null);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);

  const apps = useAppStore((s) => s.apps);
  const graph = useAppStore((s) => s.graph);

  const activeApp = useMemo(() => {
    if (apps.length === 0) return null;
    if (!selectedAppPackage) return apps[0];
    return apps.find((a) => a.packageName === selectedAppPackage) || apps[0];
  }, [apps, selectedAppPackage]);

  const globalRuleSummaries = useMemo(() => {
    return evaluateDeviceRules(apps, graph);
  }, [apps, graph]);

  const appEvaluationResults = useMemo(() => {
    if (!activeApp) return [];
    return evaluateAppRules(activeApp, graph);
  }, [activeApp, graph]);

  const toggleExpand = (id: string) => {
    setExpandedRuleId((prev) => (prev === id ? null : id));
  };

  const renderCitation = (citation: Citation, index: number) => {
    return (
      <View
        key={index}
        style={[
          styles.citationCard,
          {
            backgroundColor: colors.surface2,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.citationHeader}>
          <Text style={[styles.citationSource, { color: colors.warning }]}>
            {citation.source} {citation.year ? `(${citation.year})` : ""}
          </Text>
          <Badge label="PEER-REVIEWED" variant="neutral" useMono />
        </View>
        <Text style={[styles.citationTitle, { color: colors.foreground }]}>
          {citation.title}
        </Text>
        <Text style={[styles.citationRelevance, { color: colors.foregroundMuted }]}>
          {citation.relevance}
        </Text>
        {citation.url && (
          <Text
            style={[styles.citationUrl, { color: colors.foregroundSubtle }]}
            numberOfLines={1}
          >
            {citation.url}
          </Text>
        )}
      </View>
    );
  };

  const renderGlobalRule = ({
    item,
  }: {
    item: { rule: InferenceRule; firedCount: number; affectedApps: string[] };
  }) => {
    const { rule, firedCount, affectedApps } = item;
    const isExpanded = expandedRuleId === rule.id;

    const severityVariant =
      rule.severity === "high"
        ? "high"
        : rule.severity === "moderate"
        ? "moderate"
        : "safe";

    return (
      <Card>
        <TouchableOpacity
          style={styles.ruleHeader}
          onPress={() => toggleExpand(rule.id)}
          activeOpacity={0.7}
        >
          <View style={styles.ruleTitleRow}>
            <Text style={[styles.ruleId, { color: colors.accent }]}>{rule.id}</Text>
            <View style={styles.badgeGroup}>
              <Badge
                label={`${rule.confidence.toUpperCase()} CONFIDENCE`}
                variant={rule.confidence === "high" ? "safe" : "moderate"}
                useMono
              />
              <Badge
                label={rule.severity.toUpperCase()}
                variant={severityVariant}
                useMono
              />
            </View>
          </View>

          <Text style={[styles.ruleTitle, { color: colors.foreground }]}>
            {rule.title}
          </Text>
          <Text style={[styles.inferredCategory, { color: colors.foregroundMuted }]}>
            {rule.inferredCategory}
          </Text>

          <View style={[styles.impactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.impactText, { color: colors.foregroundSubtle }]}>
              Device impact:{" "}
              <Text
                style={[
                  styles.impactCount,
                  { color: firedCount > 0 ? colors.warning : colors.accent },
                ]}
              >
                {firedCount === 0
                  ? "0 apps affected"
                  : `${firedCount} app${firedCount > 1 ? "s" : ""} affected`}
              </Text>
            </Text>
            <Text style={[styles.expandChevron, { color: colors.accent }]}>
              {isExpanded ? "▲ Hide" : "▼ Details"}
            </Text>
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View
            style={[
              styles.expandedContent,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.surface2,
              },
            ]}
          >
            <View style={styles.contentBlock}>
              <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                Inference Rationale
              </Text>
              <Text style={[styles.rationaleText, { color: colors.foreground }]}>
                {rule.rationale}
              </Text>
            </View>

            {affectedApps.length > 0 && (
              <View style={styles.contentBlock}>
                <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                  Triggering Applications On-Device
                </Text>
                <View style={styles.tagWrap}>
                  {affectedApps.map((app, idx) => (
                    <Badge key={idx} label={app} variant="neutral" style={styles.appTag} />
                  ))}
                </View>
              </View>
            )}

            <View style={styles.contentBlock}>
              <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                Scientific Citations & Primary Sources ({rule.citations.length})
              </Text>
              {rule.citations.map(renderCitation)}
            </View>
          </View>
        )}
      </Card>
    );
  };

  const renderAppRule = ({ item }: { item: RuleEvaluationResult }) => {
    const { rule, fired, matchingPermissions, matchingTrackers, sharingAppCount } = item;
    const isExpanded = expandedRuleId === rule.id;

    return (
      <Card style={!fired ? styles.ruleContainerInactive : undefined}>
        <TouchableOpacity
          style={styles.ruleHeader}
          onPress={() => toggleExpand(rule.id)}
          activeOpacity={0.7}
        >
          <View style={styles.ruleTitleRow}>
            <Text style={[styles.ruleId, { color: colors.accent }]}>{rule.id}</Text>
            <View style={styles.badgeGroup}>
              {item.isPermissionOnly && (
                <Badge label="PERMISSION-ONLY" variant="moderate" useMono />
              )}
              {item.isEstimated && (
                <Badge label="ESTIMATED" variant="moderate" useMono />
              )}
              <Badge
                label={fired ? "RULE FIRED" : "INACTIVE"}
                variant={
                  fired
                    ? rule.severity === "safe"
                      ? "safe"
                      : item.isPermissionOnly || item.isEstimated
                      ? "moderate"
                      : "high"
                    : "neutral"
                }
                useMono
              />
              <Badge
                label={`${item.confidence.toUpperCase()}`}
                variant={item.confidence === "high" ? "safe" : "moderate"}
                useMono
              />
            </View>
          </View>

          <Text
            style={[
              styles.ruleTitle,
              { color: fired ? colors.foreground : colors.foregroundMuted },
            ]}
          >
            {rule.title}
          </Text>
          <Text style={[styles.inferredCategory, { color: colors.foregroundMuted }]}>
            {rule.inferredCategory}
          </Text>

          <View style={[styles.impactRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.statusDescription, { color: colors.foregroundMuted }]}>
              {fired
                ? `Matched ${matchingTrackers.length} tracker(s) & ${matchingPermissions.length} permission(s)`
                : "Required trigger criteria not met"}
            </Text>
            <Text style={[styles.expandChevron, { color: colors.accent }]}>
              {isExpanded ? "▲ Hide" : "▼ Details"}
            </Text>
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View
            style={[
              styles.expandedContent,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.surface2,
              },
            ]}
          >
            {fired && (
              <View style={styles.contentBlock}>
                <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                  Active Trigger Evidence
                </Text>
                {matchingTrackers.length > 0 && (
                  <View style={styles.triggerItem}>
                    <Text style={[styles.triggerSubLabel, { color: colors.foregroundMuted }]}>
                      Trackers:
                    </Text>
                    <Text style={[styles.triggerVal, { color: colors.accent }]}>
                      {matchingTrackers.join(", ")}
                    </Text>
                  </View>
                )}
                {matchingPermissions.length > 0 && (
                  <View style={styles.triggerItem}>
                    <Text style={[styles.triggerSubLabel, { color: colors.foregroundMuted }]}>
                      Permissions:
                    </Text>
                    <Text style={[styles.triggerVal, { color: colors.accent }]}>
                      {matchingPermissions.join(", ")}
                    </Text>
                  </View>
                )}
                {sharingAppCount > 1 && (
                  <View style={styles.triggerItem}>
                    <Text style={[styles.triggerSubLabel, { color: colors.foregroundMuted }]}>
                      Cross-App Presence:
                    </Text>
                    <Text style={[styles.triggerVal, { color: colors.accent }]}>
                      Embedded across {sharingAppCount} apps
                    </Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.contentBlock}>
              <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                Rationale
              </Text>
              <Text style={[styles.rationaleText, { color: colors.foreground }]}>
                {rule.rationale}
              </Text>
            </View>

            <View style={styles.contentBlock}>
              <Text style={[styles.blockLabel, { color: colors.foregroundSubtle }]}>
                Citations & Evidence ({rule.citations.length})
              </Text>
              {rule.citations.map(renderCitation)}
            </View>
          </View>
        )}
      </Card>
    );
  };

  return (
    <ScreenContainer isActive={isVisible}>
      <View style={styles.header}>
        <ScreenHeader
          title="Knowledge Base"
          subtitle={`Formal Inference Engine ${KNOWLEDGE_BASE_VERSION} • Updated ${KNOWLEDGE_BASE_LAST_UPDATED}`}
        />

        <View style={styles.segmentedRow}>
          <SegmentedControl
            options={[
              { label: `All Rules (${INFERENCE_RULES.length})`, value: "global" },
              { label: "Per-App Analysis", value: "per-app" },
            ]}
            selectedValue={viewMode}
            onValueChange={(val) => setViewMode(val as "global" | "per-app")}
          />
        </View>
      </View>

      {viewMode === "per-app" && apps.length > 0 && (
        <View style={[styles.appPickerSection, { borderBottomColor: colors.border }]}>
          <Text style={[styles.pickerLabel, { color: colors.foregroundSubtle }]}>
            SELECT AUDITED APPLICATION:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.appPickerContent}
          >
            {apps.map((app) => {
              const isSelected = activeApp?.packageName === app.packageName;
              return (
                <TouchableOpacity
                  key={app.packageName}
                  style={[
                    styles.appChip,
                    {
                      backgroundColor: isSelected ? colors.accentDim : colors.surface1,
                      borderColor: isSelected ? colors.accentBorder : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedAppPackage(app.packageName)}
                >
                  <AppIcon
                    packageName={app.packageName}
                    displayName={app.displayName}
                    iconUri={app.icon}
                    size={18}
                  />
                  <Text
                    style={[
                      styles.appChipText,
                      {
                        color: isSelected ? colors.accent : colors.foregroundMuted,
                        fontFamily: isSelected ? fonts.sansSemiBold : fonts.sansMedium,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {app.displayName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {viewMode === "global" ? (
        <FlatList
          data={globalRuleSummaries}
          keyExtractor={(item) => item.rule.id}
          renderItem={renderGlobalRule}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
        />
      ) : (
        <FlatList
          data={appEvaluationResults}
          keyExtractor={(item) => item.rule.id}
          renderItem={renderAppRule}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: bottomPadding },
          ]}
          ListHeaderComponent={
            activeApp ? (
              <Card
                style={styles.appOverviewWrapper}
                contentStyle={styles.appOverviewCard}
              >
                <View style={styles.appOverviewHeader}>
                  <AppIcon
                    packageName={activeApp.packageName}
                    displayName={activeApp.displayName}
                    iconUri={activeApp.icon}
                    size={38}
                  />
                  <View style={styles.appOverviewTextWrap}>
                    <Text style={[styles.appOverviewTitle, { color: colors.foreground }]}>
                      {activeApp.displayName}
                    </Text>
                    <Text style={[styles.appOverviewPkg, { color: colors.foregroundMuted }]}>
                      {activeApp.packageName}
                    </Text>
                  </View>
                </View>
                <View style={[styles.appOverviewMeta, { borderTopColor: colors.border }]}>
                  <Text style={[styles.overviewStat, { color: colors.foregroundSubtle }]}>
                    Trackers:{" "}
                    <Text style={[styles.monoStat, { color: colors.foreground }]}>
                      {activeApp.trackerCount}
                    </Text>
                  </Text>
                  <Text style={[styles.overviewStat, { color: colors.foregroundSubtle }]}>
                    Permissions:{" "}
                    <Text style={[styles.monoStat, { color: colors.foreground }]}>
                      {activeApp.permissions.filter((p) => p.granted).length}
                    </Text>
                  </Text>
                  <Text style={[styles.overviewStat, { color: colors.foregroundSubtle }]}>
                    Source:{" "}
                    <Text style={[styles.monoStat, { color: colors.foreground }]}>
                      {activeApp.source}
                    </Text>
                  </Text>
                </View>
              </Card>
            ) : null
          }
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  segmentedRow: {
    marginTop: spacing.sm,
  },
  appPickerSection: {
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerLabel: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
    marginBottom: spacing.xs / 2,
    letterSpacing: 0.8,
  },
  appPickerContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  appChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  appChipText: {
    fontSize: fontSizes.xs,
  },
  listContent: {
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  appOverviewWrapper: {
    marginBottom: spacing.xs,
  },
  appOverviewCard: {
    padding: spacing.cardPadding,
    gap: spacing.xs / 2,
  },
  appOverviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.xs / 2,
  },
  appOverviewTextWrap: {
    flex: 1,
    justifyContent: "center",
  },
  appOverviewTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
  },
  appOverviewPkg: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  appOverviewMeta: {
    flexDirection: "row",
    gap: spacing.lg,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  overviewStat: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  monoStat: {
    fontFamily: fonts.mono,
  },
  ruleContainerInactive: {
    opacity: 0.65,
  },
  ruleHeader: {
    padding: spacing.cardPadding,
    gap: spacing.xs,
  },
  ruleTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  ruleId: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xs,
  },
  badgeGroup: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  ruleTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
    marginTop: 2,
  },
  inferredCategory: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  impactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  impactText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  impactCount: {
    fontFamily: fonts.sansSemiBold,
  },
  statusDescription: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  expandChevron: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
  },
  expandedContent: {
    paddingHorizontal: spacing.cardPadding,
    paddingBottom: spacing.cardPadding,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  contentBlock: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  blockLabel: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.micro,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  rationaleText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
  tagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  appTag: {
    marginTop: 2,
  },
  triggerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: 2,
  },
  triggerSubLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.xs,
    minWidth: 80,
  },
  triggerVal: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
    flex: 1,
  },
  citationCard: {
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm,
    marginTop: spacing.xs / 2,
    gap: 4,
  },
  citationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  citationSource: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.caption,
  },
  citationTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
  },
  citationRelevance: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    lineHeight: 16,
  },
  citationUrl: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
    marginTop: 2,
  },
});
