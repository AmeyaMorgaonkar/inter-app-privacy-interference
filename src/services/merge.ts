import { AppEnumerationResult, getInstalledApps } from "../../modules/package-manager";
import { getDatabase } from "../db/client";
import { timeAsync } from "../utils/perf";
import {
  ActivityItem,
  getRecentActivities,
  logActivity,
} from "../db/repositories/activityRepository";
import {
  deleteMergedApp,
  getAllMergedApps,
  getMergedAppByPackage,
  replaceMergedAppsBatch,
  upsertMergedApp,
} from "../db/repositories/mergedAppRepository";
import {
  getMetadata,
  updateScanMetadata,
} from "../db/repositories/metadataRepository";
import {
  deleteDeviceApp,
  replaceDeviceAppsBatch,
  upsertDeviceApp,
} from "../db/repositories/deviceAppRepository";
import {
  getAllAppTrackerMappings,
  getAllTrackersMap,
  getTrackersForApp,
  upsertAppTrackersBatch,
  upsertTrackersBatch,
} from "../db/repositories/trackerRepository";
import { isPackageCoveredByExodus } from "../db/repositories/exodusAppRepository";
import { scanAppForEstimatedTrackers } from "../engine/signatureScan";
import { useAppStore } from "../store/useAppStore";
import { supabase } from "../lib/supabase";
import {
  ExodusAppTracker,
  ExodusTracker,
} from "../types/exodus";
import {
  MergedAppRecord,
  MergedTrackerRecord,
  ScanMetadata,
} from "../types/merge";

const FALLBACK_APPS: AppEnumerationResult[] = [
  {
    packageName: "com.instagram.android",
    displayName: "Instagram",
    installSource: "com.android.vending",
    firstInstallTime: Date.now() - 86400000 * 45,
    lastUpdateTime: Date.now() - 86400000 * 2,
    isSystemApp: false,
    icon: null,
    permissions: [
      { name: "android.permission.CAMERA", granted: true },
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.ACCESS_FINE_LOCATION", granted: false },
      { name: "android.permission.READ_CONTACTS", granted: true },
    ],
  },
  {
    packageName: "org.thoughtcrime.securesms",
    displayName: "Signal",
    installSource: "com.android.vending",
    firstInstallTime: Date.now() - 86400000 * 120,
    lastUpdateTime: Date.now() - 86400000 * 5,
    isSystemApp: false,
    icon: null,
    permissions: [
      { name: "android.permission.CAMERA", granted: true },
      { name: "android.permission.RECORD_AUDIO", granted: true },
      { name: "android.permission.READ_CONTACTS", granted: true },
    ],
  },
  {
    packageName: "com.spotify.music",
    displayName: "Spotify",
    installSource: "com.android.vending",
    firstInstallTime: Date.now() - 86400000 * 60,
    lastUpdateTime: Date.now() - 86400000 * 3,
    isSystemApp: false,
    icon: null,
    permissions: [
      { name: "android.permission.POST_NOTIFICATIONS", granted: true },
      { name: "android.permission.BLUETOOTH_CONNECT", granted: true },
    ],
  },
  {
    packageName: "com.android.settings",
    displayName: "Settings",
    installSource: "system",
    firstInstallTime: Date.now() - 86400000 * 300,
    lastUpdateTime: Date.now() - 86400000 * 300,
    isSystemApp: true,
    icon: null,
    permissions: [
      { name: "android.permission.WRITE_SETTINGS", granted: true },
      { name: "android.permission.MANAGE_USERS", granted: true },
    ],
  },
];

let inMemoryMergedApps: MergedAppRecord[] | null = null;
let inMemoryScanMetadata: ScanMetadata | null = null;

export function clearInMemoryMergeCache(): void {
  inMemoryMergedApps = null;
  inMemoryScanMetadata = null;
}

export async function isInitialScanRequired(): Promise<boolean> {
  const meta = await getScanMetadata();
  return meta.lastScannedAt === null;
}

export async function getScanMetadata(): Promise<ScanMetadata> {
  if (inMemoryScanMetadata) {
    return inMemoryScanMetadata;
  }
  const db = await getDatabase();
  const meta = await getMetadata(db);
  inMemoryScanMetadata = meta;
  return meta;
}

