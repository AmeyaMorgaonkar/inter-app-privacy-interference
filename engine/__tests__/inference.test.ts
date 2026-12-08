import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateAppRules,
  evaluateDeviceRules,
  INFERENCE_RULES,
  KNOWLEDGE_BASE_VERSION,
} from "../inference";
import { buildCorrelationGraph } from "../graph";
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

const TEST_APPS: MergedAppRecord[] = [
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
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: true },
      { name: "android.permission.READ_CONTACTS", granted: true },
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
    trackerCount: 1,
    trackers: [META_TRACKER],
    permissions: [
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.READ_CONTACTS", granted: false },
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
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: false },
    ],
    scannedAt: Date.now(),
  },
];

test("knowledge base integrity: every rule has formal structure and primary citations", () => {
  assert.ok(INFERENCE_RULES.length >= 7, "Must contain at least 7 formal inference rules");
  assert.ok(KNOWLEDGE_BASE_VERSION.startsWith("v"), "KB version must follow semantic format");

  for (const rule of INFERENCE_RULES) {
    assert.ok(rule.id.startsWith("KB-"), `Rule ID ${rule.id} must follow KB-* convention`);
    assert.ok(rule.title.length > 5, `Rule ${rule.id} must have a descriptive title`);
    assert.ok(rule.inferredCategory.length > 3, `Rule ${rule.id} must declare inferred category`);
    assert.ok(rule.rationale.length > 20, `Rule ${rule.id} must have an in-depth rationale`);
    assert.ok(rule.citations.length >= 1, `Rule ${rule.id} must have at least one citation`);

    for (const citation of rule.citations) {
      assert.ok(citation.title.length > 5, "Citation must have paper or report title");
      assert.ok(citation.source.length > 2, "Citation must have a source publication");
      assert.ok(citation.relevance.length > 10, "Citation must describe relevance to rule");
    }
  }
});

test("rule evaluation: Instagram triggers location, identity, contacts, audio, and analytics rules", () => {
  const graph = buildCorrelationGraph(TEST_APPS);
  const instagram = TEST_APPS[0];

  const results = evaluateAppRules(instagram, graph);

  // KB-LOC-01: Fine location + Advertising tracker
  const locRule = results.find((r) => r.rule.id === "KB-LOC-01");
  assert.ok(locRule);
  assert.equal(locRule.fired, true, "Location rule must fire for Instagram");
  assert.equal(locRule.confidence, "high");
  assert.ok(locRule.matchingPermissions.includes("ACCESS_FINE_LOCATION"));
  assert.ok(locRule.matchingTrackers.includes("Facebook SDK"));

  // KB-ID-02: Cross-app identity resolution (Meta SDK shared with Messenger)
  const idRule = results.find((r) => r.rule.id === "KB-ID-02");
  assert.ok(idRule);
  assert.equal(idRule.fired, true, "Identity rule must fire when tracker is shared across apps");
  assert.ok(idRule.sharingAppCount >= 2);

  // KB-SOC-03: Granted contacts permission + Advertising tracker
  const socRule = results.find((r) => r.rule.id === "KB-SOC-03");
  assert.ok(socRule);
  assert.equal(socRule.fired, true, "Contacts rule must fire when permission is granted");

  // KB-MED-04: Audio/Camera + Advertising/Analytics
  const medRule = results.find((r) => r.rule.id === "KB-MED-04");
  assert.ok(medRule);
  assert.equal(medRule.fired, true, "Audio/Camera rule must fire for Instagram");

  // KB-BEH-05: Analytics tracker present
  const behRule = results.find((r) => r.rule.id === "KB-BEH-05");
  assert.ok(behRule);
  assert.equal(behRule.fired, true, "Behavioral analytics rule must fire for Google Analytics");

  // KB-ISOL-07: Isolated tracker-free sandbox must NOT fire for Instagram
  const isolRule = results.find((r) => r.rule.id === "KB-ISOL-07");
  assert.ok(isolRule);
  assert.equal(isolRule.fired, false, "Tracker-free sandbox rule must not fire for Instagram");
});

test("rule evaluation: Signal fires tracker-free isolation rule and no tracking rules", () => {
  const graph = buildCorrelationGraph(TEST_APPS);
  const signal = TEST_APPS[2];

  const results = evaluateAppRules(signal, graph);

  // KB-ISOL-07: Must fire for Signal (zero trackers)
  const isolRule = results.find((r) => r.rule.id === "KB-ISOL-07");
  assert.ok(isolRule);
  assert.equal(isolRule.fired, true, "Isolation rule must fire for tracker-free Signal");
  assert.equal(isolRule.rule.severity, "safe");

  // All tracker-based rules must NOT fire
  const trackingRulesFired = results.filter(
    (r) => r.rule.id !== "KB-ISOL-07" && r.fired
  );
  assert.equal(trackingRulesFired.length, 0, "No tracking rules should fire for Signal");
});

test("rule evaluation: denied permissions prevent sensitive inference rules from firing", () => {
  const graph = buildCorrelationGraph(TEST_APPS);
  const messenger = TEST_APPS[1];

  const results = evaluateAppRules(messenger, graph);

  // Messenger has READ_CONTACTS denied
  const socRule = results.find((r) => r.rule.id === "KB-SOC-03");
  assert.ok(socRule);
  assert.equal(
    socRule.fired,
    false,
    "Contacts rule must not fire when READ_CONTACTS is denied"
  );
});

test("device-wide evaluation: accurately aggregates fired rules across app fleet", () => {
  const graph = buildCorrelationGraph(TEST_APPS);
  const deviceSummaries = evaluateDeviceRules(TEST_APPS, graph);

  const locSummary = deviceSummaries.find((s) => s.rule.id === "KB-LOC-01");
  assert.ok(locSummary);
  assert.equal(locSummary.firedCount, 1);
  assert.ok(locSummary.affectedApps.includes("Instagram"));

  const idSummary = deviceSummaries.find((s) => s.rule.id === "KB-ID-02");
  assert.ok(idSummary);
  assert.equal(idSummary.firedCount, 2);
  assert.ok(idSummary.affectedApps.includes("Instagram"));
  assert.ok(idSummary.affectedApps.includes("Messenger"));

  const isolSummary = deviceSummaries.find((s) => s.rule.id === "KB-ISOL-07");
  assert.ok(isolSummary);
  assert.equal(isolSummary.firedCount, 1);
  assert.ok(isolSummary.affectedApps.includes("Signal"));
});

