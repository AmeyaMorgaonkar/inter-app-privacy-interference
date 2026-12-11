import { Platform } from "react-native";
import { getDatabase } from "../db/client";
import {
  GraphLayoutResult,
  hydrateGraphLayout,
  serializeLayoutCache,
} from "../engine/layout";
import { CorrelationGraph } from "../types/graph";

const METADATA_LAYOUT_KEY = "graph_layout_cache_v2";

export async function loadPersistedGraphLayout(
  graph: CorrelationGraph,
  viewportWidth = 800,
  viewportHeight = 800
): Promise<GraphLayoutResult | null> {
  if (Platform.OS === "web") return null;
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM scan_metadata WHERE key = ?",
      METADATA_LAYOUT_KEY
    );
    if (!row?.value) return null;
    return hydrateGraphLayout(graph, row.value, viewportWidth, viewportHeight);
  } catch {
    return null;
  }
}

export async function savePersistedGraphLayout(
  result: GraphLayoutResult
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const db = await getDatabase();
    const serialized = serializeLayoutCache(result);
    await db.runAsync(
      "INSERT INTO scan_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      METADATA_LAYOUT_KEY,
      serialized
    );
  } catch {
    // Non-blocking layout cache write
  }
}
