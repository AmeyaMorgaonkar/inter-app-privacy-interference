import { colors } from "../theme/tokens";

export const RISK_THRESHOLDS = {
  LOW_MAX: 33,
  MODERATE_MAX: 66,
  HIGH_MAX: 100,
} as const;

export type RiskLevel = "Low" | "Moderate" | "High";

export function getRiskLevel(score: number): RiskLevel {
  if (score <= RISK_THRESHOLDS.LOW_MAX) return "Low";
  if (score <= RISK_THRESHOLDS.MODERATE_MAX) return "Moderate";
  return "High";
}

export function getRiskColor(score: number): string {
  if (score <= RISK_THRESHOLDS.LOW_MAX) return colors.riskLow;
  if (score <= RISK_THRESHOLDS.MODERATE_MAX) return colors.riskModerate;
  return colors.riskHigh;
}

export function getRiskBadgeVariant(score: number): "safe" | "moderate" | "high" {
  if (score <= RISK_THRESHOLDS.LOW_MAX) return "safe";
  if (score <= RISK_THRESHOLDS.MODERATE_MAX) return "moderate";
  return "high";
}

