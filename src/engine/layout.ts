import { AppNode, CorrelationGraph, SdkNode } from "../types/graph";
import { timeSync } from "../utils/perf";

export interface GraphLayoutNode {
  id: string;
  type: "app" | "sdk";
  label: string;
  radius: number;
  data: AppNode | SdkNode;
  x: number;
  y: number;
  isPinnedNoEdge?: boolean;
}

export interface GraphLayoutEdge {
  source: GraphLayoutNode;
  target: GraphLayoutNode;
  isEstimated?: boolean;
}

export interface GraphBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface StripBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GraphLayoutResult {
  hash: string;
  nodes: GraphLayoutNode[];
  edges: GraphLayoutEdge[];
  bounds: GraphBounds;
  pinnedStripBounds: StripBounds | null;
}

const LAYOUT_VERSION = "v2";
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const COLLISION_PASSES = 10;
const MEMORY_CACHE_LIMIT = 8;
const METADATA_LAYOUT_KEY = "graph_layout_cache_v2";

const memoryLayoutCache = new Map<string, GraphLayoutResult>();

export function computeGraphHash(graph: CorrelationGraph): string {
  const appPart = graph.appNodes
    .map((a) => `${a.id}:${a.riskScore}`)
    .sort()
    .join(",");
  const sdkPart = graph.sdkNodes
    .map((s) => `${s.id}:${s.appIds.length}`)
    .sort()
    .join(",");
  const edgePart = graph.edges
    .map((e) => `${e.source}->${e.target}`)
    .sort()
    .join(",");
  const raw = `${LAYOUT_VERSION}|${appPart}|${sdkPart}|${edgePart}`;

  // FNV-1a 32-bit hash keeps cache keys compact for SQLite persistence.
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${LAYOUT_VERSION}_${(hash >>> 0).toString(16)}_${graph.appNodes.length}_${graph.sdkNodes.length}`;
}

export function clearLayoutPositionCache(): void {
  memoryLayoutCache.clear();
}

function computeSdkRadius(appCount: number): number {
  return Math.min(38, 15 + Math.sqrt(Math.max(1, appCount)) * 4.5);
}

function computeAppRadius(riskScore: number, isPinnedNoEdge: boolean): number {
  if (isPinnedNoEdge) return 19;
  return riskScore >= 65 ? 19 : 16;
}

function setMemoryCache(hash: string, result: GraphLayoutResult): void {
  if (memoryLayoutCache.size >= MEMORY_CACHE_LIMIT) {
    const oldestKey = memoryLayoutCache.keys().next().value;
    if (oldestKey) {
      memoryLayoutCache.delete(oldestKey);
    }
  }
  memoryLayoutCache.set(hash, result);
}

function buildResultFromPositions(
  graph: CorrelationGraph,
  hash: string,
  positions: Record<string, { x: number; y: number }>,
  pinnedNoEdgeIds: Set<string>,
  viewportWidth: number,
  viewportHeight: number
): GraphLayoutResult | null {
  const nodes: GraphLayoutNode[] = [];
  const nodeMap = new Map<string, GraphLayoutNode>();

  for (const sdk of graph.sdkNodes) {
    const pos = positions[sdk.id];
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return null;
    const node: GraphLayoutNode = {
      id: sdk.id,
      type: "sdk",
      label: sdk.label,
      radius: computeSdkRadius(sdk.appIds.length),
      data: sdk,
      x: pos.x,
      y: pos.y,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
  }

  const pinnedStripNodes: GraphLayoutNode[] = [];
  for (const app of graph.appNodes) {
    const pos = positions[app.id];
    if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) return null;
    const isPinnedNoEdge = pinnedNoEdgeIds.has(app.id);
    const node: GraphLayoutNode = {
      id: app.id,
      type: "app",
      label: app.label,
      radius: computeAppRadius(app.riskScore, isPinnedNoEdge),
      data: app,
      x: pos.x,
      y: pos.y,
      isPinnedNoEdge,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
    if (isPinnedNoEdge) {
      pinnedStripNodes.push(node);
    }
  }

  const edges: GraphLayoutEdge[] = [];
  for (const edge of graph.edges) {
    const srcNode = nodeMap.get(edge.source);
    const tgtNode = nodeMap.get(edge.target);
    if (srcNode && tgtNode) {
      edges.push({
        source: srcNode,
        target: tgtNode,
        isEstimated: edge.isEstimated,
      });
    }
  }

  const pinnedStripBounds = computePinnedStripBounds(pinnedStripNodes);
  const bounds = computeBounds(nodes, pinnedStripBounds, viewportWidth, viewportHeight);

  return {
    hash,
    nodes,
    edges,
    bounds,
    pinnedStripBounds,
  };
}

function computePinnedStripBounds(pinnedNodes: GraphLayoutNode[]): StripBounds | null {
  if (pinnedNodes.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of pinnedNodes) {
    minX = Math.min(minX, node.x - node.radius);
    minY = Math.min(minY, node.y - node.radius);
    maxX = Math.max(maxX, node.x + node.radius);
    maxY = Math.max(maxY, node.y + node.radius);
  }

  const padX = 28;
  const headerPadTop = 34;
  const padBottom = 26;
  return {
    x: minX - padX,
    y: minY - headerPadTop,
    width: maxX - minX + padX * 2,
    height: maxY - minY + headerPadTop + padBottom,
  };
}

function computeBounds(
  nodes: GraphLayoutNode[],
  pinnedStripBounds: StripBounds | null,
  viewportWidth: number,
  viewportHeight: number
): GraphBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const pad = node.radius + 34;
    if (node.x - pad < minX) minX = node.x - pad;
    if (node.y - pad < minY) minY = node.y - pad;
    if (node.x + pad > maxX) maxX = node.x + pad;
    if (node.y + pad > maxY) maxY = node.y + pad;
  }

  if (pinnedStripBounds) {
    minX = Math.min(minX, pinnedStripBounds.x - 16);
    minY = Math.min(minY, pinnedStripBounds.y - 16);
    maxX = Math.max(maxX, pinnedStripBounds.x + pinnedStripBounds.width + 16);
    maxY = Math.max(maxY, pinnedStripBounds.y + pinnedStripBounds.height + 16);
  }

  if (!isFinite(minX)) {
    return {
      minX: 0,
      minY: 0,
      maxX: viewportWidth,
      maxY: viewportHeight,
      width: viewportWidth,
      height: viewportHeight,
    };
  }

  const rawWidth = maxX - minX;
  const rawHeight = maxY - minY;
  const width = Math.max(viewportWidth, rawWidth);
  const height = Math.max(viewportHeight, rawHeight);

  if (width > rawWidth) {
    const extraX = (width - rawWidth) / 2;
    minX -= extraX;
    maxX += extraX;
  }
  if (height > rawHeight) {
    const extraY = (height - rawHeight) / 2;
    minY -= extraY;
    maxY += extraY;
  }

  return { minX, minY, maxX, maxY, width, height };
}

export function serializeLayoutCache(result: GraphLayoutResult): string {
  const positions: Record<string, { x: number; y: number }> = {};
  for (const node of result.nodes) {
    positions[node.id] = {
      x: Math.round(node.x * 10) / 10,
      y: Math.round(node.y * 10) / 10,
    };
  }
  return JSON.stringify({ hash: result.hash, positions });
}

export function hydrateGraphLayout(
  graph: CorrelationGraph,
  serialized: string,
  viewportWidth = 800,
  viewportHeight = 800
): GraphLayoutResult | null {
  const hash = computeGraphHash(graph);
  const inMem = memoryLayoutCache.get(hash);
  if (inMem) return inMem;

  try {
    const parsed = JSON.parse(serialized) as {
      hash?: string;
      positions?: Record<string, { x: number; y: number }>;
    };
    if (parsed.hash !== hash || !parsed.positions) return null;

    const appEdgeCounts = new Map<string, number>();
    for (const e of graph.edges) {
      appEdgeCounts.set(e.source, (appEdgeCounts.get(e.source) ?? 0) + 1);
    }
    const pinnedNoEdgeIds = new Set<string>(
      graph.appNodes.filter((a) => (appEdgeCounts.get(a.id) ?? 0) === 0).map((a) => a.id)
    );

    const result = buildResultFromPositions(
      graph,
      hash,
      parsed.positions,
      pinnedNoEdgeIds,
      viewportWidth,
      viewportHeight
    );
    if (result) {
      setMemoryCache(hash, result);
    }
    return result;
  } catch {
    return null;
  }
}

export function computeGraphLayout(
  graph: CorrelationGraph,
  viewportWidth = 800,
  viewportHeight = 800
): GraphLayoutResult {
  const hash = computeGraphHash(graph);
  const cached = memoryLayoutCache.get(hash);
  if (cached) {
    return cached;
  }

  return timeSync("Graph Layout", () => {
    const centerX = viewportWidth / 2;
    const centerY = viewportHeight / 2;

    const appToHubIds = new Map<string, string[]>();
    for (const edge of graph.edges) {
      const list = appToHubIds.get(edge.source);
      if (list) {
        list.push(edge.target);
      } else {
        appToHubIds.set(edge.source, [edge.target]);
      }
    }

    const sortedSdks = [...graph.sdkNodes].sort(
      (a, b) => b.appIds.length - a.appIds.length || a.label.localeCompare(b.label)
    );
    const multiHubs = sortedSdks.filter((s) => s.appIds.length > 1);
    const singleTrackers = sortedSdks.filter((s) => s.appIds.length <= 1);

    const sdkLayoutNodes: GraphLayoutNode[] = [];
    const sdkNodeMap = new Map<string, GraphLayoutNode>();

    const hubSpacing = 82;
    let maxMultiHubDist = 0;

    for (let i = 0; i < multiHubs.length; i++) {
      const sdk = multiHubs[i];
      const radius = computeSdkRadius(sdk.appIds.length);
      let x = centerX;
      let y = centerY;

      if (multiHubs.length > 1) {
        const dist = hubSpacing * Math.sqrt(i + 0.45);
        const angle = i * GOLDEN_ANGLE;
        x = centerX + Math.cos(angle) * dist;
        y = centerY + Math.sin(angle) * dist;
        if (dist > maxMultiHubDist) maxMultiHubDist = dist;
      }

      const node: GraphLayoutNode = {
        id: sdk.id,
        type: "sdk",
        label: sdk.label,
        radius,
        data: sdk,
        x,
        y,
      };
      sdkLayoutNodes.push(node);
      sdkNodeMap.set(sdk.id, node);
    }

    const singleRingRadius = Math.max(120, maxMultiHubDist + 115);
    for (let i = 0; i < singleTrackers.length; i++) {
      const sdk = singleTrackers[i];
      const radius = computeSdkRadius(sdk.appIds.length);
      const angle = (i / Math.max(1, singleTrackers.length)) * Math.PI * 2;
      const x = centerX + Math.cos(angle) * singleRingRadius;
      const y = centerY + Math.sin(angle) * singleRingRadius;

      const node: GraphLayoutNode = {
        id: sdk.id,
        type: "sdk",
        label: sdk.label,
        radius,
        data: sdk,
        x,
        y,
      };
      sdkLayoutNodes.push(node);
      sdkNodeMap.set(sdk.id, node);
    }

    const connectedAppNodes: GraphLayoutNode[] = [];
    const pinnedNoEdgeApps: AppNode[] = [];
    const hubSlotCounter = new Map<string, number>();

    for (const app of graph.appNodes) {
      const hubIds = appToHubIds.get(app.id) ?? [];
      if (hubIds.length === 0) {
        pinnedNoEdgeApps.push(app);
        continue;
      }

      const radius = computeAppRadius(app.riskScore, false);
      const connectedHubs: GraphLayoutNode[] = [];
      for (const hid of hubIds) {
        const hNode = sdkNodeMap.get(hid);
        if (hNode) connectedHubs.push(hNode);
      }

      let x = centerX;
      let y = centerY;

      if (connectedHubs.length === 1) {
        const hub = connectedHubs[0];
        const slot = hubSlotCounter.get(hub.id) ?? 0;
        hubSlotCounter.set(hub.id, slot + 1);

        const baseAngle = Math.atan2(hub.y - centerY, hub.x - centerX);
        const spread = ((slot % 7) - 3) * 0.42;
        const ringOffset = Math.floor(slot / 7) * 44;
        const dist = hub.radius + radius + 54 + ringOffset;
        const angle = baseAngle + spread;
        x = hub.x + Math.cos(angle) * dist;
        y = hub.y + Math.sin(angle) * dist;
      } else if (connectedHubs.length > 1) {
        let sumX = 0;
        let sumY = 0;
        for (const hub of connectedHubs) {
          sumX += hub.x;
          sumY += hub.y;
        }
        const cx = sumX / connectedHubs.length;
        const cy = sumY / connectedHubs.length;
        const idx = connectedAppNodes.length;
        const jitterAngle = idx * GOLDEN_ANGLE;
        const jitterDist = 26 + (idx % 4) * 14;
        x = cx + Math.cos(jitterAngle) * jitterDist;
        y = cy + Math.sin(jitterAngle) * jitterDist;
      }

      connectedAppNodes.push({
        id: app.id,
        type: "app",
        label: app.label,
        radius,
        data: app,
        x,
        y,
        isPinnedNoEdge: false,
      });
    }

    // One-pass multi-iteration deterministic collision relaxation on core nodes.
    const coreNodes: GraphLayoutNode[] = [...sdkLayoutNodes, ...connectedAppNodes];
    for (let pass = 0; pass < COLLISION_PASSES; pass++) {
      for (let i = 0; i < coreNodes.length; i++) {
        const a = coreNodes[i];
        for (let j = i + 1; j < coreNodes.length; j++) {
          const b = coreNodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);

          const extraPad = a.type === "sdk" && b.type === "sdk" ? 28 : 18;
          const minDist = a.radius + b.radius + extraPad;
          if (dist >= minDist) continue;

          if (dist < 0.001) {
            const fallbackAngle = ((i * 13 + j * 7) % 360) * (Math.PI / 180);
            dx = Math.cos(fallbackAngle);
            dy = Math.sin(fallbackAngle);
            dist = 1;
          }

          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;

          const weightA = a.type === "sdk" && b.type === "app" ? 0.2 : 0.5;
          const weightB = 1 - weightA;

          a.x -= nx * overlap * weightA;
          a.y -= ny * overlap * weightA;
          b.x += nx * overlap * weightB;
          b.y += ny * overlap * weightB;
        }
      }
    }

    let coreMaxY = centerY;
    for (const node of coreNodes) {
      const bottom = node.y + node.radius + 26;
      if (bottom > coreMaxY) coreMaxY = bottom;
    }

    const pinnedStripNodes: GraphLayoutNode[] = [];
    if (pinnedNoEdgeApps.length > 0) {
      const cols = Math.min(5, pinnedNoEdgeApps.length);
      const colStep = 94;
      const rowStep = 76;
      const stripStartY = coreMaxY + 68;

      for (let i = 0; i < pinnedNoEdgeApps.length; i++) {
        const app = pinnedNoEdgeApps[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rowCount = Math.min(cols, pinnedNoEdgeApps.length - row * cols);
        const rowStartX = centerX - ((rowCount - 1) * colStep) / 2;

        pinnedStripNodes.push({
          id: app.id,
          type: "app",
          label: app.label,
          radius: computeAppRadius(app.riskScore, true),
          data: app,
          x: rowStartX + col * colStep,
          y: stripStartY + row * rowStep,
          isPinnedNoEdge: true,
        });
      }
    }

    const allNodes: GraphLayoutNode[] = [...coreNodes, ...pinnedStripNodes];
    const nodeMap = new Map<string, GraphLayoutNode>();
    for (const n of allNodes) {
      nodeMap.set(n.id, n);
    }

    const edges: GraphLayoutEdge[] = [];
    for (const edge of graph.edges) {
      const srcNode = nodeMap.get(edge.source);
      const tgtNode = nodeMap.get(edge.target);
      if (srcNode && tgtNode) {
        edges.push({
          source: srcNode,
          target: tgtNode,
          isEstimated: edge.isEstimated,
        });
      }
    }

    const pinnedStripBounds = computePinnedStripBounds(pinnedStripNodes);
    const bounds = computeBounds(allNodes, pinnedStripBounds, viewportWidth, viewportHeight);

    const result: GraphLayoutResult = {
      hash,
      nodes: allNodes,
      edges,
      bounds,
      pinnedStripBounds,
    };

    setMemoryCache(hash, result);
    return result;
  });
}
