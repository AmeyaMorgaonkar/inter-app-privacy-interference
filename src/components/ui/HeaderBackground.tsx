import React, { useEffect, useId, useMemo, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  AppStateStatus,
  Easing,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { RISK_THRESHOLDS } from "../../constants/risk";
import { useSettingsStore } from "../../store/useSettingsStore";
import {
  gradientIntensityMultipliers,
  lightRadialGradientStops,
  radialGradientStops,
  scaleGradientOpacity,
  useTheme,
} from "../../theme/tokens";

export interface HeaderBackgroundProps {
  headerStyle: "green" | "dynamic" | "none";
  riskScore?: number;
  height?: number;
  wavesHeight?: number;
  enableWaves?: boolean;
  isHeroPanel?: boolean;
  isFocused?: boolean;
}

const HeaderBackgroundComponent: React.FC<HeaderBackgroundProps> = ({
  headerStyle,
  riskScore = 0,
  height = 360,
  wavesHeight,
  enableWaves = true,
  isHeroPanel = false,
  isFocused = true,
}) => {
  const { colors, isDark } = useTheme();
  const gradientIntensity = useSettingsStore((s) => s.gradientIntensity);
  const wave1Anim = useRef(new Animated.Value(0)).current;
  const wave2Anim = useRef(new Animated.Value(0)).current;
  const loop1Ref = useRef<Animated.CompositeAnimation | null>(null);
  const loop2Ref = useRef<Animated.CompositeAnimation | null>(null);
  const rawId = useId();
  const gradId = `radialHeaderGrad-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const activeGradConfig = useMemo(() => {
    if (headerStyle === "none") return null;
    const stopSet = isDark ? radialGradientStops : lightRadialGradientStops;
    if (headerStyle === "green") return stopSet.green;
    if (riskScore <= RISK_THRESHOLDS.LOW_MAX) return stopSet.green;
    if (riskScore <= RISK_THRESHOLDS.MODERATE_MAX) return stopSet.moderate;
    return stopSet.high;
  }, [headerStyle, riskScore, isDark]);

  useEffect(() => {
    if (headerStyle === "none" || !enableWaves || !isFocused) {
      loop1Ref.current?.stop();
      loop2Ref.current?.stop();
      return;
    }

    let isSubscribed = true;

    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!isSubscribed || reduceMotion) return;

      const anim1 = Animated.loop(
        Animated.timing(wave1Anim, {
          toValue: -300,
          duration: 18000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      const anim2 = Animated.loop(
        Animated.timing(wave2Anim, {
          toValue: -260,
          duration: 20000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      loop1Ref.current = anim1;
      loop2Ref.current = anim2;
      anim1.start();
      anim2.start();
    });

    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === "active" && isFocused) {
        loop1Ref.current?.start();
        loop2Ref.current?.start();
      } else {
        loop1Ref.current?.stop();
        loop2Ref.current?.stop();
      }
    };

    const sub = AppState.addEventListener("change", handleAppState);

    return () => {
      isSubscribed = false;
      loop1Ref.current?.stop();
      loop2Ref.current?.stop();
      sub.remove();
    };
  }, [headerStyle, enableWaves, isFocused, wave1Anim, wave2Anim]);

  if (headerStyle === "none" || !activeGradConfig) {
    return null;
  }

  const { rgb, stops } = activeGradConfig;
  const multipliers = gradientIntensityMultipliers[gradientIntensity];
  const opacityScale = isDark ? multipliers.darkHeader : multipliers.lightHeader;
  const boundedWavesHeight = Math.min(height, wavesHeight ?? height * 0.78);
  const waveStrokeColor = isDark || isHeroPanel ? colors.heroForeground : colors.foreground;
  const wave1Opacity = isDark || isHeroPanel ? 0.08 : 0.06;
  const wave2Opacity = isDark || isHeroPanel ? 0.05 : 0.04;

  return (
    <View
      style={[
        isHeroPanel ? styles.heroPanelContainer : styles.fullBleedContainer,
        { height },
      ]}
      pointerEvents="none"
    >
      <Svg width="100%" height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient
            id={gradId}
            cx="25%"
            cy="0%"
            rx="110%"
            ry="100%"
            fx="25%"
            fy="0%"
          >
            {stops.map((stop, i) => (
              <Stop
                key={i}
                offset={stop.offset}
                stopColor={`rgb(${rgb})`}
                stopOpacity={scaleGradientOpacity(stop.alpha, opacityScale)}
              />
            ))}
          </RadialGradient>
        </Defs>
        <Rect width="100%" height={height} fill={`url(#${gradId})`} />
      </Svg>

      {enableWaves && (
        <View
          style={[styles.wavesClipContainer, { height: boundedWavesHeight }]}
          pointerEvents="none"
        >
          <Animated.View
            renderToHardwareTextureAndroid
            style={[
              styles.waveLayer,
              {
                opacity: wave1Opacity,
                transform: [{ translateX: wave1Anim }],
              },
            ]}
          >
            <Svg
              width="900"
              height={boundedWavesHeight}
              viewBox={`0 0 900 ${boundedWavesHeight}`}
            >
              <Path
                d={`M 0 ${boundedWavesHeight * 0.42} Q 150 ${boundedWavesHeight * 0.28} 300 ${boundedWavesHeight * 0.42} T 600 ${boundedWavesHeight * 0.42} T 900 ${boundedWavesHeight * 0.42}`}
                fill="none"
                stroke={waveStrokeColor}
                strokeWidth={1.5}
              />
            </Svg>
          </Animated.View>

          <Animated.View
            renderToHardwareTextureAndroid
            style={[
              styles.waveLayer,
              {
                opacity: wave2Opacity,
                transform: [{ translateX: wave2Anim }],
              },
            ]}
          >
            <Svg
              width="900"
              height={boundedWavesHeight}
              viewBox={`0 0 900 ${boundedWavesHeight}`}
            >
              <Path
                d={`M 0 ${boundedWavesHeight * 0.60} Q 180 ${boundedWavesHeight * 0.74} 360 ${boundedWavesHeight * 0.60} T 720 ${boundedWavesHeight * 0.60} T 900 ${boundedWavesHeight * 0.60}`}
                fill="none"
                stroke={waveStrokeColor}
                strokeWidth={1.2}
              />
            </Svg>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

export const HeaderBackground = React.memo(HeaderBackgroundComponent);

const styles = StyleSheet.create({
  fullBleedContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
    overflow: "hidden",
  },
  heroPanelContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
    overflow: "hidden",
  },
  wavesClipContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  waveLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 900,
    height: "100%",
  },
});
