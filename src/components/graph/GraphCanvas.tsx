import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  SharedValue,
  runOnJS,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import {
  GraphLayoutEdge,
  GraphLayoutNode,
  GraphLayoutResult,
} from "../../engine/layout";
import { ColorTokens, fontSizes, fonts, radii, spacing, useTheme } from "../../theme/tokens";
import { AppNode, CorrelationGraph, SdkNode } from "../../types/graph";
import { AppGraphNode } from "./AppGraphNode";
import { SdkGraphNode } from "./SdkGraphNode";
import {
  CULL_NODE_THRESHOLD,
  DEFAULT_ZOOM,
  DIMMED_EDGE_OPACITY,
  DIMMED_LAYER_OPACITY,
  FOCUSED_EDGE_OPACITY,
  FOCUS_TARGET_ZOOM,
  MAX_ZOOM,
  MIN_NEAR_TOUCH_TARGET_DP,
  MIN_ZOOM,
  REST_EDGE_OPACITY,
  TOP_RISK_MID_LABEL_COUNT,
  ZOOM_BAND_FAR_MAX,
  ZOOM_BAND_MID_MAX,
  ZOOM_STEP_FACTOR,
  ZoomBand,
} from "./constants";

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface GraphCanvasHandle {
  focusOnNode: (nodeId: string) => void;
  resetView: () => void;
}

export interface GraphCanvasProps {
  graph: CorrelationGraph;
  layout: GraphLayoutResult;
  pinnedIds?: Set<string>;
  selectedNodeId?: string | null;
  viewportPaddingTop?: number;
  viewportPaddingBottom?: number;
  onSelectApp: (app: AppNode) => void;
  onSelectSdk: (sdk: SdkNode) => void;
  onClearSelection?: () => void;
}

interface VisibleSvgBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface EdgeCategoryBatch {
  categoryKey: string;
  isUncategorized: boolean;
  d: string;
  paletteIndex: number;
}

function getZoomBandWorklet(z: number): ZoomBand {
  "worklet";
  if (z < ZOOM_BAND_FAR_MAX) return "far";
  if (z < ZOOM_BAND_MID_MAX) return "mid";
  return "near";
}

function clampWorklet(val: number, min: number, max: number): number {
  "worklet";
  return Math.min(max, Math.max(min, val));
}

function formatEdgeSegment(edge: GraphLayoutEdge): string {
  const x1 = Math.round(edge.source.x * 10) / 10;
  const y1 = Math.round(edge.source.y * 10) / 10;
  const x2 = Math.round(edge.target.x * 10) / 10;
  const y2 = Math.round(edge.target.y * 10) / 10;
  return `M${x1} ${y1}L${x2} ${y2}`;
}

function normalizeCategoryKey(rawCategory: string | undefined): {
  key: string;
  isUncategorized: boolean;
} {
  const trimmed = (rawCategory || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "uncategorized") {
    return { key: "__uncategorized__", isUncategorized: true };
  }
  return { key: trimmed, isUncategorized: false };
}

function buildCategoryColorIndexMap(edges: GraphLayoutEdge[]): Map<string, number> {
  const categories = new Set<string>();
  for (const edge of edges) {
    const sdk = edge.target.data as SdkNode;
    const { key, isUncategorized } = normalizeCategoryKey(sdk.category);
    if (!isUncategorized) {
      categories.add(key);
    }
  }
  const sorted = Array.from(categories).sort((a, b) => a.localeCompare(b));
  const map = new Map<string, number>();
  for (let i = 0; i < sorted.length; i++) {
    map.set(sorted[i], i);
  }
  return map;
}

