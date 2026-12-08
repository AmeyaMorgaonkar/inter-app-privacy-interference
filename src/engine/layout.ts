import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  SimulationNodeDatum,
} from "d3-force";
import { AppNode, CorrelationGraph, SdkNode } from "../types/graph";
import { timeSync } from "../utils/perf";

export interface GraphLayoutNode extends SimulationNodeDatum {
  id: string;
  type: "app" | "sdk";
  label: string;
  radius: number;
  data: AppNode | SdkNode;
  x: number;
  y: number;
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

export interface GraphLayoutResult {
  nodes: GraphLayoutNode[];
  edges: GraphLayoutEdge[];
  bounds: GraphBounds;
}

const positionCache = new Map<string, { x: number; y: number }>();
let lastGraphHash = "";
let lastLayoutResult: GraphLayoutResult | null = null;

export function computeGraphHash(graph: CorrelationGraph): string {
  const appIds = graph.appNodes.map((a) => a.id).sort().join(",");
  const sdkIds = graph.sdkNodes.map((s) => s.id).sort().join(",");
  return `${appIds}|${sdkIds}`;
}

export function clearLayoutPositionCache(): void {
  positionCache.clear();
  lastLayoutResult = null;
  lastGraphHash = "";
}

function computeSdkRadius(appCount: number): number {
  return Math.min(30, 14 + Math.max(1, appCount) * 3.5);
}

export function computeGraphLayout(
  graph: CorrelationGraph,
  viewportWidth = 800,
  viewportHeight = 800
): GraphLayoutResult {
  const currentHash = computeGraphHash(graph);
  if (lastLayoutResult && lastGraphHash === currentHash) {
    return lastLayoutResult;
  }

  return timeSync("Graph Layout", () => {
    const centerX = viewportWidth / 2;
    const centerY = viewportHeight / 2;

    let allInCache = true;

    const simNodes: GraphLayoutNode[] = [];
    const nodeMap = new Map<string, GraphLayoutNode>();

    for (const app of graph.appNodes) {
      const cached = positionCache.get(app.id);
      if (!cached) allInCache = false;

      const node: GraphLayoutNode = {
        id: app.id,
        type: "app",
        label: app.label,
        radius: 28,
        data: app,
        x: cached ? cached.x : centerX + (Math.random() - 0.5) * 200,
        y: cached ? cached.y : centerY + (Math.random() - 0.5) * 200,
      };
      simNodes.push(node);
      nodeMap.set(node.id, node);
    }

    for (const sdk of graph.sdkNodes) {
      const cached = positionCache.get(sdk.id);
      if (!cached) allInCache = false;

      const node: GraphLayoutNode = {
        id: sdk.id,
        type: "sdk",
        label: sdk.label,
        radius: computeSdkRadius(sdk.appIds.length),
        data: sdk,
        x: cached ? cached.x : centerX + (Math.random() - 0.5) * 200,
        y: cached ? cached.y : centerY + (Math.random() - 0.5) * 200,
      };
      simNodes.push(node);
      nodeMap.set(node.id, node);
    }

    const simLinks: GraphLayoutEdge[] = [];
    for (const edge of graph.edges) {
      const srcNode = nodeMap.get(edge.source);
      const tgtNode = nodeMap.get(edge.target);
      if (srcNode && tgtNode) {
        simLinks.push({
          source: srcNode,
          target: tgtNode,
          isEstimated: edge.isEstimated,
        });
      }
    }

    const tickCount = allInCache ? 0 : 35;

    if (tickCount > 0) {
      const simulation = forceSimulation(simNodes)
        .alphaDecay(0.08)
        .force(
          "link",
          forceLink(simLinks)
            .id((d) => (d as GraphLayoutNode).id)
            .distance((link) => {
              const appCount = (link.target as GraphLayoutNode).type === "sdk"
                ? ((link.target as GraphLayoutNode).data as SdkNode).appIds.length
                : 1;
              return 75 + Math.min(45, appCount * 12);
            })
            .strength(0.65)
        )
        .force("charge", forceManyBody().strength(-240))
        .force("center", forceCenter(centerX, centerY))
        .force("collide", forceCollide<GraphLayoutNode>().radius((d) => d.radius + 16).iterations(1))
        .stop();

      for (let i = 0; i < tickCount; i++) {
        simulation.tick();
      }
    }

    for (const node of simNodes) {
      positionCache.set(node.id, { x: node.x, y: node.y });
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const node of simNodes) {
      const padding = node.radius + 30;
      if (node.x - padding < minX) minX = node.x - padding;
      if (node.y - padding < minY) minY = node.y - padding;
      if (node.x + padding > maxX) maxX = node.x + padding;
      if (node.y + padding > maxY) maxY = node.y + padding;
    }

    if (!isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = viewportWidth;
      maxY = viewportHeight;
    }

    const width = Math.max(viewportWidth, maxX - minX);
    const height = Math.max(viewportHeight, maxY - minY);

    const result: GraphLayoutResult = {
      nodes: simNodes,
      edges: simLinks,
      bounds: { minX, minY, maxX, maxY, width, height },
    };

    lastLayoutResult = result;
    lastGraphHash = currentHash;

    return result;
  });
}
