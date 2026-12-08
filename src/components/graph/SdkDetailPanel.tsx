import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AppNode, CorrelationGraph, SdkNode } from "../../types/graph";
import { AppIcon } from "../common/AppIcon";
import { Badge } from "../ui/Badge";
import { CardGroup } from "../ui/CardGroup";
import { ListRow } from "../ui/ListRow";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface SdkDetailPanelProps {
  visible: boolean;
  sdk: SdkNode | null;
  graph: CorrelationGraph | null;
  onClose: () => void;
  onSelectApp?: (app: AppNode) => void;
}

export const SdkDetailPanel: React.FC<SdkDetailPanelProps> = ({
  visible,
  sdk,
  graph,
  onClose,
  onSelectApp,
}) => {
  const { colors } = useTheme();
  if (!sdk) return null;

  const embeddingApps: AppNode[] = graph
    ? graph.appNodes.filter((app) => sdk.appIds.includes(app.id))
    : [];

  const isCrossAppHub = sdk.appIds.length > 1;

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
            <View style={styles.modalHeaderMeta}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {sdk.label}
              </Text>
              <Text style={[styles.modalSubtitle, { color: colors.foregroundMuted }]}>
                Vendor:{" "}
                <Text style={[styles.monoValue, { color: colors.accent }]}>
                  {sdk.vendor}
                </Text>
              </Text>
              <View style={styles.badgeRow}>
                {sdk.isEstimated && (
                  <Badge
                    label="ESTIMATED (SIGNATURE)"
                    variant="moderate"
                    useMono
                  />
                )}
                <Badge
                  label={sdk.category.toUpperCase()}
                  variant={isCrossAppHub ? "moderate" : "neutral"}
                  useMono
                />
                <Badge
                  label={`${sdk.appIds.length} EMBEDDING APP${sdk.appIds.length > 1 ? "S" : ""}`}
                  variant={isCrossAppHub ? "high" : "safe"}
                  useMono
                />
              </View>
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={[styles.closeButtonText, { color: colors.foregroundMuted }]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScrollView} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.inferenceCard,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.borderStrong,
                },
              ]}
            >
              <Text style={[styles.inferenceTitle, { color: colors.warning }]}>
                {isCrossAppHub
                  ? "Cross-App Tracking Hub Detected"
                  : "Isolated Tracker Instance"}
              </Text>
              <Text style={[styles.inferenceBody, { color: colors.foregroundMuted }]}>
                {isCrossAppHub
                  ? `${sdk.vendor} maintains active client SDK instances inside ${sdk.appIds.length} separate applications on this device. By collecting advertising identifiers, device fingerprints, and network signatures across these apps, this single provider can correlate behavior, interests, and usage patterns across disparate domains.`
                  : `This SDK is only present in one installed application. Because no other installed application shares this tracker, cross-app correlation cannot be formed on-device by this provider.`}
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foregroundMuted }]}>
                Embedding Applications ({embeddingApps.length})
              </Text>

              <CardGroup>
                {embeddingApps.map((app) => {
                  const badgeVariant =
                    app.riskScore >= 65
                      ? "high"
                      : app.riskScore >= 35
                      ? "moderate"
                      : "safe";

                  return (
                    <ListRow
                      key={app.id}
                      title={app.label}
                      subtitle={app.id}
                      useMonoSubtitle
                      leftIcon={
                        <AppIcon
                          packageName={app.id}
                          displayName={app.label}
                          iconUri={app.iconUri}
                          size={32}
                        />
                      }
                      rightElement={
                        <Badge
                          label={`RISK ${app.riskScore}`}
                          variant={badgeVariant}
                          useMono
                        />
                      }
                      onPress={() => {
                        onClose();
                        onSelectApp?.(app);
                      }}
                    />
                  );
                })}
              </CardGroup>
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
    maxHeight: "85%",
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
  modalHeaderMeta: {
    flex: 1,
    gap: spacing.xs / 2,
  },
  modalTitle: {
    fontFamily: fonts.sansBold,
    fontSize: fontSizes.base,
  },
  modalSubtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  monoValue: {
    fontFamily: fonts.mono,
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
    maxHeight: 450,
  },
  inferenceCard: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.md,
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  inferenceTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
  },
  inferenceBody: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    lineHeight: 18,
  },
  section: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.sm,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
});

