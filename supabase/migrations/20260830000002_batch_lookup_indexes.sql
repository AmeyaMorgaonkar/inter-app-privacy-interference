-- Migration: Optimized batched package-tracker lookup RPC and indexes
-- Allows mobile client to fetch all tracker joins for installed packages in a single query

CREATE OR REPLACE FUNCTION public.lookup_packages_trackers(package_names text[])
RETURNS TABLE (
    app_handle text,
    tracker_id integer,
    name text,
    category text,
    website text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        eat.app_handle,
        eat.tracker_id,
        et.name,
        et.category,
        et.website
    FROM exodus_app_trackers eat
    JOIN exodus_trackers et ON eat.tracker_id = et.id
    WHERE eat.app_handle = ANY(package_names);
$$;

GRANT EXECUTE ON FUNCTION public.lookup_packages_trackers(text[]) TO anon, authenticated, service_role;

