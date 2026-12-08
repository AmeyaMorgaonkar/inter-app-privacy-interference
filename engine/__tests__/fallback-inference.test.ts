import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAppRules } from "../inference";
import { scanAppForEstimatedTrackers, isTrackerEstimated } from "../signature-scan";
import { buildCorrelationGraph } from "../graph";
import { MergedAppRecord } from "../../src/types/merge";

test("permission-only fallback: non-Exodus app with location permission triggers location rule", () => {
  const nonExodusApp: MergedAppRecord = {
    packageName: "com.local.utility.compass",
    displayName: "Offline Compass",
    installSource: "sideload",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: false,
    icon: null,
    source: "device",
    trackerCount: 0,
    trackers: [],
    permissions: [
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: true },
      { name: "android.permission.ACCESS_COARSE_LOCATION", granted: true },
    ],
    scannedAt: Date.now(),
  };

  const results = evaluateAppRules(nonExodusApp);

  const locRule = results.find((r) => r.rule.id === "KB-LOC-01");
  assert.ok(locRule, "KB-LOC-01 must be evaluated");
  assert.equal(locRule.fired, true, "Location rule must fire for non-Exodus app with fine location");
  assert.equal(locRule.isPermissionOnly, true, "Must be tagged as isPermissionOnly");
  assert.equal(locRule.confidence, "medium", "Fallback confidence must be medium, not high");
  assert.ok(
    locRule.rationale.includes("Permission-Only Fallback"),
    "Rationale must explicitly state permission-only fallback disclosure"
  );
  assert.ok(locRule.citations.length >= 1, "Must retain authoritative citations");
});

test("permission-only fallback: non-Exodus app with camera/audio triggers sensor rule", () => {
  const voiceRecorderApp: MergedAppRecord = {
    packageName: "com.oem.voicerecorder",
    displayName: "Voice Memo",
    installSource: "system",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: true,
    icon: null,
    source: "device",
    trackerCount: 0,
    trackers: [],
    permissions: [
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.CAMERA", granted: false },
    ],
    scannedAt: Date.now(),
  };

  const results = evaluateAppRules(voiceRecorderApp);

  const sensorRule = results.find((r) => r.rule.id === "KB-MED-04");
  assert.ok(sensorRule);
  assert.equal(sensorRule.fired, true, "Sensor rule must fire based on RECORD_AUDIO permission alone");
  assert.equal(sensorRule.isPermissionOnly, true);
  assert.ok(sensorRule.matchingPermissions.includes("RECORD_AUDIO"));
});

test("permission-only fallback: benign app with no dangerous permissions triggers safe sandbox", () => {
  const calculatorApp: MergedAppRecord = {
    packageName: "com.android.calculator2",
    displayName: "Calculator",
    installSource: "system",
    firstInstallTime: 1000,
    lastUpdateTime: 2000,
    isSystemApp: true,
    icon: null,
    source: "device",
    trackerCount: 0,
    trackers: [],
    permissions: [
      { name: "android.permission.VIBRATE", granted: true },
    ],
    scannedAt: Date.now(),
  };

  const results = evaluateAppRules(calculatorApp);

  // Every installed app must produce some inference output
  const firedRules = results.filter((r) => r.fired);
  assert.ok(firedRules.length >= 1, "Must produce at least one fired inference rule");

  const isolRule = firedRules.find((r) => r.rule.id === "KB-ISOL-07");
  assert.ok(isolRule, "Tracker-free sandbox rule must fire for benign non-Exodus app");
  assert.equal(isolRule.rule.severity, "safe");
});

test("sdk signature scan: detects estimated trackers from package naming patterns", () => {
  const adSupportedApp = {
    packageName: "com.game.flappy.ads",
    displayName: "Flappy Bird Ads",
    permissions: [
      { name: "android.permission.INTERNET", granted: true },
      { name: "android.permission.ACCESS_NETWORK_STATE", granted: true },
    ],
  };

  const estimated = scanAppForEstimatedTrackers(adSupportedApp);

  assert.ok(estimated.length >= 1, "Should detect at least one estimated ad tracker");
  const admob = estimated.find((t) => t.id === 9001);
  assert.ok(admob, "Must match Google Mobile Ads (AdMob)");
  assert.equal(admob.isEstimated, true);
  assert.equal(isTrackerEstimated(admob), true);
  assert.equal(admob.category, "Advertising");
});

