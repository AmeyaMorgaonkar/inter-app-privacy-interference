import { SQLiteDatabase } from "expo-sqlite";
import {
  AppSource,
  MergedAppRecord,
  MergedPermissionRecord,
  MergedTrackerRecord,
} from "../../types/merge";

interface MergedAppDbRow {
  package_name: string;
  display_name: string;
  install_source: string;
  first_install_time: number;
  last_update_time: number;
  is_system_app: number;
  icon: string | null;
  source: string;
  tracker_count: number;
  raw_trackers_json: string;
  raw_permissions_json: string;
  scanned_at: number;
}

export async function replaceMergedAppsBatch(
  db: SQLiteDatabase,
  records: MergedAppRecord[]
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM merged_apps");

    for (const record of records) {
      await db.runAsync(
        `INSERT INTO merged_apps (
          package_name, display_name, install_source, first_install_time,
          last_update_time, is_system_app, icon, source, tracker_count,
          raw_trackers_json, raw_permissions_json, scanned_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        record.packageName,
        record.displayName,
        record.installSource,
        record.firstInstallTime,
        record.lastUpdateTime,
        record.isSystemApp ? 1 : 0,
        record.icon,
        record.source,
        record.trackerCount,
        JSON.stringify(record.trackers),
        JSON.stringify(record.permissions),
        record.scannedAt
      );
    }
  });
}

export async function upsertMergedApp(
  db: SQLiteDatabase,
  record: MergedAppRecord
): Promise<void> {
  await db.runAsync(
    `INSERT INTO merged_apps (
      package_name, display_name, install_source, first_install_time,
      last_update_time, is_system_app, icon, source, tracker_count,
      raw_trackers_json, raw_permissions_json, scanned_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(package_name) DO UPDATE SET
      display_name = excluded.display_name,
      install_source = excluded.install_source,
      first_install_time = excluded.first_install_time,
      last_update_time = excluded.last_update_time,
      is_system_app = excluded.is_system_app,
      icon = excluded.icon,
      source = excluded.source,
      tracker_count = excluded.tracker_count,
      raw_trackers_json = excluded.raw_trackers_json,
      raw_permissions_json = excluded.raw_permissions_json,
      scanned_at = excluded.scanned_at`,
    record.packageName,
    record.displayName,
    record.installSource,
    record.firstInstallTime,
    record.lastUpdateTime,
    record.isSystemApp ? 1 : 0,
    record.icon,
    record.source,
    record.trackerCount,
    JSON.stringify(record.trackers),
    JSON.stringify(record.permissions),
    record.scannedAt
  );
}

export async function deleteMergedApp(
  db: SQLiteDatabase,
  packageName: string
): Promise<void> {
  await db.runAsync("DELETE FROM merged_apps WHERE package_name = ?", packageName);
}

function parseMergedRow(row: MergedAppDbRow): MergedAppRecord {
  let trackers: MergedTrackerRecord[] = [];
  let permissions: MergedPermissionRecord[] = [];

  try {
    trackers = JSON.parse(row.raw_trackers_json);
  } catch {
    trackers = [];
  }

  try {
    permissions = JSON.parse(row.raw_permissions_json);
  } catch {
    permissions = [];
  }

  return {
    packageName: row.package_name,
    displayName: row.display_name,
    installSource: row.install_source,
    firstInstallTime: row.first_install_time,
    lastUpdateTime: row.last_update_time,
    isSystemApp: row.is_system_app === 1,
    icon: row.icon,
    source: row.source as AppSource,
    trackerCount: row.tracker_count,
    trackers,
    permissions,
    scannedAt: row.scanned_at,
  };
}

export async function getAllMergedApps(
  db: SQLiteDatabase
): Promise<MergedAppRecord[]> {
  const rows = await db.getAllAsync<MergedAppDbRow>(
    `SELECT
      package_name, display_name, install_source, first_install_time,
      last_update_time, is_system_app, icon, source, tracker_count,
      raw_trackers_json, raw_permissions_json, scanned_at
    FROM merged_apps
    ORDER BY is_system_app ASC, tracker_count DESC, display_name ASC`
  );

  return rows.map(parseMergedRow);
}

export async function getMergedAppByPackage(
  db: SQLiteDatabase,
  packageName: string
): Promise<MergedAppRecord | null> {
  const row = await db.getFirstAsync<MergedAppDbRow>(
    `SELECT
      package_name, display_name, install_source, first_install_time,
      last_update_time, is_system_app, icon, source, tracker_count,
      raw_trackers_json, raw_permissions_json, scanned_at
    FROM merged_apps
    WHERE package_name = ?`,
    packageName
  );

  if (!row) return null;
  return parseMergedRow(row);
}