function batchEdgesByCategory(
  edges: GraphLayoutEdge[],
  colorIndexMap: Map<string, number>
): EdgeCategoryBatch[] {
  const segmentMap = new Map<string, { isUncategorized: boolean; parts: string[] }>();

  for (const edge of edges) {
    const sdk = edge.target.data as SdkNode;
    const { key, isUncategorized } = normalizeCategoryKey(sdk.category);
    let entry = segmentMap.get(key);
    if (!entry) {
      entry = { isUncategorized, parts: [] };
      segmentMap.set(key, entry);
    }
    entry.parts.push(formatEdgeSegment(edge));
  }

  const batches: EdgeCategoryBatch[] = [];
  for (const [categoryKey, entry] of segmentMap.entries()) {
    if (entry.parts.length === 0) continue;
    batches.push({
      categoryKey,
      isUncategorized: entry.isUncategorized,
      d: entry.parts.join(""),
      paletteIndex: entry.isUncategorized ? -1 : (colorIndexMap.get(categoryKey) ?? 0),
    });
  }
  return batches;
}

interface BatchedEdgePathProps {
  d: string;
  color: string;
  fitScale: number;
  zoom: SharedValue<number>;
  opacityValue: SharedValue<number>;
  apparentWidthDp: number;
}

const BatchedEdgePath = React.memo<BatchedEdgePathProps>(
  ({ d, color, fitScale, zoom, opacityValue, apparentWidthDp }) => {
    const animatedProps = useAnimatedProps(() => {
      const scale = Math.max(0.05, fitScale * zoom.value);
      return {
        strokeWidth: apparentWidthDp / scale,
        strokeOpacity: opacityValue.value,
      };
    }, [fitScale, apparentWidthDp]);

    return (
      <AnimatedPath
        d={d}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        animatedProps={animatedProps}
      />
    );
  }
);

interface BaseGraphLayerProps {
  layout: GraphLayoutResult;
  zoomBand: ZoomBand;
  colors: ColorTokens;
  hitRadiusApp: number;
  hitRadiusSdk: number;
  topRiskAppIds: Set<string>;
  pinnedIds?: Set<string>;
  visibleBounds: VisibleSvgBounds | null;
  onSelectApp: (app: AppNode) => void;
  onSelectSdk: (sdk: SdkNode) => void;
}

const BaseGraphLayer = React.memo<BaseGraphLayerProps>(
  ({
    layout,
    zoomBand,
    colors,
    hitRadiusApp,
    hitRadiusSdk,
    topRiskAppIds,
    pinnedIds,
    visibleBounds,
    onSelectApp,
    onSelectSdk,
  }) => {
    const isVisibleNode = (n: GraphLayoutNode): boolean => {
      if (!visibleBounds || zoomBand === "far") return true;
      const pad = n.radius + 40;
      return (
        n.x + pad >= visibleBounds.minX &&
        n.x - pad <= visibleBounds.maxX &&
        n.y + pad >= visibleBounds.minY &&
        n.y - pad <= visibleBounds.maxY
      );
    };

    return (
      <G>
        {layout.pinnedStripBounds && (
          <G>
            <Rect
              x={layout.pinnedStripBounds.x}
              y={layout.pinnedStripBounds.y}
              width={layout.pinnedStripBounds.width}
              height={layout.pinnedStripBounds.height}
              rx={14}
              ry={14}
              fill={colors.surface2}
              fillOpacity={0.55}
              stroke={colors.borderStrong}
              strokeWidth={1}
              strokeDasharray="4, 3"
            />
            <SvgText
              x={layout.pinnedStripBounds.x + layout.pinnedStripBounds.width / 2}
              y={layout.pinnedStripBounds.y + 18}
              fill={colors.foregroundSubtle}
              fontSize={9}
              fontFamily={fonts.monoMedium}
              textAnchor="middle"
            >
              NO TRACKER CONNECTIONS (TOP RISK)
            </SvgText>
          </G>
        )}

        {layout.nodes.map((node) => {
          if (!isVisibleNode(node)) return null;
          if (node.type === "sdk") {
            return (
              <SdkGraphNode
                key={`sdk-${node.id}`}
                node={node.data as SdkNode}
                x={node.x}
                y={node.y}
                radius={node.radius}
                hitRadius={Math.max(node.radius + 4, hitRadiusSdk)}
                zoomBand={zoomBand}
                colors={colors}
                onPress={onSelectSdk}
              />
            );
          }

          return (
            <AppGraphNode
              key={`app-${node.id}`}
              node={node.data as AppNode}
              x={node.x}
              y={node.y}
              radius={node.radius}
              hitRadius={Math.max(node.radius + 4, hitRadiusApp)}
              zoomBand={zoomBand}
              colors={colors}
              isTopRisk={topRiskAppIds.has(node.id)}
              isPinned={pinnedIds?.has(node.id)}
              onPress={onSelectApp}
            />
          );
        })}
      </G>
    );
  }
);

