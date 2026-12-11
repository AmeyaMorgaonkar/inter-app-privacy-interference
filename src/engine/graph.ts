import {
  AppNode,
  CorrelationGraph,
  DeviceRiskSummary,
  Edge,
  FilteredGraphResult,
  GraphFilterMode,
  SdkNode,
  SimulationState,
} from "../types/graph";
import { MergedAppRecord, MergedTrackerRecord } from "../types/merge";
import { computeAggregateExposureScore, computeCompositeRiskScore } from "./scoring";
import { timeSync } from "../utils/perf";
import { scanAppForEstimatedTrackers } from "./signatureScan";

export const PINNED_TOP_OFFENDERS_LIMIT = 10;

interface NormalizedAppInput {
  packageName: string;
  displayName: string;
  installed: boolean;
  isSystemApp: boolean;
  iconUri?: string;
  permissions: { name: string; granted: boolean }[];
  source: "device" | "exodus" | "exodus-only" | "simulated";
  trackers: MergedTrackerRecord[];
}

function normalizeInputApps(
  apps: MergedAppRecord[],
  simulation?: SimulationState
): NormalizedAppInput[] {
  const uninstalledSet = new Set(simulation?.simulatedUninstalledPackageNames ?? []);

  const normalized: NormalizedAppInput[] = [];

  for (const app of apps) {
    if (uninstalledSet.has(app.packageName)) continue;

    let trackers = app.trackers;
    if (trackers.length === 0 && app.source === "device") {
      const estimated = scanAppForEstimatedTrackers(app);
      if (estimated.length > 0) {
        trackers = estimated;
      }
    }

    normalized.push({
      packageName: app.packageName,
      displayName: app.displayName,
      installed: true,
      isSystemApp: Boolean(app.isSystemApp),
      iconUri: app.icon || undefined,
      permissions: app.permissions,
      source: app.source,
      trackers,
    });
  }

  if (simulation?.simulatedInstalled) {
    for (const sim of simulation.simulatedInstalled) {
      if (uninstalledSet.has(sim.packageName)) continue;

      const trackers: MergedTrackerRecord[] = (sim.trackers || []).map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        website: t.website,
        codeSignature: t.codeSignature || null,
        creationDate: null,
      }));

      normalized.push({
        packageName: sim.packageName,
        displayName: sim.displayName,
        installed: false,
        isSystemApp: false,
        iconUri: sim.icon || undefined,
        permissions: sim.permissions || [],
        source: "simulated",
        trackers,
      });
    }
  }

  return normalized;
}

function extractVendor(tracker: MergedTrackerRecord): string {
  if (tracker.website) {
    try {
      const parsed = new URL(
        tracker.website.startsWith("http") ? tracker.website : `https://${tracker.website}`
      );
      return parsed.hostname.replace(/^www\./, "");
    } catch {
      return tracker.name;
    }
  }
  return tracker.name;
}

export function buildCorrelationGraph(
  apps: MergedAppRecord[],
  simulation?: SimulationState
): CorrelationGraph {
  return timeSync("Graph Computation", () => {
    const inputApps = normalizeInputApps(apps, simulation);

    const trackerOccurrences = new Map<number, number>();
    const trackerMetadataMap = new Map<number, MergedTrackerRecord>();
    const trackerToAppIds = new Map<number, string[]>();

    for (const app of inputApps) {
      for (const tracker of app.trackers) {
        trackerOccurrences.set(
          tracker.id,
          (trackerOccurrences.get(tracker.id) || 0) + 1
        );
        if (!trackerMetadataMap.has(tracker.id)) {
          trackerMetadataMap.set(tracker.id, tracker);
        }
        const appList = trackerToAppIds.get(tracker.id);
        if (appList) {
          appList.push(app.packageName);
        } else {
          trackerToAppIds.set(tracker.id, [app.packageName]);
        }
      }
    }

    const appNodes: AppNode[] = [];
    const edges: Edge[] = [];

    for (const app of inputApps) {
      const risk = computeCompositeRiskScore(
        app.trackers,
        app.permissions,
        trackerOccurrences
      );

      appNodes.push({
        id: app.packageName,
        type: "app",
        label: app.displayName,
        installed: app.installed,
        isSystemApp: app.isSystemApp,
        iconUri: app.iconUri,
        permissions: app.permissions,
        riskScore: risk.score,
        source: app.source,
      });

      for (const tracker of app.trackers) {
        edges.push({
          source: app.packageName,
          target: String(tracker.id),
          relation: "embeds",
          isEstimated: Boolean(tracker.isEstimated),
        });
      }
    }

    const sdkNodes: SdkNode[] = [];
    for (const [trackerId, appIds] of trackerToAppIds.entries()) {
      const tracker = trackerMetadataMap.get(trackerId);
      if (!tracker) continue;

      sdkNodes.push({
        id: String(trackerId),
        type: "sdk",
        label: tracker.name,
        category: tracker.category || "Uncategorized",
        vendor: extractVendor(tracker),
        appIds,
        isEstimated: Boolean(tracker.isEstimated),
      });
    }

    sdkNodes.sort((a, b) => b.appIds.length - a.appIds.length || a.label.localeCompare(b.label));
    appNodes.sort((a, b) => b.riskScore - a.riskScore || a.label.localeCompare(b.label));

    return {
      nodes: [...appNodes, ...sdkNodes],
      appNodes,
      sdkNodes,
      edges,
      timestamp: Date.now(),
    };
  });
}

