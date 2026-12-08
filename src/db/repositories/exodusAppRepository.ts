import { SQLiteDatabase } from "expo-sqlite";
import { ExodusApp, ExodusAppTracker, ExodusTracker } from "../../types/exodus";
import { MergedTrackerRecord } from "../../types/merge";
import { supabase } from "../../lib/supabase";
import { upsertAppTrackersBatch, upsertTrackersBatch } from "./trackerRepository";

export interface ExodusAppWithTrackers {
  handle: string;
  name: string;
  creator: string | null;
  source: string | null;
  trackers: MergedTrackerRecord[];
}

interface ExodusAppRow {
  handle: string;
  name: string | null;
  creator: string | null;
  source: string | null;
  report_updated_at: string | null;
  updated_at: string;
}

const SEED_TRACKERS: ExodusTracker[] = [
  {
    id: 49,
    name: "Facebook SDK",
    category: "Advertising",
    website: "https://facebook.com",
    code_signature: "com.facebook.ads",
    creation_date: "2019-01-01",
  },
  {
    id: 10,
    name: "Google Firebase Analytics",
    category: "Analytics",
    website: "https://firebase.google.com",
    code_signature: "com.google.firebase.analytics",
    creation_date: "2019-01-01",
  },
  {
    id: 27,
    name: "Firebase Crashlytics",
    category: "Crash reporting",
    website: "https://firebase.google.com",
    code_signature: "com.google.firebase.crashlytics",
    creation_date: "2019-01-01",
  },
  {
    id: 48,
    name: "AppsFlyer",
    category: "Analytics",
    website: "https://appsflyer.com",
    code_signature: "com.appsflyer",
    creation_date: "2019-01-01",
  },
  {
    id: 288,
    name: "Branch",
    category: "Analytics",
    website: "https://branch.io",
    code_signature: "io.branch.referral",
    creation_date: "2019-01-01",
  },
  {
    id: 448,
    name: "ByteDance / TikTok SDK",
    category: "Advertising",
    website: "https://bytedance.com",
    code_signature: "com.bytedance",
    creation_date: "2020-01-01",
  },
];

