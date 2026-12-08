import * as SQLite from "expo-sqlite";
import { runMigrations } from "./migrations";

let databaseInstance: SQLite.SQLiteDatabase | null = null;
let initializationPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const DATABASE_NAME = "privacy_interference.db";

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await runMigrations(db);
  databaseInstance = db;
  return db;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (databaseInstance) {
    return databaseInstance;
  }

  if (!initializationPromise) {
    initializationPromise = initializeDatabase();
  }

  return await initializationPromise;
}

