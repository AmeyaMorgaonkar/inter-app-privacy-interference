import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCorrelationGraph,
  getAppsForTracker,
  getDeviceRiskSummary,
  getSharedTrackers,
  sharedTrackerCount,
} from "../graph";
import { MergedAppRecord } from "../../src/types/merge";
import { AppNode } from "../../src/types/graph";

const META_TRACKER = {
  id: 49,
  name: "Facebook SDK",
  category: "Advertising",
  website: "https://facebook.com",
  codeSignature: "com.facebook.ads",
  creationDate: "2019-01-01",
};

const GOOGLE_ANALYTICS = {
  id: 10,
  name: "Google Firebase Analytics",
  category: "Analytics",
  website: "https://firebase.google.com",
  codeSignature: "com.google.firebase.analytics",
  creationDate: "2019-01-01",
};

const CRASHLYTICS = {
  id: 27,
  name: "Firebase Crashlytics",
  category: "Crash reporting",
  website: "https://firebase.google.com",
  codeSignature: "com.google.firebase.crashlytics",
  creationDate: "2019-01-01",
};

const FIXTURE_APPS: MergedAppRecord[] = [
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
    scannedAt: Date.now(),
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
    scannedAt: Date.now(),
  },
  {
    packageName: "com.booking",
    displayName: "Booking.com",
    installSource: "com.android.vending",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: false,
    icon: null,
    source: "exodus",
    trackerCount: 1,
    trackers: [META_TRACKER],
    permissions: [
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: false },
    ],
    scannedAt: Date.now(),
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
    scannedAt: Date.now(),
  },
];

test("bipartite structure: only App->SDK edges exist, never App->App direct edges", () => {
  const graph = buildCorrelationGraph(FIXTURE_APPS);

  assert.equal(graph.appNodes.length, 4);
  assert.equal(graph.sdkNodes.length, 3);

  const appIds = new Set(graph.appNodes.map((a) => a.id));
  const sdkIds = new Set(graph.sdkNodes.map((s) => s.id));

  for (const edge of graph.edges) {
    assert.equal(edge.relation, "embeds");
    assert.ok(appIds.has(edge.source), `Source must be an AppNode, got ${edge.source}`);
    assert.ok(sdkIds.has(edge.target), `Target must be an SdkNode, got ${edge.target}`);
    assert.ok(!appIds.has(edge.target), `Target must NOT be an AppNode: ${edge.target}`);
  }
});

test("concrete brief example: Meta tracker embedded across Instagram, Messenger, and Booking.com", () => {
  const graph = buildCorrelationGraph(FIXTURE_APPS);

  const metaSdk = graph.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdk, "Meta SDK node must exist");
  if (!metaSdk) return;

  assert.equal(metaSdk.label, "Facebook SDK");
  assert.equal(metaSdk.category, "Advertising");
  assert.equal(metaSdk.vendor, "facebook.com");

  assert.equal(metaSdk.appIds.length, 3);
  assert.deepEqual(metaSdk.appIds.sort(), [
    "com.booking",
    "com.facebook.orca",
    "com.instagram.android",
  ]);

  const metaEdges = graph.edges.filter((e) => e.target === "49");
  assert.equal(metaEdges.length, 3);

  const sources = metaEdges.map((e) => e.source).sort();
  assert.deepEqual(sources, [
    "com.booking",
    "com.facebook.orca",
    "com.instagram.android",
  ]);
});

test("derived views: sharedTrackerCount and getSharedTrackers compute intersections", () => {
  const graph = buildCorrelationGraph(FIXTURE_APPS);

  assert.equal(
    sharedTrackerCount("com.instagram.android", "com.facebook.orca", graph),
    1
  );
  assert.equal(
    sharedTrackerCount("com.instagram.android", "com.booking", graph),
    1
  );
  assert.equal(
    sharedTrackerCount("com.facebook.orca", "com.booking", graph),
    1
  );
  assert.equal(
    sharedTrackerCount("com.instagram.android", "org.thoughtcrime.securesms", graph),
    0
  );

  const shared = getSharedTrackers("com.instagram.android", "com.facebook.orca", graph);
  assert.equal(shared.length, 1);
  assert.equal(shared[0].id, "49");

  const appsWithMeta = getAppsForTracker("49", graph);
  assert.equal(appsWithMeta.length, 3);
});

test("composite risk score: properly bounded and reflects shared tracker exposure", () => {
  const graph = buildCorrelationGraph(FIXTURE_APPS);

  const instagram = graph.appNodes.find((a) => a.id === "com.instagram.android");
  const signal = graph.appNodes.find((a) => a.id === "org.thoughtcrime.securesms");

  assert.ok(instagram);
  assert.ok(signal);
  if (!instagram || !signal) return;

  assert.ok(instagram.riskScore >= 0 && instagram.riskScore <= 100);
  assert.ok(signal.riskScore >= 0 && signal.riskScore <= 100);

  assert.ok(
    instagram.riskScore > signal.riskScore,
    `Instagram risk (${instagram.riskScore}) should exceed Signal risk (${signal.riskScore})`
  );
});