const SEED_CATALOG: {
  app: ExodusApp;
  trackerIds: number[];
}[] = [
  {
    app: {
      handle: "com.facebook.katana",
      name: "Facebook",
      creator: "Meta Platforms, Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 10, 27],
  },
  {
    app: {
      handle: "com.facebook.orca",
      name: "Messenger",
      creator: "Meta Platforms, Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 27],
  },
  {
    app: {
      handle: "com.zhiliaoapp.musically",
      name: "TikTok",
      creator: "ByteDance Pte. Ltd.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 448, 10, 48],
  },
  {
    app: {
      handle: "com.tinder",
      name: "Tinder",
      creator: "Match Group LLC",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 288, 48, 10],
  },
  {
    app: {
      handle: "com.bumble.app",
      name: "Bumble",
      creator: "Bumble Holding Limited",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 288, 27],
  },
  {
    app: {
      handle: "com.snapchat.android",
      name: "Snapchat",
      creator: "Snap Inc",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [10, 27, 288],
  },
  {
    app: {
      handle: "com.uber.mto",
      name: "Uber",
      creator: "Uber Technologies, Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 10, 27],
  },
  {
    app: {
      handle: "com.twitter.android",
      name: "X / Twitter",
      creator: "X Corp.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [10, 27],
  },
  {
    app: {
      handle: "com.netflix.mediaclient",
      name: "Netflix",
      creator: "Netflix, Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [288, 10],
  },
  {
    app: {
      handle: "com.amazon.mShop.android.shopping",
      name: "Amazon Shopping",
      creator: "Amazon Mobile LLC",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [288, 27],
  },
  {
    app: {
      handle: "com.reddit.frontpage",
      name: "Reddit",
      creator: "reddit Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [288, 48, 10],
  },
  {
    app: {
      handle: "com.linkedin.android",
      name: "LinkedIn",
      creator: "LinkedIn",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [10, 27],
  },
  {
    app: {
      handle: "com.pinterest",
      name: "Pinterest",
      creator: "Pinterest",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 288, 48],
  },
  {
    app: {
      handle: "com.duolingo",
      name: "Duolingo",
      creator: "Duolingo",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 10, 288],
  },
  {
    app: {
      handle: "com.strava",
      name: "Strava",
      creator: "Strava Inc.",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [288, 27],
  },
  {
    app: {
      handle: "com.whatsapp",
      name: "WhatsApp",
      creator: "WhatsApp LLC",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [],
  },
  {
    app: {
      handle: "org.telegram.messenger",
      name: "Telegram",
      creator: "Telegram FZ-LLC",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [],
  },
  {
    app: {
      handle: "org.thoughtcrime.securesms",
      name: "Signal",
      creator: "Signal Foundation",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [],
  },
  {
    app: {
      handle: "com.google.android.youtube",
      name: "YouTube",
      creator: "Google LLC",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [10, 27],
  },
  {
    app: {
      handle: "com.spotify.music",
      name: "Spotify",
      creator: "Spotify AB",
      source: "google-play",
      report_updated_at: "2026-01-01T00:00:00Z",
      updated_at: new Date().toISOString(),
    },
    trackerIds: [49, 288, 48],
  },
];

export async function upsertExodusAppsBatch(
  db: SQLiteDatabase,
  apps: ExodusApp[]
): Promise<void> {
  if (apps.length === 0) return;

  await db.withTransactionAsync(async () => {
    for (const app of apps) {
      await db.runAsync(
        `INSERT INTO exodus_apps (handle, name, creator, source, report_updated_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(handle) DO UPDATE SET
           name = excluded.name,
           creator = excluded.creator,
           source = excluded.source,
           report_updated_at = excluded.report_updated_at,
           updated_at = excluded.updated_at`,
        app.handle,
        app.name,
        app.creator,
        app.source,
        app.report_updated_at,
        app.updated_at
      );
    }
  });
}

export async function seedExodusCatalogIfEmpty(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM exodus_apps"
  );

  if (row && row.count > 0) return;

  await upsertTrackersBatch(db, SEED_TRACKERS);

  const apps: ExodusApp[] = SEED_CATALOG.map((entry) => entry.app);
  await upsertExodusAppsBatch(db, apps);

  const mappings: ExodusAppTracker[] = [];
  const now = new Date().toISOString();
  for (const entry of SEED_CATALOG) {
    for (const trackerId of entry.trackerIds) {
      mappings.push({
        app_handle: entry.app.handle,
        tracker_id: trackerId,
        created_at: now,
      });
    }
  }

  await upsertAppTrackersBatch(db, mappings);
}

export async function isPackageCoveredByExodus(
  db: SQLiteDatabase,
  packageName: string
): Promise<boolean> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT (
       (SELECT COUNT(*) FROM exodus_apps WHERE handle = ?) +
       (SELECT COUNT(*) FROM exodus_app_trackers WHERE app_handle = ?)
     ) AS count`,
    packageName,
    packageName
  );
  return (row?.count ?? 0) > 0;
}

export async function searchExodusAppsLocal(
  db: SQLiteDatabase,
  query: string,
  limit = 40
): Promise<ExodusAppWithTrackers[]> {
  await seedExodusCatalogIfEmpty(db);

  const trimmed = query.trim();
  const searchPattern = `%${trimmed}%`;

  const rows = await db.getAllAsync<ExodusAppRow>(
    `SELECT handle, name, creator, source, report_updated_at, updated_at
     FROM exodus_apps
     WHERE name LIKE ? OR handle LIKE ?
     ORDER BY
       CASE WHEN name LIKE ? THEN 0 ELSE 1 END,
       name ASC
     LIMIT ?`,
    searchPattern,
    searchPattern,
    `${trimmed}%`,
    limit
  );

  if (rows.length === 0) return [];

  const handles = rows.map((r) => r.handle);
  const placeholders = handles.map(() => "?").join(",");

  const trackerRows = await db.getAllAsync<{
    app_handle: string;
    id: number;
    name: string;
    category: string | null;
    website: string | null;
    code_signature: string | null;
    creation_date: string | null;
  }>(
    `SELECT eat.app_handle, et.id, et.name, et.category, et.website, et.code_signature, et.creation_date
     FROM exodus_app_trackers eat
     JOIN exodus_trackers et ON eat.tracker_id = et.id
     WHERE eat.app_handle IN (${placeholders})
     ORDER BY et.name ASC`,
    ...handles
  );

  const trackerMap = new Map<string, MergedTrackerRecord[]>();
  for (const tr of trackerRows) {
    const list = trackerMap.get(tr.app_handle) || [];
    list.push({
      id: tr.id,
      name: tr.name,
      category: tr.category,
      website: tr.website,
      codeSignature: tr.code_signature,
      creationDate: tr.creation_date,
    });
    trackerMap.set(tr.app_handle, list);
  }

  return rows.map((r) => ({
    handle: r.handle,
    name: r.name || r.handle,
    creator: r.creator,
    source: r.source,
    trackers: trackerMap.get(r.handle) || [],
  }));
}

export async function searchExodusAppsRemote(
  db: SQLiteDatabase,
  query: string,
  limit = 20
): Promise<ExodusAppWithTrackers[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const { data: appsData, error: appsError } = await supabase
      .from("exodus_apps")
      .select("handle, name, creator, source, report_updated_at, updated_at")
      .or(`name.ilike.%${trimmed}%,handle.ilike.%${trimmed}%`)
      .limit(limit);

    if (appsError || !appsData || appsData.length === 0) {
      return [];
    }

    const packageNames = appsData.map((a) => a.handle);
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "lookup_packages_trackers",
      { package_names: packageNames }
    );

    const trackerMap = new Map<string, MergedTrackerRecord[]>();
    const newTrackers: ExodusTracker[] = [];
    const newMappings: ExodusAppTracker[] = [];
    const nowIso = new Date().toISOString();

    if (!rpcError && Array.isArray(rpcData)) {
      for (const row of rpcData) {
        const item: MergedTrackerRecord = {
          id: row.tracker_id,
          name: row.name,
          category: row.category,
          website: row.website,
          codeSignature: null,
          creationDate: null,
        };
        const list = trackerMap.get(row.app_handle) || [];
        list.push(item);
        trackerMap.set(row.app_handle, list);

        newTrackers.push({
          id: row.tracker_id,
          name: row.name,
          category: row.category,
          website: row.website,
          code_signature: null,
          creation_date: null,
        });
        newMappings.push({
          app_handle: row.app_handle,
          tracker_id: row.tracker_id,
          created_at: nowIso,
        });
      }
    }

    const exodusApps: ExodusApp[] = appsData.map((a) => ({
      handle: a.handle,
      name: a.name,
      creator: a.creator,
      source: a.source,
      report_updated_at: a.report_updated_at,
      updated_at: a.updated_at || nowIso,
    }));

    // Cache locally into SQLite so subsequent searches hit local disk
    await upsertExodusAppsBatch(db, exodusApps);
    if (newTrackers.length > 0) {
      await upsertTrackersBatch(db, newTrackers);
    }
    if (newMappings.length > 0) {
      await upsertAppTrackersBatch(db, newMappings);
    }

    return exodusApps.map((a) => ({
      handle: a.handle,
      name: a.name || a.handle,
      creator: a.creator,
      source: a.source,
      trackers: trackerMap.get(a.handle) || [],
    }));
  } catch {
    return [];
  }
}

