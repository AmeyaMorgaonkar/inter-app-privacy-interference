export type AppNodeSource = "device" | "exodus" | "exodus-only" | "simulated";

export type GraphFilterMode = "all_with_trackers" | "user_apps";

export interface AppPermission {
  name: string;
  granted: boolean;
}

export interface AppNode {
  id: string;
  type: "app";
  label: string;
  installed: boolean;
  isSystemApp?: boolean;
  iconUri?: string;
  permissions: AppPermission[];
  riskScore: number;
  source: AppNodeSource;
}

export interface SdkNode {
  id: string;
  type: "sdk";
  label: string;
  category: string;
  vendor: string;
  appIds: string[];
  isEstimated?: boolean;
}

export interface Edge {
  source: string;
  target: string;
  relation: "embeds";
  isEstimated?: boolean;
}

export interface CorrelationGraph {
  nodes: (AppNode | SdkNode)[];
  appNodes: AppNode[];
  sdkNodes: SdkNode[];
  edges: Edge[];
  timestamp: number;
}

export interface FilteredGraphResult {
  graph: CorrelationGraph;
  pinnedIds: Set<string>;
  pinnedNoEdgeIds: Set<string>;
  totalAppCount: number;
  shownAppCount: number;
  totalSdkCount: number;
  shownSdkCount: number;
  totalCrossAppHubCount: number;
  shownCrossAppHubCount: number;
  hiddenNoTrackerCount: number;
}

export interface SimulationState {
  simulatedInstalled?: {
    packageName: string;
    displayName: string;
    icon?: string | null;
    permissions?: AppPermission[];
    trackers?: {
      id: number;
      name: string;
      category: string | null;
      website: string | null;
      codeSignature?: string | null;
    }[];
  }[];
  simulatedUninstalledPackageNames?: string[];
}

export interface DeviceRiskSummary {
  averageRiskScore: number;
  exposureScore: number;
  maxRiskScore: number;
  totalApps: number;
  totalSdkNodes: number;
  sharedSdkCount: number;
  highestRiskApps: AppNode[];
}

