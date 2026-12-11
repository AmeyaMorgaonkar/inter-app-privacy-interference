import React from "react";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { fonts, useTheme } from "../../theme/tokens";

export type BrandMarkVariant = "wordmark" | "route";

interface BrandMarkProps {
  variant?: BrandMarkVariant;
  size?: number;
  inkColor?: string;
  accentColor?: string;
}

export const BrandMark = React.memo(function BrandMark({
  variant = "wordmark",
  size = 32,
  inkColor,
  accentColor,
}: BrandMarkProps) {
  const { colors } = useTheme();
  const ink = inkColor ?? colors.foreground;
  const routeColor = accentColor ?? colors.accent;

  if (variant === "route") {
    const height = Math.round(size * 0.44);
    return (
      <Svg width={size} height={height} viewBox="10 34 80 34" accessibilityLabel="SDK Map route mark">
        <Path
          d="M20 57 H42 L54 45 H80"
          fill="none"
          stroke={routeColor}
          strokeWidth={4.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={20} cy={57} r={5} fill={ink} />
        <Circle cx={80} cy={45} r={5} fill={ink} />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="SDK Map logo">
      <SvgText
        x={50}
        y={43}
        textAnchor="middle"
        fontFamily={fonts.sansBold}
        fontWeight="700"
        fontSize={16.5}
        letterSpacing={-0.5}
        fill={ink}
      >
        sdkmap
      </SvgText>
      <Path
        d="M20 67 H42 L54 59 H80"
        fill="none"
        stroke={routeColor}
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={20} cy={67} r={3.8} fill={ink} />
      <Circle cx={80} cy={59} r={3.8} fill={ink} />
    </Svg>
  );
});
