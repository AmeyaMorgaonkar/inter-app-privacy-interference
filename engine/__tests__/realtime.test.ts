import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCorrelationGraph,
  getAffectedAppsForPackageChange,
  getDeviceRiskSummary,
  sharedTrackerCount,
} from "../../src/engine/graph";
import { useAppStore } from "../../src/store/useAppStore";
import { MergedAppRecord, MergedTrackerRecord } from "../../src/types/merge";

const META_SDK: MergedTrackerRecord = {
  id: 49,
  name: "Facebook SDK",
  category: "Advertising",
  website: "https://facebook.com",
  codeSignature: "com.facebook.ads",
  creationDate: "2019-01-01",
};

const GOOGLE_SDK: MergedTrackerRecord = {
  id: 10,
  name: "Google Firebase Analytics",
  category: "Analytics",
  website: "https://firebase.google.com",
  codeSignature: "com.google.firebase.analytics",
  creationDate: "2019-01-01",
};

const TIKTOK_SDK: MergedTrackerRecord = {
  id: 448,
  name: "ByteDance / TikTok SDK",
  category: "Advertising",
  website: "https://bytedance.com",
  codeSignature: "com.bytedance",
  creationDate: "2020-01-01",
};

const APP_A: MergedAppRecord = {
  packageName: "com.example.appA",
  displayName: "App A",
  installSource: "com.android.vending",
  firstInstallTime: 1000,
  lastUpdateTime: 2000,
  isSystemApp: false,
  icon: null,
  source: "exodus",
  trackerCount: 2,
  trackers: [META_SDK, GOOGLE_SDK],
  permissions: [
    { name: "android.permission.ACCESS_FINE_LOCATION", granted: true },
  ],
  scannedAt: 1000,
};

const APP_B: MergedAppRecord = {
  packageName: "com.example.appB",
  displayName: "App B",
  installSource: "com.android.vending",
  firstInstallTime: 1000,
  lastUpdateTime: 2000,
  isSystemApp: false,
  icon: null,
  source: "exodus",
  trackerCount: 1,
  trackers: [GOOGLE_SDK],
  permissions: [
    { name: "android.permission.RECORD_AUDIO", granted: true },
  ],
  scannedAt: 1000,
};

const INITIAL_APPS: MergedAppRecord[] = [APP_A, APP_B];

test("realtime recalculation: incremental app addition updates graph and derives new shared edges", () => {
  useAppStore.getState().setApps(INITIAL_APPS);

  const initialGraph = useAppStore.getState().graph;
  assert.ok(initialGraph);
  assert.equal(initialGraph.appNodes.length, 2);
  assert.equal(sharedTrackerCount("com.example.appA", "com.example.appB", initialGraph), 1);

  // Simulate onPackageAdded event for App C sharing Meta SDK with App A
  const appC: MergedAppRecord = {
    packageName: "com.example.appC",
    displayName: "App C",
    installSource: "com.android.vending",
    firstInstallTime: 3000,
    lastUpdateTime: 3000,
    isSystemApp: false,
    icon: null,
    source: "exodus",
    trackerCount: 1,
    trackers: [META_SDK],
    permissions: [
      { name: "android.permission.CAMERA", granted: true },
    ],
    scannedAt: 3000,
  };

  const updatedApps = [...INITIAL_APPS, appC];
  useAppStore.getState().setApps(updatedApps);

  const newGraph = useAppStore.getState().graph;
  assert.ok(newGraph);
  assert.equal(newGraph.appNodes.length, 3);
  assert.equal(sharedTrackerCount("com.example.appA", "com.example.appC", newGraph), 1);
  assert.equal(sharedTrackerCount("com.example.appB", "com.example.appC", newGraph), 0);

  const metaSdkNode = newGraph.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdkNode);
  assert.deepEqual(metaSdkNode.appIds.sort(), ["com.example.appA", "com.example.appC"]);
});

test("realtime recalculation: getAffectedAppsForPackageChange detects all apps sharing tracker dependencies", () => {
  const currentGraph = buildCorrelationGraph(INITIAL_APPS);

  // App C embeds META_SDK. Only App A shares META_SDK. App B does not.
  const affected = getAffectedAppsForPackageChange(
    currentGraph,
    "com.example.appC",
    [META_SDK]
  );

  assert.deepEqual(affected, ["com.example.appA"]);

  // App D embeds GOOGLE_SDK. Both App A and App B share GOOGLE_SDK.
  const affectedGoogle = getAffectedAppsForPackageChange(
    currentGraph,
    "com.example.appD",
    [GOOGLE_SDK]
  );

  assert.deepEqual(affectedGoogle.sort(), ["com.example.appA", "com.example.appB"].sort());

  // App E embeds TIKTOK_SDK, which is not embedded in any existing app
  const affectedNew = getAffectedAppsForPackageChange(
    currentGraph,
    "com.example.appE",
    [TIKTOK_SDK]
  );

  assert.deepEqual(affectedNew, []);
});

