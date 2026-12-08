import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchMergedAppsQuery,
  fetchRecentActivitiesQuery,
  fetchScanMetadataQuery,
  queryKeys,
  refreshMergedAppsMutation,
} from "../lib/queryClient";
import { useAppStore } from "../store/useAppStore";
import { setSimulationActivityLogger } from "../store/simulation";
import { useSettingsStore } from "../store/useSettingsStore";
import { logActivityEvent } from "../services/merge";
import { useRealtimePackageSync } from "./useRealtimePackageSync";

export function useInitializeAppData() {
  useRealtimePackageSync();

  const syncAppsAndGraph = useAppStore((s) => s.syncAppsAndGraph);
  const setMetadata = useAppStore((s) => s.setMetadata);
  const setActivities = useAppStore((s) => s.setActivities);

  useEffect(() => {
    useSettingsStore.getState().loadSettings();
  }, []);

  const appsQuery = useQuery({
    queryKey: queryKeys.mergedApps,
    queryFn: fetchMergedAppsQuery,
  });

  const metaQuery = useQuery({
    queryKey: queryKeys.metadata,
    queryFn: fetchScanMetadataQuery,
  });

  const activitiesQuery = useQuery({
    queryKey: queryKeys.activities,
    queryFn: fetchRecentActivitiesQuery,
  });

  useEffect(() => {
    if (appsQuery.data) {
      syncAppsAndGraph(appsQuery.data);
    }
  }, [appsQuery.data, syncAppsAndGraph]);

  useEffect(() => {
    if (metaQuery.data) {
      setMetadata(metaQuery.data);
    }
  }, [metaQuery.data, setMetadata]);

  useEffect(() => {
    if (activitiesQuery.data) {
      setActivities(activitiesQuery.data);
    }
  }, [activitiesQuery.data, setActivities]);

  const queryClient = useQueryClient();

  useEffect(() => {
    setSimulationActivityLogger((type, title, description) => {
      logActivityEvent(type, title, description)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: queryKeys.activities });
        })
        .catch(() => {});
    });
  }, [queryClient]);

  const refreshMutation = useMutation({
    mutationFn: refreshMergedAppsMutation,
    onSuccess: (data) => {
      syncAppsAndGraph(data);
      queryClient.invalidateQueries({ queryKey: queryKeys.metadata });
      queryClient.invalidateQueries({ queryKey: queryKeys.activities });
    },
  });

  return {
    isLoading: appsQuery.isLoading && !appsQuery.data,
    isRefetching: appsQuery.isRefetching || refreshMutation.isPending,
    refresh: refreshMutation.mutateAsync,
  };
}