export async function syncExodusCache(
  targetPackages?: string[]
): Promise<{
  trackerCount: number;
  mappingCount: number;
}> {
  const db = await getDatabase();
  await updateScanMetadata(db, { status: "syncing", errorMessage: null });

  try {
    let typedTrackers: ExodusTracker[] = [];
    let typedMappings: ExodusAppTracker[] = [];

    const fetchResult = await timeAsync("API Batch Lookup", async () => {
      let trackers: ExodusTracker[] = [];
      let mappings: ExodusAppTracker[] = [];

      if (targetPackages && targetPackages.length > 0) {
        const { data: rpcData, error: rpcErr } = await supabase.rpc(
          "lookup_packages_trackers",
          { package_names: targetPackages }
        );

        if (!rpcErr && Array.isArray(rpcData) && rpcData.length > 0) {
          const trackerMap = new Map<number, ExodusTracker>();
          for (const row of rpcData) {
            mappings.push({
              app_handle: row.app_handle,
              tracker_id: row.tracker_id,
              created_at: new Date().toISOString(),
            });

            if (!trackerMap.has(row.tracker_id)) {
              trackerMap.set(row.tracker_id, {
                id: row.tracker_id,
                name: row.name,
                category: row.category,
                website: row.website,
                code_signature: null,
                creation_date: null,
              });
            }
          }
          trackers = Array.from(trackerMap.values());
        } else {
          const { data: appMappings } = await supabase
            .from("exodus_app_trackers")
            .select("app_handle, tracker_id")
            .in("app_handle", targetPackages);

          mappings = (appMappings || []).map((m) => ({
            app_handle: m.app_handle,
            tracker_id: m.tracker_id,
            created_at: new Date().toISOString(),
          }));

          const trackerIds = [...new Set(mappings.map((m) => m.tracker_id))];
          if (trackerIds.length > 0) {
            const { data: trackerRows } = await supabase
              .from("exodus_trackers")
              .select("id, name, category, website")
              .in("id", trackerIds);

            trackers = (trackerRows || []).map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category,
              website: t.website,
              code_signature: null,
              creation_date: null,
            }));
          }
        }
      } else {
        const { data: trackerRows, error: trackerErr } = await supabase
          .from("exodus_trackers")
          .select("id, name, category, website")
          .limit(300);

        if (!trackerErr && trackerRows) {
          trackers = trackerRows.map((t) => ({
            id: t.id,
            name: t.name,
            category: t.category,
            website: t.website,
            code_signature: null,
            creation_date: null,
          }));
        }
      }

      return { trackers, mappings };
    });

    typedTrackers = fetchResult.trackers;
    typedMappings = fetchResult.mappings;

    if (typedTrackers.length > 0) {
      await upsertTrackersBatch(db, typedTrackers);
    }
    if (typedMappings.length > 0) {
      await upsertAppTrackersBatch(db, typedMappings);
    }

    const now = Date.now();
    await updateScanMetadata(db, {
      lastExodusSyncAt: now,
      status: "idle",
      errorMessage: null,
    });

    await logActivity(db, {
      type: "sync",
      title: "Exodus Knowledge Base Synced",
      description: `${typedTrackers.length} tracker definitions, ${typedMappings.length} mappings`,
      timestamp: now,
    });

    return {
      trackerCount: typedTrackers.length,
      mappingCount: typedMappings.length,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync error";
    await updateScanMetadata(db, {
      status: "error",
      errorMessage: message,
    });
    return { trackerCount: 0, mappingCount: 0 };
  }
}

async function fetchInstalledPackages(forceRefresh = false): Promise<AppEnumerationResult[]> {
  try {
    const nativeApps = await timeAsync("App Enumeration", () => getInstalledApps(forceRefresh));
    if (nativeApps && nativeApps.length > 0) {
      return nativeApps;
    }
    return FALLBACK_APPS;
  } catch {
    return FALLBACK_APPS;
  }
}

