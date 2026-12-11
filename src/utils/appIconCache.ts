import { Platform } from "react-native";
import { getAppIcon } from "../../modules/package-manager";

const iconMemoryCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

export function getCachedAppIcon(packageName: string): string | null {
  return iconMemoryCache.get(packageName) ?? null;
}

export function setCachedAppIcon(packageName: string, uri: string): void {
  iconMemoryCache.set(packageName, uri);
}

export async function loadAppIconCached(packageName: string): Promise<string | null> {
  const cached = iconMemoryCache.get(packageName);
  if (cached) return cached;
  if (Platform.OS === "web") return null;

  const existing = inFlightRequests.get(packageName);
  if (existing) return existing;

  const request = getAppIcon(packageName)
    .then((iconBase64) => {
      if (iconBase64) {
        iconMemoryCache.set(packageName, iconBase64);
        return iconBase64;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRequests.delete(packageName);
    });

  inFlightRequests.set(packageName, request);
  return request;
}
