import React, { useCallback } from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { ColorTokens, fonts } from "../../theme/tokens";
import { SdkNode } from "../../types/graph";
import { ZoomBand } from "./constants";

export interface SdkGraphNodeProps {
  node: SdkNode;
  x: number;
  y: number;
  radius: number;
  hitRadius: number;
  zoomBand: ZoomBand;
  colors: ColorTokens;
  isSelected?: boolean;
  onPress: (node: SdkNode) => void;
}

const SdkGraphNodeComponent: React.FC<SdkGraphNodeProps> = ({
  node,
  x,
  y,
  radius,
  hitRadius,
  zoomBand,
  colors,
  isSelected = false,
  onPress,
}) => {
  const handlePress = useCallback(() => {
    onPress(node);
  }, [onPress, node]);

  const isShared = node.appIds.length > 1;
  const isEstimated = node.isEstimated === true;
  const strokeColor = isSelected
    ? colors.accent
    : isEstimated || isShared
    ? colors.warning
    : colors.borderStrong;

  const fillColor = isSelected
    ? colors.surfaceHover
    : isEstimated
    ? colors.warningDim
    : isShared
    ? colors.surface2
    : colors.surface1;

  return (
    <G onPress={handlePress}>
      {hitRadius > radius && (
        <Circle cx={x} cy={y} r={hitRadius} fill="transparent" />
      )}

      {isSelected && (
        <Circle
          cx={x}
          cy={y}
          r={radius + 6}
          stroke={isEstimated ? colors.warning : colors.accent}
          strokeWidth={2}
          fill="none"
          strokeDasharray="3, 3"
        />
      )}

      <Circle
        cx={x}
        cy={y}
        r={radius}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={isShared || isEstimated ? 2 : 1.2}
        strokeDasharray={isEstimated ? "3, 2" : undefined}
      />

      <SvgText
        x={x}
        y={y + 4}
        fill={isShared ? colors.warning : colors.foregroundSubtle}
        fontSize={radius >= 24 ? 11 : 10}
        fontFamily={fonts.monoBold}
        textAnchor="middle"
      >
        {node.appIds.length}
      </SvgText>

      {zoomBand !== "far" && (
        <SvgText
          x={x}
          y={y + radius + 13}
          fill={isSelected ? colors.accent : colors.foreground}
          fontSize={9.5}
          fontFamily={fonts.monoMedium}
          textAnchor="middle"
        >
          {node.label.length > 16 ? `${node.label.slice(0, 14)}…` : node.label}
        </SvgText>
      )}

      {zoomBand === "near" && node.category && (
        <SvgText
          x={x}
          y={y + radius + 24}
          fill={colors.foregroundSubtle}
          fontSize={8}
          fontFamily={fonts.sans}
          textAnchor="middle"
        >
          {node.category.length > 18 ? `${node.category.slice(0, 16)}…` : node.category}
        </SvgText>
      )}
    </G>
  );
};

export const SdkGraphNode = React.memo(
  SdkGraphNodeComponent,
  (prev, next) =>
    prev.x === next.x &&
    prev.y === next.y &&
    prev.radius === next.radius &&
    prev.hitRadius === next.hitRadius &&
    prev.zoomBand === next.zoomBand &&
    prev.colors === next.colors &&
    prev.isSelected === next.isSelected &&
    prev.onPress === next.onPress &&
    prev.node.id === next.node.id &&
    prev.node.appIds.length === next.node.appIds.length
);
