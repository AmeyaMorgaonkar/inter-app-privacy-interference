import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { Badge } from "./Badge";
import { getRiskBadgeVariant, getRiskColor, getRiskLevel } from "../../constants/risk";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";

export interface ScoreCardProps {
  score: number;
  variant?: "card" | "hero";
  isHeroMode?: boolean;
  title?: string;
  subtitle?: string;
  lastScanText?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  invertGaugeColor?: boolean;
  badgeLabel?: string;
  badgeVariant?: "safe" | "moderate" | "high" | "neutral";
  previousScore?: number | null;
  delta?: number;
  isLoading?: boolean;
  isActionLoading?: boolean;
  /**
   * Visually lifts the hero content (score, risk badge, meta text) without
   * moving the action button or changing the spacing between those items.
   */
  heroContentOffsetY?: number;
  /** Nudges the hero action button up without affecting layout or other spacing. */
  heroButtonOffsetY?: number;
  style?: ViewStyle;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({
  score,
  variant = "card",
  isHeroMode = false,
  title = "Privacy Security Score",
  subtitle = "Based on cross-app tracker overlap",
  lastScanText = "Last scanned 5m ago",
  actionLabel,
  onActionPress,
  invertGaugeColor = false,
  badgeLabel,
  badgeVariant,
  previousScore,
  delta = 0,
  isLoading = false,
  isActionLoading = false,
  heroContentOffsetY = 0,
  heroButtonOffsetY = 0,
  style,
}) => {
  const { colors, isDark } = useTheme();

  const normalizedScore = Math.min(100, Math.max(0, score));
  const riskLevel = getRiskLevel(normalizedScore);
  const defaultBadgeVariant = getRiskBadgeVariant(normalizedScore);

  const gaugeColor = invertGaugeColor
    ? normalizedScore >= 70
      ? colors.danger
      : normalizedScore >= 40
        ? colors.warning
        : colors.accent
    : getRiskColor(normalizedScore);

  const size = 96;
  const strokeWidth = variant === "hero" ? 6 : 8;
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * normalizedScore) / 100;

  const textColor = isHeroMode ? colors.heroForeground : colors.foreground;
  const subtleColor = isHeroMode ? colors.heroSubtle : colors.foregroundSubtle;

  const btnBg = isHeroMode ? colors.heroForeground : colors.primaryButton;
  const btnTextColor = isHeroMode ? colors.heroBackground : colors.primaryButtonText;

  const renderDelta = () => {
    if (previousScore === null || delta === 0) {
      return (
        <View style={styles.deltaRow}>
          <Text style={[styles.metaText, { color: subtleColor }]} maxFontSizeMultiplier={1.2}>
            No change since last scan
          </Text>
        </View>
      );
    }
    if (delta < 0) {
      return (
        <View style={styles.deltaRow}>
          <View style={[styles.deltaChip, { backgroundColor: colors.accentDim }]}>
            <Feather name="arrow-down" size={11} color={colors.accent} />
            <Text style={[styles.deltaValue, { color: colors.accent }]}>
              {Math.abs(delta)}
            </Text>
          </View>
          <Text
            style={[styles.metaText, { color: subtleColor }]}
            maxFontSizeMultiplier={1.2}
          >
            since last scan
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.deltaRow}>
        <View style={[styles.deltaChip, { backgroundColor: colors.dangerDim }]}>
          <Feather name="arrow-up" size={11} color={colors.danger} />
          <Text style={[styles.deltaValue, { color: colors.danger }]}>
            {delta}
          </Text>
        </View>
        <Text
          style={[styles.metaText, { color: subtleColor }]}
          maxFontSizeMultiplier={1.2}
        >
          since last scan
        </Text>
      </View>
    );
  };

