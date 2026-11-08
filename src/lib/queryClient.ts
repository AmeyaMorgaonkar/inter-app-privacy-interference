import { QueryClient } from "@tanstack/react-query";
import {
  getMergedAppData,
  getRecentActivitiesService,
  getScanMetadata,
  refreshMergedAppData,
} from "../services/merge";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const queryKeys = {
  mergedApps: ["apps", "merged"] as const,
  metadata: ["apps", "metadata"] as const,
  activities: ["activities", "recent"] as const,
};

export async function fetchMergedAppsQuery() {
  return await getMergedAppData(false);
}

export async function refreshMergedAppsMutation() {
  const merged = await refreshMergedAppData();
  await queryClient.invalidateQueries({ queryKey: queryKeys.mergedApps });
  await queryClient.invalidateQueries({ queryKey: queryKeys.metadata });
  await queryClient.invalidateQueries({ queryKey: queryKeys.activities });
  return merged;
}

export async function fetchScanMetadataQuery() {
  return await getScanMetadata();
}

export async function fetchRecentActivitiesQuery() {
  return await getRecentActivitiesService(5);
}

