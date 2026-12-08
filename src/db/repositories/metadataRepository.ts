import { SQLiteDatabase } from "expo-sqlite";
import { ScanMetadata, ScanStatus } from "../../types/merge";

interface MetadataRow {
  key: string;
  value: string;
}

const DEFAULT_METADATA: ScanMetadata = {
  lastScannedAt: null,
  lastExodusSyncAt: null,
  totalInstalledApps: 0,
  coveredByExodusCount: 0,
  deviceOnlyCount: 0,
  status: "idle",
  errorMessage: null,
};

export async function getMetadata(db: SQLiteDatabase): Promise<ScanMetadata> {
  const rows = await db.getAllAsync<MetadataRow>(
    "SELECT key, value FROM scan_metadata"
  );

  if (!rows || rows.length === 0) {
    return DEFAULT_METADATA;
  }

  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  const lastScannedAt = map.get("last_scanned_at");
  const lastExodusSyncAt = map.get("last_exodus_sync_at");
  const totalInstalledApps = map.get("total_installed_apps");
  const coveredByExodusCount = map.get("covered_by_exodus_count");
  const deviceOnlyCount = map.get("device_only_count");
  const status = (map.get("status") as ScanStatus) || "idle";
  const errorMessage = map.get("error_message") || null;

  return {
    lastScannedAt: lastScannedAt ? parseInt(lastScannedAt, 10) : null,
    lastExodusSyncAt: lastExodusSyncAt ? parseInt(lastExodusSyncAt, 10) : null,
    totalInstalledApps: totalInstalledApps ? parseInt(totalInstalledApps, 10) : 0,
    coveredByExodusCount: coveredByExodusCount ? parseInt(coveredByExodusCount, 10) : 0,
    deviceOnlyCount: deviceOnlyCount ? parseInt(deviceOnlyCount, 10) : 0,
    status,
    errorMessage,
  };
}

export async function setMetadataValue(
  db: SQLiteDatabase,
  key: string,
  value: string
): Promise<void> {
  await db.runAsync(
    "INSERT INTO scan_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    key,
    value
  );
}

export async function updateScanMetadata(
  db: SQLiteDatabase,
  patch: Partial<ScanMetadata>
): Promise<void> {
  await db.withTransactionAsync(async () => {
    if (patch.lastScannedAt !== undefined) {
      await setMetadataValue(
        db,
        "last_scanned_at",
        patch.lastScannedAt === null ? "" : String(patch.lastScannedAt)
      );
    }
    if (patch.lastExodusSyncAt !== undefined) {
      await setMetadataValue(
        db,
        "last_exodus_sync_at",
        patch.lastExodusSyncAt === null ? "" : String(patch.lastExodusSyncAt)
      );
    }
    if (patch.totalInstalledApps !== undefined) {
      await setMetadataValue(db, "total_installed_apps", String(patch.totalInstalledApps));
    }
    if (patch.coveredByExodusCount !== undefined) {
      await setMetadataValue(db, "covered_by_exodus_count", String(patch.coveredByExodusCount));
    }
    if (patch.deviceOnlyCount !== undefined) {
      await setMetadataValue(db, "device_only_count", String(patch.deviceOnlyCount));
    }
    if (patch.status !== undefined) {
      await setMetadataValue(db, "status", patch.status);
    }
    if (patch.errorMessage !== undefined) {
      await setMetadataValue(db, "error_message", patch.errorMessage || "");
    }
  });
}