  if (variant === "hero") {
    return (
      <View style={[styles.heroContainer, style]}>
        <View
          style={[
            styles.heroInfoCol,
            heroContentOffsetY > 0 && {
              transform: [{ translateY: -heroContentOffsetY }],
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroScoreRow}>
              <Text
                style={[styles.heroScoreValue, { color: textColor }]}
                maxFontSizeMultiplier={1.15}
              >
                {isLoading ? "—" : normalizedScore}
              </Text>
              <Text
                style={[styles.heroScoreBase, { color: subtleColor }]}
                maxFontSizeMultiplier={1.15}
              >
                /100
              </Text>
            </View>

            <View style={styles.heroBadgeRow}>
              <Badge
                label={badgeLabel || `${riskLevel.toUpperCase()} RISK`}
                variant={badgeVariant || defaultBadgeVariant}
                useMono
              />
            </View>
          </View>

          <View style={styles.heroMetaCol}>
            {renderDelta()}
            <Text
              style={[styles.metaText, { color: subtleColor }]}
              maxFontSizeMultiplier={1.2}
            >
              {lastScanText}
            </Text>
          </View>
        </View>

        {actionLabel && onActionPress && (
          <TouchableOpacity
            onPress={onActionPress}
            activeOpacity={0.8}
            disabled={isActionLoading}
            style={[
              styles.primaryButton,
              { backgroundColor: btnBg },
              isActionLoading && styles.actionButtonDisabled,
              heroButtonOffsetY > 0 && {
                transform: [{ translateY: -heroButtonOffsetY }],
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Text style={[styles.primaryButtonText, { color: btnTextColor }]}>
              {isActionLoading ? "Scanning packages..." : actionLabel}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.infoContainer}>
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          <Text style={[styles.subtitle, { color: colors.foregroundMuted }]}>
            {subtitle}
          </Text>
          <Text style={[styles.lastScan, { color: colors.foregroundSubtle }]}>
            {lastScanText}
          </Text>
        </View>

        <View style={styles.gaugeContainer}>
          <Svg width={size} height={size}>
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={colors.gaugeTrack}
              strokeWidth={strokeWidth}
              fill="none"
            />
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={gaugeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
              transform={`rotate(-90 ${center} ${center})`}
            />
          </Svg>
          <View style={styles.scoreOverlay}>
            <Text style={[styles.scoreText, { color: gaugeColor }]}>
              {isLoading ? "…" : normalizedScore}
            </Text>
          </View>
        </View>
      </View>

      {actionLabel && onActionPress && (
        <TouchableOpacity
          onPress={onActionPress}
          activeOpacity={0.8}
          disabled={isActionLoading}
          style={[
            styles.primaryButton,
            { backgroundColor: btnBg },
            isActionLoading && styles.actionButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={[styles.primaryButtonText, { color: btnTextColor }]}>
            {isActionLoading ? "Scanning..." : actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.cardPadding,
  },
  heroContainer: {
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  heroInfoCol: {
    gap: spacing.xs,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  heroScoreRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
    marginTop: 2,
  },
  heroScoreValue: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.displayLarge,
    letterSpacing: -2,
    lineHeight: 74,
  },
  heroScoreBase: {
    fontFamily: fonts.monoMedium,
    fontSize: fontSizes.displaySub,
  },
  heroMetaCol: {
    gap: 4,
  },
  deltaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    flexWrap: "wrap",
    gap: 6,
  },
  deltaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.control,
  },
  deltaValue: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.caption,
  },
  metaText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
  },
  primaryButton: {
    height: 48,
    borderRadius: radii.button,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.eyebrow,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  infoContainer: {
    flex: 1,
    paddingRight: spacing.md,
  },
  title: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSizes.base,
    marginBottom: spacing.xs / 2,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    marginBottom: spacing.sm,
  },
  lastScan: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.xs,
  },
  gaugeContainer: {
    position: "relative",
    width: 96,
    height: 96,
    justifyContent: "center",
    alignItems: "center",
  },
  scoreOverlay: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
  scoreText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.xl,
  },
});
