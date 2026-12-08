export const CREATE_EXODUS_TRACKERS_TABLE = `
CREATE TABLE IF NOT EXISTS exodus_trackers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  website TEXT,
  code_signature TEXT,
  creation_date TEXT,
  updated_at TEXT
);
`;

export const CREATE_EXODUS_APPS_TABLE = `
CREATE TABLE IF NOT EXISTS exodus_apps (
  handle TEXT PRIMARY KEY,
  name TEXT,
  creator TEXT,
  source TEXT,
  report_updated_at TEXT,
  updated_at TEXT
);
`;

export const CREATE_EXODUS_APP_TRACKERS_TABLE = `
CREATE TABLE IF NOT EXISTS exodus_app_trackers (
  app_handle TEXT NOT NULL,
  tracker_id INTEGER NOT NULL,
  PRIMARY KEY (app_handle, tracker_id)
);
`;

export const CREATE_EXODUS_APP_TRACKERS_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_exodus_app_trackers_app ON exodus_app_trackers(app_handle);
CREATE INDEX IF NOT EXISTS idx_exodus_app_trackers_tracker ON exodus_app_trackers(tracker_id);
`;

export const CREATE_DEVICE_APPS_TABLE = `
CREATE TABLE IF NOT EXISTS device_apps (
  package_name TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  install_source TEXT,
  first_install_time INTEGER,
  last_update_time INTEGER,
  is_system_app INTEGER NOT NULL DEFAULT 0,
  icon TEXT,
  scanned_at INTEGER NOT NULL
);
`;

export const CREATE_DEVICE_PERMISSIONS_TABLE = `
CREATE TABLE IF NOT EXISTS device_permissions (
  package_name TEXT NOT NULL,
  permission_name TEXT NOT NULL,
  granted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (package_name, permission_name)
);
`;

export const CREATE_DEVICE_PERMISSIONS_INDEX = `
CREATE INDEX IF NOT EXISTS idx_device_permissions_package ON device_permissions(package_name);
`;

export const CREATE_MERGED_APPS_TABLE = `
CREATE TABLE IF NOT EXISTS merged_apps (
  package_name TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  install_source TEXT,
  first_install_time INTEGER,
  last_update_time INTEGER,
  is_system_app INTEGER NOT NULL DEFAULT 0,
  icon TEXT,
  source TEXT NOT NULL,
  tracker_count INTEGER NOT NULL DEFAULT 0,
  raw_trackers_json TEXT NOT NULL,
  raw_permissions_json TEXT NOT NULL,
  scanned_at INTEGER NOT NULL
);
`;

export const CREATE_MERGED_APPS_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_merged_apps_source ON merged_apps(source);
CREATE INDEX IF NOT EXISTS idx_merged_apps_is_system ON merged_apps(is_system_app);
`;

export const CREATE_SCAN_METADATA_TABLE = `
CREATE TABLE IF NOT EXISTS scan_metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export const CREATE_ACTIVITY_LOG_TABLE = `
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  timestamp INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_log_timestamp ON activity_log(timestamp DESC);
`;