async function performMerge(
  installedApps: AppEnumerationResult[]
): Promise<MergedAppRecord[]> {
  const db = await getDatabase();
  const now = Date.now();

  await replaceDeviceAppsBatch(db, installedApps, now);

  const [trackerMap, appTrackerMappings] = await Promise.all([
    getAllTrackersMap(db),
    getAllAppTrackerMappings(db),
  ]);

  const mergedRecords: MergedAppRecord[] = [];

  for (const app of installedApps) {
    const trackerIds = appTrackerMappings.get(app.packageName);
    const hasExodusCoverage = trackerIds !== undefined;

    const matchedTrackers: MergedTrackerRecord[] = [];
    if (hasExodusCoverage && trackerIds) {
      for (const tid of trackerIds) {
        const tracker = trackerMap.get(tid);
        if (tracker) {
          matchedTrackers.push(tracker);
        }
      }
    }

    matchedTrackers.sort((a, b) => a.name.localeCompare(b.name));

    mergedRecords.push({
      packageName: app.packageName,
      displayName: app.displayName,
      installSource: app.installSource,
      firstInstallTime: app.firstInstallTime,
      lastUpdateTime: app.lastUpdateTime,
      isSystemApp: app.isSystemApp,
      icon: app.icon ?? null,
      permissions: app.permissions.map((p) => ({
        name: p.name,
        granted: p.granted,
      })),
      source: hasExodusCoverage ? "exodus" : "device",
      trackerCount: matchedTrackers.length,
      trackers: matchedTrackers,
      scannedAt: now,
    });
  }

  await replaceMergedAppsBatch(db, mergedRecords);

  const coveredByExodusCount = mergedRecords.filter(
    (r) => r.source === "exodus"
  ).length;
  const deviceOnlyCount = mergedRecords.length - coveredByExodusCount;

  const metaUpdate: ScanMetadata = {
    lastScannedAt: now,
    lastExodusSyncAt: inMemoryScanMetadata?.lastExodusSyncAt ?? null,
    totalInstalledApps: mergedRecords.length,
    coveredByExodusCount,
    deviceOnlyCount,
    status: "ready",
    errorMessage: null,
  };

  await updateScanMetadata(db, metaUpdate);
  inMemoryScanMetadata = metaUpdate;
  inMemoryMergedApps = mergedRecords;

  const totalTrackersCount = mergedRecords.reduce(
    (acc, r) => acc + r.trackerCount,
    0
  );
  await logActivity(db, {
    type: "scan",
    title: "Device Audit Completed",
    description: `${mergedRecords.length} packages analyzed, ${totalTrackersCount} trackers identified`,
    timestamp: now,
  });

  return mergedRecords;
}

export async function getMergedAppData(
  forceRefresh = false
): Promise<MergedAppRecord[]> {
  if (!forceRefresh && inMemoryMergedApps && inMemoryMergedApps.length > 0) {
    return inMemoryMergedApps;
  }

  const db = await getDatabase();
  const metadata = await getMetadata(db);
  inMemoryScanMetadata = metadata;

  if (!forceRefresh && metadata.lastScannedAt !== null) {
    const cached = await getAllMergedApps(db);
    if (cached.length > 0) {
      inMemoryMergedApps = cached;
      return cached;
    }
  }

  await updateScanMetadata(db, { status: "scanning" });

  const installedApps = await fetchInstalledPackages(forceRefresh);

  if (metadata.lastExodusSyncAt === null) {
    await syncExodusCache(installedApps.map((a) => a.packageName));
  }

  const merged = await performMerge(installedApps);
  inMemoryMergedApps = merged;
  return merged;
}

export async function refreshMergedAppData(): Promise<MergedAppRecord[]> {
  const db = await getDatabase();
  await updateScanMetadata(db, { status: "syncing" });

  const installedApps = await fetchInstalledPackages(true);
  await syncExodusCache(installedApps.map((a) => a.packageName));

  await updateScanMetadata(db, { status: "scanning" });
  const merged = await performMerge(installedApps);
  inMemoryMergedApps = merged;
  return merged;
}

export async function getMergedApp(
  packageName: string
): Promise<MergedAppRecord | null> {
  const db = await getDatabase();
  return await getMergedAppByPackage(db, packageName);
}

export async function getRecentActivitiesService(
  limit = 5
): Promise<ActivityItem[]> {
  const db = await getDatabase();
  return await getRecentActivities(db, limit);
}

export async function logActivityEvent(
  type: "scan" | "simulation" | "sync" | "warning",
  title: string,
  description: string
): Promise<void> {
  const db = await getDatabase();
  await logActivity(db, { type, title, description, timestamp: Date.now() });
}

