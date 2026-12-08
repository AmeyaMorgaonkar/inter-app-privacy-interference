import { SQLiteDatabase } from "expo-sqlite";

export type ActivityType = "scan" | "simulation" | "sync" | "warning";

export interface ActivityItem {
  id: number;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: number;
}

interface ActivityDbRow {
  id: number;
  type: string;
  title: string;
  description: string;
  timestamp: number;
}

export async function logActivity(
  db: SQLiteDatabase,
  activity: {
    type: ActivityType;
    title: string;
    description: string;
    timestamp?: number;
  }
): Promise<void> {
  const ts = activity.timestamp ?? Date.now();
  await db.runAsync(
    "INSERT INTO activity_log (type, title, description, timestamp) VALUES (?, ?, ?, ?)",
    activity.type,
    activity.title,
    activity.description,
    ts
  );
}

export async function getRecentActivities(
  db: SQLiteDatabase,
  limit = 10
): Promise<ActivityItem[]> {
  const rows = await db.getAllAsync<ActivityDbRow>(
    "SELECT id, type, title, description, timestamp FROM activity_log ORDER BY timestamp DESC LIMIT ?",
    limit
  );

  return rows.map((r) => ({
    id: r.id,
    type: r.type as ActivityType,
    title: r.title,
    description: r.description,
    timestamp: r.timestamp,
  }));
}

