import test from "node:test";
import assert from "node:assert/strict";
import { useAppStore } from "../../src/store/useAppStore";
import { useSimulationStore } from "../../src/store/simulation";
import { MergedAppRecord, MergedTrackerRecord } from "../../src/types/merge";

const META_TRACKER: MergedTrackerRecord = {
  id: 49,
  name: "Facebook SDK",
  category: "Advertising",
  website: "https://facebook.com",
  codeSignature: "com.facebook.ads",
  creationDate: "2019-01-01",
};

const GOOGLE_ANALYTICS: MergedTrackerRecord = {
  id: 10,
  name: "Google Firebase Analytics",
  category: "Analytics",
  website: "https://firebase.google.com",
  codeSignature: "com.google.firebase.analytics",
  creationDate: "2019-01-01",
};

const CRASHLYTICS: MergedTrackerRecord = {
  id: 27,
  name: "Firebase Crashlytics",
  category: "Crash reporting",
  website: "https://firebase.google.com",
  codeSignature: "com.google.firebase.crashlytics",
  creationDate: "2019-01-01",
};

const BASELINE_DEVICE_APPS: MergedAppRecord[] = [
  {
    packageName: "com.instagram.android",
    displayName: "Instagram",
    installSource: "com.android.vending",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: false,
    icon: null,
    source: "exodus",
    trackerCount: 2,
    trackers: [META_TRACKER, GOOGLE_ANALYTICS],
    permissions: [
      { name: "android.permission.CAMERA", granted: true },
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: true },
    ],
    scannedAt: 12345678,
  },
  {
    packageName: "com.facebook.orca",
    displayName: "Messenger",
    installSource: "com.android.vending",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: false,
    icon: null,
    source: "exodus",
    trackerCount: 2,
    trackers: [META_TRACKER, CRASHLYTICS],
    permissions: [
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.READ_CONTACTS", granted: true },
    ],
    scannedAt: 12345678,
  },
  {
    packageName: "org.thoughtcrime.securesms",
    displayName: "Signal",
    installSource: "com.android.vending",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: false,
    icon: null,
    source: "exodus",
    trackerCount: 0,
    trackers: [],
    permissions: [
      { name: "android.permission.CAMERA", granted: true },
    ],
    scannedAt: 12345678,
  },
];

test("simulation store: initially clean and inactive", () => {
  useSimulationStore.getState().resetSimulation();
  useAppStore.getState().setApps([...BASELINE_DEVICE_APPS]);

  assert.equal(useSimulationStore.getState().hasActiveSimulation(), false);
  assert.equal(useSimulationStore.getState().simulatedInstalled.length, 0);
  assert.equal(
    useSimulationStore.getState().simulatedUninstalledPackageNames.length,
    0
  );

  const initialGraph = useAppStore.getState().graph;
  assert.ok(initialGraph);
  assert.equal(initialGraph.appNodes.length, 3);
  assert.equal(useAppStore.getState().riskSummary?.totalApps, 3);
});

test("simulate install: adds non-device app, updates graph and scores live", () => {
  useSimulationStore.getState().resetSimulation();
  useAppStore.getState().setApps([...BASELINE_DEVICE_APPS]);

  const baselineRiskSummary = useAppStore.getState().riskSummary;
  assert.ok(baselineRiskSummary);

  const tinderApp = {
    packageName: "com.tinder",
    displayName: "Tinder",
    trackers: [META_TRACKER, GOOGLE_ANALYTICS],
    permissions: [{ name: "android.permission.ACCESS_FINE_LOCATION", granted: true }],
  };

  useSimulationStore.getState().simulateInstall(tinderApp);

  assert.equal(useSimulationStore.getState().hasActiveSimulation(), true);
  assert.equal(useSimulationStore.getState().isSimulatedInstalled("com.tinder"), true);

  const updatedGraph = useAppStore.getState().graph;
  assert.ok(updatedGraph);

  // AppNodes should now contain Tinder
  const tinderNode = updatedGraph.appNodes.find((a) => a.id === "com.tinder");
  assert.ok(tinderNode, "Tinder must exist in graph.appNodes");
  assert.equal(tinderNode.source, "simulated");
  assert.equal(tinderNode.installed, false);

  // Total apps in summary must increase from 3 to 4
  const updatedSummary = useAppStore.getState().riskSummary;
  assert.ok(updatedSummary);
  assert.equal(updatedSummary.totalApps, 4);

  // Meta tracker (49) must now embed Tinder alongside Instagram and Messenger
  const metaSdkNode = updatedGraph.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdkNode);
  assert.equal(metaSdkNode.appIds.length, 3);
  assert.ok(metaSdkNode.appIds.includes("com.tinder"));

  // Real device apps in store must remain unchanged
  assert.equal(useAppStore.getState().apps.length, 3);
  assert.equal(
    useAppStore.getState().apps.some((a) => a.packageName === "com.tinder"),
    false
  );
});