export async function handlePackageAddedOrUpdated(
  app: AppEnumerationResult,
  isUpdate = false
): Promise<MergedAppRecord> {
  const db = await getDatabase();
  const now = Date.now();

  await upsertDeviceApp(db, app, now);

  const coveredByExodus = await isPackageCoveredByExodus(db, app.packageName);
  let trackers: MergedTrackerRecord[] = [];

  if (coveredByExodus) {
    trackers = await getTrackersForApp(db, app.packageName);
  } else {
    trackers = scanAppForEstimatedTrackers(app);
  }

  const record: MergedAppRecord = {
    packageName: app.packageName,
    displayName: app.displayName,
    installSource: app.installSource,
    firstInstallTime: app.firstInstallTime,
    lastUpdateTime: app.lastUpdateTime,
    isSystemApp: app.isSystemApp,
    icon: app.icon ?? null,
    source: coveredByExodus ? "exodus" : "device",
    trackerCount: trackers.length,
    trackers,
    permissions: app.permissions.map((p) => ({
      name: p.name,
      granted: p.granted,
    })),
    scannedAt: now,
  };

  await upsertMergedApp(db, record);

  let currentApps = inMemoryMergedApps;
  if (!currentApps || currentApps.length === 0) {
    currentApps = await getAllMergedApps(db);
  }

  const updatedApps = [
    ...currentApps.filter((a) => a.packageName !== app.packageName),
    record,
  ].sort((a, b) => (a.isSystemApp === b.isSystemApp ? b.trackerCount - a.trackerCount : a.isSystemApp ? 1 : -1));

  inMemoryMergedApps = updatedApps;

  const coveredByExodusCount = updatedApps.filter((a) => a.source === "exodus").length;
  const deviceOnlyCount = updatedApps.length - coveredByExodusCount;

  const metaUpdate: ScanMetadata = {
    lastScannedAt: now,
    lastExodusSyncAt: inMemoryScanMetadata?.lastExodusSyncAt ?? null,
    totalInstalledApps: updatedApps.length,
    coveredByExodusCount,
    deviceOnlyCount,
    status: "ready",
    errorMessage: null,
  };

  await updateScanMetadata(db, metaUpdate);
  inMemoryScanMetadata = metaUpdate;

  useAppStore.getState().setApps(updatedApps);
  useAppStore.getState().setMetadata(metaUpdate);

  const actionText = isUpdate ? "App Updated" : "App Installed";
  await logActivityEvent(
    "scan",
    actionText,
    `${record.displayName} (${record.packageName}) - ${record.trackerCount} trackers`
  );

  const recent = await getRecentActivities(db, 5);
  useAppStore.getState().setActivities(recent);

  if (!coveredByExodus) {
    // Non-blocking background Exodus lookup for unindexed package
    syncExodusCache([app.packageName])
      .then(async (result) => {
        if (result.mappingCount > 0) {
          const freshCovered = await isPackageCoveredByExodus(db, app.packageName);
          if (freshCovered) {
            await handlePackageAddedOrUpdated(app, true);
          }
        }
      })
      .catch(() => {});
  }

  return record;
}

export async function handlePackageAdded(
  app: AppEnumerationResult
): Promise<MergedAppRecord> {
  return handlePackageAddedOrUpdated(app, false);
}

export async function handlePackageUpdated(
  app: AppEnumerationResult
): Promise<MergedAppRecord> {
  return handlePackageAddedOrUpdated(app, true);
}

export async function handlePackageRemoved(packageName: string): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();

  const existingApp =
    inMemoryMergedApps?.find((a) => a.packageName === packageName) ??
    (await getMergedAppByPackage(db, packageName));
  const displayName = existingApp?.displayName ?? packageName;

  await deleteDeviceApp(db, packageName);
  await deleteMergedApp(db, packageName);

  let currentApps = inMemoryMergedApps;
  if (!currentApps || currentApps.length === 0) {
    currentApps = await getAllMergedApps(db);
  }

  const updatedApps = currentApps.filter((a) => a.packageName !== packageName);
  inMemoryMergedApps = updatedApps;

  const coveredByExodusCount = updatedApps.filter((a) => a.source === "exodus").length;
  const deviceOnlyCount = updatedApps.length - coveredByExodusCount;

  const metaUpdate: ScanMetadata = {
    lastScannedAt: now,
    lastExodusSyncAt: inMemoryScanMetadata?.lastExodusSyncAt ?? null,
    totalInstalledApps: updatedApps.length,
    coveredByExodusCount,
    deviceOnlyCount,
    status: "ready",
    errorMessage: null,
  };

  await updateScanMetadata(db, metaUpdate);
  inMemoryScanMetadata = metaUpdate;

  useAppStore.getState().setApps(updatedApps);
  useAppStore.getState().setMetadata(metaUpdate);

  await logActivityEvent(
    "scan",
    "App Uninstalled",
    `${displayName} (${packageName}) removed`
  );

  const recent = await getRecentActivities(db, 5);
  useAppStore.getState().setActivities(recent);
}

