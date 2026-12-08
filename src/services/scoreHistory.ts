import { getDatabase } from "../db/client";

let inMemoryPreviousScore: number | null = null;
let lastRecordedScore: number | null = null;

export async function getScoreDelta(currentScore: number): Promise<{
  previousScore: number | null;
  delta: number;
}> {
  if (inMemoryPreviousScore !== null) {
    return {
      previousScore: inMemoryPreviousScore,
      delta: currentScore - inMemoryPreviousScore,
    };
  }

  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      "SELECT value FROM scan_metadata WHERE key = 'previous_exposure_score'"
    );
    if (row && row.value) {
      const parsed = parseInt(row.value, 10);
      if (!isNaN(parsed)) {
        inMemoryPreviousScore = parsed;
        return {
          previousScore: parsed,
          delta: currentScore - parsed,
        };
      }
    }
  } catch {
    // Database read fallback
  }

  return { previousScore: null, delta: 0 };
}

export async function recordScanScore(newScore: number): Promise<void> {
  if (lastRecordedScore !== null && lastRecordedScore !== newScore) {
    inMemoryPreviousScore = lastRecordedScore;
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT INTO scan_metadata (key, value) VALUES ('previous_exposure_score', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        String(lastRecordedScore)
      );
    } catch {
      // Ignored if DB is busy
    }
  }
  lastRecordedScore = newScore;
}

