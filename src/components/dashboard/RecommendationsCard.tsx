import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { CardGroup } from "../ui/CardGroup";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface RecommendationItem {
  packageName: string;
  appName: string;
  scoreReduction: number;
  isSimulated?: boolean;
}

interface RecommendationsCardProps {
  recommendations: RecommendationItem[];
  onSimulateApp?: (packageName: string) => void;
  isLoading?: boolean;
}

const RecommendationsCardComponent: React.FC<RecommendationsCardProps> = ({
  recommendations,
  onSimulateApp,
  isLoading = false,
}) => {
  const { colors } = useTheme();

  return (
    <CardGroup
      title="What Would Help Most"
      subtitle="Predicted privacy impact of app changes"
    >
      <View style={styles.body}>
        {isLoading ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
              Simulating candidate reductions...
            </Text>
          </View>
        ) : recommendations.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.foregroundSubtle }]}>
              No single app removal produces a significant score reduction.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {recommendations.map((rec) => (
              <TouchableOpacity
                key={rec.packageName}
                onPress={() => onSimulateApp?.(rec.packageName)}
                activeOpacity={0.7}
                style={[
                  styles.recRow,
                  {
                    backgroundColor: colors.surface2,
                    borderColor: colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Removing ${rec.appName} lowers score by ~${rec.scoreReduction} points. Tap to simulate.`}
              >
                <View style={[styles.iconCircle, { backgroundColor: colors.accentDim }]}>
                  <Feather name="trending-down" size={16} color={colors.accent} />
                </View>

                <View style={styles.textWrap}>
                  <Text style={[styles.recText, { color: colors.foreground }]}>
                    Removing{" "}
                    <Text style={[styles.appName, { color: colors.foreground }]}>
                      {rec.appName}
                    </Text>{" "}
                    lowers score by{" "}
                    <Text style={[styles.deltaValue, { color: colors.accent }]}>
                      ~{rec.scoreReduction} pts
                    </Text>
                  </Text>
                </View>

                <View
                  style={[
                    styles.actionPill,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.actionText, { color: colors.foregroundMuted }]}>
                    {rec.isSimulated ? "Active" : "Simulate"}
                  </Text>
                  <Feather name="chevron-right" size={12} color={colors.foregroundMuted} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </CardGroup>
  );
};

export const RecommendationsCard = React.memo(RecommendationsCardComponent);

const styles = StyleSheet.create({
  body: {
    padding: spacing.cardPadding,
  },
  list: {
    gap: spacing.sm,
  },
  recRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radii.control + 4,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  textWrap: {
    flex: 1,
  },
  recText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    lineHeight: 18,
  },
  appName: {
    fontFamily: fonts.sansSemiBold,
  },
  deltaValue: {
    fontFamily: fonts.monoBold,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  actionText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSizes.caption,
  },
  emptyState: {
    paddingVertical: spacing.lg,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
});
