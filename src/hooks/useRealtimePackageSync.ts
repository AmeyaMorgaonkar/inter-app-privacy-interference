import { useEffect } from "react";
import {
  addPackageAddedListener,
  addPackageRemovedListener,
  addPackageUpdatedListener,
  AppEnumerationResult,
  PackageRemovedEvent,
} from "../../modules/package-manager";
import {
  handlePackageAdded,
  handlePackageRemoved,
  handlePackageUpdated,
} from "../services/merge";
import { queryClient, queryKeys } from "../lib/queryClient";

export type PackageSyncEvent =
  | { type: "added"; app: AppEnumerationResult }
  | { type: "updated"; app: AppEnumerationResult }
  | { type: "removed"; packageName: string };

let eventQueuePromise = Promise.resolve();
let subscriptionRefCount = 0;
let cleanups: (() => void)[] = [];

export function enqueuePackageEvent(event: PackageSyncEvent): Promise<void> {
  const processEvent = async () => {
    try {
      if (event.type === "added") {
        await handlePackageAdded(event.app);
      } else if (event.type === "updated") {
        await handlePackageUpdated(event.app);
      } else if (event.type === "removed") {
        await handlePackageRemoved(event.packageName);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.metadata });
      queryClient.invalidateQueries({ queryKey: queryKeys.activities });
      queryClient.invalidateQueries({ queryKey: queryKeys.mergedApps });
    } catch {
      // Swallowed here because errors are captured in scan_metadata
    }
  };

  // Chain tasks sequentially to avoid SQLite concurrent write collisions
  eventQueuePromise = eventQueuePromise.then(processEvent, processEvent);
  return eventQueuePromise;
}

export function subscribeToPackageEvents(): () => void {
  subscriptionRefCount++;
  if (subscriptionRefCount === 1) {
    try {
      const addedSub = addPackageAddedListener((app) => {
        enqueuePackageEvent({ type: "added", app });
      });
      const removedSub = addPackageRemovedListener((event: PackageRemovedEvent) => {
        enqueuePackageEvent({ type: "removed", packageName: event.packageName });
      });
      const updatedSub = addPackageUpdatedListener((app) => {
        enqueuePackageEvent({ type: "updated", app });
      });

      cleanups = [
        () => addedSub.remove(),
        () => removedSub.remove(),
        () => updatedSub.remove(),
      ];
    } catch {
      // Non-Android or mock test runners may not implement addListener
      cleanups = [];
    }
  }

  return () => {
    subscriptionRefCount--;
    if (subscriptionRefCount <= 0) {
      subscriptionRefCount = 0;
      for (const cleanup of cleanups) {
        try {
          cleanup();
        } catch {
          // Module teardown error ignored
        }
      }
      cleanups = [];
    }
  };
}

export function useRealtimePackageSync(): void {
  useEffect(() => {
    const unsubscribe = subscribeToPackageEvents();
    return () => {
      unsubscribe();
    };
  }, []);
}