export function sharedTrackerCount(
  appIdA: string,
  appIdB: string,
  graph: CorrelationGraph
): number {
  if (appIdA === appIdB) return 0;

  let count = 0;
  for (const sdk of graph.sdkNodes) {
    if (sdk.appIds.includes(appIdA) && sdk.appIds.includes(appIdB)) {
      count++;
    }
  }
  return count;
}

export function getSharedTrackers(
  appIdA: string,
  appIdB: string,
  graph: CorrelationGraph
): SdkNode[] {
  if (appIdA === appIdB) return [];

  return graph.sdkNodes.filter(
    (sdk) => sdk.appIds.includes(appIdA) && sdk.appIds.includes(appIdB)
  );
}

export function getAppsForTracker(
  trackerId: string,
  graph: CorrelationGraph
): AppNode[] {
  const sdk = graph.sdkNodes.find((s) => s.id === trackerId);
  if (!sdk) return [];

  const appSet = new Set(sdk.appIds);
  return graph.appNodes.filter((app) => appSet.has(app.id));
}

export function getAppCorrelationMatrix(
  graph: CorrelationGraph
): Map<string, Map<string, number>> {
  const matrix = new Map<string, Map<string, number>>();

  const appTrackers = new Map<string, Set<string>>();
  for (const edge of graph.edges) {
    let set = appTrackers.get(edge.source);
    if (!set) {
      set = new Set<string>();
      appTrackers.set(edge.source, set);
    }
    set.add(edge.target);
  }

  for (const appA of graph.appNodes) {
    const row = new Map<string, number>();
    const setA = appTrackers.get(appA.id) || new Set<string>();

    for (const appB of graph.appNodes) {
      if (appA.id === appB.id) {
        row.set(appB.id, 0);
      } else {
        const setB = appTrackers.get(appB.id);
        if (!setB || setA.size === 0 || setB.size === 0) {
          row.set(appB.id, 0);
          continue;
        }
        let shared = 0;
        const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
        for (const tid of smaller) {
          if (larger.has(tid)) shared++;
        }
        row.set(appB.id, shared);
      }
    }
    matrix.set(appA.id, row);
  }

  return matrix;
}

export function getHighestRiskTrackers(
  graph: CorrelationGraph,
  limit = 5
): SdkNode[] {
  return graph.sdkNodes
    .filter((sdk) => sdk.appIds.length > 1)
    .slice(0, limit);
}

export function getDeviceRiskSummary(
  graph: CorrelationGraph
): DeviceRiskSummary {
  const totalApps = graph.appNodes.length;
  if (totalApps === 0) {
    return {
      averageRiskScore: 0,
      exposureScore: 0,
      maxRiskScore: 0,
      totalApps: 0,
      totalSdkNodes: 0,
      sharedSdkCount: 0,
      highestRiskApps: [],
    };
  }

  const scores = graph.appNodes.map((a) => a.riskScore);
  const sumRisk = scores.reduce((acc, score) => acc + score, 0);
  const averageRiskScore = Math.round(sumRisk / totalApps);
  const exposureScore = computeAggregateExposureScore(scores);
  const maxRiskScore = scores.reduce((max, score) => Math.max(max, score), 0);
  const sharedSdkCount = graph.sdkNodes.filter((s) => s.appIds.length > 1).length;

  return {
    averageRiskScore,
    exposureScore,
    maxRiskScore,
    totalApps,
    totalSdkNodes: graph.sdkNodes.length,
    sharedSdkCount,
    highestRiskApps: graph.appNodes.slice(0, 5),
  };
}

