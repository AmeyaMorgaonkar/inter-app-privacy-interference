import { create } from "zustand";
import { AppPermission } from "../types/graph";
import { MergedTrackerRecord } from "../types/merge";
import { useAppStore } from "./useAppStore";

export interface SimulatedAppRecord {
  packageName: string;
  displayName: string;
  icon?: string | null;
  permissions?: AppPermission[];
  trackers?: MergedTrackerRecord[];
}

export type SimulationActivityLogger = (
  type: "simulation",
  title: string,
  description: string
) => void | Promise<void>;

let globalActivityLogger: SimulationActivityLogger | null = null;

export function setSimulationActivityLogger(
  logger: SimulationActivityLogger | null
): void {
  globalActivityLogger = logger;
}

export interface SimulationStoreState {
  simulatedInstalled: SimulatedAppRecord[];
  simulatedUninstalledPackageNames: string[];

  simulateInstall: (app: SimulatedAppRecord) => void;
  simulateUninstall: (packageName: string) => void;
  toggleSimulateInstall: (app: SimulatedAppRecord) => void;
  toggleSimulateUninstall: (packageName: string) => void;
  resetSimulation: () => void;

  isSimulatedInstalled: (packageName: string) => boolean;
  isSimulatedUninstalled: (packageName: string) => boolean;
  hasActiveSimulation: () => boolean;
}

export const useSimulationStore = create<SimulationStoreState>((set, get) => ({
  simulatedInstalled: [],
  simulatedUninstalledPackageNames: [],

  simulateInstall: (app) => {
    const prevInstalled = get().simulatedInstalled;
    const prevUninstalled = get().simulatedUninstalledPackageNames;

    const nextInstalled = [
      ...prevInstalled.filter((a) => a.packageName !== app.packageName),
      app,
    ];
    const nextUninstalled = prevUninstalled.filter((p) => p !== app.packageName);

    set({
      simulatedInstalled: nextInstalled,
      simulatedUninstalledPackageNames: nextUninstalled,
    });

    useAppStore.getState().setSimulationState({
      simulatedInstalled: nextInstalled,
      simulatedUninstalledPackageNames: nextUninstalled,
    });

    if (globalActivityLogger) {
      globalActivityLogger(
        "simulation",
        "Simulated App Install",
        `Added ${app.displayName} (${app.trackers?.length ?? 0} trackers)`
      );
    }
  },

  simulateUninstall: (packageName) => {
    const prevInstalled = get().simulatedInstalled;
    const prevUninstalled = get().simulatedUninstalledPackageNames;

    const nextInstalled = prevInstalled.filter((a) => a.packageName !== packageName);

    const realApps = useAppStore.getState().apps;
    const isRealApp = realApps.some((a) => a.packageName === packageName);

    let nextUninstalled = prevUninstalled;
    if (isRealApp && !prevUninstalled.includes(packageName)) {
      nextUninstalled = [...prevUninstalled, packageName];
    }

    set({
      simulatedInstalled: nextInstalled,
      simulatedUninstalledPackageNames: nextUninstalled,
    });

    useAppStore.getState().setSimulationState({
      simulatedInstalled: nextInstalled,
      simulatedUninstalledPackageNames: nextUninstalled,
    });

    const appLabel =
      realApps.find((a) => a.packageName === packageName)?.displayName || packageName;

    if (globalActivityLogger) {
      globalActivityLogger(
        "simulation",
        "Simulated App Uninstall",
        `Simulated removal of ${appLabel}`
      );
    }
  },

  toggleSimulateInstall: (app) => {
    const isInstalled = get().simulatedInstalled.some(
      (a) => a.packageName === app.packageName
    );
    if (isInstalled) {
      get().simulateUninstall(app.packageName);
    } else {
      get().simulateInstall(app);
    }
  },

  toggleSimulateUninstall: (packageName) => {
    const isUninstalled = get().simulatedUninstalledPackageNames.includes(packageName);
    if (isUninstalled) {
      const nextUninstalled = get().simulatedUninstalledPackageNames.filter(
        (p) => p !== packageName
      );
      const currentInstalled = get().simulatedInstalled;

      set({ simulatedUninstalledPackageNames: nextUninstalled });

      useAppStore.getState().setSimulationState({
        simulatedInstalled: currentInstalled,
        simulatedUninstalledPackageNames: nextUninstalled,
      });

      if (globalActivityLogger) {
        globalActivityLogger(
          "simulation",
          "Reverted Simulated Uninstall",
          `Restored ${packageName} to active graph`
        );
      }
    } else {
      get().simulateUninstall(packageName);
    }
  },

  resetSimulation: () => {
    set({
      simulatedInstalled: [],
      simulatedUninstalledPackageNames: [],
    });

    useAppStore.getState().resetSimulation();

    if (globalActivityLogger) {
      globalActivityLogger(
        "simulation",
        "Simulation Reset",
        "Cleared all hypothetical app simulations"
      );
    }
  },

  isSimulatedInstalled: (packageName) => {
    return get().simulatedInstalled.some((a) => a.packageName === packageName);
  },

  isSimulatedUninstalled: (packageName) => {
    return get().simulatedUninstalledPackageNames.includes(packageName);
  },

  hasActiveSimulation: () => {
    const { simulatedInstalled, simulatedUninstalledPackageNames } = get();
    return simulatedInstalled.length > 0 || simulatedUninstalledPackageNames.length > 0;
  },
}));

