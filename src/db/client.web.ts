import type { SQLiteDatabase } from "expo-sqlite";

export async function getDatabase(): Promise<SQLiteDatabase> {
  throw new Error("SQLite database is unavailable on web");
}
