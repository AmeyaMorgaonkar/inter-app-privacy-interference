import React from "react";
import { Circle, G, Text as SvgText } from "react-native-svg";
import { colors, fonts } from "../../theme/tokens";
import { AppNode } from "../../types/graph";

export interface AppGraphNodeProps {
  node: AppNode;
  x: number;
  y: number;
  radius: number;
  isSelected?: boolean;
  isDimmed?: boolean;
  showLabel?: boolean;
  onPress: (node: AppNode) => void;
}

const AppGraphNodeComponent: React.FC<AppGraphNodeProps> = ({
  node,
  x,
  y,
  radius,
  isSelected = false,
  isDimmed = false,
  showLabel = true,
  onPress,
}) => {
  const riskColor =
    node.riskScore >= 65
      ? colors.danger
      : node.riskScore >= 35
      ? colors.warning
      : colors.accent;

  const letter = (node.label || "?").charAt(0).toUpperCase();
  const opacity = isDimmed ? 0.25 : 1;

  return (
    <G opacity={opacity} onPress={() => onPress(node)}>
      {isSelected && (
        <Circle
          cx={x}
          cy={y}
          r={radius + 8}
          stroke={colors.accent}
          strokeWidth={2}
          fill="none"
          strokeDasharray="4, 3"
        />
      )}

      <Circle
        cx={x}
        cy={y}
        r={radius + 3}
        stroke={riskColor}
        strokeWidth={3}
        fill="none"
      />

      <Circle
        cx={x}
        cy={y}
        r={radius}
        fill={colors.surface2}
        stroke={isSelected ? colors.foreground : colors.border}
        strokeWidth={1.5}
      />

      <SvgText
        x={x}
        y={y + 5}
        fill={colors.foreground}
        fontSize={14}
        fontFamily={fonts.monoBold}
        textAnchor="middle"
      >
        {letter}
      </SvgText>

      {showLabel && (
        <SvgText
          x={x}
          y={y + radius + 15}
          fill={isSelected ? colors.foreground : colors.foregroundMuted}
          fontSize={11}
          fontFamily={fonts.sansSemiBold}
          textAnchor="middle"
        >
          {node.label.length > 12 ? `${node.label.slice(0, 10)}…` : node.label}
        </SvgText>
      )}

      {node.source === "simulated" && (
        <SvgText
          x={x}
          y={y - radius - 6}
          fill={colors.accent}
          fontSize={8}
          fontFamily={fonts.mono}
          textAnchor="middle"
        >
          [SIM]
        </SvgText>
      )}
    </G>
  );
};

export const AppGraphNode = React.memo(
  AppGraphNodeComponent,
  (prev, next) =>
    prev.x === next.x &&
    prev.y === next.y &&
    prev.radius === next.radius &&
    prev.isSelected === next.isSelected &&
    prev.isDimmed === next.isDimmed &&
    prev.showLabel === next.showLabel &&
    prev.node.id === next.node.id &&
    prev.node.riskScore === next.node.riskScore
);