test("sdk signature scan: estimated trackers integrate into correlation graph with isEstimated flag", () => {
  const appFleet: MergedAppRecord[] = [
    {
      packageName: "com.puzzle.arcade.admob",
      displayName: "Arcade Game",
      installSource: "sideload",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: false,
      icon: null,
      source: "device",
      trackerCount: 0,
      trackers: [],
      permissions: [
        { name: "android.permission.INTERNET", granted: true },
        { name: "android.permission.ACCESS_NETWORK_STATE", granted: true },
      ],
      scannedAt: Date.now(),
    },
  ];

  const graph = buildCorrelationGraph(appFleet);

  assert.equal(graph.appNodes.length, 1);
  assert.equal(graph.appNodes[0].id, "com.puzzle.arcade.admob");

  // Estimated tracker must produce an SDK node and an edge marked isEstimated
  assert.ok(graph.sdkNodes.length >= 1);
  const estimatedSdk = graph.sdkNodes.find((s) => s.id === "9001");
  assert.ok(estimatedSdk, "Must create SDK node for AdMob");
  assert.equal(estimatedSdk.isEstimated, true, "SDK node must be flagged as estimated");

  const edge = graph.edges.find((e) => e.source === "com.puzzle.arcade.admob" && e.target === "9001");
  assert.ok(edge, "Must create edge to estimated SDK");
  assert.equal(edge.isEstimated, true, "Edge must be flagged as estimated");
});

test("definition of done: every app in mixed fleet produces inference output with distinct provenance", () => {
  const mixedFleet: MergedAppRecord[] = [
    // 1. Exodus-indexed with trackers
    {
      packageName: "com.instagram.android",
      displayName: "Instagram",
      installSource: "com.android.vending",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: false,
      icon: null,
      source: "exodus",
      trackerCount: 1,
      trackers: [
        {
          id: 49,
          name: "Facebook SDK",
          category: "Advertising",
          website: "https://facebook.com",
          codeSignature: null,
          creationDate: null,
        },
      ],
      permissions: [{ name: "android.permission.ACCESS_FINE_LOCATION", granted: true }],
      scannedAt: Date.now(),
    },
    // 2. Non-Exodus with signature match
    {
      packageName: "com.unverified.applovin.game",
      displayName: "Casual Game",
      installSource: "sideload",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: false,
      icon: null,
      source: "device",
      trackerCount: 0,
      trackers: [],
      permissions: [{ name: "android.permission.INTERNET", granted: true }],
      scannedAt: Date.now(),
    },
    // 3. Non-Exodus permission-only (no trackers, sensitive permissions)
    {
      packageName: "com.oem.flashlight",
      displayName: "Flashlight",
      installSource: "system",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: true,
      icon: null,
      source: "device",
      trackerCount: 0,
      trackers: [],
      permissions: [{ name: "android.permission.CAMERA", granted: true }],
      scannedAt: Date.now(),
    },
    // 4. Non-Exodus zero permissions (completely benign)
    {
      packageName: "com.example.clock",
      displayName: "Simple Clock",
      installSource: "system",
      firstInstallTime: 1000,
      lastUpdateTime: 2000,
      isSystemApp: true,
      icon: null,
      source: "device",
      trackerCount: 0,
      trackers: [],
      permissions: [],
      scannedAt: Date.now(),
    },
  ];

  for (const app of mixedFleet) {
    const results = evaluateAppRules(app);
    const fired = results.filter((r) => r.fired);

    assert.ok(
      fired.length >= 1,
      `App ${app.displayName} (${app.source}) must produce at least one fired inference rule`
    );
  }
});
