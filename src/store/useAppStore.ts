import { create } from "zustand";
import { buildCorrelationGraph, getDeviceRiskSummary } from "../engine/graph";
import { ActivityItem } from "../db/repositories/activityRepository";
import { CorrelationGraph, DeviceRiskSummary, SimulationState } from "../types/graph";
import { MergedAppRecord, ScanMetadata } from "../types/merge";

interface AppState {
  apps: MergedAppRecord[];
  metadata: ScanMetadata | null;
  activities: ActivityItem[];
  graph: CorrelationGraph | null;
  riskSummary: DeviceRiskSummary | null;
  simulationState: SimulationState;

  setApps: (apps: MergedAppRecord[]) => void;
  setMetadata: (metadata: ScanMetadata | null) => void;
  setActivities: (activities: ActivityItem[]) => void;
  setSimulationState: (simulationState: SimulationState) => void;
  resetSimulation: () => void;
  syncAppsAndGraph: (apps: MergedAppRecord[], simulation?: SimulationState) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  apps: [],
  metadata: null,
  activities: [],
  graph: null,
  riskSummary: null,
  simulationState: {
    simulatedInstalled: [],
    simulatedUninstalledPackageNames: [],
  },

  setApps: (apps) => {
    const currentSim = get().simulationState;
    const graph = buildCorrelationGraph(apps, currentSim);
    const riskSummary = getDeviceRiskSummary(graph);
    set({ apps, graph, riskSummary });
  },

  setMetadata: (metadata) => set({ metadata }),

  setActivities: (activities) => set({ activities }),

  setSimulationState: (simulationState) => {
    const currentApps = get().apps;
    const graph = buildCorrelationGraph(currentApps, simulationState);
    const riskSummary = getDeviceRiskSummary(graph);
    set({ simulationState, graph, riskSummary });
  },

  resetSimulation: () => {
    const currentApps = get().apps;
    const cleanSim: SimulationState = {
      simulatedInstalled: [],
      simulatedUninstalledPackageNames: [],
    };
    const graph = buildCorrelationGraph(currentApps, cleanSim);
    const riskSummary = getDeviceRiskSummary(graph);
    set({ simulationState: cleanSim, graph, riskSummary });
  },

  syncAppsAndGraph: (apps, simulation) => {
    const sim = simulation ?? get().simulationState;
    const graph = buildCorrelationGraph(apps, sim);
    const riskSummary = getDeviceRiskSummary(graph);
    set({ apps, simulationState: sim, graph, riskSummary });
  },
}));