test("simulated state: toggling install and uninstall recomputes graph cleanly", () => {
  const simulation = {
    simulatedUninstalledPackageNames: ["com.booking"],
    simulatedInstalled: [
      {
        packageName: "com.tinder",
        displayName: "Tinder",
        trackers: [META_TRACKER],
        permissions: [{ name: "android.permission.ACCESS_FINE_LOCATION", granted: true }],
      },
    ],
  };

  const graph = buildCorrelationGraph(FIXTURE_APPS, simulation);

  const bookingNode = graph.appNodes.find((a) => a.id === "com.booking");
  assert.equal(bookingNode, undefined, "Uninstalled app must not be in appNodes");

  const tinderNode = graph.appNodes.find((a) => a.id === "com.tinder");
  assert.ok(tinderNode, "Simulated app must exist in appNodes");
  if (!tinderNode) return;

  assert.equal(tinderNode.installed, false);
  assert.equal(tinderNode.source, "simulated");

  const metaSdk = graph.sdkNodes.find((s) => s.id === "49");
  assert.ok(metaSdk);
  if (!metaSdk) return;

  assert.ok(!metaSdk.appIds.includes("com.booking"));
  assert.ok(metaSdk.appIds.includes("com.tinder"));

  const summary = getDeviceRiskSummary(graph);
  assert.equal(summary.totalApps, 4);
  assert.ok(summary.averageRiskScore > 0);
});

test("share serialization: compressed base64 URL round-trip reproduces identical graph", () => {
  const { serializeGraphToUrlParam, deserializeGraphFromUrlParam } = require("../share");

  const graph = buildCorrelationGraph(FIXTURE_APPS);
  const encoded = serializeGraphToUrlParam(graph);

  assert.ok(typeof encoded === "string");
  assert.ok(encoded.length > 20);

  const decoded = deserializeGraphFromUrlParam(encoded);
  assert.ok(decoded);
  if (!decoded) return;

  assert.equal(decoded.appNodes.length, graph.appNodes.length);
  assert.equal(decoded.sdkNodes.length, graph.sdkNodes.length);
  assert.equal(decoded.edges.length, graph.edges.length);

  const instagramOrig = graph.appNodes.find((a: AppNode) => a.id === "com.instagram.android");
  const instagramDecoded = decoded.appNodes.find((a: AppNode) => a.id === "com.instagram.android");
  assert.ok(instagramOrig && instagramDecoded);
  assert.equal(instagramOrig.riskScore, instagramDecoded.riskScore);
});

test("layout engine: computeGraphLayout caches and returns valid coordinate bounds", () => {
  const { computeGraphLayout } = require("../layout");

  const graph = buildCorrelationGraph(FIXTURE_APPS);
  const layout = computeGraphLayout(graph, 800, 800);

  assert.equal(layout.nodes.length, graph.nodes.length);
  assert.equal(layout.edges.length, graph.edges.length);

  assert.ok(layout.bounds.width >= 800);
  assert.ok(layout.bounds.height >= 800);

  for (const node of layout.nodes) {
    assert.ok(isFinite(node.x), `Node ${node.id} x coordinate is non-finite`);
    assert.ok(isFinite(node.y), `Node ${node.id} y coordinate is non-finite`);
    assert.ok(node.radius > 0);
  }
});

test("smart filtering: keeps tracker apps + pinned top offenders and honors user_apps filter", () => {
  const { filterCorrelationGraph } = require("../graph");

  const apps: MergedAppRecord[] = [
    ...FIXTURE_APPS,
    {
      packageName: "com.android.system.telemetry",
      displayName: "System Telemetry",
      installSource: "system",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: true,
      icon: null,
      source: "exodus",
      trackerCount: 1,
      trackers: [META_TRACKER],
      permissions: [{ name: "android.permission.ACCESS_FINE_LOCATION", granted: true }],
      scannedAt: Date.now(),
    },
  ];

  // Add 12 zero-tracker low-risk apps so only top 10 overall are pinned
  for (let i = 0; i < 12; i++) {
    apps.push({
      packageName: `com.benign.app${i}`,
      displayName: `Benign ${i}`,
      installSource: "com.android.vending",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: false,
      icon: null,
      source: "device",
      trackerCount: 0,
      trackers: [],
      permissions: [],
      scannedAt: Date.now(),
    });
  }

  const fullGraph = buildCorrelationGraph(apps);
  const allFiltered = filterCorrelationGraph(fullGraph, "all_with_trackers");
  assert.ok(allFiltered.shownAppCount < fullGraph.appNodes.length);
  assert.ok(allFiltered.hiddenNoTrackerCount > 0);
  assert.equal(allFiltered.pinnedIds.size, 10);

  const userFiltered = filterCorrelationGraph(fullGraph, "user_apps");
  // System app with high risk in top 10 stays pinned; non-pinned system apps would be excluded
  assert.ok(
    userFiltered.graph.appNodes.some((a: AppNode) => a.id === "com.android.system.telemetry")
  );
});

test("share minimal serialization: uses hash fragment and omits permissions", () => {
  const {
    generateShareUrl,
    extractGraphParamFromLocation,
    deserializeGraphFromUrlParam,
  } = require("../share");

  const graph = buildCorrelationGraph(FIXTURE_APPS);
  const url = generateShareUrl(graph, "https://example.com", { minimal: true });
  assert.ok(url.startsWith("https://example.com/share#graph="));

  const fragment = url.slice(url.indexOf("#"));
  const extracted = extractGraphParamFromLocation("", fragment);
  assert.ok(extracted);

  const decoded = deserializeGraphFromUrlParam(extracted!);
  assert.ok(decoded);
  assert.equal(decoded!.appNodes.length, graph.appNodes.length);
  assert.equal(decoded!.appNodes[0].permissions.length, 0);
});