test("simulate uninstall: removes on-device app from graph and re-derives risk live", () => {
  useSimulationStore.getState().resetSimulation();
  useAppStore.getState().setApps([...BASELINE_DEVICE_APPS]);

  const initialSummary = useAppStore.getState().riskSummary;
  assert.ok(initialSummary);
  assert.equal(initialSummary.totalApps, 3);

  // Simulate uninstalling Instagram
  useSimulationStore.getState().simulateUninstall("com.instagram.android");

  assert.equal(useSimulationStore.getState().hasActiveSimulation(), true);
  assert.equal(
    useSimulationStore.getState().isSimulatedUninstalled("com.instagram.android"),
    true
  );

  const updatedGraph = useAppStore.getState().graph;
  assert.ok(updatedGraph);

  // Instagram must be absent from the active graph
  const instagramNode = updatedGraph.appNodes.find((a) => a.id === "com.instagram.android");
  assert.equal(instagramNode, undefined, "Uninstalled app must not be in active graph");

  // Total apps must drop from 3 to 2
  const updatedSummary = useAppStore.getState().riskSummary;
  assert.ok(updatedSummary);
  assert.equal(updatedSummary.totalApps, 2);

  // Meta tracker (49) must now only be linked to Messenger
  const metaSdkNode = updatedGraph.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdkNode);
  assert.equal(metaSdkNode.appIds.length, 1);
  assert.equal(metaSdkNode.appIds[0], "com.facebook.orca");

  // Real device apps array must not be mutated
  assert.equal(useAppStore.getState().apps.length, 3);
  assert.equal(
    useAppStore.getState().apps.some((a) => a.packageName === "com.instagram.android"),
    true
  );
});

test("toggle simulation actions: toggles on and off cleanly", () => {
  useSimulationStore.getState().resetSimulation();
  useAppStore.getState().setApps([...BASELINE_DEVICE_APPS]);

  const tinderApp = {
    packageName: "com.tinder",
    displayName: "Tinder",
    trackers: [META_TRACKER],
  };

  // Toggle install on
  useSimulationStore.getState().toggleSimulateInstall(tinderApp);
  assert.equal(useSimulationStore.getState().isSimulatedInstalled("com.tinder"), true);
  assert.equal(useAppStore.getState().graph?.appNodes.length, 4);

  // Toggle install off (removes simulated install)
  useSimulationStore.getState().toggleSimulateInstall(tinderApp);
  assert.equal(useSimulationStore.getState().isSimulatedInstalled("com.tinder"), false);
  assert.equal(useAppStore.getState().graph?.appNodes.length, 3);

  // Toggle uninstall on real app
  useSimulationStore.getState().toggleSimulateUninstall("com.facebook.orca");
  assert.equal(
    useSimulationStore.getState().isSimulatedUninstalled("com.facebook.orca"),
    true
  );
  assert.equal(useAppStore.getState().graph?.appNodes.length, 2);

  // Toggle uninstall off (restores real app)
  useSimulationStore.getState().toggleSimulateUninstall("com.facebook.orca");
  assert.equal(
    useSimulationStore.getState().isSimulatedUninstalled("com.facebook.orca"),
    false
  );
  assert.equal(useAppStore.getState().graph?.appNodes.length, 3);
});

test("reset simulation: restores exact baseline graph and summary in one call", () => {
  useSimulationStore.getState().resetSimulation();
  useAppStore.getState().setApps([...BASELINE_DEVICE_APPS]);

  const baselineGraph = useAppStore.getState().graph;
  const baselineSummary = useAppStore.getState().riskSummary;
  assert.ok(baselineGraph);
  assert.ok(baselineSummary);

  // Apply compound simulations
  useSimulationStore.getState().simulateInstall({
    packageName: "com.zhiliaoapp.musically",
    displayName: "TikTok",
    trackers: [META_TRACKER],
  });
  useSimulationStore.getState().simulateUninstall("com.instagram.android");

  assert.equal(useSimulationStore.getState().hasActiveSimulation(), true);

  // Trigger one-tap reset
  useSimulationStore.getState().resetSimulation();

  assert.equal(useSimulationStore.getState().hasActiveSimulation(), false);
  assert.equal(useSimulationStore.getState().simulatedInstalled.length, 0);
  assert.equal(
    useSimulationStore.getState().simulatedUninstalledPackageNames.length,
    0
  );

  const resetGraph = useAppStore.getState().graph;
  const resetSummary = useAppStore.getState().riskSummary;
  assert.ok(resetGraph);
  assert.ok(resetSummary);

  assert.equal(resetGraph.appNodes.length, baselineGraph.appNodes.length);
  assert.equal(resetSummary.exposureScore, baselineSummary.exposureScore);
  assert.equal(resetSummary.totalApps, baselineSummary.totalApps);
  assert.equal(resetSummary.sharedSdkCount, baselineSummary.sharedSdkCount);
});

test("immutability: real device data is never mutated by simulation store", () => {
  const originalJson = JSON.stringify(BASELINE_DEVICE_APPS);
  useAppStore.getState().setApps(JSON.parse(originalJson));

  useSimulationStore.getState().simulateInstall({
    packageName: "com.netflix.mediaclient",
    displayName: "Netflix",
    trackers: [GOOGLE_ANALYTICS],
  });
  useSimulationStore.getState().simulateUninstall("org.thoughtcrime.securesms");

  const storedAppsJson = JSON.stringify(useAppStore.getState().apps);
  assert.equal(storedAppsJson, originalJson, "Real device apps in store must not be mutated");

  useSimulationStore.getState().resetSimulation();
  assert.equal(
    JSON.stringify(useAppStore.getState().apps),
    originalJson,
    "Real device apps must remain strictly unchanged after reset"
  );
});

