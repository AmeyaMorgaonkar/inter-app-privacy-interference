import React, { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import {
  Circle,
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  Text as SvgText,
} from "react-native-svg";
import { ColorTokens, fonts } from "../../theme/tokens";
import { AppNode } from "../../types/graph";
import { getCachedAppIcon, loadAppIconCached } from "../../utils/appIconCache";
import { ZoomBand } from "./constants";

export interface AppGraphNodeProps {
  node: AppNode;
  x: number;
  y: number;
  radius: number;
  hitRadius: number;
  zoomBand: ZoomBand;
  colors: ColorTokens;
  isSelected?: boolean;
  isTopRisk?: boolean;
  isPinned?: boolean;
  onPress: (node: AppNode) => void;
}

const AppGraphNodeComponent: React.FC<AppGraphNodeProps> = ({
  node,
  x,
  y,
  radius,
  hitRadius,
  zoomBand,
  colors,
  isSelected = false,
  isTopRisk = false,
  isPinned = false,
  onPress,
}) => {
  const [resolvedIcon, setResolvedIcon] = useState<string | null>(() => {
    return node.iconUri || getCachedAppIcon(node.id);
  });

  useEffect(() => {
    if (zoomBand !== "near" || resolvedIcon || Platform.OS === "web") return;
    if (node.source === "simulated" || !node.installed) return;

    const existing = node.iconUri || getCachedAppIcon(node.id);
    if (existing) {
      setResolvedIcon(existing);
      return;
    }

    let mounted = true;
    loadAppIconCached(node.id)
      .then((uri) => {
        if (mounted && uri) {
          setResolvedIcon(uri);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [zoomBand, resolvedIcon, node.id, node.iconUri, node.source, node.installed]);

  const handlePress = useCallback(() => {
    onPress(node);
  }, [onPress, node]);

  const riskColor =
    node.riskScore >= 65
      ? colors.danger
      : node.riskScore >= 35
      ? colors.warning
      : colors.accent;

  const letter = (node.label || "?").charAt(0).toUpperCase();
  const clipId = `app-clip-${node.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  if (zoomBand === "far") {
    return (
      <G onPress={handlePress}>
        {hitRadius > radius && (
          <Circle cx={x} cy={y} r={hitRadius} fill="transparent" />
        )}
        <Circle
          cx={x}
          cy={y}
          r={radius}
          fill={colors.surface2}
          stroke={riskColor}
          strokeWidth={isPinned ? 2.8 : 2.2}
        />
      </G>
    );
  }

  if (zoomBand === "mid") {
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
            stroke={colors.accent}
            strokeWidth={2}
            fill="none"
            strokeDasharray="4, 3"
          />
        )}
        <Circle
          cx={x}
          cy={y}
          r={radius}
          fill={colors.surface2}
          stroke={riskColor}
          strokeWidth={2.5}
        />
        {isTopRisk && (
          <SvgText
            x={x}
            y={y + radius + 13}
            fill={isSelected ? colors.foreground : colors.foregroundMuted}
            fontSize={10}
            fontFamily={fonts.sansSemiBold}
            textAnchor="middle"
          >
            {node.label.length > 13 ? `${node.label.slice(0, 11)}…` : node.label}
          </SvgText>
        )}
      </G>
    );
  }

  const iconSize = Math.max(16, radius * 1.6);
  const iconR = iconSize / 2;

  return (
    <G onPress={handlePress}>
      <Circle cx={x} cy={y} r={hitRadius} fill="transparent" />

      {isSelected && (
        <Circle
          cx={x}
          cy={y}
          r={radius + 7}
          stroke={colors.accent}
          strokeWidth={2}
          fill="none"
          strokeDasharray="4, 3"
        />
      )}

      <Circle
        cx={x}
        cy={y}
        r={radius + 2.5}
        stroke={riskColor}
        strokeWidth={2.5}
        fill="none"
      />

      <Circle
        cx={x}
        cy={y}
        r={radius}
        fill={colors.surface2}
        stroke={isSelected ? colors.foreground : colors.borderStrong}
        strokeWidth={1}
      />

      {resolvedIcon ? (
        <>
          <Defs>
            <ClipPath id={clipId}>
              <Circle cx={x} cy={y} r={iconR} />
            </ClipPath>
          </Defs>
          <SvgImage
            x={x - iconR}
            y={y - iconR}
            width={iconSize}
            height={iconSize}
            href={{ uri: resolvedIcon }}
            clipPath={`url(#${clipId})`}
            preserveAspectRatio="xMidYMid slice"
          />
        </>
      ) : (
        <SvgText
          x={x}
          y={y + 4.5}
          fill={colors.foreground}
          fontSize={12}
          fontFamily={fonts.monoBold}
          textAnchor="middle"
        >
          {letter}
        </SvgText>
      )}

      <SvgText
        x={x}
        y={y + radius + 14}
        fill={isSelected ? colors.foreground : colors.foregroundMuted}
        fontSize={10}
        fontFamily={fonts.sansSemiBold}
        textAnchor="middle"
      >
        {node.label.length > 14 ? `${node.label.slice(0, 12)}…` : node.label}
      </SvgText>

      {node.isSystemApp && (
        <SvgText
          x={x}
          y={y - radius - 6}
          fill={colors.warning}
          fontSize={8}
          fontFamily={fonts.monoBold}
          textAnchor="middle"
        >
          SYSTEM
        </SvgText>
      )}

      {!node.isSystemApp && node.source === "simulated" && (
        <SvgText
          x={x}
          y={y - radius - 6}
          fill={colors.accent}
          fontSize={8}
          fontFamily={fonts.monoBold}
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
    prev.hitRadius === next.hitRadius &&
    prev.zoomBand === next.zoomBand &&
    prev.colors === next.colors &&
    prev.isSelected === next.isSelected &&
    prev.isTopRisk === next.isTopRisk &&
    prev.isPinned === next.isPinned &&
    prev.onPress === next.onPress &&
    prev.node.id === next.node.id &&
    prev.node.riskScore === next.node.riskScore &&
    prev.node.isSystemApp === next.node.isSystemApp
);