export function getAffectedAppsForPackageChange(
  currentGraph: CorrelationGraph,
  affectedPackageName: string,
  affectedAppTrackers: MergedTrackerRecord[]
): string[] {
  const trackerIds = new Set<string>(
    affectedAppTrackers.map((t) => String(t.id))
  );

  for (const edge of currentGraph.edges) {
    if (edge.source === affectedPackageName) {
      trackerIds.add(edge.target);
    }
  }

  const affectedApps = new Set<string>();
  for (const sdk of currentGraph.sdkNodes) {
    if (trackerIds.has(sdk.id)) {
      for (const appId of sdk.appIds) {
        if (appId !== affectedPackageName) {
          affectedApps.add(appId);
        }
      }
    }
  }

  return Array.from(affectedApps);
}

export function filterCorrelationGraph(
  fullGraph: CorrelationGraph,
  filter: GraphFilterMode
): FilteredGraphResult {
  const edgeCounts = new Map<string, number>();
  for (const edge of fullGraph.edges) {
    edgeCounts.set(edge.source, (edgeCounts.get(edge.source) ?? 0) + 1);
  }

  // Derive pinned top offenders from the same risk-sorted appNodes used by Home.
  const pinnedIds = new Set<string>(
    fullGraph.appNodes.slice(0, PINNED_TOP_OFFENDERS_LIMIT).map((a) => a.id)
  );

  const includedAppNodes: AppNode[] = [];
  const includedAppIds = new Set<string>();
  const pinnedNoEdgeIds = new Set<string>();

  for (const app of fullGraph.appNodes) {
    const hasTrackers = (edgeCounts.get(app.id) ?? 0) > 0;
    const isPinned = pinnedIds.has(app.id);

    if (filter === "user_apps") {
      const keep = isPinned || (!app.isSystemApp && hasTrackers);
      if (!keep) continue;
    } else if (!hasTrackers && !isPinned) {
      continue;
    }

    includedAppNodes.push(app);
    includedAppIds.add(app.id);
    if (isPinned && !hasTrackers) {
      pinnedNoEdgeIds.add(app.id);
    }
  }

  const filteredEdges: Edge[] = [];
  const sdkAppIdMap = new Map<string, string[]>();

  for (const edge of fullGraph.edges) {
    if (!includedAppIds.has(edge.source)) continue;
    filteredEdges.push(edge);
    const list = sdkAppIdMap.get(edge.target);
    if (list) {
      list.push(edge.source);
    } else {
      sdkAppIdMap.set(edge.target, [edge.source]);
    }
  }

  const filteredSdkNodes: SdkNode[] = [];
  for (const sdk of fullGraph.sdkNodes) {
    const filteredAppIds = sdkAppIdMap.get(sdk.id);
    if (!filteredAppIds || filteredAppIds.length === 0) continue;
    filteredSdkNodes.push({
      ...sdk,
      appIds: filteredAppIds,
    });
  }

  filteredSdkNodes.sort(
    (a, b) => b.appIds.length - a.appIds.length || a.label.localeCompare(b.label)
  );

  let hiddenNoTrackerCount = 0;
  for (const app of fullGraph.appNodes) {
    if ((edgeCounts.get(app.id) ?? 0) === 0 && !includedAppIds.has(app.id)) {
      hiddenNoTrackerCount++;
    }
  }

  const totalCrossAppHubCount = fullGraph.sdkNodes.filter(
    (s) => s.appIds.length > 1
  ).length;
  const shownCrossAppHubCount = filteredSdkNodes.filter(
    (s) => s.appIds.length > 1
  ).length;

  return {
    graph: {
      nodes: [...includedAppNodes, ...filteredSdkNodes],
      appNodes: includedAppNodes,
      sdkNodes: filteredSdkNodes,
      edges: filteredEdges,
      timestamp: fullGraph.timestamp,
    },
    pinnedIds,
    pinnedNoEdgeIds,
    totalAppCount: fullGraph.appNodes.length,
    shownAppCount: includedAppNodes.length,
    totalSdkCount: fullGraph.sdkNodes.length,
    shownSdkCount: filteredSdkNodes.length,
    totalCrossAppHubCount,
    shownCrossAppHubCount,
    hiddenNoTrackerCount,
  };
}
