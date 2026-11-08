import { MergedPermissionRecord, MergedTrackerRecord } from "../types/merge";
import { timeSync } from "../utils/perf";

const HIGH_RISK_CATEGORIES = new Set([
  "advertising",
  "identification",
  "profiling",
  "fingerprinting",
  "location",
]);

const MEDIUM_RISK_CATEGORIES = new Set([
  "analytics",
]);

const SENSITIVE_PERMISSION_KEYWORDS = [
  "location",
  "contacts",
  "camera",
  "record_audio",
  "read_phone_state",
  "body_sensors",
];

const scoreCache = new Map<string, RiskScoreBreakdown>();

export function clearRiskScoreCache(): void {
  scoreCache.clear();
}

function calculateTrackerCountScore(trackerCount: number): number {
  if (trackerCount <= 0) return 0;
  if (trackerCount === 1) return 8;
  if (trackerCount === 2) return 14;
  if (trackerCount <= 5) return 22;
  if (trackerCount <= 10) return 28;
  return 35;
}

function calculateCategorySeverityScore(
  trackers: MergedTrackerRecord[],
  permissions: MergedPermissionRecord[]
): number {
  if (trackers.length === 0) {
    const dangerousGrantedCount = permissions.filter(
      (p) =>
        p.granted &&
        SENSITIVE_PERMISSION_KEYWORDS.some((kw) =>
          p.name.toLowerCase().includes(kw)
        )
    ).length;
    return Math.min(25, dangerousGrantedCount * 6);
  }

  let severityPoints = 0;
  const seenCategories = new Set<string>();

  for (const tracker of trackers) {
    const rawCategory = (tracker.category || "").trim().toLowerCase();
    if (!rawCategory || seenCategories.has(rawCategory)) continue;

    seenCategories.add(rawCategory);

    if (HIGH_RISK_CATEGORIES.has(rawCategory)) {
      severityPoints += 8;
    } else if (MEDIUM_RISK_CATEGORIES.has(rawCategory)) {
      severityPoints += 5;
    } else {
      severityPoints += 2;
    }
  }

  const hasLocationTracker = seenCategories.has("location") || seenCategories.has("advertising");
  const hasLocationPerm = permissions.some(
    (p) => p.granted && p.name.toLowerCase().includes("location")
  );
  if (hasLocationTracker && hasLocationPerm) {
    severityPoints += 6;
  }

  const hasContactsPerm = permissions.some(
    (p) => p.granted && p.name.toLowerCase().includes("contacts")
  );
  if (hasContactsPerm && seenCategories.has("advertising")) {
    severityPoints += 5;
  }

  return Math.min(35, severityPoints);
}

function calculateCrossAppSharingScore(
  trackerIds: number[],
  trackerAppOccurrences: Map<number, number>
): number {
  if (trackerIds.length === 0) return 0;

  let sharingPoints = 0;

  for (const tid of trackerIds) {
    const totalOccurrences = trackerAppOccurrences.get(tid) ?? 1;
    const otherAppsSharing = Math.max(0, totalOccurrences - 1);

    if (otherAppsSharing === 1) {
      sharingPoints += 4;
    } else if (otherAppsSharing === 2) {
      sharingPoints += 7;
    } else if (otherAppsSharing >= 3) {
      sharingPoints += Math.min(12, 7 + (otherAppsSharing - 2) * 2);
    }
  }

  return Math.min(30, sharingPoints);
}

export interface RiskScoreBreakdown {
  score: number;
  trackerCountScore: number;
  categorySeverityScore: number;
  crossAppSharingScore: number;
}

export function computeCompositeRiskScore(
  trackers: MergedTrackerRecord[],
  permissions: MergedPermissionRecord[],
  trackerAppOccurrences: Map<number, number>
): RiskScoreBreakdown {
  const trackerIdsKey = trackers.map((t) => t.id).sort((a, b) => a - b).join(",");
  const grantedPermsKey = permissions.filter((p) => p.granted).map((p) => p.name).sort().join(",");
  const occurrencesKey = trackers.map((t) => `${t.id}:${trackerAppOccurrences.get(t.id) ?? 1}`).join(",");
  const cacheKey = `${trackerIdsKey}|${grantedPermsKey}|${occurrencesKey}`;

  const cached = scoreCache.get(cacheKey);
  if (cached) return cached;

  const result = timeSync("Risk Scoring", () => {
    const trackerCountScore = calculateTrackerCountScore(trackers.length);
    const categorySeverityScore = calculateCategorySeverityScore(trackers, permissions);
    const trackerIds = trackers.map((t) => t.id);
    const crossAppSharingScore = calculateCrossAppSharingScore(
      trackerIds,
      trackerAppOccurrences
    );

    const rawTotal = trackerCountScore + categorySeverityScore + crossAppSharingScore;
    const score = Math.max(0, Math.min(100, Math.round(rawTotal)));

    return {
      score,
      trackerCountScore,
      categorySeverityScore,
      crossAppSharingScore,
    };
  });

  scoreCache.set(cacheKey, result);
  return result;
}

export function computeAggregateExposureScore(scores: number[]): number {
  if (scores.length === 0) return 0;

  const sorted = [...scores].sort((a, b) => b - a);
  const top5 = sorted.slice(0, 5);
  const top5Avg = top5.reduce((sum, s) => sum + s, 0) / top5.length;
  const allAvg = sorted.reduce((sum, s) => sum + s, 0) / sorted.length;

  const weighted = 0.7 * top5Avg + 0.3 * allAvg;
  return Math.max(0, Math.min(100, Math.round(weighted)));
}
