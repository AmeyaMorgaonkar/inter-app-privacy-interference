const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const EXODUS_BASE_URL = "https://reports.exodus-privacy.eu.org/api";
const USER_AGENT = "InterAppPrivacyInterference/1.0 (Research Pipeline; contact: crawler@privacy-interference.local)";
const TARGET_QUEUE_LIMIT = 50000;
const BATCH_SIZE = 25;
const MIN_INTERVAL_MS = 250;
const MAX_RETRIES = 5;

let isShuttingDown = false;
let lastRequestTimestamp = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, "utf-8");
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const delimiterIndex = trimmed.indexOf("=");
    if (delimiterIndex === -1) continue;
    const key = trimmed.slice(0, delimiterIndex).trim();
    const value = trimmed.slice(delimiterIndex + 1).trim();
    env[key] = value;
  }
  return env;
}

function loadAlwaysIncludeHandles() {
  const customPath = path.resolve(process.cwd(), "scripts", "always-include-handles.json");
  if (!fs.existsSync(customPath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(customPath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((h) => String(h).trim()).filter(Boolean) : [];
  } catch (err) {
    console.warn("Warning: could not parse scripts/always-include-handles.json, skipping custom list:", err.message);
    return [];
  }
}

function formatDuration(totalSeconds) {
  if (isNaN(totalSeconds) || totalSeconds < 0 || !isFinite(totalSeconds)) return "unknown";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

function computeQueueHash(alwaysIncludeList, orderColumn) {
  const normalizedAlways = [...alwaysIncludeList].sort();
  const payload = {
    limit: TARGET_QUEUE_LIMIT,
    ordering: orderColumn,
    always: normalizedAlways,
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

async function enforceRateLimit() {
  const now = Date.now();
  const timeSinceLast = now - lastRequestTimestamp;
  if (timeSinceLast < MIN_INTERVAL_MS) {
    await sleep(MIN_INTERVAL_MS - timeSinceLast);
  }
  lastRequestTimestamp = Date.now();
}

async function fetchAppDetailsWithBackoff(handle, apiKey) {
  const headers = {
    "User-Agent": USER_AGENT,
    "Accept": "application/json",
  };
  if (apiKey) {
    headers["Authorization"] = `Token ${apiKey}`;
  }

  const url = `${EXODUS_BASE_URL}/search/${encodeURIComponent(handle)}/details`;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    await enforceRateLimit();

    try {
      const response = await fetch(url, { headers });

      if (response.status === 200) {
        return await response.json();
      }

      if (response.status === 404) {
        return { notFound: true, reports: [] };
      }

      if (response.status === 429) {
        const retryHeader = response.headers.get("retry-after");
        const backoffMs = retryHeader
          ? parseInt(retryHeader, 10) * 1000
          : Math.min(60000, 2000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 500);

        console.warn(`[429 Rate Limit] Pacing triggered for ${handle}. Waiting ${Math.round(backoffMs / 1000)}s...`);
        await sleep(backoffMs);
        continue;
      }

      if (response.status >= 500) {
        const backoffMs = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
        console.warn(`[${response.status} Server Error] Attempt ${attempt}/${MAX_RETRIES} for ${handle}. Retrying in ${Math.round(backoffMs / 1000)}s...`);
        await sleep(backoffMs);
        continue;
      }

      console.warn(`Unexpected HTTP ${response.status} for handle ${handle}`);
      return null;
    } catch (err) {
      const backoffMs = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
      console.warn(`[Network Error] ${err.message} for ${handle}. Retrying in ${Math.round(backoffMs / 1000)}s...`);
      await sleep(backoffMs);
    }
  }

  console.error(`Failed to fetch report for ${handle} after ${MAX_RETRIES} attempts.`);
  return null;
}

function parseAppReports(handle, rawData) {
  if (!rawData || rawData.notFound) {
    return { trackerIds: [], latestReportDate: null, downloads: null };
  }

  const reports = Array.isArray(rawData)
    ? rawData
    : (rawData.reports || rawData[handle]?.reports || []);
  if (!Array.isArray(reports) || reports.length === 0) {
    return { trackerIds: [], latestReportDate: null, downloads: null };
  }

  const trackerIdsSet = new Set();
  let latestReportDate = null;
  let parsedDownloads = null;

  for (const report of reports) {
    if (report.creation_date && (!latestReportDate || report.creation_date > latestReportDate)) {
      latestReportDate = report.creation_date;
    }

    if (report.downloads && parsedDownloads === null) {
      const digits = String(report.downloads).replace(/[^0-9]/g, "");
      if (digits) {
        const num = parseInt(digits, 10);
        if (!isNaN(num)) parsedDownloads = num;
      }
    }

    if (Array.isArray(report.trackers)) {
      for (const tracker of report.trackers) {
        const trId = typeof tracker === "object" && tracker !== null ? tracker.id : Number(tracker);
        if (typeof trId === "number" && !isNaN(trId) && trId > 0) {
          trackerIdsSet.add(trId);
        }
      }
    }
  }

  return {
    trackerIds: Array.from(trackerIdsSet),
    latestReportDate,
    downloads: parsedDownloads,
  };
}

async function showStatus(supabase) {
  console.log("Fetching crawl pipeline status from Supabase...");

  const { data: state, error: stateErr } = await supabase
    .from("exodus_crawl_state")
    .select("*")
    .eq("id", 1)
    .single();

  if (stateErr && stateErr.code !== "PGRST116") {
    console.error("Error reading exodus_crawl_state:", stateErr.message);
    process.exit(1);
  }

  const { count: trackersCount } = await supabase
    .from("exodus_trackers")
    .select("*", { count: "exact", head: true });

  const { count: catalogCount } = await supabase
    .from("exodus_apps")
    .select("*", { count: "exact", head: true });

  const { count: linksCount } = await supabase
    .from("exodus_app_trackers")
    .select("*", { count: "exact", head: true });

  console.log("--------------------------------------------------");
  console.log("  EXODUS SYNC PIPELINE STATUS");
  console.log("--------------------------------------------------");
  console.log(`Current State:         ${state?.status || "uninitialized"}`);
  console.log(`Cursor Offset:         ${state?.last_processed_offset ?? 0} / ${state?.total_apps_count ?? "unknown"}`);
  console.log(`Last Processed App:    ${state?.last_processed_handle || "none"}`);
  console.log(`Active Queue Hash:     ${state?.queue_hash || "none"}`);
  console.log(`Last Run At:           ${state?.last_run_at || "never"}`);
  console.log(`Last Error:            ${state?.error_message || "none"}`);
  console.log("--------------------------------------------------");
  console.log(`Trackers in DB:        ${trackersCount ?? 0}`);
  console.log(`Catalog Apps in DB:    ${catalogCount ?? 0}`);
  console.log(`App-Tracker Mappings:  ${linksCount ?? 0}`);
  console.log("--------------------------------------------------");
}

async function buildQueue(supabase, alwaysIncludeList) {
  let orderColumn = "downloads";
  let hasDownloads = true;

  const probe = await supabase
    .from("exodus_apps")
    .select("handle, downloads")
    .limit(1);

  if (probe.error && probe.error.message.includes("downloads")) {
    hasDownloads = false;
    orderColumn = "handle";
  }

  console.log(`Building crawl queue (ordering: ${orderColumn}, target: ${TARGET_QUEUE_LIMIT})...`);

  const PAGE_SIZE = 1000;
  const dbHandles = [];
  let from = 0;

  while (dbHandles.length < TARGET_QUEUE_LIMIT) {
    const to = Math.min(from + PAGE_SIZE - 1, TARGET_QUEUE_LIMIT - 1);
    let query = supabase
      .from("exodus_apps")
      .select("handle" + (hasDownloads ? ", downloads" : ""))
      .range(from, to);

    if (hasDownloads) {
      query = query.order("downloads", { ascending: false }).order("handle", { ascending: true });
    } else {
      query = query.order("handle", { ascending: true });
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to query exodus_apps for crawl queue at offset ${from}: ${error.message}`);
    }

    if (!data || data.length === 0) {
      break;
    }

    for (const row of data) {
      dbHandles.push(row.handle);
    }

    if (data.length < PAGE_SIZE) {
      break;
    }

    from += PAGE_SIZE;
  }

  if (dbHandles.length < TARGET_QUEUE_LIMIT) {
    console.log(`Notice: Database has ${dbHandles.length} total apps in exodus_apps table.`);
    if (dbHandles.length === 0) {
      console.warn("Warning: exodus_apps table is empty! Run 'node scripts/bootstrap-catalog.js' first to seed apps.");
    }
  }

  const seen = new Set();
  const queue = [];

  for (const handle of alwaysIncludeList) {
    if (handle && !seen.has(handle)) {
      seen.add(handle);
      queue.push(handle);
    }
  }

  for (const handle of dbHandles) {
    if (handle && !seen.has(handle)) {
      seen.add(handle);
      queue.push(handle);
    }
    if (queue.length >= TARGET_QUEUE_LIMIT) break;
  }

  const queueHash = computeQueueHash(alwaysIncludeList, orderColumn);
  return { queue, queueHash, orderColumn };
}

async function syncStateToDb(supabase, payload) {
  const basePayload = {
    id: 1,
    status: payload.status,
    last_processed_handle: payload.last_processed_handle,
    last_processed_offset: payload.last_processed_offset,
    total_apps_count: payload.total_apps_count,
    last_run_at: new Date().toISOString(),
    error_message: payload.error_message || null,
    updated_at: new Date().toISOString(),
  };

  const fullPayload = payload.queue_hash
    ? { ...basePayload, queue_hash: payload.queue_hash }
    : basePayload;

  const { error } = await supabase
    .from("exodus_crawl_state")
    .upsert(fullPayload, { onConflict: "id" });

  if (error && error.message.includes("queue_hash")) {
    await supabase
      .from("exodus_crawl_state")
      .upsert(basePayload, { onConflict: "id" });
    return;
  }

  if (error) {
    console.error("Failed to persist crawl state:", error.message);
  }
}

async function main() {
  const env = loadEnv();
  const supabaseUrl = process.env.SUPABASE_URL || env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const exodusApiKey = process.env.EXODUS_API_KEY || env.EXODUS_API_KEY;

  if (!supabaseUrl) {
    console.error("Fatal: SUPABASE_URL is missing in environment or .env");
    process.exit(1);
  }

  if (!serviceRoleKey) {
    console.error("Fatal: SUPABASE_SERVICE_ROLE_KEY is required to crawl into Supabase.");
    console.error("Anon key cannot be used because Row Level Security disallows writes.");
    console.error("Add SUPABASE_SERVICE_ROLE_KEY=<secret> to your local .env file.");
    process.exit(1);
  }

  if (!exodusApiKey) {
    console.warn("Warning: EXODUS_API_KEY not found in .env. API calls may hit strict unauthenticated limits.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  if (process.argv.includes("--status") || process.argv.includes("status")) {
    await showStatus(supabase);
    process.exit(0);
  }

  console.log("Preparing crawl queue...");
  const alwaysInclude = loadAlwaysIncludeHandles();
  const { queue, queueHash, orderColumn } = await buildQueue(supabase, alwaysInclude);

  console.log(`Queue ready: ${queue.length} targets (ordering: ${orderColumn}, priority handles: ${alwaysInclude.length}).`);
  console.log(`Queue definition signature: ${queueHash}`);

  const { data: existingState } = await supabase
    .from("exodus_crawl_state")
    .select("*")
    .eq("id", 1)
    .single();

  let startOffset = 0;
  if (existingState && existingState.queue_hash && existingState.queue_hash !== queueHash) {
    console.log(`Queue definition changed from ${existingState.queue_hash} to ${queueHash}. Resetting cursor.`);
    startOffset = 0;
    await syncStateToDb(supabase, {
      status: "crawling",
      last_processed_handle: null,
      last_processed_offset: 0,
      total_apps_count: queue.length,
      queue_hash: queueHash,
    });
  } else if (existingState && typeof existingState.last_processed_offset === "number") {
    startOffset = Math.min(existingState.last_processed_offset, queue.length);
    console.log(`Resuming from saved cursor: offset ${startOffset}/${queue.length} (last handle: ${existingState.last_processed_handle || "none"}).`);
    if (startOffset < queue.length) {
      await syncStateToDb(supabase, {
        status: "crawling",
        last_processed_handle: existingState.last_processed_handle || null,
        last_processed_offset: startOffset,
        total_apps_count: queue.length,
        queue_hash: queueHash,
      });
    }
  } else {
    await syncStateToDb(supabase, {
      status: "crawling",
      last_processed_handle: null,
      last_processed_offset: 0,
      total_apps_count: queue.length,
      queue_hash: queueHash,
    });
  }

  if (startOffset >= queue.length) {
    console.log("Queue already completed at current cursor. To re-run, reset cursor in exodus_crawl_state.");
    await syncStateToDb(supabase, {
      status: "complete",
      last_processed_handle: queue[queue.length - 1] || null,
      last_processed_offset: queue.length,
      total_apps_count: queue.length,
      queue_hash: queueHash,
    });
    process.exit(0);
  }

  process.on("SIGINT", () => {
    console.log("\nShutdown signal received. Completing current batch and committing cursor...");
    isShuttingDown = true;
  });

  process.on("SIGTERM", () => {
    isShuttingDown = true;
  });

  let currentOffset = startOffset;
  let batchIndex = 0;
  const failedHandles = [];
  const crawlStartTime = Date.now();
  let totalTrackersMappedSession = 0;

  while (currentOffset < queue.length && !isShuttingDown) {
    batchIndex++;
    const batchStart = currentOffset;
    const batchEnd = Math.min(currentOffset + BATCH_SIZE, queue.length);
    const batchHandles = queue.slice(batchStart, batchEnd);
    const batchStartTime = Date.now();

    const trackerRowsToUpsert = [];
    const appUpdates = [];
    let lastProcessedHandleInBatch = null;

    for (const handle of batchHandles) {
      if (isShuttingDown) break;

      const reportData = await fetchAppDetailsWithBackoff(handle, exodusApiKey);
      if (reportData === null) {
        failedHandles.push(handle);
      } else {
        const { trackerIds, latestReportDate, downloads } = parseAppReports(handle, reportData);
        for (const trackerId of trackerIds) {
          trackerRowsToUpsert.push({
            app_handle: handle,
            tracker_id: trackerId,
          });
        }
        if (latestReportDate || downloads !== null) {
          appUpdates.push({
            handle,
            report_updated_at: latestReportDate || null,
            downloads: downloads !== null ? downloads : undefined,
          });
        }
      }

      currentOffset++;
      lastProcessedHandleInBatch = handle;
    }

    if (trackerRowsToUpsert.length > 0) {
      const { error: upsertErr } = await supabase
        .from("exodus_app_trackers")
        .upsert(trackerRowsToUpsert, { onConflict: "app_handle,tracker_id" });

      if (upsertErr) {
        console.error("Batch tracker upsert error:", upsertErr.message);
      } else {
        totalTrackersMappedSession += trackerRowsToUpsert.length;
      }
    }

    for (const update of appUpdates) {
      const payload = { updated_at: new Date().toISOString() };
      if (update.report_updated_at) payload.report_updated_at = update.report_updated_at;
      if (typeof update.downloads === "number") payload.downloads = update.downloads;

      await supabase.from("exodus_apps").update(payload).eq("handle", update.handle);
    }

    await syncStateToDb(supabase, {
      status: "crawling",
      last_processed_handle: lastProcessedHandleInBatch,
      last_processed_offset: currentOffset,
      total_apps_count: queue.length,
      queue_hash: queueHash,
      error_message: failedHandles.length ? `${failedHandles.length} handles encountered fetch errors` : null,
    });

    const batchDurationSeconds = (Date.now() - batchStartTime) / 1000;
    const sessionDurationSeconds = (Date.now() - crawlStartTime) / 1000;
    const processedThisSession = currentOffset - startOffset;
    const effectiveRate = sessionDurationSeconds > 0 ? (processedThisSession / sessionDurationSeconds).toFixed(2) : "0.00";
    const percentDone = ((currentOffset / queue.length) * 100).toFixed(1);
    const remainingApps = queue.length - currentOffset;
    const numericRate = parseFloat(effectiveRate) || 3.5;
    const etaSeconds = Math.round(remainingApps / numericRate);

    console.log(
      `[Batch ${batchIndex}] ${currentOffset}/${queue.length} (${percentDone}%) | ` +
      `Rate: ${effectiveRate} req/s | ` +
      `Trackers: +${trackerRowsToUpsert.length} | ` +
      `ETA: ${formatDuration(etaSeconds)} | ` +
      `Last: ${lastProcessedHandleInBatch}`
    );
  }

  if (isShuttingDown) {
    console.log(`\nCrawl gracefully paused. Cursor preserved in DB at offset ${currentOffset}/${queue.length}.`);
    console.log("Resume at any time with: npm run crawl:start");
    process.exit(0);
  }

  if (currentOffset >= queue.length) {
    await syncStateToDb(supabase, {
      status: "complete",
      last_processed_handle: queue[queue.length - 1],
      last_processed_offset: queue.length,
      total_apps_count: queue.length,
      queue_hash: queueHash,
      error_message: failedHandles.length ? `${failedHandles.length} handles failed during crawl` : null,
    });

    console.log("\n==================================================");
    console.log("  CRAWL COMPLETE");
    console.log("==================================================");
    console.log(`Total apps processed:     ${queue.length}`);
    console.log(`Total tracker relations:  ${totalTrackersMappedSession}`);
    console.log(`Failed handle count:      ${failedHandles.length}`);
    if (failedHandles.length > 0) {
      console.log(`Failed handles sample:    ${failedHandles.slice(0, 10).join(", ")}`);
    }
    console.log("==================================================");
  }
}

main().catch((err) => {
  console.error("Fatal crawler error:", err);
  process.exit(1);
});

