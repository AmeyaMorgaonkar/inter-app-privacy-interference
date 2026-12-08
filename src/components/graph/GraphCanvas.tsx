import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Line, Rect } from "react-native-svg";
import { computeGraphLayout } from "../../engine/layout";
import { fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";
import { AppNode, CorrelationGraph, SdkNode } from "../../types/graph";
import { AppGraphNode } from "./AppGraphNode";
import { SdkGraphNode } from "./SdkGraphNode";

export interface GraphCanvasProps {
  graph: CorrelationGraph;
  selectedNodeId?: string | null;
  onSelectApp: (app: AppNode) => void;
  onSelectSdk: (sdk: SdkNode) => void;
  onClearSelection?: () => void;
}

const MIN_SCALE = 0.35;
const MAX_SCALE = 3.5;
const DEFAULT_SCALE = 1.0;

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  graph,
  selectedNodeId,
  onSelectApp,
  onSelectSdk,
  onClearSelection,
}) => {
  const { colors } = useTheme();
  const [scale, setScale] = useState<number>(DEFAULT_SCALE);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const scaleRef = useRef<number>(DEFAULT_SCALE);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerSize = useRef<{ width: number; height: number }>({
    width: 400,
    height: 600,
  });

  const gestureStartPan = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const initialPinchDist = useRef<number | null>(null);
  const initialPinchScale = useRef<number>(DEFAULT_SCALE);
  const rafId = useRef<number | null>(null);
  const pendingUpdate = useRef<{ pan?: { x: number; y: number }; scale?: number } | null>(null);

  const scheduleUpdate = useCallback(
    (newPan?: { x: number; y: number }, newScale?: number) => {
      if (newPan) {
        pendingUpdate.current = { ...pendingUpdate.current, pan: newPan };
      }
      if (newScale !== undefined) {
        pendingUpdate.current = { ...pendingUpdate.current, scale: newScale };
      }

      if (rafId.current === null) {
        rafId.current = requestAnimationFrame(() => {
          rafId.current = null;
          if (pendingUpdate.current) {
            if (pendingUpdate.current.pan) {
              setPan(pendingUpdate.current.pan);
            }
            if (pendingUpdate.current.scale !== undefined) {
              setScale(pendingUpdate.current.scale);
            }
            pendingUpdate.current = null;
          }
        });
      }
    },
    []
  );

  const layout = useMemo(() => {
    return computeGraphLayout(graph, 800, 800);
  }, [graph]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (evt, gestureState) => {
          if (evt.nativeEvent.touches && evt.nativeEvent.touches.length >= 2) {
            return true;
          }
          return Math.hypot(gestureState.dx, gestureState.dy) > 8;
        },
        onMoveShouldSetPanResponderCapture: (evt, gestureState) => {
          if (evt.nativeEvent.touches && evt.nativeEvent.touches.length >= 2) {
            return true;
          }
          return Math.hypot(gestureState.dx, gestureState.dy) > 8;
        },
        onPanResponderGrant: (evt) => {
          gestureStartPan.current = { ...panRef.current };
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );
            initialPinchDist.current = dist;
            initialPinchScale.current = scaleRef.current;
          } else {
            initialPinchDist.current = null;
          }
        },
        onPanResponderMove: (evt, gestureState) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );

            if (!initialPinchDist.current) {
              initialPinchDist.current = dist;
              initialPinchScale.current = scaleRef.current;
              return;
            }

            if (initialPinchDist.current > 10) {
              const factor = dist / initialPinchDist.current;
              const nextScale = Math.min(
                MAX_SCALE,
                Math.max(MIN_SCALE, initialPinchScale.current * factor)
              );
              scaleRef.current = nextScale;
              scheduleUpdate(undefined, nextScale);
            }
          } else if (touches && touches.length === 1) {
            if (initialPinchDist.current !== null) {
              initialPinchDist.current = null;
              gestureStartPan.current = { ...panRef.current };
              return;
            }

            const screenWidth = containerSize.current.width || 400;
            const svgViewWidth = layout.bounds.width / scaleRef.current;
            const unitsPerPixel = svgViewWidth / screenWidth;

            const nextPanX = gestureStartPan.current.x + gestureState.dx * unitsPerPixel;
            const nextPanY = gestureStartPan.current.y + gestureState.dy * unitsPerPixel;
            panRef.current = { x: nextPanX, y: nextPanY };
            scheduleUpdate({ x: nextPanX, y: nextPanY }, undefined);
          }
        },
        onPanResponderRelease: () => {
          initialPinchDist.current = null;
        },
        onPanResponderTerminate: () => {
          initialPinchDist.current = null;
        },
      }),
    [layout.bounds.width, scheduleUpdate]
  );

  const zoomIn = useCallback(() => {
    const next = Math.min(MAX_SCALE, scaleRef.current * 1.25);
    scaleRef.current = next;
    setScale(next);
  }, []);

  const zoomOut = useCallback(() => {
    const next = Math.max(MIN_SCALE, scaleRef.current / 1.25);
    scaleRef.current = next;
    setScale(next);
  }, []);

  const resetZoom = useCallback(() => {
    scaleRef.current = DEFAULT_SCALE;
    panRef.current = { x: 0, y: 0 };
    setScale(DEFAULT_SCALE);
    setPan({ x: 0, y: 0 });
  }, []);

  const activeConnectedNodeIds = useMemo(() => {
    if (!selectedNodeId) return null;

    const set = new Set<string>();
    set.add(selectedNodeId);

    for (const edge of layout.edges) {
      if (edge.source.id === selectedNodeId) {
        set.add(edge.target.id);
      } else if (edge.target.id === selectedNodeId) {
        set.add(edge.source.id);
      }
    }
    return set;
  }, [selectedNodeId, layout.edges]);

  const viewWidth = layout.bounds.width / scale;
  const viewHeight = layout.bounds.height / scale;
  const centerX = layout.bounds.minX + layout.bounds.width / 2 - pan.x;
  const centerY = layout.bounds.minY + layout.bounds.height / 2 - pan.y;
  const minX = centerX - viewWidth / 2;
  const minY = centerY - viewHeight / 2;
  const viewBox = `${minX} ${minY} ${viewWidth} ${viewHeight}`;

  const showLabels = scale >= 0.65;
  const cullPad = 60;
  const cullMinX = minX - cullPad;
  const cullMaxX = minX + viewWidth + cullPad;
  const cullMinY = minY - cullPad;
  const cullMaxY = minY + viewHeight + cullPad;

  const isNodeVisible = (x: number, y: number, r: number) =>
    x + r >= cullMinX && x - r <= cullMaxX && y + r >= cullMinY && y - r <= cullMaxY;

  const isEdgeVisible = (x1: number, y1: number, x2: number, y2: number) => {
    const eMinX = Math.min(x1, x2);
    const eMaxX = Math.max(x1, x2);
    const eMinY = Math.min(y1, y2);
    const eMaxY = Math.max(y1, y2);
    return eMaxX >= cullMinX && eMinX <= cullMaxX && eMaxY >= cullMinY && eMinY <= cullMaxY;
  };

  return (
    <View
      style={[styles.container, { backgroundColor: colors.surface1 }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          containerSize.current = { width, height };
        }
      }}
      {...panResponder.panHandlers}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
      >
        <Rect
          x={minX - 2000}
          y={minY - 2000}
          width={viewWidth + 4000}
          height={viewHeight + 4000}
          fill="transparent"
          onPress={() => onClearSelection?.()}
        />

        {layout.edges.map((edge, idx) => {
          if (!isEdgeVisible(edge.source.x, edge.source.y, edge.target.x, edge.target.y)) {
            return null;
          }

          const isEstimated = Boolean(
            edge.isEstimated || (edge.target.data as SdkNode)?.isEstimated
          );

          const isEdgeHighlighted =
            selectedNodeId &&
            (edge.source.id === selectedNodeId || edge.target.id === selectedNodeId);

          const isEdgeDimmed = selectedNodeId && !isEdgeHighlighted;

          const strokeColor = isEdgeHighlighted
            ? isEstimated
              ? colors.warning
              : colors.accent
            : isEstimated
            ? colors.warningBorder
            : isEdgeDimmed
            ? colors.border
            : colors.borderStrong;

          return (
            <Line
              key={`edge-${idx}-${edge.source.id}-${edge.target.id}`}
              x1={edge.source.x}
              y1={edge.source.y}
              x2={edge.target.x}
              y2={edge.target.y}
              stroke={strokeColor}
              strokeWidth={isEdgeHighlighted ? 2.5 : isEstimated ? 1.5 : 1}
              strokeDasharray={
                isEstimated ||
                (edge.source.type === "app" &&
                  (edge.source.data as AppNode).source === "simulated")
                  ? "4, 3"
                  : undefined
              }
            />
          );
        })}

        {layout.nodes
          .filter((n) => n.type === "sdk" && isNodeVisible(n.x, n.y, n.radius))
          .map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isDimmed =
              Boolean(activeConnectedNodeIds) && !activeConnectedNodeIds?.has(node.id);

            return (
              <SdkGraphNode
                key={`sdk-${node.id}`}
                node={node.data as SdkNode}
                x={node.x}
                y={node.y}
                radius={node.radius}
                isSelected={isSelected}
                isDimmed={isDimmed}
                showLabel={showLabels}
                onPress={onSelectSdk}
              />
            );
          })}

        {layout.nodes
          .filter((n) => n.type === "app" && isNodeVisible(n.x, n.y, n.radius))
          .map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isDimmed =
              Boolean(activeConnectedNodeIds) && !activeConnectedNodeIds?.has(node.id);

            return (
              <AppGraphNode
                key={`app-${node.id}`}
                node={node.data as AppNode}
                x={node.x}
                y={node.y}
                radius={node.radius}
                isSelected={isSelected}
                isDimmed={isDimmed}
                showLabel={showLabels}
                onPress={onSelectApp}
              />
            );
          })}
      </Svg>

      <View
        style={[
          styles.zoomControlCluster,
          {
            backgroundColor: colors.surfaceBackdrop,
            borderColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.zoomButton}
          onPress={zoomIn}
          accessibilityLabel="Zoom in"
        >
          <Text style={[styles.zoomButtonText, { color: colors.foreground }]}>+</Text>
        </TouchableOpacity>

        <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          style={styles.zoomButton}
          onPress={zoomOut}
          accessibilityLabel="Zoom out"
        >
          <Text style={[styles.zoomButtonText, { color: colors.foreground }]}>−</Text>
        </TouchableOpacity>

        <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          style={styles.zoomButton}
          onPress={resetZoom}
          accessibilityLabel="Reset zoom to 100%"
        >
          <Text style={[styles.zoomResetIcon, { color: colors.accent }]}>⛶</Text>
        </TouchableOpacity>

        <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

        <View style={styles.zoomBadge}>
          <Text style={[styles.zoomBadgeText, { color: colors.foregroundSubtle }]}>
            {Math.round(scale * 100)}%
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },
  zoomControlCluster: {
    position: "absolute",
    right: spacing.md,
    bottom: 132,
    borderWidth: 1,
    borderRadius: radii.control,
    alignItems: "center",
    elevation: 0,
  },
  zoomButton: {
    width: 36,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomButtonText: {
    fontFamily: fonts.monoBold,
    fontSize: fontSizes.md,
    lineHeight: 18,
  },
  zoomResetIcon: {
    fontSize: fontSizes.sm,
  },
  zoomDivider: {
    width: "75%",
    height: 1,
  },
  zoomBadge: {
    paddingVertical: 2,
    paddingHorizontal: spacing.xs,
  },
  zoomBadgeText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.nano,
  },
});
