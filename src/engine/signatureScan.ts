import { MergedTrackerRecord } from "../types/merge";
import sdkSignaturesRaw from "../../data/sdk-signatures.json";

export interface SignaturePattern {
  id: number;
  name: string;
  vendor: string;
  category: string;
  website: string;
  codeSignature: string;
  confidence: "low" | "medium";
  packagePatterns: string[];
  requiredPermissions: string[];
}

export const SDK_SIGNATURES: SignaturePattern[] = sdkSignaturesRaw as SignaturePattern[];

export function scanAppForEstimatedTrackers(app: {
  packageName: string;
  displayName?: string;
  permissions?: { name: string; granted: boolean }[];
}): MergedTrackerRecord[] {
  const pkgLower = app.packageName.toLowerCase();
  const nameLower = (app.displayName || "").toLowerCase();
  const grantedPerms = new Set(
    (app.permissions || [])
      .filter((p) => p.granted)
      .map((p) => p.name.toUpperCase().replace("ANDROID.PERMISSION.", ""))
  );

  const matchedTrackers: MergedTrackerRecord[] = [];

  for (const sig of SDK_SIGNATURES) {
    // Check if package name or app title contains signature tokens
    const matchesPackage = sig.packagePatterns.some((pattern) => {
      const p = pattern.toLowerCase();
      return pkgLower.includes(p) || nameLower.includes(p);
    });

    if (!matchesPackage) continue;

    // Check if required permissions are granted (if any specified)
    let permissionsSatisfied = true;
    if (sig.requiredPermissions.length > 0) {
      permissionsSatisfied = sig.requiredPermissions.some((perm) =>
        grantedPerms.has(perm)
      );
    }

    if (permissionsSatisfied) {
      matchedTrackers.push({
        id: sig.id,
        name: sig.name,
        category: sig.category,
        website: sig.website,
        codeSignature: sig.codeSignature,
        creationDate: null,
        isEstimated: true,
        confidence: sig.confidence,
      });
    }
  }

  return matchedTrackers;
}

export function isTrackerEstimated(tracker: MergedTrackerRecord): boolean {
  return tracker.isEstimated === true;
}

