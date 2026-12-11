import React from "react";
import { ScoreCard } from "../ui/ScoreCard";

export interface DashboardScoreCardProps {
  score: number;
  lastScanText: string;
  previousScore: number | null;
  delta: number;
  isScanning: boolean;
  onScanPress: () => void;
  isLoading?: boolean;
  isHeroMode?: boolean;
  heroContentOffsetY?: number;
  heroButtonOffsetY?: number;
}

export const DashboardScoreCard: React.FC<DashboardScoreCardProps> = ({
  score,
  lastScanText,
  previousScore,
  delta,
  isScanning,
  onScanPress,
  isLoading = false,
  isHeroMode = false,
  heroContentOffsetY = 0,
  heroButtonOffsetY = 0,
}) => {
  return (
    <ScoreCard
      score={score}
      variant="hero"
      isHeroMode={isHeroMode}
      lastScanText={lastScanText}
      previousScore={previousScore}
      delta={delta}
      actionLabel="Scan Now"
      onActionPress={onScanPress}
      isLoading={isLoading}
      isActionLoading={isScanning}
      heroContentOffsetY={heroContentOffsetY}
      heroButtonOffsetY={heroButtonOffsetY}
    />
  );
};
