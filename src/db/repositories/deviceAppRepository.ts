import { SQLiteDatabase } from "expo-sqlite";
import { AppEnumerationResult } from "../../../modules/package-manager";

export async function replaceDeviceAppsBatch(
  db: SQLiteDatabase,
  apps: AppEnumerationResult[],
  scannedAt: number
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM device_permissions");
    await db.runAsync("DELETE FROM device_apps");

    for (const app of apps) {
      await db.runAsync(
        `INSERT INTO device_apps (
          package_name, display_name, install_source, first_install_time,
          last_update_time, is_system_app, icon, scanned_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        app.packageName,
        app.displayName,
        app.installSource,
        app.firstInstallTime,
        app.lastUpdateTime,
        app.isSystemApp ? 1 : 0,
        app.icon ?? null,
        scannedAt
      );

      for (const perm of app.permissions) {
        await db.runAsync(
          `INSERT INTO device_permissions (package_name, permission_name, granted)
           VALUES (?, ?, ?)`,
          app.packageName,
          perm.name,
          perm.granted ? 1 : 0
        );
      }
    }
  });
}

export async function upsertDeviceApp(
  db: SQLiteDatabase,
  app: AppEnumerationResult,
  scannedAt: number
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO device_apps (
        package_name, display_name, install_source, first_install_time,
        last_update_time, is_system_app, icon, scanned_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(package_name) DO UPDATE SET
        display_name = excluded.display_name,
        install_source = excluded.install_source,
        first_install_time = excluded.first_install_time,
        last_update_time = excluded.last_update_time,
        is_system_app = excluded.is_system_app,
        icon = excluded.icon,
        scanned_at = excluded.scanned_at`,
      app.packageName,
      app.displayName,
      app.installSource,
      app.firstInstallTime,
      app.lastUpdateTime,
      app.isSystemApp ? 1 : 0,
      app.icon ?? null,
      scannedAt
    );

    await db.runAsync("DELETE FROM device_permissions WHERE package_name = ?", app.packageName);

    for (const perm of app.permissions) {
      await db.runAsync(
        `INSERT INTO device_permissions (package_name, permission_name, granted)
         VALUES (?, ?, ?)`,
        app.packageName,
        perm.name,
        perm.granted ? 1 : 0
      );
    }
  });
}

export async function deleteDeviceApp(
  db: SQLiteDatabase,
  packageName: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM device_permissions WHERE package_name = ?", packageName);
    await db.runAsync("DELETE FROM device_apps WHERE package_name = ?", packageName);
  });
}