interface FocusedOverlayLayerProps {
  selectedNodeId: string;
  layout: GraphLayoutResult;
  colorIndexMap: Map<string, number>;
  zoomBand: ZoomBand;
  colors: ColorTokens;
  chartPalette: readonly string[];
  fitScale: number;
  zoom: SharedValue<number>;
  focusedEdgeOpacity: SharedValue<number>;
  hitRadiusApp: number;
  hitRadiusSdk: number;
  topRiskAppIds: Set<string>;
  pinnedIds?: Set<string>;
  onSelectApp: (app: AppNode) => void;
  onSelectSdk: (sdk: SdkNode) => void;
}

const FocusedOverlayLayer = React.memo<FocusedOverlayLayerProps>(
  ({
    selectedNodeId,
    layout,
    colorIndexMap,
    zoomBand,
    colors,
    chartPalette,
    fitScale,
    zoom,
    focusedEdgeOpacity,
    hitRadiusApp,
    hitRadiusSdk,
    topRiskAppIds,
    pinnedIds,
    onSelectApp,
    onSelectSdk,
  }) => {
    const { focusedBatches, highlightedNodes } = useMemo(() => {
      const connectedEdges: GraphLayoutEdge[] = [];
      const connectedNodeIds = new Set<string>([selectedNodeId]);

      for (const edge of layout.edges) {
        if (edge.source.id === selectedNodeId) {
          connectedEdges.push(edge);
          connectedNodeIds.add(edge.target.id);
        } else if (edge.target.id === selectedNodeId) {
          connectedEdges.push(edge);
          connectedNodeIds.add(edge.source.id);
        }
      }

      return {
        focusedBatches: batchEdgesByCategory(connectedEdges, colorIndexMap),
        highlightedNodes: layout.nodes.filter((n) => connectedNodeIds.has(n.id)),
      };
    }, [selectedNodeId, layout.edges, layout.nodes, colorIndexMap]);

    return (
      <G>
        {focusedBatches.map((batch) => {
          const strokeColor = batch.isUncategorized
            ? colors.edgeNeutral
            : chartPalette[batch.paletteIndex % chartPalette.length];
          return (
            <BatchedEdgePath
              key={`fbatch-${batch.categoryKey}`}
              d={batch.d}
              color={strokeColor}
              fitScale={fitScale}
              zoom={zoom}
              opacityValue={focusedEdgeOpacity}
              apparentWidthDp={1.5}
            />
          );
        })}

        {highlightedNodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          if (node.type === "sdk") {
            return (
              <SdkGraphNode
                key={`fsdk-${node.id}`}
                node={node.data as SdkNode}
                x={node.x}
                y={node.y}
                radius={node.radius}
                hitRadius={Math.max(node.radius + 4, hitRadiusSdk)}
                zoomBand={zoomBand}
                colors={colors}
                isSelected={isSelected}
                onPress={onSelectSdk}
              />
            );
          }

          return (
            <AppGraphNode
              key={`fapp-${node.id}`}
              node={node.data as AppNode}
              x={node.x}
              y={node.y}
              radius={node.radius}
              hitRadius={Math.max(node.radius + 4, hitRadiusApp)}
              zoomBand={zoomBand}
              colors={colors}
              isSelected={isSelected}
              isTopRisk={topRiskAppIds.has(node.id) || isSelected}
              isPinned={pinnedIds?.has(node.id)}
              onPress={onSelectApp}
            />
          );
        })}
      </G>
    );
  }
);