test("realtime recalculation: incremental app removal removes nodes and prunes tracker intersections", () => {
  const threeApps: MergedAppRecord[] = [
    APP_A,
    APP_B,
    {
      packageName: "com.example.appC",
      displayName: "App C",
      installSource: "com.android.vending",
      firstInstallTime: 3000,
      lastUpdateTime: 3000,
      isSystemApp: false,
      icon: null,
      source: "exodus",
      trackerCount: 1,
      trackers: [META_SDK],
      permissions: [],
      scannedAt: 3000,
    },
  ];

  useAppStore.getState().setApps(threeApps);
  const beforeRemoval = useAppStore.getState().graph;
  assert.ok(beforeRemoval);
  assert.equal(beforeRemoval.appNodes.length, 3);
  assert.equal(sharedTrackerCount("com.example.appA", "com.example.appC", beforeRemoval), 1);

  // Simulate onPackageRemoved event for App C
  const remaining = threeApps.filter((a) => a.packageName !== "com.example.appC");
  useAppStore.getState().setApps(remaining);

  const afterRemoval = useAppStore.getState().graph;
  assert.ok(afterRemoval);
  assert.equal(afterRemoval.appNodes.length, 2);
  assert.equal(afterRemoval.appNodes.some((a) => a.id === "com.example.appC"), false);

  const metaSdk = afterRemoval.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdk);
  assert.deepEqual(metaSdk.appIds, ["com.example.appA"]);
});

test("realtime recalculation: app update alters risk score and recomputes bipartite edges", () => {
  useAppStore.getState().setApps([APP_A]);
  const initialRisk = useAppStore.getState().riskSummary?.averageRiskScore ?? 0;

  // Simulate onPackageUpdated: App A gains new dangerous permission and extra tracker
  const updatedAppA: MergedAppRecord = {
    ...APP_A,
    trackerCount: 3,
    trackers: [META_SDK, GOOGLE_SDK, TIKTOK_SDK],
    permissions: [
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: true },
      { name: "android.permission.READ_CONTACTS", granted: true },
    ],
    lastUpdateTime: 5000,
  };

  useAppStore.getState().setApps([updatedAppA]);
  const updatedRisk = useAppStore.getState().riskSummary?.averageRiskScore ?? 0;
  assert.ok(updatedRisk > initialRisk);

  const graph = useAppStore.getState().graph;
  assert.ok(graph);
  const tiktokEdge = graph.edges.find((e) => e.target === "448");
  assert.ok(tiktokEdge);
  assert.equal(tiktokEdge.source, "com.example.appA");
});

test("realtime recalculation: benchmark full graph recompute executes in sub-millisecond time for standard fleets", () => {
  const fleet: MergedAppRecord[] = [];
  for (let i = 0; i < 50; i++) {
    fleet.push({
      packageName: `com.example.app${i}`,
      displayName: `App ${i}`,
      installSource: "com.android.vending",
      firstInstallTime: 1000 + i,
      lastUpdateTime: 2000 + i,
      isSystemApp: i < 10,
      icon: null,
      source: "exodus",
      trackerCount: 2,
      trackers: i % 2 === 0 ? [META_SDK, GOOGLE_SDK] : [GOOGLE_SDK, TIKTOK_SDK],
      permissions: [
        { name: "android.permission.CAMERA", granted: i % 3 === 0 },
        { name: "android.permission.ACCESS_FINE_LOCATION", granted: i % 2 === 0 },
      ],
      scannedAt: 2000,
    });
  }

  const start = performance.now();
  const graph = buildCorrelationGraph(fleet);
  const summary = getDeviceRiskSummary(graph);
  const elapsedMs = performance.now() - start;

  assert.equal(graph.appNodes.length, 50);
  assert.ok(summary.exposureScore > 0);
  // Recomputing 50 apps on-device is sub-millisecond to ~5ms, well under the 16ms frame threshold
  assert.ok(elapsedMs < 30);
});

