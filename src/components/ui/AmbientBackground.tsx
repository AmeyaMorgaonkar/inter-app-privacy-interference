import React, { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useSettingsStore } from "../../store/useSettingsStore";
import {
  ambientBackgroundTokens,
  gradientIntensityMultipliers,
  scaleGradientOpacity,
  useTheme,
} from "../../theme/tokens";

const AmbientBackgroundComponent: React.FC = () => {
  const { isDark } = useTheme();
  const glassEffects = useSettingsStore((s) => s.glassEffects);
  const gradientIntensity = useSettingsStore((s) => s.gradientIntensity);
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  if (glassEffects === "lite") {
    return null;
  }

  const palette = isDark
    ? ambientBackgroundTokens.dark
    : ambientBackgroundTokens.light;
  const multipliers = gradientIntensityMultipliers[gradientIntensity];
  const opacityScale = isDark ? multipliers.darkAmbient : multipliers.lightAmbient;
  const primaryId = `ambientPrimary-${safeId}`;
  const secondaryId = `ambientSecondary-${safeId}`;

  return (
    <View style={styles.container} pointerEvents="none">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient
            id={primaryId}
            cx={palette.primary.cx}
            cy={palette.primary.cy}
            rx={palette.primary.r}
            ry="50%"
            fx={palette.primary.cx}
            fy={palette.primary.cy}
          >
            {palette.primary.stops.map((stop, index) => (
              <Stop
                key={index}
                offset={stop.offset}
                stopColor={`rgb(${palette.primary.rgb})`}
                stopOpacity={scaleGradientOpacity(stop.alpha, opacityScale)}
              />
            ))}
          </RadialGradient>

          <RadialGradient
            id={secondaryId}
            cx={palette.secondary.cx}
            cy={palette.secondary.cy}
            rx={palette.secondary.r}
            ry="50%"
            fx={palette.secondary.cx}
            fy={palette.secondary.cy}
          >
            {palette.secondary.stops.map((stop, index) => (
              <Stop
                key={index}
                offset={stop.offset}
                stopColor={`rgb(${palette.secondary.rgb})`}
                stopOpacity={scaleGradientOpacity(stop.alpha, opacityScale)}
              />
            ))}
          </RadialGradient>
        </Defs>

        <Rect width="100%" height="100%" fill={`url(#${primaryId})`} />
        <Rect width="100%" height="100%" fill={`url(#${secondaryId})`} />
      </Svg>
    </View>
  );
};

export const AmbientBackground = React.memo(AmbientBackgroundComponent);

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
  },
});
