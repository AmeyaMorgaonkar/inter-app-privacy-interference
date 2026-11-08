declare const __DEV__: boolean;

export function timeSync<T>(label: string, fn: () => T): T {
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const result = fn();
      const end = typeof performance !== "undefined" ? performance.now() : Date.now();
      console.log(`[PERF] ${label}: ${(end - start).toFixed(2)}ms`);
      return result;
    } catch (err) {
      const end = typeof performance !== "undefined" ? performance.now() : Date.now();
      console.log(`[PERF] ${label} [FAILED]: ${(end - start).toFixed(2)}ms`);
      throw err;
    }
  }
  return fn();
}

export async function timeAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const result = await fn();
      const end = typeof performance !== "undefined" ? performance.now() : Date.now();
      console.log(`[PERF] ${label}: ${(end - start).toFixed(2)}ms`);
      return result;
    } catch (err) {
      const end = typeof performance !== "undefined" ? performance.now() : Date.now();
      console.log(`[PERF] ${label} [FAILED]: ${(end - start).toFixed(2)}ms`);
      throw err;
    }
  }
  return await fn();
}

