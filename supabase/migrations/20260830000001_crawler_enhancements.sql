-- Add downloads count column and index for prioritized catalog crawls
ALTER TABLE public.exodus_apps
ADD COLUMN IF NOT EXISTS downloads bigint DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_exodus_apps_downloads_handle
ON public.exodus_apps(downloads DESC, handle ASC);

-- Add queue_hash tracking column to crawl state to detect queue definition changes
ALTER TABLE public.exodus_crawl_state
ADD COLUMN IF NOT EXISTS queue_hash text;

-- Drop or unschedule any pg_cron jobs that might compete with local crawl runner
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_extension
        WHERE extname = 'pg_cron'
    ) THEN
        PERFORM cron.unschedule(jobname)
        FROM cron.job
        WHERE jobname IN ('exodus-crawl', 'exodus-crawl-batch', 'exodus-sync');
    END IF;
END $$;