export const GraphCanvas = forwardRef<GraphCanvasHandle, GraphCanvasProps>(
  (
    {
      graph,
      layout,
      pinnedIds,
      selectedNodeId = null,
      viewportPaddingTop = 0,
      viewportPaddingBottom = 0,
      onSelectApp,
      onSelectSdk,
      onClearSelection,
    },
    ref
  ) => {
    const { colors, chartPalette } = useTheme();
    const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
      width: 360,
      height: 520,
    });
    const [zoomBand, setZoomBand] = useState<ZoomBand>("far");
    const [settledBounds, setSettledBounds] = useState<VisibleSvgBounds | null>(null);

    const shouldCull = layout.nodes.length > CULL_NODE_THRESHOLD;

    const { fitScale, svgRenderW, svgRenderH, bitmapScale, baseOffsetY } = useMemo(() => {
      const availW = Math.max(120, containerSize.width - spacing.md * 2);
      const availH = Math.max(
        120,
        containerSize.height - viewportPaddingTop - viewportPaddingBottom
      );
      const scaleX = availW / Math.max(1, layout.bounds.width);
      const scaleY = availH / Math.max(1, layout.bounds.height);
      const fs = Math.min(scaleX, scaleY);
      const renderW = Math.max(1, layout.bounds.width * fs);
      const renderH = Math.max(1, layout.bounds.height * fs);
      const maxDim = Math.max(renderW, renderH);
      const bScale =
        Platform.OS === "web" ? 1 : Math.max(1, Math.min(3, 1800 / Math.max(1, maxDim)));
      const offsetY = (viewportPaddingTop - viewportPaddingBottom) / 2;

      return {
        fitScale: fs,
        svgRenderW: renderW * bScale,
        svgRenderH: renderH * bScale,
        bitmapScale: bScale,
        baseOffsetY: offsetY,
      };
    }, [
      containerSize.width,
      containerSize.height,
      viewportPaddingTop,
      viewportPaddingBottom,
      layout.bounds.width,
      layout.bounds.height,
    ]);

    const { colorIndexMap, edgeBatches } = useMemo(() => {
      const idxMap = buildCategoryColorIndexMap(layout.edges);
      return {
        colorIndexMap: idxMap,
        edgeBatches: batchEdgesByCategory(layout.edges, idxMap),
      };
    }, [layout]);

    const zoom = useSharedValue(DEFAULT_ZOOM);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(baseOffsetY);
    const restEdgeOpacity = useSharedValue(REST_EDGE_OPACITY);
    const focusedEdgeOpacity = useSharedValue(FOCUSED_EDGE_OPACITY);

    const startZoom = useSharedValue(DEFAULT_ZOOM);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);
    const focalOffsetX = useSharedValue(0);
    const focalOffsetY = useSharedValue(0);

    useEffect(() => {
      if (selectedNodeId) {
        restEdgeOpacity.value = withTiming(DIMMED_EDGE_OPACITY, { duration: 180 });
        focusedEdgeOpacity.value = withTiming(FOCUSED_EDGE_OPACITY, { duration: 180 });
      } else {
        restEdgeOpacity.value = withTiming(REST_EDGE_OPACITY, { duration: 180 });
      }
    }, [selectedNodeId, restEdgeOpacity, focusedEdgeOpacity]);

    const prevLayoutHash = React.useRef<string>("");
    useEffect(() => {
      if (prevLayoutHash.current !== layout.hash) {
        prevLayoutHash.current = layout.hash;
        zoom.value = DEFAULT_ZOOM;
        translateX.value = 0;
        translateY.value = baseOffsetY;
        setZoomBand("far");
        setSettledBounds(null);
      }
    }, [layout.hash, baseOffsetY, zoom, translateX, translateY]);

    const updateSettledViewport = useCallback(
      (tx: number, ty: number, z: number) => {
        if (!shouldCull) {
          setSettledBounds(null);
          return;
        }
        const boundsCenterX = layout.bounds.minX + layout.bounds.width / 2;
        const boundsCenterY = layout.bounds.minY + layout.bounds.height / 2;
        const halfSvgW = containerSize.width / (2 * Math.max(0.05, fitScale * z));
        const halfSvgH = containerSize.height / (2 * Math.max(0.05, fitScale * z));
        const viewCenterX = boundsCenterX - tx / Math.max(0.05, fitScale * z);
        const viewCenterY = boundsCenterY - ty / Math.max(0.05, fitScale * z);

        setSettledBounds({
          minX: viewCenterX - halfSvgW - 40,
          maxX: viewCenterX + halfSvgW + 40,
          minY: viewCenterY - halfSvgH - 40,
          maxY: viewCenterY + halfSvgH + 40,
        });
      },
      [
        shouldCull,
        containerSize.width,
        containerSize.height,
        fitScale,
        layout.bounds.minX,
        layout.bounds.minY,
        layout.bounds.width,
        layout.bounds.height,
      ]
    );

    useAnimatedReaction(
      () => getZoomBandWorklet(zoom.value),
      (nextBand, prevBand) => {
        if (nextBand !== prevBand) {
          runOnJS(setZoomBand)(nextBand);
        }
      },
      []
    );

    const resetView = useCallback(() => {
      zoom.value = withTiming(DEFAULT_ZOOM, { duration: 260 });
      translateX.value = withTiming(0, { duration: 260 });
      translateY.value = withTiming(baseOffsetY, { duration: 260 });
      if (shouldCull) {
        updateSettledViewport(0, baseOffsetY, DEFAULT_ZOOM);
      }
    }, [zoom, translateX, translateY, baseOffsetY, shouldCull, updateSettledViewport]);

    const focusOnNode = useCallback(
      (nodeId: string) => {
        const target = layout.nodes.find((n) => n.id === nodeId);
        if (!target) return;

        const targetZoom = Math.max(FOCUS_TARGET_ZOOM, ZOOM_BAND_MID_MAX + 0.3);
        const boundsCenterX = layout.bounds.minX + layout.bounds.width / 2;
        const boundsCenterY = layout.bounds.minY + layout.bounds.height / 2;
        const dx = (target.x - boundsCenterX) * fitScale;
        const dy = (target.y - boundsCenterY) * fitScale;

        const nextTx = -dx * targetZoom;
        const nextTy = -dy * targetZoom + baseOffsetY;

        zoom.value = withTiming(targetZoom, { duration: 320 });
        translateX.value = withTiming(nextTx, { duration: 320 });
        translateY.value = withTiming(nextTy, { duration: 320 });
        if (shouldCull) {
          updateSettledViewport(nextTx, nextTy, targetZoom);
        }
      },
      [
        layout.nodes,
        layout.bounds.minX,
        layout.bounds.minY,
        layout.bounds.width,
        layout.bounds.height,
        fitScale,
        baseOffsetY,
        zoom,
        translateX,
        translateY,
        shouldCull,
        updateSettledViewport,
      ]
    );

    useImperativeHandle(
      ref,
      () => ({
        focusOnNode,
        resetView,
      }),
      [focusOnNode, resetView]
    );

    const zoomByFactor = useCallback(
      (factor: number) => {
        const nextZ = clampWorklet(zoom.value * factor, MIN_ZOOM, MAX_ZOOM);
        const ratio = nextZ / Math.max(0.01, zoom.value);
        const nextTx = translateX.value * ratio;
        const nextTy = (translateY.value - baseOffsetY) * ratio + baseOffsetY;

        zoom.value = withTiming(nextZ, { duration: 200 });
        translateX.value = withTiming(nextTx, { duration: 200 });
        translateY.value = withTiming(nextTy, { duration: 200 });
        if (shouldCull) {
          updateSettledViewport(nextTx, nextTy, nextZ);
        }
      },
      [zoom, translateX, translateY, baseOffsetY, shouldCull, updateSettledViewport]
    );

    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .minDistance(6)
          .onStart(() => {
            startX.value = translateX.value;
            startY.value = translateY.value;
          })
          .onUpdate((e) => {
            translateX.value = startX.value + e.translationX;
            translateY.value = startY.value + e.translationY;
          })
          .onEnd(() => {
            if (shouldCull) {
              runOnJS(updateSettledViewport)(
                translateX.value,
                translateY.value,
                zoom.value
              );
            }
          }),
      [translateX, translateY, startX, startY, zoom, shouldCull, updateSettledViewport]
    );

    const pinchGesture = useMemo(
      () =>
        Gesture.Pinch()
          .onStart((e) => {
            startZoom.value = zoom.value;
            startX.value = translateX.value;
            startY.value = translateY.value;
            focalOffsetX.value = e.focalX - containerSize.width / 2;
            focalOffsetY.value = e.focalY - containerSize.height / 2;
          })
          .onUpdate((e) => {
            const nextZ = clampWorklet(startZoom.value * e.scale, MIN_ZOOM, MAX_ZOOM);
            const ratio = nextZ / Math.max(0.01, startZoom.value);
            translateX.value =
              focalOffsetX.value - (focalOffsetX.value - startX.value) * ratio;
            translateY.value =
              focalOffsetY.value - (focalOffsetY.value - startY.value) * ratio;
            zoom.value = nextZ;
          })
          .onEnd(() => {
            if (shouldCull) {
              runOnJS(updateSettledViewport)(
                translateX.value,
                translateY.value,
                zoom.value
              );
            }
          }),
      [
        zoom,
        translateX,
        translateY,
        startZoom,
        startX,
        startY,
        focalOffsetX,
        focalOffsetY,
        containerSize.width,
        containerSize.height,
        shouldCull,
        updateSettledViewport,
      ]
    );

    const composedGesture = useMemo(
      () => Gesture.Simultaneous(panGesture, pinchGesture),
      [panGesture, pinchGesture]
    );

    const canvasAnimatedStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: zoom.value / bitmapScale },
      ],
    }));

    const zoomLabelAnimatedProps = useAnimatedProps(() => {
      const pct = Math.round(zoom.value * 100);
      return {
        text: `${pct}%`,
        defaultValue: `${pct}%`,
      } as Record<string, string>;
    });

    const topRiskAppIds = useMemo(() => {
      const set = new Set<string>(
        graph.appNodes.slice(0, TOP_RISK_MID_LABEL_COUNT).map((a) => a.id)
      );
      if (pinnedIds) {
        for (const id of pinnedIds) set.add(id);
      }
      return set;
    }, [graph.appNodes, pinnedIds]);

    const { hitRadiusApp, hitRadiusSdk } = useMemo(() => {
      const nearPxPerUnit = Math.max(0.25, fitScale * ZOOM_BAND_MID_MAX);
      const minSvgHitRadius = MIN_NEAR_TOUCH_TARGET_DP / 2 / nearPxPerUnit;
      return {
        hitRadiusApp: Math.max(20, minSvgHitRadius),
        hitRadiusSdk: Math.max(22, minSvgHitRadius),
      };
    }, [fitScale]);

    const handleBackgroundPress = useCallback(() => {
      onClearSelection?.();
    }, [onClearSelection]);

    const controlsBottom = Math.max(spacing.sm, viewportPaddingBottom);
    const viewBoxStr = `${layout.bounds.minX} ${layout.bounds.minY} ${layout.bounds.width} ${layout.bounds.height}`;

    return (
      <View
        style={[styles.container, { backgroundColor: colors.background }]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) {
            setContainerSize((prev) =>
              Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1
                ? { width, height }
                : prev
            );
          }
        }}
      >
        <GestureDetector gesture={composedGesture}>
          <Animated.View style={styles.gestureRoot}>
            <Animated.View
              style={[
                styles.svgStage,
                { width: svgRenderW, height: svgRenderH },
                canvasAnimatedStyle,
              ]}
            >
              <Svg width={svgRenderW} height={svgRenderH} viewBox={viewBoxStr}>
                <Rect
                  x={layout.bounds.minX - 4000}
                  y={layout.bounds.minY - 4000}
                  width={layout.bounds.width + 8000}
                  height={layout.bounds.height + 8000}
                  fill="transparent"
                  onPress={handleBackgroundPress}
                />

                <G>
                  {edgeBatches.map((batch) => {
                    const strokeColor = batch.isUncategorized
                      ? colors.edgeNeutral
                      : chartPalette[batch.paletteIndex % chartPalette.length];
                    return (
                      <BatchedEdgePath
                        key={`edge-batch-${batch.categoryKey}`}
                        d={batch.d}
                        color={strokeColor}
                        fitScale={fitScale}
                        zoom={zoom}
                        opacityValue={restEdgeOpacity}
                        apparentWidthDp={1}
                      />
                    );
                  })}
                </G>

                <G opacity={selectedNodeId ? DIMMED_LAYER_OPACITY : 1}>
                  <BaseGraphLayer
                    layout={layout}
                    zoomBand={zoomBand}
                    colors={colors}
                    hitRadiusApp={hitRadiusApp}
                    hitRadiusSdk={hitRadiusSdk}
                    topRiskAppIds={topRiskAppIds}
                    pinnedIds={pinnedIds}
                    visibleBounds={settledBounds}
                    onSelectApp={onSelectApp}
                    onSelectSdk={onSelectSdk}
                  />
                </G>

                {selectedNodeId && (
                  <FocusedOverlayLayer
                    selectedNodeId={selectedNodeId}
                    layout={layout}
                    colorIndexMap={colorIndexMap}
                    zoomBand={zoomBand}
                    colors={colors}
                    chartPalette={chartPalette}
                    fitScale={fitScale}
                    zoom={zoom}
                    focusedEdgeOpacity={focusedEdgeOpacity}
                    hitRadiusApp={hitRadiusApp}
                    hitRadiusSdk={hitRadiusSdk}
                    topRiskAppIds={topRiskAppIds}
                    pinnedIds={pinnedIds}
                    onSelectApp={onSelectApp}
                    onSelectSdk={onSelectSdk}
                  />
                )}
              </Svg>
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        <View
          style={[
            styles.zoomControlCluster,
            {
              bottom: controlsBottom,
              backgroundColor: colors.surfaceBackdrop,
              borderColor: colors.border,
            },
          ]}
        >
          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => zoomByFactor(ZOOM_STEP_FACTOR)}
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
          >
            <Feather name="plus" size={16} color={colors.foreground} />
          </TouchableOpacity>

          <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => zoomByFactor(1 / ZOOM_STEP_FACTOR)}
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
          >
            <Feather name="minus" size={16} color={colors.foreground} />
          </TouchableOpacity>

          <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.zoomButton}
            onPress={resetView}
            accessibilityRole="button"
            accessibilityLabel="Fit graph to screen"
          >
            <Feather name="maximize-2" size={14} color={colors.accent} />
          </TouchableOpacity>

          <View style={[styles.zoomDivider, { backgroundColor: colors.border }]} />

          <View style={styles.zoomBadge} pointerEvents="none">
            {Platform.OS === "web" ? (
              <Text style={[styles.zoomBadgeText, { color: colors.foregroundSubtle }]}>
                {zoomBand.toUpperCase()}
              </Text>
            ) : (
              <AnimatedTextInput
                editable={false}
                underlineColorAndroid="transparent"
                defaultValue="100%"
                animatedProps={zoomLabelAnimatedProps}
                style={[styles.zoomBadgeInput, { color: colors.foregroundSubtle }]}
              />
            )}
          </View>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },
  gestureRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  svgStage: {
    alignItems: "center",
    justifyContent: "center",
  },
  zoomControlCluster: {
    position: "absolute",
    right: spacing.md,
    borderWidth: 1,
    borderRadius: radii.control,
    alignItems: "center",
  },
  zoomButton: {
    width: 38,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomDivider: {
    width: 24,
    height: StyleSheet.hairlineWidth,
  },
  zoomBadge: {
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomBadgeText: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.nano,
  },
  zoomBadgeInput: {
    fontFamily: fonts.mono,
    fontSize: fontSizes.nano,
    padding: 0,
    textAlign: "center",
    minWidth: 32,
  },
});
