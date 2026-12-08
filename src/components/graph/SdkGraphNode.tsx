import React from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { colors, fonts } from "../../theme/tokens";
import { SdkNode } from "../../types/graph";

export interface SdkGraphNodeProps {
  node: SdkNode;
  x: number;
  y: number;
  radius: number;
  isSelected?: boolean;
  isDimmed?: boolean;
  showLabel?: boolean;
  onPress: (node: SdkNode) => void;
}

const SdkGraphNodeComponent: React.FC<SdkGraphNodeProps> = ({
  node,
  x,
  y,
  radius,
  isSelected = false,
  isDimmed = false,
  showLabel = true,
  onPress,
}) => {
  const isShared = node.appIds.length > 1;
  const isEstimated = node.isEstimated === true;
  const strokeColor = isSelected
    ? colors.accent
    : isEstimated
    ? colors.warning
    : isShared
    ? colors.warning
    : colors.borderStrong;

  const fillColor = isSelected
    ? colors.surfaceHover
    : isEstimated
    ? colors.warningDim
    : isShared
    ? colors.surface2
    : colors.surface1;

  const opacity = isDimmed ? 0.2 : 1;

  return (
    <G opacity={opacity} onPress={() => onPress(node)}>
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
        fontSize={10}
        fontFamily={fonts.monoBold}
        textAnchor="middle"
      >
        {node.appIds.length}
      </SvgText>

      {showLabel && (
        <SvgText
          x={x}
          y={y + radius + 13}
          fill={isSelected ? colors.accent : colors.foregroundSubtle}
          fontSize={9}
          fontFamily={fonts.mono}
          textAnchor="middle"
        >
          {node.label.length > 14 ? `${node.label.slice(0, 12)}…` : node.label}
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
    prev.isSelected === next.isSelected &&
    prev.isDimmed === next.isDimmed &&
    prev.showLabel === next.showLabel &&
    prev.node.id === next.node.id &&
    prev.node.appIds.length === next.node.appIds.length
);
