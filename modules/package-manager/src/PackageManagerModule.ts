import { requireNativeModule } from "expo-modules-core";

export interface PermissionDetail {
  name: string;
  granted: boolean;
}

export interface AppEnumerationResult {
  packageName: string;
  displayName: string;
  installSource: string;
  firstInstallTime: number;
  lastUpdateTime: number;
  isSystemApp: boolean;
  icon: string | null;
  permissions: PermissionDetail[];
}

export interface PackageRemovedEvent {
  packageName: string;
}

interface PackageManagerNativeModule {
  ping(): string;
  getInstalledApps(forceRefresh?: boolean): Promise<AppEnumerationResult[]>;
  getAppIcon(packageName: string): Promise<string | null>;
  getAppInfo(packageName: string): Promise<AppEnumerationResult | null>;
  addListener(eventName: "onPackageAdded", listener: (app: AppEnumerationResult) => void): { remove(): void };
  addListener(eventName: "onPackageRemoved", listener: (event: PackageRemovedEvent) => void): { remove(): void };
  addListener(eventName: "onPackageUpdated", listener: (app: AppEnumerationResult) => void): { remove(): void };
}

const PackageManagerModule = requireNativeModule<PackageManagerNativeModule>("PackageManager");

export function ping(): string {
  return PackageManagerModule.ping();
}

export async function getInstalledApps(forceRefresh = false): Promise<AppEnumerationResult[]> {
  return await PackageManagerModule.getInstalledApps(forceRefresh);
}

export async function getAppIcon(packageName: string): Promise<string | null> {
  return await PackageManagerModule.getAppIcon(packageName);
}

export async function getAppInfo(packageName: string): Promise<AppEnumerationResult | null> {
  return await PackageManagerModule.getAppInfo(packageName);
}

export function addPackageAddedListener(listener: (app: AppEnumerationResult) => void) {
  return PackageManagerModule.addListener("onPackageAdded", listener);
}

export function addPackageRemovedListener(listener: (event: PackageRemovedEvent) => void) {
  return PackageManagerModule.addListener("onPackageRemoved", listener);
}

export function addPackageUpdatedListener(listener: (app: AppEnumerationResult) => void) {
  return PackageManagerModule.addListener("onPackageUpdated", listener);
}
