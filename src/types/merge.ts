export type AppSource = "exodus" | "device";

export interface MergedTrackerRecord {
  id: number;
  name: string;
  category: string | null;
  website: string | null;
  codeSignature: string | null;
  creationDate: string | null;
  isEstimated?: boolean;
  confidence?: "low" | "medium";
}

export interface MergedPermissionRecord {
  name: string;
  granted: boolean;
}

export interface MergedAppRecord {
  packageName: string;
  displayName: string;
  installSource: string;
  firstInstallTime: number;
  lastUpdateTime: number;
  isSystemApp: boolean;
  icon: string | null;
  permissions: MergedPermissionRecord[];
  source: AppSource;
  trackerCount: number;
  trackers: MergedTrackerRecord[];
  scannedAt: number;
}

export type ScanStatus = "idle" | "syncing" | "scanning" | "ready" | "error";

export interface ScanMetadata {
  lastScannedAt: number | null;
  lastExodusSyncAt: number | null;
  totalInstalledApps: number;
  coveredByExodusCount: number;
  deviceOnlyCount: number;
  status: ScanStatus;
  errorMessage: string | null;
}

