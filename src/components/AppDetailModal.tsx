import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AppNode, CorrelationGraph } from "../types/graph";
import { MergedAppRecord } from "../types/merge";
import { Badge } from "./ui/Badge";
import { AppIcon } from "./common/AppIcon";
import { evaluateAppRules } from "../engine/inference";
import { fontSizes, fonts, radii, spacing, useTheme } from "../theme/tokens";

export interface AppDetailModalProps {
  visible: boolean;
  app: AppNode | MergedAppRecord | null;
  onClose: () => void;
  graph?: CorrelationGraph | null;
}

export const AppDetailModal: React.FC<AppDetailModalProps> = ({
  visible,
  app,
  onClose,
  graph,
}) => {
  const { colors } = useTheme();
  if (!app) return null;

  const displayName = "displayName" in app ? app.displayName : app.label;
  const packageName = "packageName" in app ? app.packageName : app.id;
  const icon = "icon" in app ? app.icon : app.iconUri;
  const riskScore = "riskScore" in app ? app.riskScore : undefined;
  const permissions = app.permissions || [];
  const trackers = "trackers" in app ? app.trackers : [];

  const riskBadgeVariant =
    (riskScore ?? 0) >= 65
      ? "high"
      : (riskScore ?? 0) >= 35
      ? "moderate"
      : "safe";

  const isExodusSource = app.source === "exodus";
  const inferenceResults = evaluateAppRules(app, graph).filter((r) => r.fired);

  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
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
                packageName={packageName}
                displayName={displayName}
                iconUri={icon}
                size={44}
              />
              <View style={styles.modalHeaderMeta}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.foregroundSubtle }]} numberOfLines={1}>
                  {packageName}
                </Text>
                <View style={styles.badgeRow}>
                  {riskScore !== undefined && (
                    <Badge
                      label={`RISK ${riskScore}/100`}
                      variant={riskBadgeVariant}
                      useMono
                    />
                  )}
                  <Badge
                    label={isExodusSource ? "EXODUS" : "DEVICE ONLY"}
                    variant={isExodusSource ? "safe" : "moderate"}
                    useMono
                  />
                </View>
              </View>
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={[styles.closeButtonText, { color: colors.foregroundMuted }]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScrollView} showsVerticalScrollIndicator={false}>
            <View style={styles.modalSection}>
              <Text style={[styles.modalSectionTitle, { color: colors.foregroundMuted }]}>
                Detected Trackers ({trackers.length})
              </Text>

              {trackers.length === 0 ? (
                <View
                  style={[
                    styles.fallbackNoticeCard,
                    {
                      backgroundColor: colors.surface2,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.emptySectionText, { color: colors.foregroundSubtle }]}>
                    {isExodusSource
                      ? "No known tracking SDKs embedded in this application."
                      : "Not indexed in Exodus database. Inferences below are evaluated in Permission-Only Fallback mode directly against device runtime permissions."}
                  </Text>
                </View>
              ) : (
                trackers.map((t) => {
                  let coOccurringApps: string[] = [];
                  if (graph) {
                    const sdk = graph.sdkNodes.find((s) => s.id === String(t.id));
                    if (sdk) {
                      coOccurringApps = sdk.appIds
                        .filter((pkg) => pkg !== packageName)
                        .map((pkg) => {
                          const otherApp = graph.appNodes.find((a) => a.id === pkg);
                          return otherApp?.label || pkg;
                        });
                    }
                  }

                  return (
                    <View
                      key={t.id}
                      style={[
                        styles.trackerCard,
                        {
                          backgroundColor: colors.surface2,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={styles.trackerHeaderRow}>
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
                        {t.isEstimated ? (
                          <Badge label="ESTIMATED (SIGNATURE)" variant="moderate" useMono />
                        ) : (
                          <Badge label={`ID: ${t.id}`} variant="neutral" useMono />
                        )}
                      </View>

                      {coOccurringApps.length > 0 && (
                        <View style={[styles.coOccurringContainer, { borderTopColor: colors.border }]}>
                          <Text style={[styles.coOccurringLabel, { color: colors.warning }]}>
                            Shared across {coOccurringApps.length} other app
                            {coOccurringApps.length > 1 ? "s" : ""}:
                          </Text>
                          <Text style={[styles.coOccurringApps, { color: colors.foregroundMuted }]}>
                            {coOccurringApps.join(", ")}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>

            <View style={styles.modalSection}>
              <Text style={[styles.modalSectionTitle, { color: colors.foregroundMuted }]}>
                Inference Engine Findings ({inferenceResults.length})
              </Text>

              {inferenceResults.length === 0 ? (
                <Text style={[styles.emptySectionText, { color: colors.foregroundSubtle }]}>
                  No inference triggers matched.
                </Text>
              ) : (
                inferenceResults.map((res) => (
                  <View
                    key={res.rule.id}
                    style={[
                      styles.findingCard,
                      {
                        backgroundColor: colors.surface2,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.findingHeader}>
                      <Text style={[styles.findingTitle, { color: colors.foreground }]}>
                        {res.rule.title}
                      </Text>
                      <Badge
                        label={
                          res.isPermissionOnly
                            ? "PERMISSION ONLY"
                            : res.isEstimated
                            ? "ESTIMATED"
                            : res.rule.severity.toUpperCase()
                        }
                        variant={
                          res.isPermissionOnly || res.isEstimated
                            ? "moderate"
                            : res.rule.severity === "high"
                            ? "high"
                            : res.rule.severity === "safe"
                            ? "safe"
                            : "moderate"
                        }
                        useMono
                      />
                    </View>
                    <Text style={[styles.findingCategory, { color: colors.foregroundSubtle }]}>
                      {res.rule.inferredCategory}
                    </Text>
                    <Text style={[styles.findingRationale, { color: colors.foregroundMuted }]}>
                      {res.rationale}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.modalSection}>
              <Text style={[styles.modalSectionTitle, { color: colors.foregroundMuted }]}>
                Declared Permissions ({permissions.length})
              </Text>

              {permissions.length === 0 ? (
                <Text style={[styles.emptySectionText, { color: colors.foregroundSubtle }]}>
                  No permissions requested.
                </Text>
              ) : (
                permissions.map((perm, index) => {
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
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    maxHeight: "88%",
    padding: spacing.lg,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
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
    gap: spacing.xs / 2,
  },
  modalTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
  },
  modalSubtitle: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  badgeRow: {
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.xs / 2,
  },
  closeButton: {
    padding: spacing.xs,
    marginLeft: spacing.sm,
  },
  closeButtonText: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.lg,
  },
  modalScrollView: {
    maxHeight: 480,
  },
  modalSection: {
    marginTop: spacing.lg,
  },
  modalSectionTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  emptySectionText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    paddingVertical: spacing.xs,
  },
  trackerCard: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  trackerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  trackerInfo: {
    flex: 1,
    paddingRight: spacing.sm,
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
  coOccurringContainer: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
  },
  coOccurringLabel: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.micro,
  },
  coOccurringApps: {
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
  fallbackNoticeCard: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  findingCard: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    gap: 4,
  },
  findingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  findingTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.xs,
    flex: 1,
    paddingRight: spacing.sm,
  },
  findingCategory: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.micro,
  },
  findingRationale: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    lineHeight: 16,
    marginTop: 2,
  },
});

