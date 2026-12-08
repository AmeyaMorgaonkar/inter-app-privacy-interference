import { SQLiteDatabase } from "expo-sqlite";
import { MergedTrackerRecord } from "../../types/merge";
import { ExodusAppTracker, ExodusTracker } from "../../types/exodus";

interface TrackerDbRow {
  id: number;
  name: string;
  category: string | null;
  website: string | null;
  code_signature: string | null;
  creation_date: string | null;
}

export async function upsertTrackersBatch(
  db: SQLiteDatabase,
  trackers: ExodusTracker[]
): Promise<void> {
  if (trackers.length === 0) return;

  await db.withTransactionAsync(async () => {
    for (const tracker of trackers) {
      await db.runAsync(
        `INSERT INTO exodus_trackers (id, name, category, website, code_signature, creation_date)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           category = excluded.category,
           website = excluded.website,
           code_signature = excluded.code_signature,
           creation_date = excluded.creation_date`,
        tracker.id,
        tracker.name,
        tracker.category,
        tracker.website,
        tracker.code_signature,
        tracker.creation_date
      );
    }
  });
}

export async function upsertAppTrackersBatch(
  db: SQLiteDatabase,
  appTrackers: ExodusAppTracker[]
): Promise<void> {
  if (appTrackers.length === 0) return;

  await db.withTransactionAsync(async () => {
    for (const mapping of appTrackers) {
      await db.runAsync(
        `INSERT INTO exodus_app_trackers (app_handle, tracker_id)
         VALUES (?, ?)
         ON CONFLICT(app_handle, tracker_id) DO NOTHING`,
        mapping.app_handle,
        mapping.tracker_id
      );
    }
  });
}

export async function getTrackersForApp(
  db: SQLiteDatabase,
  appHandle: string
): Promise<MergedTrackerRecord[]> {
  const rows = await db.getAllAsync<TrackerDbRow>(
    `SELECT t.id, t.name, t.category, t.website, t.code_signature, t.creation_date
     FROM exodus_trackers t
     INNER JOIN exodus_app_trackers at ON t.id = at.tracker_id
     WHERE at.app_handle = ?
     ORDER BY t.name ASC`,
    appHandle
  );

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    website: r.website,
    codeSignature: r.code_signature,
    creationDate: r.creation_date,
  }));
}

export async function getAllAppTrackerMappings(
  db: SQLiteDatabase
): Promise<Map<string, number[]>> {
  const rows = await db.getAllAsync<{ app_handle: string; tracker_id: number }>(
    "SELECT app_handle, tracker_id FROM exodus_app_trackers"
  );

  const map = new Map<string, number[]>();
  for (const row of rows) {
    const existing = map.get(row.app_handle);
    if (existing) {
      existing.push(row.tracker_id);
    } else {
      map.set(row.app_handle, [row.tracker_id]);
    }
  }

  return map;
}

export async function getAllTrackersMap(
  db: SQLiteDatabase
): Promise<Map<number, MergedTrackerRecord>> {
  const rows = await db.getAllAsync<TrackerDbRow>(
    "SELECT id, name, category, website, code_signature, creation_date FROM exodus_trackers"
  );

  const map = new Map<number, MergedTrackerRecord>();
  for (const r of rows) {
    map.set(r.id, {
      id: r.id,
      name: r.name,
      category: r.category,
      website: r.website,
      codeSignature: r.code_signature,
      creationDate: r.creation_date,
    });
  }

  return map;
}

